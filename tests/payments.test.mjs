import {test} from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {callback, receive} from "../src/server/payments/protocol.ts";

const sign = value => createHmac("sha256","synthetic").update(value).digest("hex");
const body = JSON.stringify({entity:"event",account_id:"merchant",event:"payment.captured",
  payload:{payment:{entity:{id:"pay_one",order_id:"order_one",amount:49900,currency:"INR",captured:true,status:"captured",email:"private"}}}});
const request = (raw=body, signature=sign(raw)) => new Request("http://localhost/",{
  method:"POST",headers:{"x-razorpay-event-id":"event1","x-razorpay-signature":signature},body:raw,
});

test("callback HMAC uses only the stored order mapping",()=>{
  const result={razorpay_order_id:"order_one",razorpay_payment_id:"pay_one",razorpay_signature:sign("order_one|pay_one")};
  assert.ok(callback(result,"order_one","synthetic"));
  assert.ok(!callback(result,"order_two","synthetic"));
  assert.ok(!callback({...result,razorpay_signature:"zz".repeat(32)},"order_one","synthetic"));
});

test("raw body verified before parsing, bounded and bound to merchant",async()=>{
  const never=()=>assert.fail("unverified write");
  assert.equal(await receive(request(body+" ",sign(body)),"synthetic","merchant",never),401);
  assert.equal(await receive(request("{","invalid"),"synthetic","merchant",never),401);
  assert.equal(await receive(request("{"),"synthetic","merchant",never),400);
  assert.equal(await receive(request(),"synthetic","other",never),400);
  assert.equal(await receive(request("a".repeat(262145)),"synthetic","merchant",never),413);
});

test("webhook minimizes facts and fails closed on database outage",async()=>{
  let stored;
  assert.equal(await receive(request(),"synthetic","merchant",async data=>{stored=data;}),204);
  assert.equal(stored.facts.amount,49900);
  assert.equal(stored.facts.payment,"pay_one");
  assert.ok(!JSON.stringify(stored).includes("private"));
  assert.equal(await receive(request(),"synthetic","merchant",async()=>{throw Error();}),503);
});
