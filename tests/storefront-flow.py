"""Exercise header and cart using the synthetic Phase 9 loopback build."""
from os import getenv
from sys import argv
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

origin = argv[1].rstrip("/")
assert urlsplit(origin).scheme == "http" and urlsplit(origin).hostname == "127.0.0.1"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=getenv("CHROMIUM_PATH"))
    for width in [320, 390, 768, 960, 1280]:
        page = browser.new_page(viewport={"width":width,"height":850},
                                has_touch=width<768, reduced_motion="reduce" if width < 768 else "no-preference")
        page.set_default_timeout(5000)
        page.route("**/*",lambda route: route.continue_() if urlsplit(route.request.url).hostname == "127.0.0.1" else route.abort())
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(origin+"/shop/product/test-ring",wait_until="networkidle")
        header=page.locator("header.atelier-masthead")
        main=page.get_by_role("navigation",name="Main")
        brand=header.get_by_role("link",name="Sanjora Atelier")
        shop=main.get_by_role("button",name="Shop")
        search=header.get_by_role("search")
        field=search.get_by_role("searchbox")
        def fit():
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        def capture(label):
            if getenv("FLOW_PREVIEW"):
                page.screenshot(full_page=label=="cart",path=f"{getenv('FLOW_PREVIEW')}/{label}-{width}.png")
        expect(brand).to_be_visible()
        fit()
        if main.is_visible():
            shop.press("ArrowDown")
            expect(main.get_by_role("link",name="Shop all jewellery")).to_be_focused()
            fit()
            page.keyboard.press("Escape")
            expect(shop).to_be_focused()
        else:
            menu=header.get_by_role("link",name="Open menu")
            menu.press("Enter")
            dialog=page.get_by_role("dialog",name="Shop")
            expect(dialog.get_by_role("navigation",name="Shop menu")).to_be_visible()
            fit()
            page.keyboard.press("Escape")
            expect(menu).to_be_focused()
        search.get_by_role("button",name="Open search").click()
        field.fill("rings")
        page.wait_for_timeout(450)
        fit()
        assert field.bounding_box()["width"] >= 65
        capture("search")
        search.get_by_role("button",name="Close search").click()
        expect(brand).to_be_visible()
        page.keyboard.press("Control+k")
        expect(field).to_be_focused()
        expect(field).to_have_value("rings")
        field.press("Escape")
        expect(search.get_by_role("button",name="Open search")).to_be_focused()
        page.get_by_role("button",name="Add to cart",exact=True).click()
        page.get_by_role("link",name="View cart",exact=True).first.click()
        expect(page.get_by_role("heading", name="Order summary")).to_be_visible()
        expect(page.get_by_role("link",name="Cart",exact=True)).to_have_attribute("aria-current","page")
        expect(page.locator(".cart-photo img")).to_be_visible()
        page.get_by_role("button", name="Increase Test ring").click()
        expect(page.get_by_text("₹999.98",exact=True)).to_be_visible()
        page.wait_for_timeout(350)
        fit()
        capture("cart")
        expect(page.get_by_role("link",name="Sign in to check out")).to_have_attribute("href","/auth/signin")
        assert not errors, errors
        print(f"PASS {width}: menu, search, focus, reflow, image and subtotal", flush=True)
        page.close()
    browser.close()
