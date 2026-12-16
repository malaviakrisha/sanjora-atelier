import {test} from "node:test";
import assert from "node:assert/strict";
import {filters} from "../src/lib/validation/discovery.ts";

test("storefront filters convert INR to integer paise and retain literal queries",()=>{
  const result=filters({q:"  50% & silver ",min:"0.29",max:"998.9",page:"1000",stock:"1",category:"rings"});
  assert.equal(result.args.minimum,29);
  assert.equal(result.args.maximum,99890);
  assert.equal(result.args.term,"50% & silver");
  assert.equal(result.args.available_only,true);
  assert.equal(result.args.page_number,1000);
});
test("reject ambiguous, oversized or unsupported queries",()=>{
  for(const query of [{q:"x".repeat(81)},{q:["a","b"]},{q:"a\nb"},{page:"0"},{page:"1001"},
    {sort:"random"},{max:"1.001"},{min:"-1"},{min:"10",max:"9"},{collection:"../"},
    {category:" " + "x".repeat(513)},{published:"false"},{max:"99999999999999"}])
    assert.equal(filters(query),null);
});
