import { notFound } from "next/navigation";
import { authClient, settings, verified } from "@/server/auth/client";

export const dynamic = "force-dynamic";

export default async function OwnerProbe() {
  if (!settings()) notFound();
  const client = await authClient();
  if (!await verified(client)) notFound();
  const {data} = await client.schema("api").rpc("owner_access");
  if (data !== true) notFound();
  return <main className="p-10"><h1>Owner access verified</h1></main>;
}
