"""Check the combined homepage-to-cart journey on a synthetic loopback build."""
import os
import sys
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

origin = sys.argv[1].rstrip("/")
parts = urlsplit(origin)
assert parts.scheme == "http" and parts.hostname == "127.0.0.1" and not parts.path

with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    for width,height,mobile in [(320,740,True),(1280,900,False)]:
        page=browser.new_page(viewport={"width":width,"height":height},has_touch=mobile,reduced_motion="reduce" if mobile else "no-preference")
        page.set_default_timeout(9000)
        page.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname=="127.0.0.1" else route.abort())
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.goto(origin+"/",wait_until="networkidle")
        expect(page.get_by_role("heading",name="Everyday jewellery")).to_be_visible()
        page.get_by_role("link",name="Explore the catalogue",exact=False).click()
        page.wait_for_url("**/shop")
        page.locator('a[href="/shop/product/test-ring"]').first.click()
        page.get_by_role("button",name="Add to cart",exact=True).click()
        expect(page.get_by_role("button",name="Close toast")).to_be_visible()
        page.get_by_role("link",name="Cart",exact=True).click()
        drawer=page.get_by_role("dialog",name="Your cart")
        expect(drawer.get_by_text("Qty 1 × ₹499.99")).to_be_visible()
        drawer.get_by_role("link",name="View full cart").click()
        page.wait_for_url("**/cart")
        expect(drawer).to_have_count(0)
        page.get_by_role("button",name="Increase Test ring").click()
        expect(page.get_by_text("₹999.98",exact=True)).to_be_visible()
        remove=page.get_by_role("button",name="Remove Test ring")
        remove.click()
        dialog=page.get_by_role("dialog",name="Remove from cart?")
        expect(dialog.get_by_role("button",name="Keep item")).to_be_focused()
        dialog.get_by_role("button",name="Keep item").click()
        expect(remove).to_be_focused()
        expect(page.get_by_text("₹999.98",exact=True)).to_be_visible()
        remove.click()
        dialog.get_by_role("button",name="Remove item").click()
        expect(page.get_by_text("Your cart is empty.",exact=False)).to_be_visible()
        expect(page.get_by_role("heading",name="Your cart")).to_be_focused()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors,errors
        page.close()
        print(f"PASS: {width}px home -> catalogue -> add Toast -> Drawer -> Stepper -> cancel/confirm Dialog -> empty cart")
