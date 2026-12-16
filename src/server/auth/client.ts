import "server-only";
import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import { cookies } from "next/headers";

export function settings() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const parsed = url && URL.parse(url);
  const local = process.env.APP_ENV === "local";
  if (!parsed || parsed.origin !== url || !key ||
    (local ? !["localhost", "127.0.0.1"].includes(parsed.hostname) || parsed.protocol !== "http:"
      : parsed.protocol !== "https:")) return null;
  return { url, key, secure: !local };
}

export function sessionClient(adapter: CookieMethodsServer) {
  const config = settings();
  if (!config) throw new Error("Authentication is not configured");
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: adapter.getAll,
      encode: "tokens-only",
      setAll(values, headers) {
        // The SSR chunk writer supplies its own lifetime. Preserve removal cookies.
        return adapter.setAll?.(values.map(({ name, value, options }) => ({
          name, value, options: { ...options, maxAge: value ? 604800 : 0 },
        })), headers);
      },
    },
    cookieOptions: {
      name: config.secure ? "__Host-atelier" : "atelier",
      secure: config.secure, httpOnly: true, sameSite: "lax", path: "/", maxAge: 604800,
    },
    global: { fetch: (url, init) => fetch(url, { ...init, cache: "no-store" }) },
  });
}

export async function authClient(writable = false) {
  const jar = await cookies();
  return sessionClient({
    getAll: () => jar.getAll(),
    setAll(values) {
      // Proxy refreshes before rendering. Only actions can persist mutations here.
      if (writable) for (const { name, value, options } of values) jar.set(name, value, options);
    },
  });
}

export async function verified(client: Awaited<ReturnType<typeof authClient>>) {
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user?.email_confirmed_at || user.is_anonymous) return null;
  return user;
}
