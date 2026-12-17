import assert from "node:assert/strict";
import {test} from "node:test";
import {productStructuredData,serializeStructuredData,storefrontUrl} from "../src/lib/storefront-seo.ts";

const origin="http://127.0.0.1:3000";
const sample={slug:"sample-ring",name:"Test ring",description:"Demo </script><img src=x>",price:49999,available:2};

test("canonical paths cannot be derived from arbitrary hosts, queries or malformed slugs",()=>{
  assert.equal(storefrontUrl("/",origin),origin+"/");
  assert.equal(storefrontUrl("/shop/category/sample-rings",origin),origin+"/shop/category/sample-rings");
  for(const path of ["//another.test","/shop/../cart","/shop?q=silver","/shop#main","/shop/%2e","/admin"])
    assert.equal(storefrontUrl(path,origin),undefined);
  for(const base of ["test","javascript:alert(1)",origin+"/redirect",origin+"/","http://name@localhost:3000"])
    assert.equal(storefrontUrl("/shop",base),undefined);
});

test("structured data uses the listing price in exact paise and its availability",()=>{
  const result=productStructuredData(sample,origin);
  assert.equal(result.url,origin+"/shop/product/sample-ring");
  assert.equal(result.image,origin+"/shop/photo/sample-ring");
  assert.equal(result.offers.price,"499.99");
  assert.equal(result.offers.priceCurrency,"INR");
  assert.equal(result.offers.availability,"https://schema.org/InStock");
  assert.equal(productStructuredData({...sample,available:0,price:50000},origin).offers.availability,"https://schema.org/OutOfStock");
  assert.equal(productStructuredData({...sample,available:0,price:50000},origin).offers.price,"500.00");
  for(const patch of [{slug:"../bad"},{price:2.5},{price:0},{available:-1}])
    assert.equal(productStructuredData({...sample,...patch},origin),undefined);
});

test("merchant text cannot end the JSON-LD script",()=>{
  const structured=productStructuredData(sample,origin);
  const serialized=serializeStructuredData(structured);
  assert.equal(serialized.includes("<"),false);
  assert.deepEqual(JSON.parse(serialized),structured);
});
