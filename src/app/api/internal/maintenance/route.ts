import { timingSafeEqual } from "node:crypto";
import { maintainMail } from "@/server/mail";

export const runtime="nodejs";

export async function POST(request:Request) {
  const secret=process.env.MAIL_JOB_SECRET;
  const supplied=Buffer.from(request.headers.get("authorization")??"");
  const expected=Buffer.from("Bearer "+secret);
  const respond=(status:number)=>new Response(null,{status,headers:{"Cache-Control":"no-store"}});
  if(!secret || secret.length<32 || secret===process.env.JOB_SECRET ||
    expected.length!==supplied.length || !timingSafeEqual(expected,supplied)) return respond(401);
  try { return respond(await maintainMail()==="unavailable" ? 503 : 204); }
  catch { return respond(503); }
}
