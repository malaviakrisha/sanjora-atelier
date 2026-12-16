# Phase 5 cart and checkout checks

Everything here uses synthetic products, accounts, tax rules and PIN coverage on loopback. Nothing connects to a hosted project, a payment provider or real money. Payment is Phase 6.

## What was built

The sixth migration, `supabase/migrations/20261216000600_checkout.sql`, adds:

- **Rule tables.** Versioned `tax_policies` and `service_areas` tables, frozen apart from their `active` flag. The migration inserts no rows. Until CA-approved rules (B1) and owner-approved PIN coverage (B2) are inserted, every quote reports `pricing_unavailable` or `unserviceable` and nothing can be reserved.
- **Cart and address routines.** Own-only routines for the account cart, the guest merge, addresses, quotes, reservation, status and release. Each derives the buyer from the live session row, as the earlier phases do. The definer role sees only the caller's rows through RLS.
- **One pricing routine.** It serves both quotes and reservations, in integer paise. Delivery is ₹50 when inclusive merchandise is below ₹500. Tax is reverse-calculated per line from the inclusive price. The payable total is rounded once to the nearest rupee, with 50 paise rounding up. A quote token binds lines, prices, tax, addresses, the billing choice and both rule revisions. A changed token returns `quote_changed` with the new quote for the buyer to confirm.
- **Reservation, in one READ COMMITTED transaction.** The steps run in this order:
  1. Lock the buyer's profile.
  2. Look up the intent key. The same input replays the earlier result, and changed input returns `conflict`.
  3. Attach an equivalent second-tab key to the live order.
  4. Lock inventory rows in ascending product ID, then the listing rows, then the addresses.
  5. Reprice in fresh statements against `clock_timestamp()`.
  6. Insert the order, lines, the 15-minute hold, the intent mapping and history. Either all of these are written or none are.
- **Ending a hold.** `settle_hold` is the only transition. A deadline is expired at equality. Expiry and release change only reservation and order state, never `on_hand`. Buyers call it on demand through `checkout_status`. The unscheduled worker sweep `app_private.expire_checkouts` uses it as well.
- **`app_private.expire_carts`.** This implements the proposed 30-day inactivity rule. Nothing calls it until B5 is confirmed.
- **Listing ID.** `api.listings` now also returns the listing ID, which the product page needs for Add to cart.

The app adds:

- **Pages and links.** `/cart`, `/checkout` and `/account/addresses`, an Add to cart button on product pages, and a Cart link in the header. All of them stay behind the existing local-preview gate.
- **Server Actions.** They live in `src/features/cart/actions.ts` and call the server-only service in `src/server/checkout`. Each action checks origin and session again. Arguments are validated by `src/lib/validation/checkout.ts`. Lock timeouts retry twice with the same intent key.
- **Guest cart.** It is kept in `localStorage` as IDs and quantities, with one merge key. Every change rotates the key. After sign-in the cart merges once and is cleared only after the server confirms a durable result. Unknown listings are reported, not stored.
- **Stock display.** Visible stock refreshes every 45 seconds and when the tab returns. Adds are checked against current availability. Lowering a short line is always allowed.

## Run the database checks

Windows workspaces keep using the commands in [tests/auth/README.md](auth/README.md). On Linux the same suite runs with Linux builds of the same pinned versions, held under ignored `.tools`:

- PostgreSQL 17.12, from `@embedded-postgres/linux-x64@17.12.0-beta.19`.
- PostgREST 16.8, from its GitHub release.

`initdb` refuses to run as root, so run it as an unprivileged user.

```bash
PG_TEST_BIN=$PWD/.tools/linux/pg/bin POSTGREST_TEST_BIN=$PWD/.tools/linux/postgrest npm run test:db
```

**Expected output.** "Checkout races passed: 100 last-unit pairs, 25 overlapping baskets and 10 owner adjustments" for both the clean replay and the populated upgrade, then "Catalog, privileges and types agree." The hold count printed with it varies with which side wins the owner races.

`tests/db/checkout.sql` covers:

- **Address validation.** The address allowlist, including an injected `gstin` field, an invalid PIN, an unknown state and blank fields.
- **Isolation between two buyers.**
- **Paise matrix.**
  - ₹499.99 → ₹550 with +1 paisa rounding.
  - ₹500 → ₹500.
  - ₹500.01 → ₹500 with −1 paisa.
  - ₹499.50 + ₹50 → ₹550 (the half-rupee tie rounds up).
  - ₹500.49 → ₹500 (−49 paise).
  - Two units, a mixed-HSN basket, interstate IGST, an odd-paisa CGST/SGST split, a missing HSN, no tax policy and an unserviceable PIN.
- **Strict transport.** Rejection of injected `coupon` and `price` fields, fractional, zero, oversized, duplicate and string quantities, and empty or object baskets.
- **Reservation.**
  - The wrong quote token, then a confirmed reserve and a same-key replay.
  - Same key with changed input or a changed address.
  - The second-tab alias, which gets the same order and deadline.
  - The immutable snapshot, owner adjustment below a hold, address edit after quote, price change after quote, pause (replays still answered), a short line blocking the whole basket (zero partial holds) and over-quantity.
