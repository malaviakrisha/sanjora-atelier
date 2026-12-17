import { test } from "node:test";
import assert from "node:assert/strict";
import { deliver, render, outcome, address } from "../src/server/mail/delivery.ts";

const id="12345678-1111-4111-8111-123456789abc";
const recipient="approved@example.test";
const settings={from:"sender@example.test",reply:"support@example.test",origin:"https://store.example.test",
  allowed:new Set([recipient]),suppressed:new Set()};
const job={template:"confirmation",id,token:"claim",event:"confirmed:"+id,order:id,recipient,data:{}};
const reply=(status,body,headers={})=>new Response(JSON.stringify(body),{status,headers});

test("each supported draft has text and HTML, private links and no uncontrolled content",()=>{
  for(const template of ["account","security","confirmation","shipping","delivery","refund","cancellation","review","dispute","payment_result"]){
    const body=JSON.parse(render({...job,template,data:{stage:"requested",name:"<img onerror=alert()>",url:"https://malicious.test"}},settings));
    assert.equal(body.to,recipient);
    assert.equal(body.reply_to,settings.reply);
    assert.ok(body.subject && body.html.includes("/account") && body.text.includes("/account"));
    assert.doesNotMatch(JSON.stringify(body),/onerror|malicious/);
  }
  const refund=JSON.parse(render({...job,template:"refund",data:{stage:"processed"}},settings));
  assert.match(refund.subject,/processed/);
  assert.equal(render({...job,template:"invoice"},settings),null);
  assert.equal(render({...job,order:"../admin"},settings),null);
  assert.equal(render({...job,template:"unknown"},settings),null);
  assert.equal(address("a@example.test\r\nBcc: other@example.test"),false);
});

test("provider response classification keeps quotas and conflicts distinct",async()=>{
  for(const [status,name,expected] of [
    [429,"daily_quota_exceeded","quota"],[429,"monthly_quota_exceeded","quota"],[429,"rate_limit_exceeded","throttled"],
    [409,"concurrent_idempotent_requests","concurrent"],[409,"invalid_idempotent_request","conflict"],
    [401,"bad_key","configuration"],[422,"validation_error","rejected"],[500,"unknown","outage"],[200,"bad_response","timeout"]
  ]){
    const result=await outcome(reply(status,{name,message:"private message"},{"retry-after":"90"}));
    assert.equal(result.reason,expected);
    if(expected==="throttled") assert.equal(result.retryAfter,90);
    assert.ok(!JSON.stringify(result).includes("private message"));
  }
  assert.deepEqual(await outcome(reply(200,{id},{"x-resend-daily-quota":"85","x-resend-monthly-quota":"2760"})),
    {reason:"accepted",provider:id,daily:85,monthly:2760});
});

test("no send for unapproved, suppressed, invalid, stale or missing invoice payloads",async()=>{
  const queue=async(op,args)=>op==="prepare"?{status:"stale"}:args;
  let calls=0;
  const send=async()=>{calls++;return reply(200,{id});};
  for(const [changes,reason] of [[{recipient:"wrong@example.test"},"unapproved"],[{recipient:"not-email"},"invalid"],[{template:"invoice"},"invoice_pending"]]){
    assert.equal((await deliver({...job,...changes},settings,queue,send)).reason,reason);
  }
  assert.equal((await deliver(job,{...settings,suppressed:new Set([recipient])},queue,send)).reason,"suppressed");
  assert.equal((await deliver(job,settings,queue,send)).status,"stale");
  assert.equal(calls,0);
});

test("simulated crash after provider acceptance replays identical key and bytes exactly once",async()=>{
  let frozen;
  let crash=true;
  const accepted=new Map();
  const queue=async(op,args)=>{
    if(op==="prepare"){frozen??=args.body; assert.equal(args.body,frozen);return {status:"ready"};}
    if(crash){crash=false;throw Error("database unavailable");}
    return args;
  };
  const send=async(key,body)=>{
    assert.ok(key.length<=256);
    if(accepted.has(key)) assert.equal(accepted.get(key),body);
    else accepted.set(key,body);
    return reply(200,{id});
  };
  await assert.rejects(deliver(job,settings,queue,send),/database unavailable/);
  const result=await deliver({...job,token:"new",body:frozen},{...settings,origin:"https://changed.example.test"},queue,send);
  assert.equal(result.reason,"accepted");
  assert.equal(result.provider,id);
  assert.equal(accepted.size,1);
  assert.equal((await deliver({...job,body:frozen},{...settings,from:"other@example.test"},queue,send)).reason,"configuration");
});

test("an ambiguous transport error returns a redacted retry outcome",async()=>{
  const result=await deliver(job,settings,async(op,args)=>op==="prepare"?{status:"ready"}:args,async()=>{throw Error("sensitive");});
  assert.deepEqual(result,{id,token:"claim",reason:"timeout"});
});
