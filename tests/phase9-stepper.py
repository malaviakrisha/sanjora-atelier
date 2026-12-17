"""Run with Playwright for Python and the synthetic Phase 9 app + catalogue fixture only."""
import json
import os
import sys
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

origin = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3571"
parts = urlsplit(origin)
assert parts.hostname == "127.0.0.1" and parts.scheme == "http" and not parts.path
key = "atelier.cart.v1"
ring = "aaaaaaaa-aaaa-aaaa-aaaa-000000000001"
sold_out = "aaaaaaaa-aaaa-aaaa-aaaa-000000000002"


def check_cart(browser, width, reduced):
    context = browser.new_context(
        viewport={"width": width, "height": 860},
        has_touch=width < 500,
        reduced_motion="reduce" if reduced else "no-preference",
    )
    page = context.new_page()
    page.route("**/*", lambda route: route.continue_() if urlsplit(route.request.url).hostname == "127.0.0.1" else route.abort())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda log: errors.append(log.text) if log.type == "error" else None)
    page.set_default_timeout(5000)
    page.goto(origin + "/shop/product/test-ring", wait_until="networkidle")
    page.get_by_role("button", name="Add to cart", exact=True).click()
    page.get_by_role("link", name="View cart", exact=True).first.click()
    page.wait_for_url("**/cart")
    group = page.get_by_role("group", name="Quantity of Test ring", exact=True)
    inc = group.get_by_role("button", name="Increase Test ring")
    dec = group.get_by_role("button", name="Decrease Test ring")
    status = group.locator('[aria-live="polite"]')
    expect(status).to_have_text("Quantity of Test ring: 1")
    assert not page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    for control in (inc, dec):
        bounds = control.bounding_box()
        assert bounds["height"] >= 44 and bounds["width"] >= 44, bounds
    dec.focus()
    page.keyboard.press("Tab")
    expect(inc).to_be_focused()
    assert inc.evaluate("el => getComputedStyle(el).outlineStyle !== 'none'")
    inc.press("Enter")
    expect(status).to_have_text("Quantity of Test ring: 2")
    expect(page.get_by_text("₹999.98", exact=True)).to_be_visible()
    if reduced:
        assert group.locator('span[aria-hidden="true"] > span').count() == 0
    for qty in (3, 4):
        inc.tap() if width < 500 else inc.press("Space")
        expect(status).to_have_text(f"Quantity of Test ring: {qty}")
    expect(inc).to_be_disabled()
    assert page.evaluate("key => JSON.parse(localStorage.getItem(key)).lines", key) == [{"id": ring, "quantity": 4}]
    page.reload(wait_until="networkidle")
    expect(status).to_have_text("Quantity of Test ring: 4")
    expect(inc).to_be_disabled()
    dec.press("Enter")
    expect(status).to_have_text("Quantity of Test ring: 3")
    expect(inc).to_be_enabled()
    if os.getenv("STEPPER_PREVIEW"):
        page.wait_for_timeout(500)
        page.screenshot(path=f"{os.environ['STEPPER_PREVIEW']}/stepper-{width}.png", full_page=True)
    # Stale guest quantities must not be visually clamped to available stock.
    payload = {"mergeKey": ring, "updatedAt": 1, "lines": [
        {"id": ring, "quantity": 10000}, {"id": sold_out, "quantity": 1}]}
    page.evaluate("([key, payload])=>localStorage.setItem(key,payload)", [key, json.dumps(payload)])
    page.reload(wait_until="networkidle")
    expect(status).to_have_text("Quantity of Test ring: 10000")
    expect(inc).to_be_disabled()
    expect(page.get_by_role("button", name="Increase Sold-out ring")).to_be_disabled()
    expect(page.get_by_text("Resolve the items marked above to continue.")).to_be_visible()
    assert not page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    dec.click()
    expect(status).to_have_text("Quantity of Test ring: 9999")
    assert not errors, errors
    context.close()
    print(f"PASS: {width}px, reduced motion={reduced}, guest product -> cart, keyboard, stock and refresh")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    try:
        check_cart(browser, 320, True)
        check_cart(browser, 1280, False)
    finally:
        browser.close()
