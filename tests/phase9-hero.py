"""Run only against the Phase 9 loopback preview with synthetic catalogue."""
import argparse
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument("origin")
parser.add_argument("--browser")
args = parser.parse_args()
assert urlsplit(args.origin).hostname in ("127.0.0.1", "localhost") and args.origin.startswith("http://")

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.browser)
    for width, reduced, js in [(1360,False,True),(320,False,True),(1024,True,True),(1024,False,False)]:
        page=browser.new_page(viewport={"width":width,"height":850}, java_script_enabled=js,
            reduced_motion="reduce" if reduced else "no-preference")
        page.set_default_timeout(6000)
        errors=[]
        page.on("pageerror", lambda error:errors.append(str(error)))
        page.goto(args.origin, wait_until="networkidle")
        hero=page.locator("section").filter(has=page.get_by_role("heading",name="Everyday jewellery")).first
        expect(hero).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        expect(hero.get_by_role("link",name="Explore the catalogue")).to_have_attribute("href","/shop")
        links=hero.locator("img").evaluate_all("imgs=>imgs.map(e=>e.getAttribute('src'))")
        assert all(link.startswith("/shop/photo/") for link in links) and len(set(links))<=4
        print(width,reduced,js,len(links),"image nodes",len(set(links)),"distinct sources")
        if width==1360:
            pause=hero.get_by_role("button",name="Pause gallery")
            expect(pause).to_be_visible()
            column=hero.locator(".will-change-transform").first
            first=column.evaluate("e=>getComputedStyle(e).transform")
            page.wait_for_timeout(200)
            assert first!=column.evaluate("e=>getComputedStyle(e).transform")
            page.mouse.move(1050,220)
            page.evaluate("scrollTo(0,110)")
            pause.press("Enter")
            expect(hero.get_by_role("button",name="Play gallery")).to_be_focused()
            expect(column).to_have_count(0)
            hero.get_by_role("button",name="Play gallery").press("Space")
            expect(pause).to_be_focused()
            page.emulate_media(reduced_motion="reduce")
            expect(pause).to_have_count(0)
        else:
            assert len(links)==1
        lead=hero.get_by_role("img",name="Fabricated square colour swatch")
        expect(lead).to_be_visible()
        expect(lead).to_have_attribute("fetchpriority","high")
        assert lead.evaluate("e=>e.naturalWidth>0")
        assert not errors, errors
        hero.get_by_role("link",name="Explore the catalogue").press("Enter")
        expect(page.get_by_role("heading",name="All jewellery")).to_be_visible()
        page.close()
    browser.close()
print("Hero checks passed.")
