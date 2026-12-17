"""Run against a local Sanjora build with the synthetic Phase 9 fixture and Python Playwright."""
import os
import sys
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

origin = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3464"
parts = urlsplit(origin)
assert parts.scheme == "http" and parts.hostname == "127.0.0.1" and not parts.path


def check(browser, mobile):
    context = browser.new_context(viewport={"width": 320 if mobile else 1200, "height": 800},
                                  has_touch=mobile, reduced_motion="reduce" if mobile else "no-preference")
    page = context.new_page()
    page.route("**/*", lambda route: route.continue_() if urlsplit(route.request.url).hostname == "127.0.0.1" else route.abort())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(6000)
    page.goto(origin + "/shop/product/test-ring", wait_until="networkidle")
    add = page.get_by_role("button", name="Add to cart", exact=True)
    close = page.get_by_role("button", name="Close toast")
    notice = page.locator('[role="group"][aria-live="off"]').filter(has=close)
    view = page.get_by_role("link", name="View cart", exact=True)
    inline = page.locator('p[role="status"]').filter(has_text="your cart")
    add.tap() if mobile else add.press("Enter")
    expect(notice).to_have_text("Added to your cart.")
    expect(inline).to_have_count(1)
    expect(view).to_be_visible()
    expect(close).to_have_count(1)
    assert page.evaluate('JSON.parse(localStorage.getItem("atelier.cart.v1")).lines[0].quantity') == 1
    page.wait_for_timeout(500)
    assert close.bounding_box()["height"] >= 44 and close.bounding_box()["width"] >= 44
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if os.getenv("TOAST_PREVIEW"):
        page.screenshot(path=f"{os.environ['TOAST_PREVIEW']}/toast-{'phone' if mobile else 'desktop'}.png")
    if mobile:
        assert notice.evaluate("node => node.getAnimations({subtree:true}).length === 0")
        close.tap()
    else:
        close.hover()
        page.wait_for_timeout(2600)
        close.focus()
        page.mouse.move(2, 2)
        page.wait_for_timeout(2800)
        expect(close).to_be_visible()
        page.keyboard.press("Enter")
    expect(close).to_have_count(0)
    expect(view).to_be_visible()
    # A single toast is replaced on each repeat; stock cannot rise above the fixture's four.
    for quantity in (2, 3, 4):
        add.tap() if mobile else add.press("Enter")
        page.wait_for_function('n => JSON.parse(localStorage.getItem("atelier.cart.v1")).lines[0].quantity === n', arg=quantity)
        expect(notice).to_have_text("Added to your cart.")
        expect(close).to_have_count(1)
    add.tap() if mobile else add.press("Enter")
    expect(notice).to_have_text("No more units are available.")
    expect(page.locator('p[role="status"]').filter(has_text="No more units")).to_be_visible()
    assert page.evaluate('JSON.parse(localStorage.getItem("atelier.cart.v1")).lines[0].quantity') == 4
    if mobile:
        close.tap()
    else:
        page.mouse.move(2, 2)
        expect(close).to_have_count(0, timeout=6800)
    expect(page.locator('p[role="status"]').filter(has_text="No more units")).to_be_visible()
    page.evaluate("""() => {
        localStorage.removeItem('atelier.cart.v1');
        Storage.prototype.setItem = () => { throw new Error('Simulated storage quota'); };
    }""")
    add.tap() if mobile else add.press("Enter")
    expect(notice).to_contain_text("couldn’t save")
    expect(page.locator('p[role="status"]').filter(has_text="couldn’t save")).to_be_visible()
    expect(view).to_have_count(0)
    assert not page.evaluate('localStorage.getItem("atelier.cart.v1")')
    assert not errors, errors
    context.close()
    print("PASS: " + ("mobile, reduced motion" if mobile else "desktop, pause and timeout"))


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    check(browser, True)
    check(browser, False)
    browser.close()
