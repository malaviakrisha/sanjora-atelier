"""Local Playwright check against the Phase 9 synthetic fixture. Never point at a real shop."""
import os
import sys
import re
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

origin = sys.argv[1].rstrip("/")
assert re.fullmatch("http://127[.]0[.]0[.]1:[0-9]+", origin)
expect.set_options(timeout=6000)

def run(browser, width, height, reduced=False):
    errors = []
    context = browser.new_context(viewport={"width":width,"height":height}, has_touch=width < 768,
        reduced_motion="reduce" if reduced else "no-preference")
    page = context.new_page()
    page.set_default_timeout(6000)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(origin + "/shop/product/test-ring", wait_until="networkidle")
    trigger = page.get_by_role("link", name="Cart", exact=True)
    modal = page.get_by_role("dialog", name="Your cart")
    close = modal.get_by_role("button",name="Close drawer")
    back = modal.get_by_role("button",name="Continue shopping")
    def show():
        if width < 768:
            trigger.tap()
        else:
            trigger.focus()
            page.keyboard.press("Enter")
        expect(modal).to_be_visible()
        expect(close).to_be_focused()
        expect(trigger).to_have_attribute("aria-expanded","true")
    def hidden():
        expect(modal).to_have_count(0)
        expect(trigger).to_be_focused()
        assert page.evaluate("document.documentElement.style.overflow") != "hidden"
    show()
    expect(modal.get_by_text("Your cart is empty.")).to_be_visible()
    page.keyboard.press("Shift+Tab")
    expect(back).to_be_focused()
    page.keyboard.press("Tab")
    expect(close).to_be_focused()
    page.keyboard.press("Escape")
    hidden()
    page.get_by_role("button",name="Add to cart").click()
    expect(page.get_by_role("link",name="View cart",exact=True)).to_be_visible()
    original = page.evaluate("localStorage.getItem('atelier.cart.v1')")
    show()
    expect(modal.get_by_text("Qty 1 × ₹499.99")).to_be_visible()
    expect(modal.get_by_text("Subtotal including GST")).to_be_visible()
    panel = modal.locator(":scope > div > div").last
    page.wait_for_timeout(80 if reduced else 650)
    box = panel.bounding_box()
    print(width,height,reduced,box,flush=True)
    assert box and box["x"] >= -1 and box["y"] >= -1 and box["x"]+box["width"] <= width+1
    assert abs(box["y"]+box["height"]-height) < 2
    if width >= 768: assert box["x"] > 0 and abs(box["x"]+box["width"]-width)<2
    assert modal.evaluate("el => el.scrollWidth <= el.clientWidth")
    assert modal.get_by_text("Qty 1 × ₹499.99").evaluate("el => el.getBoundingClientRect().height>0")
    assert original == page.evaluate("localStorage.getItem('atelier.cart.v1')")
    if os.environ.get("DRAWER_PREVIEWS"):
        page.screenshot(path=os.environ["DRAWER_PREVIEWS"] + "/Drawer-" + str(width)+".png")
    back.click()
    hidden()
    show()
    close.click()
    hidden()
    show()
    page.mouse.click(12,12)
    hidden()
    show()
    page.evaluate("""() => {
        let bag=JSON.parse(localStorage.getItem('atelier.cart.v1'));
        bag.lines=[1,2,3,4,5,6,7,8,9,555].map(i=>({id:'aaaaaaaa-aaaa-aaaa-aaaa-'+String(i).padStart(12,'0'),quantity:i===1?5:1}));
        localStorage.setItem('atelier.cart.v1',JSON.stringify(bag));
        window.dispatchEvent(new Event('atelier-cart'));
    }""")
    expect(modal.get_by_text("Unavailable item",exact=True)).to_be_visible()
    expect(modal.get_by_text("Only 4 left. Please reduce the quantity.")).to_be_visible()
    expect(modal.get_by_text("Sold out. Please remove it.")).to_be_visible()
    page.keyboard.press("Tab")
    region = modal.get_by_role("region", name="Cart items")
    expect(region).to_be_focused()
    page.keyboard.press("End")
    page.wait_for_function("document.querySelector('[role=region][tabindex]').scrollTop > 0")
    expect(modal.get_by_role("link",name="View full cart")).to_be_in_viewport()
    page.evaluate("""raw => {
        localStorage.setItem('atelier.cart.v1',raw);
        window.dispatchEvent(new Event('atelier-cart'));
    }""", original)
    expect(modal.get_by_text("Qty 1 × ₹499.99")).to_be_visible()
    modal.get_by_role("link",name="View full cart").click()
    page.wait_for_url(origin+"/cart")
    expect(page.get_by_role("heading",name="Your cart")).to_be_visible()
    expect(page.get_by_text("₹499.99",exact=True)).to_be_visible()
    assert not errors, errors
    context.close()

with sync_playwright() as pw:
    opts = {}
    if os.environ.get("DRAWER_CHROMIUM"):
        opts["executable_path"]=os.environ["DRAWER_CHROMIUM"]
    browser = pw.chromium.launch(**opts)
    for layout in [(320,568,True),(390,844,False),(1280,800,False),(667,375,True)]:
        run(browser,*layout)
    no_js = browser.new_context(java_script_enabled=False)
    page = no_js.new_page()
    page.goto(origin+"/")
    page.get_by_role("link",name="Cart",exact=True).click()
    assert urlsplit(page.url).path == "/cart"
    no_js.close()
    browser.close()
    print("PASS: 4 viewport runs and no-JavaScript cart route")
