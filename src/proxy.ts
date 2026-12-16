import { NextResponse, type NextRequest } from "next/server";
import { sessionClient, settings } from "@/server/auth/client";

export async function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const development = process.env.NODE_ENV === "development";
  const checkout = request.nextUrl.pathname === "/checkout";
  const policy = [
    "default-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'",
    "form-action 'self'", "img-src 'self' data:",
    "script-src 'self' 'nonce-" + nonce + "' 'strict-dynamic'" + (development ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'", "connect-src 'self'" + (development ? " ws:" : "")
      + (checkout ? " https://api.razorpay.com https://checkout.razorpay.com" : ""),
    checkout ? "frame-src https://api.razorpay.com https://checkout.razorpay.com" : "frame-src 'self'",
  ].join("; ");
  request.headers.set("Content-Security-Policy", policy);
  const next = () => NextResponse.next({ request: { headers: request.headers } });
  let response = next();
  if (settings() && request.cookies.getAll().some(c => /^(?:__Host-)?atelier(?:\.|$)/.test(c.name))) {
    const client = sessionClient({
      getAll: () => request.cookies.getAll(),
      setAll(values, headers) {
        for (const {name, value} of values) request.cookies.set(name,value);
        response = next();
        for (const {name,value,options} of values) response.cookies.set(name,value,options);
        for (const [key,value] of Object.entries(headers)) response.headers.set(key,value);
      },
    });
    await client.auth.getUser();
  }
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Referrer-Policy","no-referrer");
  response.headers.set("X-Content-Type-Options","nosniff");
  response.headers.set("Permissions-Policy","camera=(), microphone=(), geolocation=()");
  return response;
}

export const config = { matcher: ["/auth/:path*", "/account/:path*", "/admin/:path*", "/cart", "/checkout"] };
