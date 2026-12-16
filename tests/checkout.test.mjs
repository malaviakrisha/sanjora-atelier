import {test} from "node:test";
import assert from "node:assert/strict";
import {basket,hold,quote} from "../src/lib/validation/checkout.ts";

const id="20000000-0000-4000-8000-000000000001";
test("basket transport accepts only bounded whole quantities of unique listings",()=>{
  assert.deepEqual(basket([{id,quantity:2}]),[{id,quantity:2}]);
  for(const bad of [[],{},[{id,quantity:0}],[{id,quantity:1.5}],[{id,quantity:"1"}],[{id,quantity:10001}],
    [{id,quantity:1},{id,quantity:2}],[{id:"ABCDEF00-0000-4000-8000-000000000001",quantity:1}],Array(51).fill({id,quantity:1})])
    assert.equal(basket(bad),null,JSON.stringify(bad).slice(0,60));
  // Injected fields such as coupons or prices are dropped, never forwarded.
  assert.deepEqual(basket([{id,quantity:1,coupon:"SAVE",price:1}]),[{id,quantity:1}]);
});
test("quotes and holds narrow database replies before display",()=>{
  const tax={tax:146,cgst:73,sgst:73,igst:0};
  const reply={lines:[{id,slug:"below",name:"Below",unit:49999,quantity:1,gross:49999,taxable:48543,rate:300,
    tax:1456,cgst:728,sgst:728,igst:0}],merchandise:49999,shipping:5000,delivery:{gross:5000,...tax},tax:1602,
    rounding:1,total:55000,supply:"intra",token:"a".repeat(64),issues:[]};
  assert.equal(quote(reply)?.total,55000);
  assert.equal(quote({...reply,total:-1}),null);
  assert.equal(quote({...reply,rounding:0.5}),null);
  assert.equal(quote({...reply,supply:"other"}),null);
  assert.deepEqual(hold({order:id,state:"awaiting_payment",hold:"held",total:55000,expiresAt:"2026-12-16T10:15:00Z",extra:1}),
    {order:id,state:"awaiting_payment",hold:"held",total:55000,expiresAt:"2026-12-16T10:15:00Z"});
  assert.equal(hold({order:"x",state:"expired",hold:null,total:1,expiresAt:null}),null);
});
