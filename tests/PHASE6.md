# Phase 6 payment checks

Phase 6 is in progress. All recorded transactions are synthetic and local. No provider account, hosted environment, scheduler, dashboard setting or production resource was changed. The requester confirmed peer review of the prior implementation. Razorpay Test Mode verification is scheduled after Phase 8 implementation.

## Boundaries

- Checkout calls `beginPayment` only for the signed-in buyer. It checks the current session, origin and order, and rechecks pause and deadline before returning a mapped order. Only the first caller may create an order. An uncertain response leaves a receipt for lookup. Never retry creation manually.
- The [Checkout callback](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) verifies the stored mapping and signature. It cannot confirm an order. The page polls the buyer's own status. An expired reservation can still receive a late payment.
- The [webhook](https://razorpay.com/docs/webhooks/validate-test/) verifies at most 256 KiB of raw bytes before parsing, requires the configured account and event ID, and stores a digest and selected facts. The service role alone can invoke the payment engine. The database locks the order and products before admitting a capture. The same transition handles authenticated lookups.
- A duplicate, cancelled or unfulfillable capture reserves a full refund and queues review mail. The worker checks existing refunds and reuses the intent UUID for [normal refunds](https://razorpay.com/docs/api/refunds/create-normal/). A conflict needs operator review. Never issue a replacement key to bypass an ambiguous submission.
- The owner can inspect up to 100 open cases at `/admin/payments` with current MFA. Treat dispute holds as blocking dispatch. Check the actual [dispute deadline](https://razorpay.com/docs/webhooks/disputes/) in the dashboard. No automated shipment release is implemented.
- `POST /api/maintenance/payments` uses a separate bearer job secret of at least 32 characters. One call claims at most one due order, one inbox event and one refund. Failed lookups leave durable retry work. No scheduler is active.

## Reproduce locally

The concurrent integration check in `tests/db/checkout.mjs` passed on fresh and upgraded databases. Two service sessions competed for the same two-line order. One won creation. Two verified payments followed by simultaneous replay produced one consumed reservation, two line movements and one refund for the extra payment.

Use the pinned Node 24 toolchain and the project's isolated test tools. Run `npm test`, `npm run lint`, `npm run typecheck` and `npm run test:db`. For the build and `npm run check:client`, use the same temporary synthetic marker starting with `synthetic-sentinel-` in the server secret variables, including `SUPABASE_SECRET_KEY`. Run `npm run test:auth` after building. Do not point these checks at a hosted database.

- Passed 12 unit tests, including callback binding, altered bytes, oversized input, malformed JSON, wrong merchant, fact minimization and simulated persistence failure.
- Both database paths passed with 480 matching catalogue entries, matching generated types, PostgREST grants and the existing 135 checkout races per path. Payment SQL tests use isolated rollback scenarios for wrong buyer, lost mapping, duplicate/colliding event IDs, replay, original and late allocation, unavailable stock, cancellation, automatic refund claims, inbox reprocessing and dispute holds. These are sequential payment tests.
- Local HTTP checks passed with synthetic server secrets. Missing job authorization returned 401, the authorized empty batch returned 204, an invalid webhook returned 401 and two valid deliveries left one pending event.
- Type checking, lint, production compilation, package audit and client inspection passed. The build scan inspected 32 files with no synthetic marker found.
- The full browser suite passed after constraining the shared search and cart row at 320 px and moving the test pointer outside the image before exercising hover. It covered account recovery, MFA, catalogue and mobile regressions. It did not open Razorpay Checkout.

## Human setup for the next test

1. Confirm B7 account ownership and the approved stable HTTPS host for a Test Mode webhook. No store domain purchase is needed. Keep the local-only shopper guard in place. A receiving service and the local checkout must use the same isolated test database and merchant. The disposable auth harness is independent and does not accept real keys.
2. With the required human approvals, configure the isolated environment privately using [.env.example](../.env.example). Set `RAZORPAY_ACCOUNT_ID`, `RAZORPAY_KEY_ID` (test prefix), `RAZORPAY_KEY_SECRET`, a distinct `RAZORPAY_WEBHOOK_SECRET` and an independent random `JOB_SECRET`. Verify the isolated Supabase URL, publishable and server keys and exact app origin. Never paste credentials into chat, screenshots or commits.
3. Confirm [automatic capture](https://razorpay.com/docs/payments/payments/capture-settings/) in Test Mode. Configure the approved HTTPS endpoint ending in `/api/razorpay/webhook` for payment authorized, captured and failed, order paid, refund created, processed and failed, and applicable dispute events. Verify the signing secret and delivery history.
4. Use synthetic catalogue, tax and PIN fixtures in isolation. Verify Checkout on mobile and desktop, CSP, callback loss, provider retries, [receipt recovery](https://razorpay.com/docs/api/orders/fetch-all/), late and duplicate payments, refund submission and recovery. Compare the order, payment, movements, refund and dispute deadline against the dashboard. Retain redacted evidence for both developers.

## Remaining engineering and approval gates

Test provider failure and concurrency under load, including provider outages and delayed workers. Finish account-wide paginated backfill of missing provider events, bounded retry escalation, dashboard refund reconciliation and dispute updates, deadline alerts and independent operator notification. Verify actual merchant/key pairing and the receiving environment. Complete B3 exception wording and developer review. B1 and B2 still gate real checkout data. Invoice and mail work is queued only. Delivery, real charges and launch remain outside this phase.
