"""Exercise the real cart UI on a loopback Next build with tests/phase9-fixture.mjs."""
import os
import sys
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

origin = sys.argv[1]
parts = urlsplit(origin)
assert parts.scheme == "http" and parts.hostname == "127.0.0.1" and not parts.path


def check(browser, width, height, mobile):
    page = browser.new_page(viewport={"width": width, "height": height}, has_touch=mobile,
                            reduced_motion="reduce" if mobile else "no-preference")
    page.set_default_timeout(8000)
    page.route("**/*", lambda route: route.continue_() if urlsplit(route.request.url).hostname == "127.0.0.1" else route.abort())
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda log: errors.append(log.text) if log.type == "error" else None)
    page.goto(origin + "/shop/product/test-ring", wait_until="networkidle")
    page.get_by_role("button", name="Add to cart", exact=True).click()
    page.wait_for_function("""() => JSON.parse(localStorage.getItem('atelier.cart.v1'))?.lines[0]?.quantity === 1""")
    page.goto(origin + "/cart", wait_until="networkidle")
    remove = page.get_by_role("button", name="Remove Test ring", exact=True)
    minus = page.get_by_role("button", name="Decrease Test ring", exact=True)
    plus = page.get_by_role("button", name="Increase Test ring", exact=True)
    dialog = page.get_by_role("dialog", name="Remove from cart?")
    keep = dialog.get_by_role("button", name="Keep item")
    close = dialog.get_by_role("button", name="Close dialog")
    confirm = dialog.get_by_role("button", name="Remove item")
    original = page.evaluate("localStorage.getItem('atelier.cart.v1')")
    minus.press("Enter")
    expect(dialog).to_be_visible()
    expect(keep).to_be_focused()
    expect(dialog).to_have_accessible_description("Test ring will be removed from your cart.")
    page.keyboard.press("Shift+Tab")
    expect(close).to_be_focused()
    page.keyboard.press("Tab")
    expect(keep).to_be_focused()
    page.keyboard.press("Escape")
    expect(dialog).not_to_be_visible()
    expect(minus).to_be_focused()
    assert page.evaluate("document.body.style.overflow") == ""
    remove.press("Enter")
    keep.press("Space")
    expect(remove).to_be_focused()
    remove.tap() if mobile else remove.click()
    close.click()
    expect(dialog).not_to_be_visible()
    remove.click()
    page.mouse.click(3, 3)
    expect(dialog).not_to_be_visible()
    assert page.evaluate("localStorage.getItem('atelier.cart.v1')") == original
    plus.click()
    expect(page.get_by_text("₹999.98", exact=True)).to_be_visible()
    remove.tap() if mobile else remove.press("Enter")
    expect(dialog).to_have_accessible_description("All 2 units of Test ring will be removed from your cart.")
    assert page.evaluate("document.body.style.overflow") == "hidden"
    expect(keep).to_be_focused()
    assert dialog.evaluate("el => el.scrollWidth <= el.clientWidth && el.firstElementChild.scrollWidth <= el.firstElementChild.clientWidth")
    for control in (keep, confirm, close):
        size = control.bounding_box()
        assert size["width"] >= 43.9 and size["height"] >= 43.9, size
    if mobile:
        assert dialog.locator(":scope > div").evaluate("el => getComputedStyle(el).transform") == "none"
    if os.getenv("DIALOG_PREVIEW"):
        page.wait_for_timeout(400)
        page.screenshot(path=f"{os.environ['DIALOG_PREVIEW']}/dialog-{width}.png")
    confirm.tap() if mobile else confirm.press("Enter")
    expect(page.get_by_text("Your cart is empty.", exact=False)).to_be_visible()
    expect(page.locator("#cart-title")).to_be_focused()
    assert page.evaluate("localStorage.getItem('atelier.cart.v1')") is None
    assert not errors, errors
    page.close()
    print(f"PASS {width}px: add, decrement-to-zero, focus, cancel paths, multi-unit confirmation and removal")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    try:
        check(browser, 320, 680, True)
        check(browser, 1280, 820, False)
    finally:
        browser.close()
