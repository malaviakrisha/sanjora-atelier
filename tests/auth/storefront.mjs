import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {resolve} from "node:path";

async function openPhoneMenu(page) {
  const trigger=page.getByRole("link",{name:"Open menu",exact:true});
  await trigger.click();
  const sheet=page.getByRole("dialog",{name:"Shop",exact:true});
  await sheet.waitFor();
  return {sheet,trigger};
}

async function openPhoneFilters(page) {
  await page.getByRole("button",{name:/^Filters(?: \d+)?$/}).press("Enter");
  const sheet=page.getByRole("dialog",{name:"Filters",exact:true});
  await sheet.waitFor();
  return sheet;
}

export async function checkEmptyStore(site,setOffline,setDiscoveryLatency){
  const {chromium}=createRequire(resolve(".tools/browser/package.json"))("playwright-core");
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try {
    const page=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,reducedMotion:'reduce'});
    page.setDefaultTimeout(10000);
    await page.goto(site+"/shop");
    await page.getByText(/No matching jewellery/).waitFor();
    const headerSearch=page.getByRole("search",{name:"Storefront search"});
    const openSearch=headerSearch.getByRole("button",{name:"Open search"});
    const searchInput=headerSearch.getByRole("searchbox",{name:"Search catalogue"});
    await openSearch.tap();
    await searchInput.fill("silver");
    await headerSearch.getByRole("button",{name:"Clear search"}).tap();
    assert.equal(await searchInput.inputValue(),"");
    assert(await searchInput.evaluate(element=>document.activeElement===element));
    await searchInput.press("Escape");
    assert(await openSearch.evaluate(element=>document.activeElement===element));
    await page.keyboard.press("Control+k");
    assert(await searchInput.evaluate(element=>document.activeElement===element));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await searchInput.fill("gold & silver");
    setDiscoveryLatency(1600);
    const loading=page.getByRole("region",{name:"Catalogue results"});
    await Promise.all([
      loading.waitFor(),
      headerSearch.getByRole("button",{name:"Submit search"}).tap(),
    ]);
    assert(await page.getByRole("status").getByText(/Loading jewellery/).isVisible());
    assert.equal(await loading.getAttribute("aria-busy"),"true");
    assert.equal(await loading.locator("ul li").first().locator("div > div").first().evaluate(element=>
      getComputedStyle(element,"::before").animationName),"none");
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.getByText(/No matching jewellery/).waitFor();
    await loading.waitFor({state:"detached"});
    await page.waitForURL(url=>url.pathname==="/shop"&&url.searchParams.get("q")==="gold & silver");
    setDiscoveryLatency(0);
    const filters=await openPhoneFilters(page);
    assert.equal(await filters.getByRole("searchbox",{name:"Search jewellery"}).inputValue(),"gold & silver");
    await page.keyboard.press("Escape");
    await filters.waitFor({state:"hidden"});
    assert.equal((await page.request.get(site+"/shop/category/rings")).status(),404);
    console.log("Search skeleton, reduced motion and hidden category status passed");
    console.log("Expandable search touch, shortcut, clear, Escape and submission passed");
    const mobile=await openPhoneMenu(page);
    assert(await mobile.sheet.getByRole("link",{name:"Shop all jewellery",exact:true}).isVisible());
    await page.keyboard.press("Escape");
    await mobile.sheet.waitFor({state:"hidden"});
    await page.waitForFunction(()=>document.activeElement.getAttribute("aria-label")==="Open menu");
    // The desktop flyouts remain an independent keyboard interaction.
    await page.setViewportSize({width:1366,height:900});
    const nav=page.getByRole("navigation",{name:"Main"});
    const shop=nav.getByRole("button",{name:"Shop"});
    const help=nav.getByRole("button",{name:"Help"});
    await shop.press("ArrowDown");
    await page.waitForFunction(()=>document.activeElement.textContent==="Shop all jewellery");
    await page.keyboard.press("Escape");
    assert(await shop.evaluate(el=>document.activeElement===el));
    await shop.tap();
    await help.tap();
    assert.equal(await shop.getAttribute("aria-expanded"),"false");
    assert.equal(await help.getAttribute("aria-expanded"),"true");
    const panel=page.locator('[data-state=open][aria-labelledby]');
    assert.equal(await panel.getAttribute("id"),await help.getAttribute("aria-controls"));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.touchscreen.tap(10,10);
    assert.equal(await help.getAttribute("aria-expanded"),"false");
    await help.tap();
    await nav.getByRole("link",{name:"Privacy",exact:true}).tap();
    await page.waitForURL("**/shop/info/privacy");
    console.log("Navigation keyboard, focus, touch, reduced motion and dismissal passed");
    await page.goto(site+"/shop?sort=bad");
    await page.getByText("Check your filters").waitFor();
    await page.goto(site+"/shop/info/privacy");
    await page.getByText(/Approved information is pending/).waitFor();
    await page.getByText(/Razorpay processes card and UPI details/).waitFor();
    await page.goto(site+"/shop/info/shipping");
    await page.getByText(/free at ₹500 or more/).waitFor();
    await page.goto(site+"/shop/info/returns");
    await page.getByText(/within 5 days of delivery/).waitFor();
    await page.getByText(/₹100 deduction/).waitFor();
    await page.getByText(/No return fee applies/).waitFor();
    await page.goto(site+"/shop/info/contact");
    await page.getByText("+12025550143",{exact:true}).waitFor();
    assert.equal(await page.locator('a[href*="wa.me"],a[href*="whatsapp"],script[src*="whatsapp"]').count(),0);
    console.log("Plain-text business contact passed");
    setOffline(true);
    await page.goto(site+"/shop");
    await page.getByText("The catalogue could not be loaded.").waitFor();
    setOffline(false);
    await page.getByRole("button",{name:"Try again"}).click();
    await page.getByText(/No matching jewellery/).waitFor();
    console.log("Empty catalogue, invalid filters, draft policy, outage and retry passed");
  } finally {setOffline(false); setDiscoveryLatency(0); await browser.close();}
}

