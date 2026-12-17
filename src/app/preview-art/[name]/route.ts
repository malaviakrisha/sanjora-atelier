import {readFile} from "node:fs/promises";
import path from "node:path";
import type {NextRequest} from "next/server";

export const dynamic="force-dynamic";

const assets: Record<string,string|undefined>=Object.freeze({
  "brass-arc":"brass-arc.webp",
  "rose-organza":"rose-organza.webp",
});

export async function GET(_request:NextRequest, context:{params:Promise<{name:string}>}) {
  const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"};
  const {name}=await context.params;
  if(process.env.APP_ENV!=="local" || process.env.SANJORA_DUMMY_EDITORIAL!=="1" || !Object.hasOwn(assets,name)) {
    return new Response(null,{status:404,headers});
  }
  const asset=assets[name];
  if(!asset) return new Response(null,{status:404,headers});
  try {
    const bytes=await readFile(path.join(process.cwd(),"tests","fixtures","editorial",asset));
    return new Response(new Uint8Array(bytes),{headers:{...headers,"Content-Type":"image/webp","X-Content-Type-Options":"nosniff"}});
  } catch {
    return new Response(null,{status:404,headers});
  }
}
