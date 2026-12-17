"""Exercise the Phase 4 presentation on the loopback synthetic fixture."""
import argparse
import os
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("origin")
parser.add_argument("--captures", type=Path)
args = parser.parse_args()
origin = args.origin.rstrip("/")
assert urlsplit(origin).hostname == "127.0.0.1" and urlsplit(origin).scheme == "http"
if args.captures:
    args.captures.mkdir(parents=True, exist_ok=True)

def local_only(route):
    if urlsplit(route.request.url).hostname == "127.0.0.1":
        route.continue_()
    else:
        route.abort()

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    for width in (320, 390, 768, 1440):
        mobile = width < 1101
        page = browser.new_page(viewport={"width": width, "height": 900}, is_mobile=mobile,
                                has_touch=mobile, reduced_motion="reduce" if mobile else "no-preference")
        page.set_default_timeout(8000)
        page.route("**/*", local_only)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))

        def fits():
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), page.url

        def screenshot(name):
            if args.captures:
                page.screenshot(path=str(args.captures / f"{name}-{width}.jpg"), type="jpeg", quality=89,
                                animations="disabled")

        page.goto(origin + "/shop", wait_until="networkidle")
        main = page.locator("main")
        categories = main.get_by_role("navigation", name="Categories")
        expect(main.get_by_role("navigation", name="Breadcrumb")).to_be_visible()
        expect(categories.get_by_role("link", name="All jewellery")).to_have_attribute("aria-current", "page")
        ring = main.get_by_role("link", name="Rings", exact=True)
        assert ring.bounding_box()["height"] >= 44
        ring.locator("img").evaluate("image => image.decode()")
        expect(main.get_by_role("status").get_by_text("14 pieces", exact=True)).to_be_visible()
        assert main.get_by_text("Only 4 left",exact=True).first.is_hidden()
        expect(main.get_by_text("Sold out",exact=True)).to_be_visible()
        grid = main.locator("ul").filter(has=page.locator('a[href^="/shop/product/"]'))
        assert grid.evaluate("ul=>getComputedStyle(ul).gridTemplateColumns.split(' ').length") == (2 if width < 768 else 3)
        if mobile:
            assert grid.evaluate("ul=>getComputedStyle(ul).animationName") == "none"
        fits()
        screenshot("Catalogue")
        ring.press("Enter")
        page.wait_for_url("**/shop/category/rings")
        expect(main.get_by_role("heading", name="Rings", exact=True)).to_be_visible()

        trigger = main.get_by_role("button", name="Filters", exact=True)
        if mobile:
            assert trigger.bounding_box()["height"] >= 44
            trigger.tap()
            dialog = page.get_by_role("dialog", name="Filters")
            expect(dialog).to_be_visible()
            expect(dialog.get_by_role("button", name="Close drawer")).to_be_focused()
            page.keyboard.press("Shift+Tab")
            expect(dialog.get_by_role("link", name="Clear all")).to_be_focused()
            page.keyboard.press("Escape")
            expect(dialog).not_to_be_visible()
            expect(trigger).to_be_focused()
            trigger.press("Enter")
            choose = dialog
        else:
            choose = main.get_by_role("complementary", name="Filters")
            assert abs(choose.bounding_box()["width"] - 260) <= 9
        screenshot("Filters")
        find = choose.get_by_role("searchbox",name="Search jewellery")
        find.fill("Test")
        lower = choose.get_by_role("slider", name="Minimum price")
        lower.press("ArrowRight")
        expect(choose.get_by_label("Min ₹")).to_have_value("1")
        choose.get_by_label("Max ₹").fill("499.99")
        choose.get_by_role("checkbox", name="In stock only").press("Space")
        with page.expect_response(lambda response: "/shop/category/rings?" in response.url):
            choose.get_by_role("button", name="Apply filters").press("Enter")
        page.wait_for_url(lambda url: urlsplit(url).path == "/shop/category/rings" and "max=499.99" in url)
        expect(main.get_by_text("1 piece",exact=True)).to_be_visible()
        if mobile: expect(dialog).not_to_be_visible()
        fits()

        sort = main.get_by_role("combobox",name="Sort by")
        expect(main.get_by_role("button",name="Apply sort")).to_have_count(0)
        sort.select_option("low")
        page.wait_for_url("**sort=low")
        assert parse_qs(urlsplit(page.url).query)["stock"] == ["1"]
        main.get_by_role("link",name="Remove filter: Up to ₹499.99").click()
        expect(main.get_by_text("13 pieces",exact=True)).to_be_visible()
        main.get_by_role("link",name="Page 2",exact=True).press("Enter")
        page.wait_for_url("**page=2")
        expect(main).to_be_focused()
        assert "category" not in parse_qs(urlsplit(page.url).query)
        old_url = page.url
        sort.press("ArrowDown")
        expect(sort).to_have_value("high")
        assert page.url == old_url, "Arrow keys should browse options, not displace the select"
        sort.press("Escape")
        expect(sort).to_have_value("low")
        sort.press("ArrowDown")
        sort.press("Enter")
        page.wait_for_url(lambda url: urlsplit(url).path == "/shop/category/rings" and
                          parse_qs(urlsplit(url).query).get("sort") == ["high"])
        expect(main).to_be_focused()
        params = parse_qs(urlsplit(page.url).query)
        assert params == {"q":["Test"], "min":["1"], "stock":["1"], "sort":["high"]},params
        expect(grid.locator("h3").first).to_have_text("Test ring 14")
        page.goto(origin+"/shop/collection/new-arrivals?q=Test&stock=1&page=2")
        expect(main.get_by_role("heading",name="New arrivals",exact=True)).to_be_visible()
        sort.select_option("high")
        page.wait_for_url(lambda url: urlsplit(url).path == "/shop/collection/new-arrivals" and
                          parse_qs(urlsplit(url).query).get("sort") == ["high"])
        assert parse_qs(urlsplit(page.url).query) == {"q":["Test"],"stock":["1"],"sort":["high"]}
        expect(grid.locator("h3").first).to_have_text("Test ring 14")
        page.goto(origin+"/shop?stock=1&q=zzzzzz")
        expect(main.get_by_text("No matching jewellery",exact=False)).to_be_visible()
        main.get_by_role("link",name="Clear filters",exact=True).last.click()
        page.wait_for_url("**/shop")
        fits()
        assert not errors,errors
        print(f"PASS {width}px: size, breadcrumb, thumbnails, pills, filters, sort, chips, pager, recovery")
        page.close()

    page = browser.new_page(viewport={"width": 320, "height": 900}, java_script_enabled=False)
    page.goto(origin+"/shop/category/rings",wait_until="networkidle")
    main=page.locator("main")
    main.locator("summary").click()
    main.get_by_role("searchbox",name="Search jewellery").fill("Sold-out")
    main.get_by_role("button",name="Apply filters").click()
    expect(main.get_by_role("heading",name="Sold-out ring",exact=True)).to_be_visible()
    assert urlsplit(page.url).path=="/shop/category/rings"
    page.goto(origin+"/shop/category/rings?q=Test&stock=1&page=2",wait_until="networkidle")
    sort=main.get_by_role("combobox",name="Sort by")
    sort.select_option("high")
    assert "page=2" in page.url
    main.get_by_role("button",name="Apply sort").click()
    page.wait_for_url(lambda url: urlsplit(url).path == "/shop/category/rings" and "sort=high" in url)
    assert parse_qs(urlsplit(page.url).query) == {"q":["Test"],"stock":["1"],"sort":["high"]}
    expect(main.locator("h3").first).to_have_text("Test ring 14")
    print("PASS 320px without JavaScript: native Filters and Sort GET preserve the route and approved parameters")
