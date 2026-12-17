import {checkPagination} from "./storefront.mjs";
import { exerciseCatalogue } from "./catalogue.mjs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { createHmac, randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";

function totp(secret) {
  const bits = [...secret].map(x=>"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(x).toString(2).padStart(5,"0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g).map(x=>parseInt(x,2)));
  const time=Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const hash=createHmac("sha1",key).update(time).digest();
  return String((hash.readUInt32BE(hash[19]&15)&0x7fffffff)%1000000).padStart(6,"0");
}

export async function exercise({site,inbox,client,setDiscoveryLatency}) {
  const {chromium}=createRequire(resolve(".tools/browser/package.json"))("playwright-core");
  const inspectOwner=process.argv.includes("--inspect-owner");
  const browser=await chromium.launch({channel:"chrome",headless:!inspectOwner&&!process.argv.includes("--inspect-store")});
  const password=randomBytes(24).toString("hex");
  const nextPassword=randomBytes(24).toString("hex");
  async function message(email,kind) {
    for(let i=0;i<60;i++){
      const mail=await (await fetch(inbox+"/api/v1/messages")).json();
      const item=mail.messages.find(m=>m.To[0].Address===email && m.Subject.toLowerCase().includes(kind));
      if(item) {
        const msg=await (await fetch(inbox+"/api/v1/message/"+item.ID)).json();
        const match=msg.HTML.match(/<strong>(\d{8})<\/strong>/);
        if(!match) throw Error("Expected controlled OTP template");
        return match[1];
      }
      await delay(150);
    }
    throw Error("No "+kind+" email");
  }
  async function fill(page,values,button) {
    for(const [key,value] of Object.entries(values)) await page.locator('input[name="'+key+'"]:visible').first().fill(value);
    await page.getByRole("button",{name:button,exact:true}).first().click();
  }
  async function customer(email,name) {
    const context=await browser.newContext();
    const page=await context.newPage();
    page.setDefaultTimeout(10000);
    await page.goto(site+"/auth/register");
    await fill(page,{email,password},"Create account");
    await page.waitForURL("**/auth/confirm?status=sent");
    const code=await message(email,"confirm");
    await page.goto(site+"/account");
    await page.waitForURL("**/auth/signin");
    await page.goto(site+"/auth/confirm");
    await fill(page,{email,code},"Confirm email");
    await page.waitForURL("**/account");
    assert((await page.context().cookies()).some(c=>c.name.startsWith("atelier") && c.httpOnly && c.sameSite==="Lax"));
    await fill(page,{name},"Save profile");
    await page.waitForURL("**/account?status=saved");
    await page.reload();
    assert.equal(await page.locator("input[name=name]").inputValue(),name);
    await page.goto(site+"/admin");
    assert(!await page.getByText("Owner access verified").count());
    await page.goto(site+"/admin/orders");
    assert.equal(await page.getByRole("button",{name:"Pause checkout"}).count(),0);
    await page.goto(site+"/admin/mail");
    assert.equal(await page.getByRole("heading",{name:"Email delivery"}).count(),0);
    const history=await page.goto(site+"/account/orders");
    assert.match(history.headers()["cache-control"],/no-store/);
    await page.getByText("No orders yet.").waitFor();
    await page.locator("summary").press("Enter");
    await page.getByRole("button",{name:"Request account deletion"}).waitFor();
    await page.goto(site+"/account");
    console.log(name,"confirmed, profile saved and owner access denied");
    return page;
  }
  try {
    const email="testa@example.test";
    const a=await customer(email,"Alice");
    const b=await customer("testb@example.test","Bob");
    // Mark only the cached expiry as due. Auth still verifies and rotates real tokens.
    const jar = a.context();
    const cookie = (await jar.cookies()).find(c=>c.name==="atelier");
    if (!cookie || !cookie.value.startsWith("base64-")) throw Error("Unexpected SSR cookie encoding");
    const session = JSON.parse(Buffer.from(cookie.value.slice(7),"base64url"));
    session.expires_at = Math.floor(Date.now()/1000)-1;
    const due = "base64-"+Buffer.from(JSON.stringify(session)).toString("base64url");
    await jar.addCookies([{...cookie,value:due}]);
    const secondTab = await jar.newPage();
    await Promise.all([a.reload(),secondTab.goto(site+"/account")]);
    assert.equal(await secondTab.locator("input[name=name]").inputValue(),"Alice");
    await secondTab.close();
    const refreshed = (await jar.cookies()).find(c=>c.name==="atelier");
    if (!refreshed || refreshed.value===due) throw Error("Server refresh missing");
    console.log("Concurrent tabs and server refresh passed");
    assert.equal(await a.locator("input[name=name]").inputValue(),"Alice");
    await fill(a,{},"Sign out everywhere");
    await a.waitForURL("**/auth/signin");
    await a.goto(site+"/auth/recover");
    await fill(a,{email},"Send reset code");
    await a.waitForURL("**/auth/reset?status=sent");
    const expired=await message(email,"reset");
    await client.query("update auth.users set recovery_sent_at=now()-interval '20 minutes' where email=$1",[email]);
    await fill(a,{email,code:expired,password:nextPassword},"Reset password");
    await a.waitForURL("**/auth/reset?status=error");
    await a.goto(site+"/auth/recover");
    await fill(a,{email},"Send reset code");
    await a.waitForURL("**/auth/reset?status=sent");
    await delay(500);
    const code=await message(email,"reset");
    await fill(a,{email,code,password:nextPassword},"Reset password");
    await a.waitForURL("**/auth/signin?status=changed");
    await a.goto(site+"/auth/reset");
    await fill(a,{email,code,password},"Reset password");
    await a.waitForURL("**/auth/reset?status=error");
    await a.goto(site+"/auth/signin");
    await fill(a,{email,password:nextPassword},"Sign in");
    await a.waitForURL("**/account");
    console.log("Recovery, replay denial and fresh sign-in passed");
    const owner=(await client.query("select id from auth.users where email='testb@example.test'")).rows[0].id;
    async function enroll() {
      await fill(b,{},"Add authenticator");
      const secret=await b.locator("code").textContent();
      const form=b.locator("form").filter({hasText:"New authenticator"});
      await form.locator("input[name=code]").fill(totp(secret));
      await form.getByRole("button").click();
      await b.getByText("Authenticator verified.").waitFor();
      await b.goto(site+"/account");
      return secret;
    }
    // Operator-only rehearsal in a fresh fixture. Simulated approvals never grant real authority.
    async function custody(action, witnesses) {
      if (witnesses.length!==2 || new Set(witnesses).size!==2) throw Error("Two observers required");
      await client.query("begin");
      try {
        if (action==="activate") {
          const {rows}=await client.query("select id from auth.mfa_factors where user_id=$1 and status='verified' and factor_type='totp'",[owner]);
          assert.equal(rows.length,2);
          await client.query("insert into app_private.admin_members(user_id) values ($1)",[owner]);
        } else {
          await client.query("delete from app_private.admin_members where user_id=$1",[owner]);
        }
        await client.query("insert into app_private.admin_audit(actor_kind,operation,target_type,target_ref,request_id,change_summary) values ('operator',$1,'owner','synthetic',gen_random_uuid(),$2)",[action,{witnesses}]);
        await client.query("commit");
      } catch(error) {
        await client.query("rollback");
        throw error;
      }
    }
    const witnesses=["fixture-observer-a","fixture-observer-b"];
    const access=async expected=>{
      const response=await b.goto(site+"/admin");
      assert.match(response.headers()["cache-control"],/no-store/);
      assert.equal(await b.getByText("Owner access verified").count(),expected?1:0);
    };
    await assert.rejects(custody("activate",["one"]),/Two observers/);
    await enroll();
    const backup=await enroll();
    await custody("activate",witnesses);
    await access(true);
    await b.goto(site+"/admin/orders");
    await b.getByRole("button",{name:"Pause checkout"}).click();
    await b.getByRole("button",{name:"Resume checkout"}).click();
    await b.getByRole("button",{name:"Pause checkout"}).waitFor();
    assert.equal((await client.query("select count(*)::int n from app_private.admin_audit where operation in ('pause','resume')")).rows[0].n,2);
    console.log("Private order history, customer denial and fresh MFA checkout pause passed");
    await access(true);
    await exerciseCatalogue(b,site,client);
    // Reuse the archived synthetic listing. No provider call or real customer data.
    const parcel="98760000-0000-4000-8000-000000000001";
    await client.query(`insert into app_private.orders(id,user_id,input_hash,receipt,merchandise_paise,shipping_paise,
      included_tax_paise,rounding_paise,total_paise,contact_email,billing_snapshot,shipping_snapshot,
      policy_version,serviceability_revision,pricing_snapshot,gateway_state,provider_order_id)
      select $1,id,'sample',$1::uuid::text,50000,0,0,0,50000,email,addr,addr,'sample','sample','{}','linked','order_sample'
      from auth.users cross join (values
        ('{"recipient":"Fixture","country":"IN","phone":"+919999999999","line1":"Synthetic","city":"Test","state_code":"MH","pin":"400001"}'::jsonb)) a(addr)
      where email=$2`,[parcel,email]);
    await client.query(`insert into app_private.order_items(order_id,product_id,name_snapshot,spec_snapshot,hsn_snapshot,unit_paise,quantity,tax_snapshot)
      select $1,id,'Archived ring','{}','7117',50000,1,'{}' from app_private.products where slug='test-ring'`,[parcel]);
    await client.query("insert into app_private.reservations(order_id,kind,attempt) values($1,'checkout',1)",[parcel]);
    await client.query("select api.payment_engine('capture',$1)",[{facts:{gateway:"order_sample",payment:"pay_sample",
      amount:50000,status:"captured",captured:true,currency:"INR"}}]);
    await a.goto(site+"/account/orders/"+parcel);
    await a.getByText(/Archived ring/).waitFor();
    await a.getByText("Cancel whole order",{exact:true}).first().waitFor();
    await b.goto(site+"/admin/orders/"+parcel);
    await fill(b,{},"Start processing");
    for (const label of ["Mark Ready to Ship","Start delivery","Mark delivered"]) {
      await b.locator("summary").filter({hasText:label}).press("Enter");
      await fill(b,{},label);
      await b.getByRole("button",{name:label}).waitFor({state:"detached"});
      await a.reload();
      assert.equal(await a.getByText("Cancel whole order",{exact:true}).count(),0);
    }
    await a.getByText("Shipment · delivered",{exact:true}).waitFor();
    await a.getByRole("listitem").filter({hasText:/shipment · delivered/i}).waitFor();
    console.log("Archived item, Ready to Ship cutoff and direct owner delivery passed");
    const mailResponse=await b.goto(site+"/admin/mail");
    assert.match(mailResponse.headers()["cache-control"],/no-store/);
    await b.getByText("shipping · pending").waitFor();
    await b.getByText("delivery · pending").waitFor();
    await b.getByText("invoice · pending").waitFor();
    assert.equal(await b.getByText(email,{exact:false}).count(),0);
    console.log("Owner mail queue, delivery events and recipient privacy passed");
    if(inspectOwner) await b.pause();
    await b.goto(site+"/account");
    await fill(b,{},"Sign out everywhere");
    await b.waitForURL("**/auth/signin");
    const login=async()=>{
      await b.goto(site+"/auth/signin");
      await fill(b,{email:"testb@example.test",password},"Sign in");
      await b.waitForURL("**/account");
    };
    await login();
    await access(false);
    await b.goto(site+"/account");
    const backupId=(await client.query("select id from auth.mfa_factors where user_id=$1 order by created_at desc limit 1",[owner])).rows[0].id;
    const form=b.locator("form").filter({has:b.locator('input[value="'+backupId+'"]')});
    // A code just used for enrollment must not be reused for a new challenge.
    await delay(31000-Date.now()%30000);
    await form.locator("input[name=code]").fill(totp(backup));
    await form.getByRole("button").click();
    await b.getByText("Authenticator verified.").waitFor();
    await access(true);
    await client.query("delete from auth.mfa_factors where user_id=$1 and id<>$2",[owner,backupId]);
    await b.goto(site+"/account");
    await enroll();
    await access(true);
    await custody("suspend",witnesses);
    await access(false);
    await client.query("delete from auth.sessions where user_id=$1",[owner]);
    await client.query("delete from auth.mfa_factors where user_id=$1",[owner]);
    await access(false);
    await b.context().clearCookies();
    await login();
    await enroll();
    await enroll();
    await access(false);
    await custody("activate",witnesses);
    await access(true);
    await custody("suspend",witnesses);
    await access(false);
    console.log("Owner AAL1 denial, backup, replacement, suspension and two-device recovery passed");
    await checkPagination(browser,site,client,setDiscoveryLatency);
  } finally { await browser.close(); }
}
