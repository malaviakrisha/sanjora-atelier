# Phase 4 local storefront

Use [the Phase 3 setup](PHASE3.md) with Node 24.24.0 and npm 11.21.3. Rebuild after changes. Run `npm.cmd test`, `npm.cmd run test:db` and `npm.cmd run test:auth`. These tests use disposable loopback services and synthetic content. The browser script exercises both a guest and an MFA owner.

For a visual review run `npm.cmd run test:auth -- --inspect-store`. The script opens Chrome and pauses on the guest homepage after the owner publishes a sample ring. The plain green image is a generated test swatch. Use the guest tab to compare the two proposals and keep the owner tab intact. Resume in Playwright Inspector to finish the stock, archive and recovery checks. The default manual Auth harness starts empty.

## Directions for owner review

- **A · Rose and ivory** uses Georgia headings, warm ivory #fffaf3 and dark rose #522c36. The home page pairs the headline with an image. Product pages put the photo on the left and details on the right at desktop widths.
- **B · Ink and silver** uses system sans headings, silver #f2f5f6 and ink #193744. A wide heading leads into the product grid. The desktop detail prioritizes specifications on the left. Select B on the homepage and open a featured piece.

These are working layout comparisons. The shared Shop and Help flyouts use the [adapted Navigation Menu](../src/components/lightswind/navigation-menu.tsx). The guest test uses the Shop menu to reach Rings. The empty-store test covers reduced motion, keyboard focus, Escape, touch dismissal and a simulated gateway failure. A logged catalogue error during this deliberate outage is expected. Owner typography, photography, merchandise, brand story, contact information, claims, policies and delivery data remain pending.

## Verify

1. Try the home page, /shop, /shop/category/rings and /shop/product/test-ring. Use the keyboard to search for silver. Try an inclusive maximum of ₹699 and then ₹698.99. Check a 320 px viewport and desktop. Published collections use /shop/collection/[slug].
2. Open Shop with Arrow Down. Escape should restore focus. Switch to Help and use Privacy. Tap outside to dismiss the open menu. Inspect /sitemap.xml. The published product URL appears only while eligible. After the inventory adjustment the open guest tab should change from five to four without a manual reload. After archive the direct product and photo routes must return no listing content. Public copies already downloaded cannot be recalled.
3. Inspect footer destinations. Draft notices must be visible. No real PIN estimate is supplied. Review the [database tests](db/storefront.sql) for pagination, duplicate memberships, hidden groups, availability and search limits.

On any storefront page, scroll down past the header. A slim preview bar should slide in at the top and disappear again when you return to the top. Shift+Tab back up through links and confirm the focused link is never hidden under the bar. A screen reader should read the preview notice only once.

On the home page, Shop by category lists each visible category as a link. With a mouse, hovering a row shows the photo of that category's first Featured product beside the pointer without covering the name. Tab through the rows and the photo should appear beside the focused row. At 320 px each row shows a small thumbnail instead, and tapping opens the category. A category without published products shows no photo.

On the product page, Details starts open and Delivery and cancellation starts closed. Tab from Details should reach Delivery and cancellation without entering the closed links. Use Enter or Space to toggle each section, and the arrow keys, Home and End to move between them. Both sections can stay open together.

On the product page, hover over the photo to try Lens. On touch, tap **Zoom**, then tap a point on the photo. With focus on **Zoom**, use the arrow keys to move the lens and Escape to close it.

## Data boundary

The server uses anonymous calls without account cookies. The new discovery RPC returns only public fields, up to 12 products per page and 1000 pages. It filters by visible main category and visible collection independently. Featured ordering uses existing manual positions and falls back to newest, with an ID tie-break. The sitemap uses batches of 500 slugs. Split before reaching 49500 products. Detail and photo routes resolve the published listing again. The photo route reads only the public WebP derivative. Pages use fresh reads and visible tabs request a refresh every 45 seconds and upon return.

Keep the storefront local and noindex during review. The hosting path retains the opening page. Review the stock calculation cost for large catalogues and verify hosted Storage, origin and cache behaviour before release.
