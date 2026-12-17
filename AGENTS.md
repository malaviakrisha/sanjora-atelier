# Sanjora Atelier engineering guidelines

## A. Project and priorities

Sanjora Atelier sells everyday silver and anti-tarnish fashion jewellery in India. Two developers collaborate through a private GitHub Free repository with manual peer review.

Apply these priorities in order. Never trade security or correctness for speed.

1. Security and privacy
2. Payment, order and inventory correctness
3. Reliability and data integrity
4. Maintainability and readability
5. User experience and accessibility
6. Performance
7. Development convenience

Instructions are mandatory unless labelled **Prefer**, **Recommended**, **Proposed** or **Pending**. A recommendation grants no approval.

## B. Sources of truth

- Use [implementation_plan.md](implementation_plan.md) for approved requirements, architecture, phase boundaries and acceptance criteria. Use this file for engineering practice and agent conduct. The current request defines the authorized task.
- Read the [decision register](implementation_plan.md#decision-register-and-approved-decision-log). Apply the recorded Q1–40 revisions and A1–A6. B1–B8 gate only the work they affect. Proposals, placeholders and pending owner, CA or legal reviews confer no approval. Use the plan for current authorization and evidence.
- Read the [Phase 7 owner inputs](implementation_plan.md#phase-7-owner-inputs) before changing orders, tracking, tax, claims, privacy or release tests. Delivery is owner-operated. The owner handles support. Packing and Ready to Ship are one event. Omit COD from rehearsals. Only eligible customer-requested returns after delivery incur ₹100 (₹50 each way), including free-shipping orders. Waive fees for cancellation, non-delivery, defects, damage, missing goods and wrong products. For preference requests within 5 days offer six-month credit or one size/design exchange per order, subject to the condition and hygiene rules in the plan. Keep prepaid-only checkout, owner-only administration and the P11 approval gates. Display only an approved public WhatsApp number as plain text. No integration. Do not infer support roles, a second gateway, automated claim denials or a retention schedule.
- On conflict, identify the competing instructions and impact, ask for clarification and pause the affected work. Continue independent authorized work. Never silently change a decision or invent policy, product data, credentials or vendor capabilities.
- Heroku is the selected host. Verify eligibility, credit balance and expiry of the existing student offer before use. Obtain approval before switching to paid Heroku. Use Supabase Free (including production), Resend Free and GitHub Free. Every upgrade or charge requires permission. Resolve B5/B7 region and account ownership conflicts before provisioning. Never assume Mumbai availability or commercial credit eligibility.

## C. Workflow and phase discipline

1. **Before editing**, read the plan, [tracker](implementation_plan.md#progress-tracker), relevant phase card, linked contracts, code and configuration. Inspect files directly. With explicit permission for the relevant Git checks, inspect branch, staged, unstaged and untracked work. Otherwise disclose the skipped Git checks. Identify affected files, dependencies, approval gates, security boundaries and verification. Give a short approach for substantial work.
2. **During work**, stay within the requested task and phase. Codex may choose compatible versions, folders, conventions and routine details within that scope. Preserve both developers' edits and established patterns. Keep unrelated refactors out. Exercise unresolved policy interfaces with synthetic cases only.
3. **Before handover**, compare original and edited files, reviewing the Git diff when authorized, run relevant checks, compare outcomes with acceptance criteria and report gaps. Record approved implementation milestones in the plan, including evidence, reviewer, decisions, risks, issues, tracker and checkpoint. Completion of one phase never authorizes another.

## D. Architecture and code quality

- Keep one Next.js App Router application using React, strict TypeScript and Tailwind CSS. Follow the [directory map](implementation_plan.md#proposed-directory-map) and existing naming conventions. Keep feature UI near its routes, shared primitives in `src/components/ui`, validated inputs in `src/lib/validation` and private services/integrations in `src/server`.
- Default to Server Components. Keep Client Components small and limited to browser state and interaction. Pass only necessary serializable fields. Mark private modules `server-only` and keep them out of client import chains.
- Use Server Actions for same-origin form mutations and Route Handlers for HTTP contracts such as webhooks. Delegate to guarded services. Centralize each business rule and state transition, including paths shared by webhooks and reconciliation. Keep database access and provider calls out of UI components.
- Narrow `unknown` at boundaries and use generated database types. Avoid `any`, unchecked casts and suppression directives. Justify unavoidable exceptions locally. Name values by purpose and unit, such as `totalPaise`. Handle expected conflicts explicitly and surface unexpected failures safely.
- **Prefer** straightforward functions and native stack features. Extract shared code when there is real duplication.
- Remove dead code, unused imports, dependencies made obsolete by the change and unnecessary generated boilerplate. Comment non-obvious reasoning, especially locking and retry decisions.

## E. Security and privacy

- Verify identity, authorization and resource ownership independently on every sensitive server entry and database operation. Derive identity from trusted session claims. UI visibility, route guards and client-supplied IDs confer no authority. Authenticate scheduled jobs separately and restrict what each can invoke.
- Use Supabase Auth with verified email for purchase. Follow the [server-managed session design](implementation_plan.md#authentication-permissions-and-safeguards) with host-only, HttpOnly, SameSite=Lax cookies, Secure over HTTPS, server refresh, verified recovery and allowlisted redirects. Revalidate high-risk sessions. Keep authenticated, cookie-setting and private responses out of shared caches.
- Owner-only admin access requires private membership, current TOTP MFA (`aal2`) and revocation checks at server and database boundaries, including direct RPCs. Never grant roles from editable data. Follow the [two-person recovery procedure](implementation_plan.md#authentication-permissions-and-safeguards). Humans supervise one-time bootstrap with two owner-controlled factors. Loss of both requires verified video identification, second-developer approval, session revocation and audit. Require fresh authorization for manual sensitive actions.
- Use request-scoped, user-authorized Supabase clients for customer and owner work. Isolate the privileged client to narrowly authorized server operations. Never attach customer cookies to it. Keep service-role/secret keys, provider secrets, database credentials and job tokens out of public env variables, bundles, Git, previews and logs. Separate environments and use placeholders in `.env.example`.
- Validate types, sizes, ranges and allowed fields server-side. Reject mass assignment. Parameterize queries, allowlist sorts and destinations, escape untrusted text and enforce a checkout-compatible Content Security Policy. Check browser mutation origins and CSRF protection. Rate-limit authentication, recovery, checkout and expensive operations across instances and direct entry points.
- Restrict uploads to the MFA-verified owner. Stage privately, verify decoded type, byte and pixel limits, re-encode permitted images, strip metadata and publish only approved derivatives under server-generated paths. Enforce Storage policies independently.
- Minimize personal data. Return safe errors with correlation IDs. Redact credentials, tokens, raw payloads, payment secrets and unnecessary personal data from logs, traces, screenshots and reports. Never collect card details, CVV or UPI PINs. Respect B5 and legal holds. Permit unlinking actor identity only via audited erasure, preserving historical facts. Never disable controls to ease development or pass tests.

## F. Commerce, payments and stock

Follow the [transaction and state contracts](implementation_plan.md#database-transaction-and-state-contracts) and [Razorpay lifecycle](implementation_plan.md#razorpay-lifecycle-and-recovery) for every writer, including retries, jobs and operator recovery.

- **Catalogue and cart.** Keep one stock count per listing, separate listings for finishes and fixed sizes, descriptive adjustable/free sizes and multiple category/collection memberships. Refresh visible stock at least every 60 seconds. Recheck on add and checkout. For the proposed Q24 cart, keep guests local and sync signed-in baskets with an idempotent login merge. Confirm sync before activation. Carts never reserve stock. Confirm 30-day inactivity expiry under B5.
- **Checkout.** Require a verified account and owned, serviceable Indian address. Recheck publication, stock, prices, delivery and taxes in integer INR paise. Charge ₹50 below ₹500 and waive it at ₹500 or above on GST-inclusive merchandise before final rounding. Follow [B1 accounting rules](implementation_plan.md#accounting-and-tax-documents) with CA approval before real charges. Reconfirm changed quotes. No selectable variants, backorders, made-to-order, coupons or COD. Allow any available positive whole quantity.
- **Reservation.** Serialize buyer intents and persist every equivalent key against the same order, including cross-tab retries after payment. Reject changed input under a reused key. Atomically reserve the entire basket for 15 minutes. Lock inventory in ascending product-ID order, then use a fresh database read and database clock. Available units equal on-hand minus active, unexpired holds. Reject adjustments below active holds. At the deadline the hold is expired, even with cron stopped. Retries never extend it. Release or expiry never increments on-hand. Keep the hold if another attempt is possible after a failure or browser closure.
- **Payment.** Commit immutable order, line, pricing, tax and address snapshots and hold before creating the Razorpay order server-side. Persist its unique mapping before Checkout. For uncertain creation, require an exact receipt, amount, currency and merchant match before linking. Never issue another payable order while uncertain. Verify the callback signature against the stored order ID. A browser callback alone can never mark an order paid.
- **Webhook.** Verify the Razorpay signature against the bounded raw body with the environment's webhook secret before parsing. Reject invalid signatures. Persist verified events by event ID before acknowledging actionable work. Return non-2xx if persistence fails. Deduplicate both deliveries and underlying financial effects. Reconcile missing, conflicting, delayed or out-of-order evidence via authenticated provider lookup. Never regress a captured payment.
- **Capture.** Verify merchant/environment, linked order/payment IDs, gross amount, INR and captured status. Under locks, consume a valid hold once, bind one payment and commit confirmation, stock movements, history and durable invoice/mail work. For eligible late capture recheck the entire original basket, preserve others' holds, create and consume a distinct allocation at original prices or put it in review and initiate a full refund including delivery within one business day. Never reopen cancelled orders. Automatically refund genuine duplicate captures once. Quarantine mismatches. Show review status immediately, email within an hour and communicate disposition within one business day.
- **Fulfilment.** Keep order, payment, reservation, shipment, dispute and refund states distinct. One parcel, direct owner delivery and an automatic status email on dispatch. Under one order lock allow automatic whole-order cancellation only before the owner marks Ready to Ship (packing complete). Route subsequent requests to owner return review. Immediately release or restore stock once and initiate a full refund including delivery if paid. Block dispatch without funded allocation or with a conflicting cancellation, dispute, financial hold or refund on the accepted payment. Post-dispatch support handles claims and RTO. Require physical return and inspection before restock. See [remedies](implementation_plan.md#delivery-cancellation-and-remedies).
- **Refunds and disputes.** Lock the payment, cap unresolved plus processed refunds at captured principal and import dashboard refunds. Reuse the same intent/key/body after an ambiguous submission. Distinguish a retryable in-progress conflict from a mismatched payload requiring investigation. Verify completion. Refunds alone never restock. Process verified dispute events, protect evidence, alert the owner and observe provider deadlines.
- **Records and mail.** Archive products without altering history. Issue private GST invoice PDFs, linked credit notes and controlled reports with unique financial-year numbering and idempotent issuance. Use Supabase Auth with Resend SMTP for identity messages and a transactional outbox plus Resend API for commerce. Retry with leases and stable keys. Review ambiguous sends. Delete bodies after 90 days, preserving type, order ID, provider ID and dedupe key. A mail failure never reverses a sale.

## G. PostgreSQL and Supabase

- Capture schema, constraints, indexes, grants, functions, Row Level Security (RLS) and Storage policies in ordered SQL migrations under `supabase/migrations`. Avoid dashboard drift. Coordinate migration order, preserve applied history, regenerate types and test both clean replay and populated upgrades in isolation.
- Enforce foreign keys, unique business identities, nonnegative stock, valid amounts and legal transitions in PostgreSQL. Index joins, policy checks and frequent queries as justified. Keep transactions short and external I/O outside them. For existing orders lock the order, sorted inventory, then financial rows consistently. Bound transient retries and preserve operation keys.
- Keep base tables private with RLS enabled. Deny direct client writes, revoke broad default grants and grant only required operations and columns. Check every exposed view and RPC. Restrict definer functions to least-privileged non-login owners, trusted fixed search paths, qualified objects, verified caller predicates and explicit execution grants.
- Use isolated synthetic data for development and tests. Follow the [release runbook](implementation_plan.md#release-and-maintenance-runbook) for compatible migrations, independent encrypted database and Storage backups, restore drills and reconciliation. B6 requires a decision on timing and destination. Razorpay cannot reconstruct an entire lost order. Production recovery belongs to authorized humans.

## H. Frontend and content

- Build mobile-first, semantic, keyboard-accessible pages with visible focus, labelled controls, accessible feedback, reduced motion and loading, empty, error and success states. Reuse approved typography, spacing and tokens. Size and optimize images, supply useful alt text and minimize client JavaScript.
- Lightswind is a [design reference](implementation_plan.md#lightswind-component-selection) only. Ask the developer for each page's selection, prompt and demo/code link during storefront or polish work. For a selected component review the CLI and licence first. Use `npx lightswind@latest add <component>` and never run `init`. Obtain separate approval for every dependency, and owner approval for 3D assets or Pro licences. Review copied code, accessibility and mobile cost before merging. No extra features are authorized by demos.
- Present two directions for owner choice under Q25 and obtain written final approval. Use only approved product images, descriptions, prices, reviews, certifications and brand claims. Avoid generic decorative effects. **Prefer** restrained motion and still images on phones for heavy visual effects.

## I. Git and two-developer collaboration

- **Humans** work on dedicated short-lived branches. Keep implementation commits off `main`. Coordinate shared contracts and migration ordering. Preserve each other's work, resolve conflicts by understanding both edits and retest. The requester handles publication of these two Markdown files.
- **AI agents** require explicit developer permission for each Git operation, including read-only checks, branch changes, staging, commits, pushes, PR operations, merging, branch deletion, force-pushes and history rewrites. Phase approval grants no Git permission. Never discard a collaborator's work without explicit consent.
- **Both developers** use focused commits and PRs with scope, risk and evidence. Require mandatory manual review by the other developer before merging. Coordinate destructive or shared-history changes explicitly. Check branch protections and deployment triggers. Keep secrets, local env files, build output and unrelated files out of Git.
- **Automation** may run only approved jobs within their agreed scope. CI checks or dependency PRs never imply permission to merge or deploy.

## J. Testing and verification

Use the actual package manager, scripts, CI configuration and tools present at the current stage. Select relevant checks from the [verification matrix](implementation_plan.md#verification-matrix) and phase criteria. For documentation-only work check links, scope, consistency and the diff. Use direct file comparisons when Git permission is absent. Never invent commands or results.

- For code, run applicable type checking, lint, production build, unit, integration and end-to-end tests. Add focused regression coverage for changed failure paths. Check dependency advisories, secrets and client bundles for unintended exposure.
- For access changes, test anonymous users, two distinct customers, owner before/after MFA, revoked access and worker permissions. Exercise direct database/API and Storage paths as well as UI, including RLS denials, recovery and private caches.
- Verify group memberships, 60-second stock refresh, cart merge, ₹499.99/₹500/₹500.01, tax rounding, invoice/credit uniqueness and cross-tab replay. Race concurrent buyers, expiry, capture, cancellation, readiness, disputes and refunds. Test late payments both with and without stock, duplicate captures, invalid signatures, missing callbacks, provider outages and post-purge dedupe.
- Verify mobile and keyboard flows for UI changes. Use real isolated integration evidence for provider behaviour. Record passed, failed, skipped and blocked checks separately, with exact blockers and unverified consequences.
- Test Auth exchanges locally in P2. Verify the P6 Razorpay integration in Test Mode after Phase 8 implementation. Postpone domain purchase, Resend setup and Razorpay Live until after local testing. Verify actual controlled mail in P8. P10 covers pre-production only. Humans perform P11 smoke tests under section M.

## K. Dependencies and documentation

**Prefer** existing stack features and established libraries.

Check official documentation against installed versions, especially provider APIs, signatures, retry guarantees and account settings. Review provenance, licence, advisories, install scripts and transitive changes. Explain each new dependency. Preserve the lockfile except for intentional, justified changes. Avoid blind upgrades. Keep affected documentation synchronized and verify changing costs, quotas and plan terms when decisions depend on them.

## L. Developer understanding

For significant work, explain in plain language what changed, why, the important files and their responsibilities, how data crosses components, what protects it and what trade-offs remain. Give reproducible verification steps and expected observations. Explain enough for either developer to maintain the change.

## M. Explicit approvals

Obtain explicit authorization within the scope below. Follow the [handover and release rules](implementation_plan.md#implementation-rules-change-log-and-handover) for the complete decision record.

- **Development.** Each new phase, change to approved stack, architecture or business rules, major dependency, new service or reduction in security requires explicit developer authorization. Explain impact and alternatives first. Preserve the approval already recorded for the current scope.
- **Production boundary.** AI tools must never receive production credentials, run against production or operate real money. For database resets or destructive operations anywhere, production migrations, actual customer/payment data changes, infrastructure or credential changes, deployments, security reductions and production maintenance, secure the other developer's explicit prior approval. Only humans perform production actions.
- **Owner approval** also covers policy changes, prices, stock corrections, out-of-policy refunds, customer-data changes, deletions, planned downtime, all spending and launch. Normal automatic policy outcomes run under their approved rules. After launch the owner can process routine in-policy refunds independently from the dashboard.
- **Emergency exception.** The on-call human developer may pause checkout, roll back a deployment or rotate a leaked key immediately. Report and document the action within 24 hours. The owner may use Pause checkout if developers cannot be reached.
- **Maintenance proposal.** Alternate on-call weeks, respond to outages within four hours and use independent alerts. Confirm the rota, services and costs with the owner. The [runbook](implementation_plan.md#release-and-maintenance-runbook) describes outage and backup duties.
- **Release.** Both developers sign the P10 readiness checklist. A real payment/refund test requires prior approval of the owner and both developers. The owner buys a low-priced hidden test product and a human developer issues the full test refund. Verify webhook, emails, refund and settlement. If declined, record owner acceptance of the untested risks in writing. The owner gives final launch approval.

## N. Definition of done

Finish only when the requested scope is met, security and integrity rules hold, the diff is reviewed, applicable checks pass, necessary documentation is current and limitations are disclosed. Exclude unrelated changes and unapproved features. Report incomplete verification honestly. Mark a phase complete only after its acceptance criteria, manual verification and required approvals are evidenced.

## O. Standard completion report

For substantial tasks, use these headings and keep each answer specific.

1. **Task and implementation status**
2. **Summary of changes** and their purpose
3. **Files created or modified**
4. **Important technical decisions** and trade-offs
5. **Security and data-integrity considerations**
6. **Tests executed and actual results**
7. **Known issues and blockers**, including unverified behaviour
8. **Developer actions required**, including approvals
9. **Brief explanation for developer understanding**, including interactions and manual verification

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
