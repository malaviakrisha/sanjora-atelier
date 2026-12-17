# Phase 7 local order workflow

Phase 7 started on 17 December 2026. Razorpay Test Mode verification is scheduled after Phase 8 implementation. This evidence uses disposable records and synthetic captures. The requester confirmed prior second-developer review. Owner rehearsal remains pending.

See the [eight responses and clarifications](../implementation_plan.md#phase-7-owner-inputs). The owner handles support and delivers directly. No COD scenario, courier integration or third-party tracking number is required.

## What to exercise

1. Open `/account/orders` as a verified customer. Check the recent list, the item names and prices saved with the order, delivery, rounding and refund status. The history displays up to 100 recent orders and omits internal case notes. With a different account the detail should be unavailable.
2. In a synthetic checkout, cancel before payment and check that the hold is released without incrementing stock. Repeat on a separate paid order while processing, before packing is complete. Expect one restock per line and a full refund request including delivery. Refreshing or replaying must have no additional effect.
3. Verify the owner's authenticator in My account. Open `/admin/orders`. Test pause and resume, then inspect an order and reveal the contact. The local implementation uses a five-minute freshness window for manual operations. The server and database check current owner authorization. Contact access creates an audit event.
4. Move a paid order to processing. Confirm cancellation is available to the buyer. Choose Mark Ready to Ship once packing is complete. Confirm cancellation disappears and the API refuses a stale request. Start delivery without a carrier or label. Check the shipping outbox for a single status update and confirm receipt. A dispute or refund must block dispatch.
5. Record physical receipt of a returned parcel before inspection. Restock only after confirming every item is suitable for resale. Keep damaged or incomplete parcels on hold. No automatic RTO deduction or reshipment is enabled.
6. A customer can submit an account deletion request. Duplicate open requests are suppressed. No account or historical record is erased.

## Implementation and evidence

The page routes use shared views in `src/features/orders`. The server actions in `src/server/orders` validate origin and form fields and use the session-bound Supabase client. The [order migration](../supabase/migrations/20261217000100_orders.sql) with the [owner-delivery update](../supabase/migrations/20261217000200_owner_delivery.sql) derives identity in the authenticated RPC, checks owner MFA independently and serializes changes on the order. Stock is locked by product ID before payment. Approved cancellation reserves the remaining refundable amount on the accepted payment. Phase 6 still routes mixed or ambiguous provider refunds to review. A queued refund or email provides no evidence of provider completion.

Use the existing pinned Node toolchain. Run `npm test`, `npm run lint`, `npm run typecheck` and `npm run test:db`. Build and scan with a temporary synthetic secret as described in [Phase 6](PHASE6.md), then run `npm run test:auth`.

- 12 unit tests passed. Lint, type checking, production build and npm audit passed. Client inspection found no synthetic marker in 34 files.
- Local browser tests passed for private order history, keyboard access to the deletion request disclosure, customer denial of owner controls and fresh owner MFA pause and resume. A synthetic captured order with an archived product retained the item snapshot. The customer's cancellation control disappeared at Ready to Ship. The owner started and completed delivery without an AWB. The browser verified the delivered status and history independently. Human rehearsal remains open.
- Both database runs passed with 489 matching catalogue entries, matching types and PostgREST grants. [Order fixtures](db/orders.sql) exercise two customers, owner freshness, cancellation, pause during capture, contact audit, shipment transitions, dispute hold, inspection and request deduplication.
- The [concurrency suite](db/checkout.mjs) races customer cancellation against the owner marking Ready to Ship, checks the winning effects and repeats the checkout and payment races. Both database paths passed.

## Remaining gates and work

- B1 requires owner and CA decisions before issuing invoices, credit notes or tax exports. Fiscal numbering, private downloads and report generation remain open.
- B2 and B3 require delivery proof, loss confirmation and insurance decisions. The approved ₹100 deduction is for eligible post-delivery preference returns only, including free shipping. Waive it for cancellation, non-delivery and product faults. Keep ₹500 as the free-shipping boundary. Check the 5-day preference window and 6-month credit validity. Test cancellation on both sides of the agreed cutoff, zero-cost returns, duplicate requests, partial evidence, hygiene exceptions and the one-exchange limit before activation. The owner handles support. Dispute resolution and manual refund controls remain open.
- B4 and B5 require approved customer communications and privacy procedures. Legal-hold review, controlled erasure, retained records and processor and backup follow-up remain open.
- Verify real Test Mode settlement evidence, mixed refund outcomes, delivery notifications and the owner rehearsal separately. The project has no new hosted resources, active mail worker or production changes from this work.
