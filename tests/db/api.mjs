import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createHmac, randomBytes } from "node:crypto";
import { delimiter, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

function sign(secret, sub, aal) {
  const encode = obj => Buffer.from(JSON.stringify(obj)).toString("base64url");
  const claims = { role: "authenticated", sub, aal, exp: Math.floor(Date.now()/1000) + 120 };
  const body = encode({ alg: "HS256", typ: "JWT" }) + "." + encode(claims);
  return body + "." + createHmac("sha256", secret).update(body).digest("base64url");
}

export async function checkApi(query, databasePort, port, pgBin) {
  const password = randomBytes(32).toString("hex");
  const secret = randomBytes(32).toString("hex");
  await query("create role api_test login noinherit password '" + password + "'");
  await query("grant anon, authenticated to api_test");
  const server = spawn(process.env.POSTGREST_TEST_BIN || resolve(".tools/db/postgrest/postgrest.exe"), [], {
    stdio: "ignore", windowsHide: true,
    env: {
      SystemRoot: process.env.SystemRoot, PATH: pgBin + delimiter + process.env.PATH,
      PGRST_DB_URI: "postgres://api_test:" + password + "@127.0.0.1:" + databasePort + "/postgres",
      PGRST_DB_SCHEMAS: "api", PGRST_DB_ANON_ROLE: "anon", PGRST_JWT_SECRET: secret,
      PGRST_SERVER_HOST: "127.0.0.1", PGRST_SERVER_PORT: String(port),
    },
  });
  const exited = once(server, "exit");
  const url = "http://127.0.0.1:" + port;
  try {
    for (let i=0; i<100; i++) {
      if (server.exitCode !== null) throw Error("Local PostgREST exited with " + server.exitCode);
      const res = await fetch(url).catch(() => null);
      if (res?.ok) break;
      await delay(100);
    }
    for (const id of [0, 1, 2, 3, 4]) {
      const sub = "00000000-0000-4000-8000-00000000000" + Math.min(id,3);
      const headers = id ? { Authorization: "Bearer " + sign(secret,sub,id===4?"aal2":"aal1") } : {};
      const root = await fetch(url,{headers});
      assert.equal(root.status,200);
      const spec = await root.json();
      const allowed = id ? ["adjust_stock","audit_recovery","cart_lookup","catalogue","checkout_status","delete_address","discover","listings","mail_review","media_slot","merge_cart","my_addresses","my_cart","my_profile","orders_action","owner_access","payment_reviews","product_state","public_slugs","quote_checkout","release_checkout","reserve_checkout","save_address","save_category","save_product","save_profile","update_cart"] : ["cart_lookup","discover","listings","public_slugs"];
      assert.deepEqual(Object.keys(spec.paths).filter(path => path !== "/").sort(), allowed.map(n => "/rpc/"+n));
      // Discovery does not grant execution rights. None of these tokens has a live session ID.
      if(id) {
        for(const [rpc,body] of [["catalogue",{}],["save_category",{group_id:sub,label:"Denied",visible:true}],["my_cart",{}],["my_addresses",{}]]) {
          const response=await fetch(url+"/rpc/"+rpc,{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify(body)});
          assert.equal(response.status,403);
        }
      }
      for (const table of ["profiles","orders","payments","tax_documents","products","inventory","product_images","admin_audit","addresses","cart_items","checkout_intents","tax_policies"]) {
        for (const method of ["GET","POST"]) {
          const profile = method==="GET" ? "Accept-Profile" : "Content-Profile";
          const request = {method,headers:{...headers,"Content-Type":"application/json"}};
          if (method==="POST") request.body = "{}";
          const hidden = await fetch(url+"/"+table, request);
          assert.equal(hidden.status,404);
          request.headers[profile] = "app_private";
          const blocked = await fetch(url+"/"+table, request);
          assert.equal(blocked.status,406);
        }
      }
    }
    console.log("PostgREST passed for anonymous, two buyers and owner at both assurance levels");
  } finally {
    if (server.exitCode === null) server.kill();
    await exited;
  }
}
