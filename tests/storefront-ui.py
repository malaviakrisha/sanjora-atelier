"""Test and optionally capture the polished storefront on the supplied local fixtures."""
import argparse
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("origin")
parser.add_argument("--captures", type=Path)
args = parser.parse_args()
origin = args.origin.rstrip("/")
parts = urlsplit(origin)
assert parts.hostname == "127.0.0.1" and parts.scheme == "http" and not parts.path
if args.captures:
    args.captures.mkdir(parents=True, exist_ok=True)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    for width, height, mobile in [(390, 844, True), (1360, 960, False)]:
        context = browser.new_context(viewport={"width": width,"height": height}, has_touch=mobile,
            is_mobile=mobile, reduced_motion="reduce" if mobile else "no-preference", device_scale_factor=1)
        page = context.new_page()
        page.set_default_timeout(9000)
        page.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname=="127.0.0.1" else route.abort())
        errors = []
        page.on("pageerror",lambda error:errors.append(str(error)))

        def check():
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), page.url

        def capture(screen, full=False):
            if not args.captures: return
            filename = ("Phone" if mobile else "Desktop") + "-" + screen + ".jpg"
            page.screenshot(path=str(args.captures / filename),type="jpeg",quality=88,full_page=full,
                animations="disabled")

        page.goto(origin + "/",wait_until="networkidle")
        expect(page.get_by_role("heading",level=1)).to_be_visible()
        expect(page.get_by_role("link",name="Explore the catalogue",exact=False)).to_be_visible()
        page.get_by_role("img",name="Fabricated square colour swatch").first.evaluate("img => img.decode()")
        check()
        capture("Home")
        page.get_by_role("link",name="Explore the catalogue",exact=False).click()
        page.wait_for_url("**/shop")
        expect(page.get_by_role("heading",name="All jewellery")).to_be_visible()
        item = page.locator('a[href="/shop/product/test-ring"]').first
        expect(item).to_be_visible()
        check()
        capture("Catalogue")
        item.click()
        page.wait_for_url("**/shop/product/test-ring")
        expect(page.get_by_role("heading",name="Test ring",exact=True)).to_be_visible()
        expect(page.get_by_role("button",name="Add to cart",exact=True)).to_be_visible()
        zoom=page.get_by_role("button",name="Zoom",exact=True)
        if mobile:
            stage=page.locator('[id="'+zoom.get_attribute("aria-controls")+'"]')
            image_box=stage.bounding_box()
            zoom_box=zoom.bounding_box()
            assert image_box and zoom_box and zoom_box["height"] >=44
            assert image_box["y"] <= zoom_box["y"] < image_box["y"]+image_box["height"]
        zoom.press("Enter")
        expect(zoom).to_have_attribute("aria-pressed","true")
        zoom.press("Escape")
        expect(zoom).to_have_attribute("aria-pressed","false")
        expect(zoom).to_be_focused()
        check()
        if args.captures:
            # The primary fixture includes adversarial-looking literal text for the
            # SEO escaping assertion; show a normal fabricated piece in the preview.
            page.goto(origin + "/shop/product/test-ring-3", wait_until="networkidle")
            expect(page.get_by_role("heading",name="Test ring 3",exact=True)).to_be_visible()
            capture("Product")
            page.goto(origin + "/shop/product/test-ring", wait_until="networkidle")
        page.get_by_role("button",name="Add to cart",exact=True).click()
        expect(page.get_by_role("link",name="View cart",exact=True)).to_be_visible()
        page.get_by_role("link",name="Cart",exact=True).click()
        drawer=page.get_by_role("dialog",name="Your cart")
        expect(drawer).to_be_visible()
        expect(drawer.get_by_text("Qty 1 × ₹499.99")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.get_by_role("link",name="Cart",exact=True)).to_be_focused()
        page.get_by_role("link",name="View cart",exact=True).click()
        page.wait_for_url("**/cart")
        expect(page.get_by_role("heading",name="Your cart")).to_be_visible()
        expect(page.get_by_role("group",name="Quantity of Test ring",exact=True)).to_be_visible()
        check()
        capture("Cart")

        page.goto(origin+"/shop/info/shipping")
        expect(page.get_by_role("heading",name="Shipping",exact=True)).to_be_visible()
        expect(page.get_by_text("Draft page for local review. Approved information is pending.")).to_be_visible()
        check()
        page.goto(origin+"/shop/product/archived-ring")
        expect(page.get_by_role("heading",name="This page is unavailable")).to_be_visible()
        page.get_by_role("link",name="Browse available jewellery").click()
        page.wait_for_url("**/shop")
        assert not errors,errors
        context.close()
        print(f"PASS: {width}px navigation, product, cart drawer, focus, help and unavailable recovery.")