- **Expiry.** On-demand expiry with no worker, replay of both tab keys after expiry with an unchanged deadline, a new attempt getting a new order, release and repeat release, and other-buyer denial.
- **Sweep.** It is bounded and runs once. `on_hand` is unchanged and no movements are written.
- **Cart.** Add checks, unpublished lines, merge, replay and conflict, a checked-sum overflow, zero holds from carts, own-cart isolation, the rate limit and anonymous denial.

`tests/db/checkout.mjs` races separate PostgreSQL sessions through an advisory-lock barrier that the coordinator releases only when every contender is waiting:

- 100 pairs on a single last unit.
- 25 overlapping baskets, {X,Y} against {Y,Z}. The loser holds nothing.
- 10 owner write-offs against a checkout. Half the buyers start 50 ms late, and both outcomes must occur.

The checkout throttle counters are reset between pairs in this disposable database only.

## Unit and build checks

```bash
APP_ENV=local APP_ORIGIN=http://127.0.0.1:3000 SUPABASE_SECRET_KEY=synthetic-sentinel-check npm run lint
```

```bash
APP_ENV=local APP_ORIGIN=http://127.0.0.1:3000 SUPABASE_SECRET_KEY=synthetic-sentinel-check npm run typecheck
```

```bash
npm test
```

```bash
APP_ENV=local APP_ORIGIN=http://127.0.0.1:3000 SUPABASE_SECRET_KEY=synthetic-sentinel-check npm run build
```

```bash
APP_ENV=local APP_ORIGIN=http://127.0.0.1:3000 SUPABASE_SECRET_KEY=synthetic-sentinel-check npm run check:client
```

## Browser evidence and its limit

A disposable Linux run, not committed, drove the production build in Chromium against real PostgreSQL and PostgREST. Supabase Auth 2.199.0 could not be built in that container, so a loopback stand-in issued signed session tokens and wrote the matching `auth.sessions` rows. Real Auth was already exercised in Phase 2. Repeat these steps with the Windows Auth harness (`npm run dev:auth`) before sign-off.

The run passed 13 checks:

1. The guest cart stores only IDs and quantities.
2. Carts create no holds.
3. A guest increase is checked against stock.
4. Sign-in merges once and clears the browser cart.
5. A reload does not double the lines.
6. A saved address gives ₹499.99 + ₹50 = ₹550 with +₹0.01 rounding and a CGST/SGST split.
7. Reserve is reachable by keyboard.
8. The 15-minute timer shows.
9. A reload restores the same hold.
10. Cancel releases it.
11. Of two accounts (desktop and a 390 px phone) confirming the last unit at once, exactly one is reserved.
12. After the deadline passes with no sweep, the other buyer reserves at once and `on_hand` is unchanged.
13. There are no console or CSP errors.

## Manual verification

1. Start the Windows harness with `npm run dev:auth` and add synthetic rules in its database:

   ```sql
   insert into app_private.tax_policies values ('synthetic-v1','MH','{"7117":300,"7113":300}',true);
   insert into app_private.service_areas values ('synthetic-v1','{4}',true);
   ```

2. As the owner, publish a test ring priced ₹499.99 and a last-unit item with stock 1, both with HSN 7117.
3. As a guest, add the ring twice and open `/cart`. Try to exceed the stock. Sign in as alice@example.test and return to `/cart`. The guest cart should merge once.
4. Add an address at `/account/addresses` with a PIN starting with 4. At `/checkout`, check that delivery is ₹50, rounding is +₹0.01 and the total is ₹550. Lower the quantity, or add items until the merchandise reaches ₹500, and check that delivery becomes free.
5. In a second private window, sign in as bob@example.test. Put the last-unit item in both carts, open checkout in both and confirm at the same moment. One window should show "Your items are reserved". The other should say the order cannot be reserved.
6. Wait 15 minutes without running any job, or move the hold back as the test harness does. Reload the winner, which should report expiry. The other account can then reserve at once.
7. Open checkout in two tabs of the same account and confirm both. Both should show the same order reference and deadline.

## Open review items

- **Developer review of isolation and locking.** The lock order is profile, then an equivalent order, then inventory by ascending product ID, then listings, then addresses. The worker locks the order, then the hold. Also review the narrowly widened worker grants, which `tests/db/auth.sql` now pins exactly.
- **Accounting rules (B1).** The tax allocation is synthetic and needs CA approval:
  - Per-line tax rounded half up to a paisa.
  - CGST takes the lower half of an odd paisa.
  - Delivery is taxed at the highest line rate.
  - Place of supply is the delivery state.

  The owner and CA must sign the examples before real quotes.
- **PIN coverage (B2).** Coverage is stored as PIN prefixes per revision. The owner supplies the real coverage under B2.
- **Q24 account sync and B5 30-day cart expiry.** Both are built but not activated outside the local preview. The guest cart records `updatedAt` but does not purge yet.
- **Proposed bounds.** These limits are proposals for developer review:
  - At most 50 lines and 10,000 units per line.
  - At most 20 addresses.
  - 120 cart changes, 60 checkout requests and 30 address changes per buyer per 10 minutes.
- **Profile requirement.** The account cart and checkout need a saved profile name, as the Phase 2 profile does.
- **Payment.** Payment, the late-capture path and the gateway states belong to Phase 6.
