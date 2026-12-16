import assert from "node:assert/strict";
import sharp from "sharp";
import {hidden,journey} from "./storefront.mjs";

// Test-only Storage HTTP substitute. Share metadata with PostgreSQL checks.
export function storage(client,key){
  const files=new Map();
  return async (req,res)=>{
    if(req.method==="GET"&&req.url.startsWith("/storage/v1/object/public/atelier-public/")){
      const bytes=files.get(req.url.slice("/storage/v1/object/public/".length));
      return bytes?res.writeHead(200,{"Content-Type":"image/webp"}).end(bytes):res.writeHead(404).end();
    }
    const match=/^\/storage\/v1\/object\/(?:authenticated\/)?(atelier-stage|atelier-public)\/(products\/[a-f0-9-]+\/[a-f0-9-]+\.webp)/.exec(req.url);
    if(!match || req.headers.authorization!=="Bearer "+key) return res.writeHead(403).end();
    const [,bucket,path]=match;
    const id=bucket+"/"+path;
    if(req.method==="GET" && files.has(id))
      return res.writeHead(200,{"Content-Type":"image/webp"}).end(files.get(id));
    if(req.method!=="POST" || files.has(id)) return res.writeHead(409).end("{}");
    const request=new Request("http://localhost",{method:"POST",headers:req.headers,body:req,duplex:"half"});
    const data=request.headers.get("content-type").includes("multipart")?
      await (await request.formData()).get("").arrayBuffer():await request.arrayBuffer();
    const bytes=Buffer.from(data);
    assert.equal((await sharp(bytes).metadata()).format,"webp");
    await client.query("insert into storage.objects values($1,$2)",[bucket,path]);
    files.set(id,bytes);
    res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify({Key:id,Id:crypto.randomUUID()}));
  };
}

export async function exerciseCatalogue(page,site,client){
  async function submit(label,expected="saved"){
    const button=page.getByRole("button",{name:label,exact:true});
    const response=page.waitForResponse(r=>r.request().method()==="POST"&&r.url().includes("/admin/"));
    await button.click();
    await response;
    await page.waitForURL(url=>url.searchParams.get("notice")?.startsWith(expected));
    await page.waitForLoadState();
  }
  await page.goto(site+"/admin/categories");
  for (const slug of [/^rings/, /^daily-wear/]) {
    await page.goto(site+"/admin/categories");
    const group=page.locator("form").filter({hasText:slug});
    await group.getByRole("checkbox").check();
    await group.getByRole("button").click();
    await page.waitForURL("**/categories?notice=saved");
  }
  await page.setViewportSize({width:390,height:844});
  await page.goto(site+"/admin/products");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  for(const [name,value] of Object.entries({name:"Test ring",slug:"test-ring",material:"Synthetic silver",
    price:"69900",opening:"5",description:"Sample",size_spec:"6",tags:"party, office"}))
    await page.locator("[name="+name+"]").fill(value);
  await page.getByRole("checkbox",{name:/^Rings/}).check();
  await page.getByRole("checkbox",{name:/^Daily Wear/}).check();
  await submit("Save draft");
  await page.getByText("5 on hand · 0 reserved · 5 available").waitFor();
  const upload=async(buffer)=>{
    await page.locator("[name=file]").setInputFiles({name:"sample.png",mimeType:"image/png",buffer});
    await page.locator("[name=caption]").fill("Synthetic test swatch");
  };
  await upload(Buffer.from("<html>"));
  await submit("Stage image and make private","stage-");
  await upload(await sharp({create:{width:200,height:100,channels:3,background:"green"}}).png().toBuffer());
  await submit("Stage image and make private");
  await page.getByAltText("Synthetic test swatch").scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector("img")?.naturalWidth===200);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  await page.setViewportSize({width:1280,height:800});
  await hidden(site);
  await page.locator("[name=approved]").check();
  await submit("Publish test listing");
  await page.getByText("Archive listing").waitFor();
  assert.equal((await client.query("select * from api.listings(null)")).rowCount,1);
  const guest=await journey(page,site);
  if(process.argv.includes("--inspect-store")) {
    await guest.goto(site);
    await guest.pause();
    await guest.goto(site+"/shop/product/test-ring");
  }
  await page.locator("[name=units]").fill("-1");
  await page.locator("[name=reason]").selectOption("damage");
  await submit("Adjust stock");
  await page.getByText("4 on hand · 0 reserved · 4 available").waitFor();
  await page.locator("p").filter({hasText:/^damage/}).waitFor();
  await guest.bringToFront();
  await guest.getByText("Only 4 left").waitFor({timeout:59000});
  await submit("Archive listing");
  await page.getByText("Publish test listing").waitFor();
  assert.equal((await client.query("select * from api.listings(null)")).rowCount,0);
  await hidden(site);
  await guest.reload();
  await guest.getByText("This page is unavailable").waitFor();
  await guest.context().close();
  console.log("Stock refresh, draft privacy and archive removal passed");
  await page.locator("[name=size_spec]").fill("Adjustable");
  await submit("Save draft");
  await page.getByText(/Adjustable · 4 on hand/).waitFor();
  console.log("Groups, draft, rejected image, private preview, publish, adjustment, archive and update passed");
}
