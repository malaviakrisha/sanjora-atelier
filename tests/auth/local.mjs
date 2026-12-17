// Windows-only disposable local stack. Never use project credentials.
import { storage } from "./catalogue.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { createServer, request } from "node:http";
import { readFileSync } from "node:fs";
import { resolve, delimiter } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const random = () => randomBytes(32).toString("hex");
const base = port => "http://127.0.0.1:" + port;
function token(secret, role) {
  const encode = x => Buffer.from(JSON.stringify(x)).toString("base64url");
  const body = encode({typ:"JWT",alg:"HS256"})+"."+encode({role,exp:Math.floor(Date.now()/1000)+86400});
  return body+"."+createHmac("sha256",secret).update(body).digest("base64url");
}

export async function localAuth({client,port,bin,freePort,migrations}) {
  const manual = process.argv.includes("--dev");
  const appPort = manual ? 3100 : await freePort();
  const inboxPort = manual ? 8100 : await freePort();
  const [smtp,auth,rest,proxy] = await Promise.all(Array.from({length:4},freePort));
  const site = base(appPort);
  const secret = random();
  const children = [];
  function launch(exe,args,env) {
    const child = spawn(exe,args,{windowsHide:true,stdio:["ignore","pipe","pipe"],env:{
      SystemRoot:process.env.SystemRoot, PATH:bin+delimiter+process.env.PATH,
      TEMP:process.env.TEMP,TMP:process.env.TMP,USERPROFILE:process.env.USERPROFILE,
      ...env,
    }});
    children.push(child);
    child.stdout.resume();
    child.stderr.on("data",chunk=>{
      const line=chunk.toString();
      if (/fatal|error/i.test(line) && !/token|password|authorization|postgres:\/\/|cookie|secret|@/i.test(line)) console.error(line.slice(0,350));
    });
    return child;
  }
  async function ready(url,child) {
    for(let i=0;i<250;i++) {
      if(child.exitCode!==null) throw Error("Local service failed: "+child.exitCode);
      const r=await fetch(url).catch(()=>null);
      if(r?.ok) return;
      await delay(150);
    }
    throw Error("Local service not ready on "+url);
  }
  const serviceKey=token(secret,"service_role");
  const objects=storage(client,serviceKey);
  let discoveryUnavailable=false;
  let discoveryLatency=0;
  const setDiscoveryLatency=milliseconds=>{discoveryLatency=milliseconds;};
  const gateway = createServer(async (req,res)=>{
    const path=req.url;
    if(path==="/rest/v1/rpc/discover"){
      if(discoveryUnavailable) return res.writeHead(503).end();
      if(discoveryLatency) await delay(discoveryLatency);
      if(res.destroyed) return;
    }
    if(path.startsWith("/storage/v1/")) return objects(req,res).catch(()=>res.writeHead(500).end());
    if(["/confirmation","/recovery"].includes(path)) {
      res.setHeader("Content-Type","text/html");
      return res.end(readFileSync("supabase/templates"+path+".html"));
    }
    const target=path.startsWith("/auth/v1/")?auth:path.startsWith("/rest/v1/")?rest:null;
    if(!target){res.writeHead(404);return res.end();}
    const upstream=request({hostname:"127.0.0.1",port:target,method:req.method,
      path:path.slice(8),headers:{...req.headers,host:"127.0.0.1:"+target}},r=>{
        res.writeHead(r.statusCode,r.headers);
        r.pipe(res);
      });
    upstream.on("error",()=>{res.writeHead(502);res.end();});
    req.pipe(upstream);
  });
  const authPw=random(), apiPw=random();
  try {
    await new Promise(resolve=>gateway.listen(proxy,"127.0.0.1",resolve));
    await client.query("create role anon; create role authenticated; create role service_role bypassrls;"+
      "create role auth_test login password '"+authPw+"'; create schema auth authorization auth_test;"+
      "alter role auth_test set search_path = auth, public;"+
      "create role gateway_test noinherit login password '"+apiPw+"'; grant anon,authenticated,service_role to gateway_test;");
    const uri=(role,pw)=>"postgres://"+role+":"+pw+"@127.0.0.1:"+port+"/postgres?sslmode=disable";
    const inbox=launch(resolve(".tools/mailpit.exe"),["--listen","127.0.0.1:"+inboxPort,"--smtp","127.0.0.1:"+smtp],{});
    await ready(base(inboxPort),inbox);
    const go=launch(resolve(".tools/auth.exe"),[],{
      DATABASE_URL:uri("auth_test",authPw), DB_NAMESPACE:"auth", GOTRUE_DB_DRIVER:"postgres",
      API_EXTERNAL_URL:base(proxy)+"/auth/v1", GOTRUE_API_HOST:"127.0.0.1", PORT:String(auth),
      GOTRUE_API_PORT:String(auth), GOTRUE_SITE_URL:site,GOTRUE_URI_ALLOW_LIST:site+"/auth/confirm,"+site+"/auth/reset",
      GOTRUE_JWT_SECRET:secret,GOTRUE_JWT_AUD:"authenticated", GOTRUE_JWT_DEFAULT_GROUP_NAME:"authenticated",
      GOTRUE_EXTERNAL_EMAIL_ENABLED:"true",GOTRUE_MAILER_AUTOCONFIRM:"false",GOTRUE_PASSWORD_MIN_LENGTH:"12",
      GOTRUE_SMTP_HOST:"127.0.0.1",GOTRUE_SMTP_PORT:String(smtp),GOTRUE_SMTP_ADMIN_EMAIL:"shop@example.test",
      GOTRUE_SMTP_MAX_FREQUENCY:manual?"60s":"1s",GOTRUE_RATE_LIMIT_EMAIL_SENT:"50",
      GOTRUE_MAILER_TEMPLATES_CONFIRMATION:base(proxy)+"/confirmation",
      GOTRUE_MAILER_TEMPLATES_RECOVERY:base(proxy)+"/recovery",
      GOTRUE_MAILER_OTP_LENGTH:"8",GOTRUE_MAILER_OTP_EXP:"600",
      GOTRUE_MFA_TOTP_ENROLL_ENABLED:"true",GOTRUE_MFA_TOTP_VERIFY_ENABLED:"true",
      GOTRUE_SECURITY_REFRESH_TOKEN_ROTATION_ENABLED:"true",GOTRUE_SECURITY_REFRESH_TOKEN_REUSE_INTERVAL:"10",
      GOTRUE_LOG_LEVEL:"error",
    });
    await ready(base(auth)+"/health",go);
    await client.query(readFileSync("tests/db/storage.sql","utf8"));
    for(const name of migrations) await client.query("begin;\n"+readFileSync("supabase/migrations/"+name,"utf8")+"\ncommit;");
    const api=launch(resolve(".tools/db/postgrest/postgrest.exe"),[],{
      PGRST_DB_URI:uri("gateway_test",apiPw),PGRST_DB_SCHEMAS:"api",PGRST_DB_ANON_ROLE:"anon",
      PGRST_JWT_SECRET:secret,PGRST_SERVER_HOST:"127.0.0.1",PGRST_SERVER_PORT:String(rest),
    });
    await ready(base(rest),api);
    const webhookSecret=random(), jobSecret=random(), mailJob=random();
    const app=launch(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(appPort)],{
      RAZORPAY_KEY_ID:manual?"":"rzp_test_synthetic",RAZORPAY_ACCOUNT_ID:"synthetic",
      OWNER_PUBLIC_WHATSAPP_NUMBER:manual?"":"+12025550143",
      RAZORPAY_KEY_SECRET:random(), RAZORPAY_WEBHOOK_SECRET:webhookSecret,JOB_SECRET:jobSecret,
      MAIL_JOB_SECRET:mailJob,MAIL_SENDING_ENABLED:"false",RESEND_API_KEY:"",
      APP_ENV:"local",APP_ORIGIN:site,NEXT_TELEMETRY_DISABLED:"1",
      SUPABASE_URL:base(proxy),SUPABASE_PUBLISHABLE_KEY:token(secret,"anon"),
      SUPABASE_SECRET_KEY:serviceKey,AUTH_RATE_SECRET:random(),
    });
    await ready(site+"/auth/signin",app);
    if (!manual) {
      const job=site+"/api/maintenance/payments";
      const mail=site+"/api/internal/maintenance";
      assert.equal((await fetch(mail,{method:"POST"})).status,401);
      assert.equal((await fetch(mail,{method:"POST",headers:{authorization:"Bearer "+jobSecret}})).status,401);
      assert.equal((await fetch(mail,{method:"POST",headers:{authorization:"Bearer "+mailJob}})).status,204);
      console.log("Paused mail maintenance and separate job authentication passed");
      assert.equal((await fetch(job,{method:"POST"})).status,401);
      assert.equal((await fetch(job,{method:"POST",headers:{authorization:"Bearer "+jobSecret}})).status,204);
      const body=JSON.stringify({event:"payment.captured",account_id:"synthetic",entity:"event",
        payload:{payment:{entity:{id:"pay_one",order_id:"order_one",amount:100,currency:"INR",status:"captured",captured:true}}}});
      const send=signature=>fetch(site+"/api/razorpay/webhook",{method:"POST",body,
        headers:{"x-razorpay-event-id":"synthetic1","x-razorpay-signature":signature}});
      assert.equal((await send("bad")).status,401);
      const signed=createHmac("sha256",webhookSecret).update(body).digest("hex");
      assert.equal((await send(signed)).status,204);
      assert.equal((await send(signed)).status,204);
      assert.deepEqual((await client.query("select state from app_private.webhook_events")).rows,[{state:"pending"}]);
      console.log("Local payment endpoints passed with synthetic credentials");
      const {checkEmptyStore}=await import("./storefront.mjs");
      await checkEmptyStore(site,offline=>{discoveryUnavailable=offline;},setDiscoveryLatency);
      if(process.argv.includes("--empty-store")) return;
    }
    if (manual) {
      console.log("Synthetic accounts only. Open",site+"/auth/signin","and view local email at",base(inboxPort));
      await new Promise(resolve=>process.once("SIGINT",resolve));
    } else {
      const {exercise}=await import("./browser.mjs");
      await exercise({site,inbox:base(inboxPort),client,setDiscoveryLatency});
    }
  } finally {
    for(const child of children.reverse()) if(child.exitCode===null) child.kill();
    gateway.closeAllConnections();
    gateway.close();
  }
}
