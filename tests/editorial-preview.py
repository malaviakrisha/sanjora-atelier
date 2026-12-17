"""Exercise the explicitly enabled, local-only dummy editorial artwork."""
import argparse
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

p=argparse.ArgumentParser()
p.add_argument("enabled");p.add_argument("disabled");p.add_argument("--captures",type=Path);p.add_argument("--browser",default="/usr/bin/chromium")
args=p.parse_args()
for origin in (args.enabled,args.disabled):
    assert urlparse(origin).scheme=="http" and urlparse(origin).hostname=="127.0.0.1"
if args.captures:args.captures.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=args.browser)
    for w,h,js in [(320,568,True),(390,844,True),(1440,960,True),(390,844,False)]:
        page=b.new_page(viewport={"width":w,"height":h},has_touch=w<768,java_script_enabled=js,reduced_motion="reduce")
        page.route("**/*",lambda req:req.continue_() if urlparse(req.request.url).hostname=="127.0.0.1" else req.abort())
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        assert page.goto(args.enabled,wait_until="networkidle").ok
        hero=page.locator("[data-atelier-hero]")
        image=hero.get_by_role("img"); expect(image).to_have_attribute("src","/preview-art/brass-arc")
        assert image.evaluate("el=>el.decode().then(()=>el.naturalWidth>0)")
        expect(hero.get_by_text("AI-generated editorial study · preview only",exact=True)).to_be_visible()
        expect(hero.locator("a[href^='/shop/product/']")).to_have_count(0)
        expect(hero.get_by_role("link",name="Explore the catalogue")).to_have_attribute("href","/shop")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if args.captures and js and w in (390,1440):
            page.screenshot(path=str(args.captures/f"Home-{w}.jpg"),type="jpeg",quality=88,animations="disabled")
        region=page.get_by_role("region",name="Collections",exact=True)
        art=region.locator("img[src='/preview-art/rose-organza']")
        region.scroll_into_view_if_needed()
        assert art.evaluate("el=>el.decode().then(()=>el.naturalWidth>0)")
        expect(region.get_by_text("AI-generated editorial study · preview only",exact=True)).to_be_visible()
        expect(region.get_by_role("link",name="New arrivals")).to_have_attribute("href","/shop/collection/new-arrivals")
        if args.captures and js and w in (390,1440):
            region.screenshot(path=str(args.captures/f"Collections-{w}.jpg"),type="jpeg",quality=88,animations="disabled")
        page.goto(args.enabled+"/shop/product/test-ring",wait_until="networkidle")
        assert not page.locator("img[src*='/preview-art/']").count()
        expect(page.get_by_role("heading",name="Test ring",exact=True)).to_be_visible()
        assert not errors,errors
        page.close()
        print(f"PASS {w}x{h}, JS={js}: art decodes, labels, links, no overflow, product unchanged")
    page=b.new_page()
    for name in ["brass-arc","rose-organza"]:
        res=page.request.get(args.enabled+"/preview-art/"+name);assert res.status==200 and res.headers["content-type"]=="image/webp"
        assert "no-store" in res.headers["cache-control"]
        assert page.request.get(args.disabled+"/preview-art/"+name).status==404
    assert page.request.get(args.enabled+"/preview-art/not-found").status==404
    page.goto(args.disabled,wait_until="networkidle")
    expect(page.locator("[data-hero-photo]")).to_have_attribute("src","/shop/photo/test-ring")
    assert not page.locator("img[src*='/preview-art/']").count()
    print("PASS flag off: artwork 404, original product hero retained. Non-allowlisted art returns 404.")
    b.close()
