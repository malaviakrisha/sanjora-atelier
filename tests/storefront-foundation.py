"""Verify UI foundation against the local production build, with synthetic records."""
import argparse
import math
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument("origin")
parser.add_argument("--captures",type=Path)
args=parser.parse_args()
origin=args.origin.rstrip("/")
location=urlsplit(origin)
assert location.scheme=="http" and location.hostname=="127.0.0.1" and not location.path
if args.captures:
    args.captures.mkdir(parents=True,exist_ok=True)

def only_local(route):
    if urlsplit(route.request.url).hostname=="127.0.0.1": route.continue_()
    else: route.abort()

with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for width,height in [(320,740),(390,844),(768,860),(1440,960)]:
        phone=width<960
        reduced=width in (320,768)
        page=browser.new_page(viewport={"width":width,"height":height},has_touch=phone,
                              reduced_motion="reduce" if reduced else "no-preference")
        page.set_default_timeout(8000)
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.route("**/*",only_local)
        page.goto(origin,wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        header=page.locator("header.atelier-masthead")
        bar=page.locator(".atelier-preview-bar")
        assert math.isclose(bar.bounding_box()["height"],32 if phone else 36,abs_tol=1)
        assert math.isclose(header.bounding_box()["height"],61 if phone else 81,abs_tol=1)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        expect(bar).to_contain_text("Sample products only")
        expect(header.get_by_role("link",name="Sanjora Atelier")).to_be_visible()
        assert "Cormorant" in header.locator(".atelier-signature b").evaluate("el=>getComputedStyle(el).fontFamily")
        assert "Jost" in bar.evaluate("el=>getComputedStyle(el).fontFamily")
        assert page.evaluate("[...document.fonts].filter(f=>f.status==='loaded').length>=2")
        # Opening search must not stretch either row or cover the preview strip.
        search=header.get_by_role("search")
        search_button=search.get_by_role("button",name="Open search")
        cart=header.get_by_role("link",name="Cart",exact=True)
        for control in (search_button,cart):
            box=control.bounding_box()
            assert box["width"]>=44 and box["height"]>=44,box
        page.keyboard.press("Tab")
        expect(page.get_by_role("link",name="Skip to catalogue")).to_be_focused()
        page.keyboard.press("Enter")
        expect(page.locator("main")).to_be_focused()
        page.evaluate("scrollTo(0,550)")
        assert abs(bar.bounding_box()["y"])<=1
        assert abs(header.bounding_box()["y"]-bar.bounding_box()["height"])<=1
        page.evaluate("document.activeElement.blur(); scrollTo(0,0)")
        page.wait_for_function("scrollY===0")
        if args.captures and width in (390,1440):
            page.screenshot(path=str(args.captures/f"Foundation-{width}.jpg"),type="jpeg",quality=88,animations="disabled")
        if phone:
            menu=header.get_by_role("link",name="Open menu")
            box=menu.bounding_box()
            assert box["width"]>=44 and box["height"]>=44,box
            menu.tap()
            dialog=page.get_by_role("dialog",name="Shop")
            expect(dialog.get_by_role("navigation",name="Shop menu")).to_be_visible()
            expect(dialog.get_by_role("search",name="Menu search")).to_be_visible()
            assert page.evaluate("document.activeElement.closest('dialog')!==null")
            if reduced:
                assert dialog.evaluate("el=>el.getAnimations({subtree:true}).every(a=>a.effect.getTiming().duration===0)")
            if args.captures and width==390:
                expect(dialog.locator(".atelier-menu-panel")).to_have_css("transform","none")
                page.screenshot(path=str(args.captures/"Mobile-menu-390.jpg"),type="jpeg",quality=87,animations="disabled")
            page.keyboard.press("Escape")
            expect(dialog).to_have_count(0)
            expect(menu).to_be_focused()
            footer=page.locator("footer")
            details=footer.locator(".atelier-footer-mobile").first
            expect(details).to_be_visible()
            expect(details.get_by_role("link",name="All jewellery")).to_be_hidden()
            details.locator("summary").press("Enter")
            expect(details.get_by_role("link",name="All jewellery")).to_be_visible()
        else:
            nav=header.get_by_role("navigation",name="Main")
            shop=nav.get_by_role("button",name="Shop",exact=True)
            shop.press("ArrowDown")
            expect(nav.get_by_role("link",name="Shop all jewellery")).to_be_focused()
            page.keyboard.press("Escape")
            expect(shop).to_be_focused()
            expect(header.get_by_role("link",name="New arrivals",exact=True)).to_be_visible()
            expect(nav.get_by_role("button",name="Collections",exact=True)).to_be_visible()
            expect(header.get_by_role("link",name="Account",exact=True)).to_be_visible()
            expect(page.locator("footer").get_by_role("heading",name="Checkout",exact=True)).to_be_visible()
            if args.captures:
                page.locator("footer").scroll_into_view_if_needed()
                page.evaluate("document.activeElement.blur()")
                page.screenshot(path=str(args.captures/"Desktop-footer-1440.jpg"),type="jpeg",quality=87,animations="disabled")
                page.evaluate("scrollTo(0,0)")
        page.keyboard.press("Control+k")
        field=search.get_by_role("searchbox")
        expect(field).to_be_focused()
        field.fill("rings")
        assert field.bounding_box()["width"]>=65
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        field.press("Escape")
        expect(search_button).to_be_focused()
        page.goto(origin+"/shop/product/test-ring")
        page.get_by_role("button",name="Add to cart",exact=True).click()
        expect(header.locator(".atelier-cart-badge")).to_have_text("1")
        expect(cart).to_have_accessible_description("1 item saved on this device")
        cart.click()
        drawer=page.get_by_role("dialog",name="Your cart")
        expect(drawer.get_by_text("Qty 1 × ₹499.99")).to_be_visible()
        page.keyboard.press("Escape")
        expect(drawer).to_have_count(0)
        expect(cart).to_be_focused()
        assert not errors,errors
        print(f"PASS {width}px: logo and loaded fonts, sticky preview/header, target sizes, search, menu, footer, cart badge and focus")
        page.close()

    page=browser.new_page(viewport={"width":320,"height":740},java_script_enabled=False)
    page.goto(origin)
    page.get_by_role("link",name="Open menu",exact=True).click()
    page.wait_for_url(origin+"/shop")
    expect(page.get_by_role("heading",name="All jewellery")).to_be_visible()
    page.get_by_role("link",name="Cart",exact=True).click()
    page.wait_for_url(origin+"/cart")
    expect(page.get_by_role("heading",name="Your cart")).to_be_visible()
    print("PASS mobile no-JavaScript catalogue and cart links")
    browser.close()
