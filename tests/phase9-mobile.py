"""Opt-in Chromium check; start the fixture and the production build on loopback first."""
import argparse
import json
import os
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("origin", help="loopback production build (not a real deployment)")
parser.add_argument("fixture", help="loopback fake catalogue RPC")
args = parser.parse_args()
for address in (args.origin, args.fixture):
    assert urlparse(address).hostname in ("127.0.0.1", "localhost") and address.startswith("http://")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get("PHASE9_CHROMIUM"))
    page = browser.new_page(viewport={"width":320,"height":740}, has_touch=True, is_mobile=True, reduced_motion="reduce", service_workers="block")
    page.set_default_timeout(12000)
    page.add_init_script("""(() => {
      window.audit = {lcp: null, cls: 0};
      new PerformanceObserver(entries => entries.getEntries().forEach(e => { window.audit.lcp = e.startTime; }))
        .observe({type:'largest-contentful-paint',buffered:true});
      new PerformanceObserver(entries => entries.getEntries().forEach(e => { if(!e.hadRecentInput) window.audit.cls += e.value; }))
        .observe({type:'layout-shift',buffered:true});
    })()""")

    def fits():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), page.url

    def noindex():
        robots = page.locator("meta[name=robots]").first.get_attribute("content")
        assert robots and "noindex" in robots

    def canonical(path):
        expect(page.locator('link[rel=canonical]')).to_have_attribute('href',args.origin+path)

    for run in range(3):
        page.goto(args.origin, wait_until="networkidle")
        expect(page.get_by_role("heading", name="Everyday jewellery")).to_be_visible()
        first_photo=page.get_by_role("img",name="Fabricated square colour swatch").first
        assert first_photo.evaluate("(img) => img.complete && img.naturalWidth>0")
        expect(first_photo).to_have_attribute("fetchpriority","high")
        fits()
        metrics=page.evaluate("""() => ({lcp:window.audit.lcp,cls:window.audit.cls,
          ttfb:performance.getEntriesByType('navigation')[0].responseStart})""")
        print("Mobile home",run+1,json.dumps(metrics))

    noindex()
    canonical("/")
    page.keyboard.press("Tab")
    expect(page.get_by_role("link",name="Skip to catalogue")).to_be_focused()
    page.keyboard.press("Enter")
    expect(page.locator("main")).to_be_focused()

    page.get_by_role("link",name="Explore the catalogue").press("Enter")
    expect(page.get_by_role("heading",name="All jewellery")).to_be_visible()
    page.get_by_role("link",name="Page 2",exact=True).press("Enter")
    page.wait_for_url("**/shop?page=2")
    expect(page.locator("main")).to_be_focused()
    expect(page.get_by_role("status").get_by_text("14 pieces")).to_be_visible()
    fits()
    canonical("/shop")
    search=page.get_by_role("search",name="Storefront search")
    search.get_by_role("button",name="Open search").press("Enter")
    search.get_by_role("searchbox").fill("Sold-out")
    search.get_by_role("searchbox").press("Enter")
    page.wait_for_url("**/shop?q=Sold-out")
    expect(page.locator("main")).to_be_focused()
    expect(page.get_by_role("heading",name="Sold-out ring")).to_be_visible()
    noindex()
    canonical("/shop")

    page.goto(args.origin+"/shop/category/rings")
    expect(page.get_by_role("heading",name="Rings",exact=True)).to_be_visible()
    canonical("/shop/category/rings")
    fits()

    page.goto(args.origin+"/shop/product/test-ring")
    expect(page.get_by_role("heading",name="Test ring",exact=True)).to_be_visible()
    expect(page.locator("#phase9-injected")).to_have_count(0)
    data=json.loads(page.locator("script[type='application/ld+json']").text_content())
    assert data["description"]=="Fabricated </script><img id=phase9-injected>"
    assert data["offers"]["price"]=="499.99"
    assert data["offers"]["availability"]=="https://schema.org/InStock"
    expect(page.get_by_role("button",name="Details")).to_have_attribute("aria-expanded","true")
    delivery=page.get_by_role("button",name="Delivery and cancellation")
    delivery.press("Enter")
    expect(delivery).to_have_attribute("aria-expanded","true")
    canonical("/shop/product/test-ring")
    noindex()
    fits()

    page.goto(args.origin+"/shop/product/sold-out-ring")
    soldout=json.loads(page.locator("script[type='application/ld+json']").text_content())
    assert soldout["offers"]["availability"]=="https://schema.org/OutOfStock"
    expect(page.get_by_role("button",name="Sold out")).to_be_disabled()

    archived=page.goto(args.origin+"/shop/product/archived-ring")
    assert archived.status==404, archived.status
    expect(page.get_by_role("heading",name="This page is unavailable")).to_be_visible()
    expect(page.locator("script[type='application/ld+json']")).to_have_count(0)
    noindex()
    assert page.request.get(args.origin+"/shop/photo/archived-ring").status==404

    sitemap=page.request.get(args.origin+"/sitemap.xml").text()
    assert "/shop/product/test-ring" in sitemap and "/shop/product/sold-out-ring" in sitemap
    assert "archived-ring" not in sitemap and "/account" not in sitemap and "/cart" not in sitemap
    robots=page.request.get(args.origin+"/robots.txt").text()
    assert "User-Agent: *" in robots and "Disallow: /" in robots and "Sitemap:" not in robots

    page.goto(args.origin+"/cart")
    noindex()
    fits()
    page.goto(args.origin+"/checkout")
    expect(page).to_have_url(args.origin+"/auth/signin")
    noindex()

    log=page.request.get(args.fixture+"/fixture/log").json()
    arrivals=[entry for entry in log if entry["fn"]=="discover" and entry["body"]=={"collection":"new-arrivals","ordering":"newest"}]
    categories=[entry for entry in log if entry["fn"]=="discover" and entry["body"]=={"category":"rings"}]
    assert len(arrivals)==3 and len(categories)==3
    assert all(max(a["started"],c["started"])<min(a["completed"],c["completed"]) for a,c in zip(arrivals,categories))
    print("PASS: three mobile home runs; overlapping catalogue reads; keyboard search/pager + skip focus; in-stock, sold-out and archived metadata; local robots/sitemap; 320px reflow; guest checkout sign-in boundary")
