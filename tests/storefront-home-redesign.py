"""Browser verification of the data-driven Home, only on the synthetic loopback app."""
import argparse
import os
from pathlib import Path
import re
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument("origin")
parser.add_argument("--captures",type=Path)
parser.add_argument("--browser",default=os.getenv("CHROMIUM_PATH"))
args=parser.parse_args()
origin=args.origin.rstrip("/")
parts=urlsplit(origin)
assert parts.scheme=="http" and parts.hostname=="127.0.0.1" and not parts.path
if args.captures: args.captures.mkdir(parents=True,exist_ok=True)

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.browser)
    for width,height,touch,reduced,js in [(320,740,True,True,True),(390,844,True,False,True),
                                         (768,860,True,False,True),(1440,960,False,False,True),
                                         (1440,960,False,True,True),(390,844,True,True,False)]:
        page=browser.new_page(viewport={"width":width,"height":height},has_touch=touch,
            reduced_motion="reduce" if reduced else "no-preference",java_script_enabled=js)
        page.set_default_timeout(8000)
        errors=[]
        page.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname=="127.0.0.1" else route.abort())
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(origin,wait_until="networkidle")
        hero=page.locator("[data-atelier-hero]")
        expect(hero.get_by_role("heading",name="Everyday jewellery")).to_be_visible()
        assert hero.get_by_role("img").count()==1
        photo=hero.get_by_role("img").first
        assert photo.evaluate("img=>img.decode().then(()=>img.naturalWidth>0)")
        expect(photo).to_have_attribute("src","/shop/photo/test-ring")
        expect(photo).to_have_attribute("fetchpriority","high")
        expect(hero.get_by_role("link",name="Explore the catalogue")).to_have_attribute("href","/shop")
        expect(hero.get_by_role("link",name="See new arrivals")).to_have_attribute("href","/shop/collection/new-arrivals")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        gallery=hero.locator("[data-hero-gallery]")
        stage=hero.locator("[data-hero-arch]")
        initial=stage.evaluate("el=>getComputedStyle(el).transform")
        if js:
            bounds=gallery.bounding_box()
            page.mouse.move(bounds["x"]+bounds["width"]*.78,bounds["y"]+bounds["height"]*.34)
            if width>=1100 and not reduced and not touch:
                page.wait_for_function("initial=>getComputedStyle(document.querySelector('[data-hero-arch]')).transform!==initial",arg=initial)
            else:
                assert stage.evaluate("el=>getComputedStyle(el).transform")==initial
            page.mouse.move(1,1)
            page.wait_for_function("!document.querySelector('[data-hero-gallery]').style.getPropertyValue('--hero-rx')")
        else:
            assert initial=="none"

        main=page.locator("main")
        category=main.get_by_role("region",name="Shop by category",exact=True)
        feature=main.get_by_role("region",name="Featured pieces",exact=True)
        arrivals=main.get_by_role("region",name="New arrivals",exact=True)
        collections=main.get_by_role("region",name="Collections",exact=True)
        expect(category.get_by_role("link",name="Rings",exact=True)).to_have_attribute("href","/shop/category/rings")
        expect(feature.get_by_role("link",name="View all jewellery")).to_have_attribute("href","/shop")
        expect(arrivals.get_by_role("link",name="View all new arrivals")).to_have_attribute("href","/shop/collection/new-arrivals")
        expect(collections.get_by_role("link",name="New arrivals")).to_have_attribute("href","/shop/collection/new-arrivals")
        assert category.bounding_box()["y"]<feature.bounding_box()["y"]<arrivals.bounding_box()["y"]<collections.bounding_box()["y"]
        if args.captures and width in (390,1440) and js and not reduced:
            page.evaluate("document.activeElement.blur(); scrollTo(0,0)")
            page.wait_for_function("scrollY===0")
            page.screenshot(path=str(args.captures/f"Home-{width}.jpg"),type="jpeg",quality=88,animations="disabled")
            arrivals.scroll_into_view_if_needed()
            page.screenshot(path=str(args.captures/f"New-Arrivals-{width}.jpg"),type="jpeg",quality=88,animations="disabled")
        if js:
            all_pieces=feature.get_by_role("tab",name="All",exact=True)
            rings=feature.get_by_role("tab",name="Rings",exact=True)
            expect(all_pieces).to_have_attribute("aria-selected","true")
            all_pieces.press("ArrowRight")
            expect(rings).to_be_focused()
            expect(rings).to_have_attribute("aria-selected","true")
            rings.press("Home")
            expect(all_pieces).to_have_attribute("aria-selected","true")
        carousel=arrivals.get_by_role("group",name="New arrivals")
        expect(carousel.get_by_role("link",name="View piece:",exact=False).first).to_have_attribute("href","/shop/product/test-ring")
        controls=carousel.get_by_role("button",name="Next arrival")
        if js:
            expect(controls).to_be_visible()
            current=carousel.locator('button[aria-current="true"]')
            expect(current).to_have_attribute("aria-label",re.compile(r"^Show arrival 1:"))
            if width==1440 and not reduced:
                page.wait_for_timeout(3200)
                expect(current).to_have_attribute("aria-label",re.compile(r"^Show arrival 1:"))
            controls.press("Enter")
            expect(current).to_have_attribute("aria-label",re.compile(r"^Show arrival 2:"))
            expect(controls).to_be_focused()
        else:
            expect(controls).to_have_count(0)
        hero.get_by_role("link",name="Explore the catalogue").press("Enter")
        expect(page.get_by_role("heading",name="All jewellery")).to_be_visible()
        assert not errors,errors
        print(f"PASS Home {width}px JS={js}, touch={touch}, reduced={reduced}: one photo, static fallback, real links, section order and tabs")
        page.close()
    browser.close()
