"""Check the product/cart presentation on the local synthetic catalogue only."""
import os
import sys
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

origin = sys.argv[1].rstrip("/")
parts = urlsplit(origin)
assert parts.scheme == "http" and parts.hostname == "127.0.0.1" and not parts.path
captures = os.getenv("PRODUCT_PREVIEW")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for width, height in [(320,740),(390,844),(768,900),(1440,920)]:
        page = browser.new_page(viewport={"width":width,"height":height},
                                has_touch=width<768,reduced_motion="reduce" if width<768 else "no-preference")
        page.set_default_timeout(8000)
        page.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname=="127.0.0.1" else route.abort())
        errors=[]
        page.on("pageerror",lambda err:errors.append(str(err)))
        page.goto(origin+"/shop/product/test-ring",wait_until="networkidle")
        product=page.locator(".sj-piece")
        buy=product.get_by_role("button",name="Add to cart",exact=True)
        picture=product.locator(".sj-piece-lens img").first
        trigger=page.get_by_role("link",name="Cart",exact=True)
        zoom=product.get_by_role("button",name="Zoom",exact=True)
        expect(product.get_by_role("heading",name="Test ring",exact=True)).to_be_visible()
        expect(product.get_by_role("link",name="Rings",exact=True)).to_have_attribute("href","/shop/category/rings")
        expect(product.get_by_text("In stock",exact=True)).to_be_visible()
        expect(picture).to_be_visible()
        assert picture.evaluate("(el) => el.complete && el.naturalWidth > 0")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        zoom.press("Enter")
        expect(zoom).to_have_attribute("aria-pressed","true")
        zoom.press("ArrowRight")
        zoom.press("Escape")
        expect(zoom).to_have_attribute("aria-pressed","false")
        if captures:
            page.evaluate("document.activeElement?.blur(); window.scrollTo(0,0)")
            page.screenshot(path=f"{captures}/Product-{width}.png")
        if width<768:
            assert buy.evaluate("el=>getComputedStyle(el.closest('.sj-buy-shell')).position")=="fixed"
            bb=buy.bounding_box()
            assert bb and bb["height"]>=44 and bb["y"]+bb["height"]<=height
        else:
            page.evaluate("window.scrollTo(0,document.body.scrollHeight)")
            page.wait_for_function("getComputedStyle(document.querySelector('.sj-buy-shell')).position==='fixed'")
        expect(product.locator(".sj-buy-button")).to_have_count(1)
        buy.click()
        expect(product.get_by_role("link",name="View cart",exact=True)).to_be_visible()
        expect(product.get_by_role("button",name="Added",exact=True)).to_be_visible()
        assert page.evaluate("JSON.parse(localStorage.getItem('atelier.cart.v1')).lines[0].quantity") == 1
        trigger.click()
        drawer=page.get_by_role("dialog",name="Your cart")
        expect(drawer.get_by_role("button",name="Close drawer")).to_be_focused()
        expect(drawer.get_by_text("1 item",exact=True)).to_be_visible()
        expect(drawer.get_by_text("Qty 1 × ₹499.99")).to_be_visible()
        expect(drawer.get_by_role("link",name="View full cart")).to_be_visible()
        if width<768:
            assert drawer.locator(".sj-cart-drawer").evaluate("el=>el.getBoundingClientRect().height <= innerHeight * .78 + 1")
        if captures:
            page.wait_for_timeout(500)
            page.screenshot(path=f"{captures}/Drawer-{width}.png")
        page.keyboard.press("Escape")
        expect(trigger).to_be_focused()
        page.goto(origin+"/shop/product/sold-out-ring",wait_until="networkidle")
        expect(product.get_by_role("button",name="Sold out",exact=True)).to_be_disabled()
        expect(product.get_by_role("button",name="Add to cart",exact=True)).to_have_count(0)
        assert not errors,errors
        page.close()
        print(f"PASS {width}px: catalogue image, zoom, real stock, single sticky add, count, modal focus and sold out",flush=True)
    no_js=browser.new_page(java_script_enabled=False,viewport={"width":390,"height":844})
    no_js.goto(origin+"/shop/product/test-ring")
    expect(no_js.get_by_role("heading",name="Test ring",exact=True)).to_be_visible()
    expect(no_js.get_by_role("button",name="Add to cart",exact=True)).to_have_count(0)
    expect(no_js.get_by_text("Enable JavaScript to add items to your cart.")).to_be_visible()
    no_js.get_by_role("link",name="Cart",exact=True).click()
    no_js.wait_for_url(origin+"/cart")
    print("PASS: no-JavaScript readable product, honest add state, and direct cart link",flush=True)
    browser.close()
