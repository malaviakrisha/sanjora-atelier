# Phase 9: storefront polish, local review

Base: public Sanjora Atelier main revision [4922b52](https://github.com/malaviakrisha/sanjora-atelier/commit/4922b521047a92eeb20a6c892e023ba1d7e92ff7). This patch starts Phase 9, not production rollout. It uses the existing rose/ivory design and local-only access. It does not change checkout calculations or provider configuration, publish policy copy, add packages or alter the package lock.

## Lightswind selections implemented

The requester supplied the source and requested these five page-specific adaptations. Source was adapted directly without the registry, CLI init or new dependencies. Hero Parallax is a Pro component; the requester confirmed their Pro access for this project. [Lightswind license](https://lightswind.com/license).

| Component | Location | Behaviour |
| --- | --- | --- |
| [Drawer](../src/components/lightswind/drawer.tsx) | Storefront header cart | Bottom sheet on phones, right panel on wider screens, keyboard-accessible stock-aware preview, full-cart link with or without JavaScript. Opening it never reserves or merges items. |
| [Stepper](../src/components/lightswind/stepper.tsx) | Full cart quantity | Usable touch targets and announcements. Disabled at available maximum; a stale saved quantity remains visible and can be lowered. Keyboard and reduced motion supported. |
| [Toast](../src/components/lightswind/toast.tsx) | Add to cart | Feedback after confirmed success or failure, persistent inline screen-reader status, short-lived dismissible notification. Failed browser storage does not say that an item was saved. |
| [Dialog](../src/components/lightswind/dialog.tsx) | Full cart item removal | Removing an item (including decrementing to zero) asks for confirmation. Focus starts on Keep item and returns to the correct control or the cart heading when the original control is gone. |
| [Hero Parallax](../src/components/lightswind/hero-parallax.tsx) | Homepage | Uses published first Featured photos, without stock/demo assets. Phones, reduced-motion settings and no-JavaScript visitors get a still treatment and the same catalogue entry point. |

## Phase 9 changes and limits

- The skip link and completed search/pagination put keyboard focus on catalogue content. Searches do not steal focus if the shopper has already moved to another control.
- The primary homepage image is prioritized. Independent category and new-arrival catalogue reads run together. Real image sizes, mobile device bandwidth and hosted caching still need measurement with approved catalogue media.
- Canonical URLs use the configured origin, not a query or incoming host. Product JSON-LD uses current local listing price in integer paise and listing stock status. Archived fixtures return 404 and are absent from the local sitemap. Preview pages stay noindex and robots.txt disallows crawling; the local sitemap is not advertised.
- No additional Lightswind component is needed to complete this pass. Evaluate optional effects only if real product assets or shopper tests reveal a gap.

## Test locally

Use only fabricated catalogue data. Run `npm ci` with the pinned Node/npm versions, then set:
```sh
export APP_ENV=local APP_ORIGIN=http://127.0.0.1:3433
export SUPABASE_URL=http://127.0.0.1:3432
export SUPABASE_PUBLISHABLE_KEY=synthetic-sentinel-p9
export SUPABASE_SECRET_KEY=synthetic-sentinel-p9
```
Run `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run check:client`. Start `node tests/phase9-fixture.mjs 3432` and `npm run start -- -H 127.0.0.1 -p 3433` in separate local terminals. With Python Playwright and Chromium available, run the mobile audit first (or restart the fixture to reset its synthetic timing trace):
```sh
python3 tests/phase9-mobile.py "$APP_ORIGIN" "$SUPABASE_URL"
python3 tests/phase9-combined.py "$APP_ORIGIN"
```
Other component-specific browser checks are in `tests/phase9-*.py`. If using a custom Chromium binary, set the executable-path variable imported at the start of each script. With Firefox/Safari or real assistive technology, run separate manual checks before sign-off.

## Verification results

- 20 unit tests passed. Lint, TypeScript, the optimized build and the 43-file synthetic secret check passed.
- Chromium confirmed the complete homepage-to-empty-cart guest journey at 320px and 1280px, including Toast, read-only Drawer, quantity Stepper, and cancel/confirm removal with Dialog.
- The Drawer also passed at 390px and in 667px landscape, with keyboard scrolling and focus restoration. Hero passed desktop movement, manual pause, live reduced motion, 320px still and no-JavaScript checks.
- Three 320px mobile view runs on local Chromium with synthetic images measured LCP of 672, 204, 192 ms and observed no layout shift. Category and arrivals calls overlapped. These are loopback measurements, not hosted/Core Web Vitals results.
- Checked 320px reflow, keyboard search/pager focus, canonical and preview noindex, active/sold-out Product data, archived 404, sitemap boundaries and guest checkout redirect.

## Still pending

Phases 6–8 are unchanged: Razorpay Test Mode, fulfilment rehearsal, invoice PDFs, sender/domain approvals and real mail delivery. No payment, mail, external configuration or release was run. Representative owner assets, seller/policy approvals, signed-in journey, coverage on actual devices and a full production audit are still required.