export async function checkPagination(browser,site,client,setDiscoveryLatency){
  // Seed public projections in the disposable database. Image bytes are unnecessary for paging.
  await client.query(`
    insert into app_private.products(slug,name,description,material,price_paise,published)
    select 'paging-sample-'||n,'Paging sample '||n,'Synthetic pagination listing','Test',10000+n,true
    from generate_series(1,75) n;
    insert into app_private.product_groups(product_id,category_id)
    select p.id,c.id from app_private.products p cross join app_private.categories c
    where p.slug like 'paging-sample-%' and c.slug in ('rings','daily-wear');
    insert into app_private.product_images(product_id,object_path,alt,position)
    select id,'products/'||id||'/'||gen_random_uuid()||'.webp','Sample swatch',0
    from app_private.products where slug like 'paging-sample-%';
    update app_private.inventory set on_hand=1 where product_id in (
      select id from app_private.products where slug like 'paging-sample-%'
    );
  `);

  const guest=await browser.newPage({viewport:{width:320,height:760},hasTouch:true});
  try {
    const filters="q=Paging+sample&collection=daily-wear&min=100&max=101&stock=1&sort=high";
    await guest.goto(site+"/shop/category/rings?"+filters);
    const pagination=guest.getByRole("navigation",{name:"Catalogue pages"});
    const active=pagination.locator('[aria-current="page"]');
    const previous=pagination.getByRole("link",{name:"Go to previous page"});
    const next=pagination.getByRole("link",{name:"Go to next page"});
    assert.equal(await active.textContent(),"1");
    assert.equal(await previous.count(),0);
    assert(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

    await next.press("Enter");
    await guest.waitForURL(url=>url.searchParams.get("page")==="2");
    assert.equal(await active.textContent(),"2");
    const actual=new URL(guest.url());
    assert.equal(actual.pathname,"/shop/category/rings");
    actual.searchParams.delete("page");
    assert.deepEqual([...actual.searchParams],[...new URLSearchParams(filters)]);
    assert.equal(await guest.getByRole("heading",{name:"Paging sample 63",exact:true}).count(),1);

    await pagination.getByRole("link",{name:"Page 7",exact:true}).tap();
    await guest.waitForURL(url=>url.searchParams.get("page")==="7");
    assert.equal(await active.textContent(),"7");
    assert.equal(await next.count(),0);
    assert.equal(await pagination.getByText("Skipped page numbers").count(),1);
    assert(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await previous.press("Enter");
    await guest.waitForURL(url=>url.searchParams.get("page")==="6");

    await guest.goto(site+"/shop/collection/daily-wear?q=Paging+sample&category=rings&page=1000");
    await guest.getByText("This page is empty.").waitFor();
    assert.equal(await active.count(),0);
    await previous.press("Enter");
    await guest.waitForURL(url=>url.pathname==="/shop/collection/daily-wear"&&url.searchParams.get("page")==="7");

    await guest.goto(site+"/shop?q=Paging+sample&sort=high");
    await guest.getByRole("heading",{name:"Paging sample 75",exact:true}).waitFor();
    // Wait for the storefront controls to hydrate before testing client navigation.
    const mobile=await openPhoneMenu(guest);
    await mobile.sheet.getByRole("link",{name:"Shop all jewellery",exact:true}).waitFor();
    await guest.keyboard.press("Escape");
    await mobile.sheet.waitFor({state:"hidden"});
    setDiscoveryLatency(1600);
    const loading=guest.getByRole("region",{name:"Catalogue results"});
    await Promise.all([loading.waitFor(),next.press("Enter")]);
    assert.equal(await loading.getAttribute("aria-busy"),"true");
    await guest.getByRole("heading",{name:"Paging sample 63",exact:true}).waitFor();
    await loading.waitFor({state:"detached"});
    setDiscoveryLatency(0);
    console.log("Catalogue page change skeleton passed");

    await guest.goto(site+"/shop?q=Paging+sample+75");
    await guest.getByRole("heading",{name:"Paging sample 75",exact:true}).waitFor();
    assert.equal(await pagination.count(),0);
    console.log("Pagination links, keyboard, mobile, filter preservation and stale page recovery passed");
  } finally {
    setDiscoveryLatency(0);
    await guest.context().close();
  }
}

export async function hidden(site){
  for(const path of ["/","/shop","/sitemap.xml","/shop/product/test-ring"]){
    const result=await fetch(site+path);
    const body=await result.text();
    assert.doesNotMatch(body,/Test ring|Synthetic test swatch|Synthetic silver/);
    if(path==="/sitemap.xml") assert(!body.includes("test-ring"));
    if(path.includes("/product/")) assert(body.includes("This page is unavailable"));
  }
  assert.equal((await fetch(site+"/shop/photo/test-ring")).status,404);
}

export async function journey(owner,site){
  const guest=await owner.context().browser().newPage({viewport:{width:320,height:760},hasTouch:true,reducedMotion:"reduce"});
  guest.setDefaultTimeout(12000);
  const fits=async()=>assert(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Overflow at "+guest.url());
  const breadcrumb=guest.getByRole("navigation",{name:"Breadcrumb"});
  async function checkBreadcrumb(current) {
    await breadcrumb.locator('[aria-current="page"]').getByText(current,{exact:true}).waitFor();
    assert.equal(await breadcrumb.getByRole("link").count(),2);
    assert.equal(await breadcrumb.getByRole("link",{name:"Home"}).getAttribute("href"),"/");
    assert.equal(await breadcrumb.getByRole("link",{name:"All jewellery"}).getAttribute("href"),"/shop");
  }
  await guest.goto(site+"/shop/collection/daily-wear");
  await checkBreadcrumb("Daily Wear");
  await breadcrumb.getByRole("link",{name:"Home"}).press("Enter");
  await guest.waitForURL(site+"/");
  await guest.getByRole("heading",{name:"Everyday jewellery"}).waitFor();
  await fits();
  const mobile=await openPhoneMenu(guest);
  await mobile.sheet.getByRole("link",{name:"Rings",exact:true}).click();
  await guest.waitForURL("**/shop/category/rings");
  await checkBreadcrumb("Rings");
  await fits();
  const filterSheet=await openPhoneFilters(guest);
  const filterSearch=filterSheet.getByRole("searchbox",{name:"Search jewellery"});
  await filterSearch.fill("silver");
  await filterSearch.press("Tab");
  const lowerPrice=filterSheet.getByRole("slider",{name:"Minimum price",exact:true});
  assert(await lowerPrice.evaluate(control=>control===document.activeElement));
  const upperPrice=guest.getByRole("slider",{name:"Maximum price",exact:true});
  const minPrice=filterSheet.getByLabel("Min ₹");
  const maxPrice=filterSheet.getByLabel("Max ₹");
  await lowerPrice.press("ArrowRight");
  assert.equal(await minPrice.inputValue(),"1");
  await lowerPrice.press("Home");
  await upperPrice.press("ArrowLeft");
  assert.equal(await maxPrice.inputValue(),"698");
  await maxPrice.fill("698.99");
  assert.equal(await upperPrice.getAttribute("aria-valuenow"),"69899");
  await upperPrice.press("End");
  assert.equal(await maxPrice.inputValue(),"699");
  const priceTrack=lowerPrice.locator("..");
  const trackBounds=await priceTrack.boundingBox();
  assert(trackBounds);
  await priceTrack.tap({position:{x:trackBounds.width/4,y:trackBounds.height/2}});
  assert(Number(await minPrice.inputValue())>0);
  assert.equal(await maxPrice.inputValue(),"699");
  await lowerPrice.press("Home");
  assert.equal(await minPrice.inputValue(),"0");
  await priceTrack.scrollIntoViewIfNeeded();
  const mouseTrack=await priceTrack.boundingBox();
  assert(mouseTrack);
  const y=mouseTrack.y+mouseTrack.height/2;
  await guest.mouse.move(mouseTrack.x+1,y);
  await guest.mouse.down();
  await guest.mouse.move(mouseTrack.x+mouseTrack.width/3,y,{steps:8});
  await guest.mouse.up();
  assert(Number(await minPrice.inputValue())>100);
  assert.equal(await maxPrice.inputValue(),"699");
  await lowerPrice.press("Home");
  console.log("Price slider drag, keyboard, touch and exact paise synchronization passed");
  const inStock=guest.getByRole("checkbox",{name:"In stock only"});
  await inStock.press("Space");
  assert(await inStock.isChecked());
  assert.equal(await inStock.evaluate(input=>getComputedStyle(input.nextElementSibling).outlineStyle),"solid");
  assert.equal(await inStock.evaluate(input=>getComputedStyle(input.nextElementSibling).color),"rgb(255, 255, 255)");
  await filterSheet.getByText("In stock only",{exact:true}).tap();
  assert(!(await inStock.isChecked()));
  await filterSheet.getByText("In stock only",{exact:true}).tap();
  assert(await inStock.isChecked());
  await guest.getByRole("button",{name:"Apply filters"}).press("Enter");
  await guest.waitForURL("**/shop/category/rings?q=silver**");
  assert.equal(new URL(guest.url()).searchParams.get("stock"),"1");
  const after=await openPhoneFilters(guest);
  assert(await inStock.isChecked());
  await guest.keyboard.press("Escape");
  await after.waitFor({state:"hidden"});
  console.log("Stock checkbox keyboard, focus, touch and submitted state passed");
  const link=guest.getByRole("link",{name:/Test ring/});
  await link.press("Enter");
  await guest.waitForURL("**/shop/product/test-ring");
  await checkBreadcrumb("Test ring");
  await guest.getByText("Only 5 left").waitFor();
  await guest.waitForFunction(()=>document.querySelector("img")?.naturalWidth===200);
  await fits();
  const zoomToggle=guest.getByRole("button",{name:"Zoom",exact:true});
  const loupe=guest.locator("div[inert][aria-hidden]");
  await zoomToggle.press("Enter");
  await loupe.waitFor();
  assert.equal(await loupe.locator("img").count(),1);
  assert.equal(await guest.getByRole("img",{name:"Synthetic test swatch"}).count(),1);
  const centre=await loupe.evaluate(element=>element.style.clipPath);
  assert.match(centre,/inset/);
  await zoomToggle.press("ArrowRight");
  const clipChanges=before=>guest.waitForFunction(previous=>{
    const lens=document.querySelector("div[inert][aria-hidden]");
    return lens instanceof HTMLElement&&lens.style.clipPath!==previous;
  },before);
  await clipChanges(centre);
  const moved=await loupe.evaluate(element=>element.style.clipPath);
  await guest.getByRole("img",{name:"Synthetic test swatch"}).tap({position:{x:50,y:125}});
  await clipChanges(moved);
  await zoomToggle.press("Escape");
  await loupe.waitFor({state:"detached"});
  assert(await zoomToggle.evaluate(element=>document.activeElement===element));
  assert.match(await guest.title(),/Test ring/);
  console.log("Lens keyboard, touch, duplicate image semantics and Escape passed");
  assert.match(await (await fetch(site+"/sitemap.xml")).text(),/shop\/product\/test-ring/);
  await guest.setViewportSize({width:1366,height:900});
  const headerSearch=guest.getByRole("search",{name:"Storefront search"});
  await headerSearch.getByRole("button",{name:"Open search"}).press("Enter");
  const searchInput=headerSearch.getByRole("searchbox",{name:"Search catalogue"});
  await searchInput.fill("silver");
  await searchInput.press("Enter");
  await guest.waitForURL("**/shop?q=silver");
  await guest.getByRole("link",{name:/Test ring/}).waitFor();
  await guest.goto(site+"/");
  assert.equal(await guest.getByRole("navigation",{name:"Design preview"}).count(),0);
  await guest.getByRole("link",{name:/Test ring/}).first().click();
  await guest.waitForURL("**/shop/product/test-ring");
  // The clicked listing can leave the pointer inside the new image. Exercise an actual pointer entry.
  await guest.getByRole("heading",{name:"Test ring"}).hover();
  await guest.getByRole("img",{name:"Synthetic test swatch"}).hover();
  await loupe.waitFor();
  await guest.getByRole("heading",{name:"Test ring"}).hover();
  await loupe.waitFor({state:"detached"});
  await fits();
  console.log("Anonymous category, keyboard filters, image, metadata, sitemap and the selected direction passed");
  return guest;
}
