# Sanjora Atelier visual pass

This is a local follow-up to the verified Phase 9 patch on main revision 4922b521047a92eeb20a6c892e023ba1d7e92ff7. It does not include the paused Phase 10 checkpoint.

## Design direction

Keep the owner-selected warm rose and ivory styling. Give the storefront a clear order of attention: a readable editorial hero with a shopping action, a quick path to the collection, product photos and price, then the cart. Reuse the existing Lightswind components. Keep short motion at transitions or controls that benefit from it; support touch, reduced motion and a still presentation when animation cannot run.

A deliberately restrained design was informed by the [MotionSites review checklist](https://github.com/Motionsites-AI/claude-skill/blob/main/plugins/motionsites-web-builder/skills/motionsites-web-builder/references/review.md) and the layered, transform-led imagery in [Runway Lookbook](https://motionsites.ai/?prompt=vell-lookbook). It also applies the [shadcn component guidance](https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/SKILL.md) to reusing controls and preserving accessible titles. No reference code, media, scripts or installation commands were used.

The installed offline [Unslop](https://github.com/heydamir/unslop/tree/896748a3220f50b16070b065941d9abba9e9b4f3/skills/unslop) review was used for spacing, readable type and removing duplicated branding on phones. [Hallmark](https://github.com/nutlope/hallmark/tree/04977e15f3dfd6ee4b74c887dac3eb52665d6c92/skills/hallmark) was used to compare the editorial homepage and product-first catalogue, and to check the cart and purchase states in the actual browser captures.

The visual test fixture uses isolated vector swatches to demonstrate the layout. These are not real product photographs and never ship as site assets.

## What changed and what passed

- An editorial masthead, larger display typography, a simpler phone hero and one deliberate desktop motion effect. Existing gallery controls still pause motion and the page uses a still image on phones, when reduced motion is enabled or when JavaScript is unavailable.
- Product cards come into view earlier because the mobile filters are collapsed by default. Individual filters can be cleared. The Zoom control sits on the image on phones, leaving more room for the name, price and purchase action.
- The cart and Drawer share the same thumbnail layout. The cart places the order summary beside items on wider screens, retains touch-friendly quantity controls, and distinguishes a cart that's still loading from an empty cart.
- The storefront information, loading and unavailable states have consistent styling. Draft policy copy did not change.
- All 20 existing unit tests, lint, TypeScript checks, the production build, and the client scan for synthetic secret markers passed.
- Synthetic Chromium checks passed for 320px reflow and keyboard search/pagination, the 390px and 1360px screenshot walkthrough, five responsive masthead/cart widths, desktop and mobile Hero behavior, and the complete 320px and 1280px guest cart interactions. Signed-in checkout, real providers, other browsers and hosted environments were not checked.
- Before and after captures use the same local fabricated listings and ring illustrations, not approved photos. Browser screenshots are not a live link.

## Verify locally

Use the pinned tooling and loopback fixture instructions in [Phase 9](PHASE9.md). Run:

    npm test
    npm run lint
    npm run typecheck
    npm run build
    npm run check:client

Run the existing Phase 9 mobile audit against a freshly initialized fixture before any other request-counting check. The UI walkthrough renders the homepage, product, catalogue, cart and recovery screens:

    python3 tests/storefront-ui.py http://127.0.0.1:3433
    python3 tests/storefront-ui.py http://127.0.0.1:3433 --captures ./local-previews

Browser verification can use the Playwright-installed Chromium or a local executable set with CHROMIUM_PATH.

## Out of scope

Final photos and approved copy, Razorpay, fulfilment, private invoice PDFs, live email, staging/production environments and launch remain pending. No replacement dependencies, provider changes, push or deployment. Additional Lightswind components are not needed for this pass; revisit only if approved real product content or shopper tests reveal a gap.
