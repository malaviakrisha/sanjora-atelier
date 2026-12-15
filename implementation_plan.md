# Sanjora Atelier implementation plan

**Planning baseline · 5 December 2026 · Awaiting developer review**

This is the handover document for an Indian jewellery storefront. The owner approves business policy, spend and launch. The developer approves technical milestones and authorizes each phase separately. The project root was inspected, including hidden entries, and was empty before this document was created. Every path, database object and operation described below is proposed. Phase 0 begins only after explicit approval.

## Reading and maintaining this plan

Start with the decision register and progress tracker. Before implementing a phase, read its card together with the schema, transaction contracts, permissions and acceptance tests it references. Record approvals, evidence and changed decisions here. It should be possible to reconstruct why an order was charged, why a unit of stock moved and what the customer saw using the resulting system.

**Jump to** [decisions](#decision-register-and-approved-decision-log) · [costs and compatibility](#technology-compatibility-and-cost-evidence) · [architecture](#architecture-and-access-boundaries) · [database dictionary](#postgresql-design-and-data-dictionary) · [payment lifecycle](#razorpay-lifecycle-and-recovery) · [operations](#environments-deployment-and-production-operations) · [verification](#verification-matrix) · [phase cards](#implementation-roadmap) · [handover](#implementation-rules-change-log-and-handover)

### Progress tracker

| Phase | Name | Technical dependencies | Current status | Completion evidence | Outstanding gate |
|---|---|---|---|---|---|
| 0 | Requirements, architecture and setup | Planning review | NOT STARTED | Agreed baseline, reproducible strict build, environment map | Developer approval to start |
| 1 | Database and security foundation | 0 | NOT STARTED | Replayed migrations, grants, invariant and isolation results | Isolated database |
| 2 | Authentication and authorization | 1 | NOT STARTED | Two-customer isolation, verified email and owner MFA/recovery drill | Test sender for real email, owner custodian for enrolment |
| 3 | Catalogue and inventory administration | 1, 2 | NOT STARTED | Owner can publish and adjust stock with audit evidence | Product-specific disclosure decisions before publication |
| 4 | Customer storefront | 3 | NOT STARTED | Accessible, searchable catalogue and approved content | Owner assets and copy for public release |
| 5 | Cart and checkout | 1–4 | NOT STARTED | Reproducible quote and last-unit concurrency results | B1, B2 for real quotes |
| 6 | Razorpay payments | 5 | NOT STARTED | Test-mode capture, duplicate, late and recovery evidence | B3 for exceptional money disposition, B7 for public test endpoint |
| 7 | Orders and fulfilment | 2, 5, 6 | NOT STARTED | Shipment, cancellation, restock and refund trails | B2–B4 for affected policies and documents |
| 8 | Transactional order email | 2, 6, 7 | NOT STARTED | Delivery, duplicate prevention and recovery evidence | Approved sender and copy |
| 9 | UI, performance and SEO | 4–8 | NOT STARTED | Approved mobile, keyboard, metadata and performance checks | Final brand assets, disclosures and policy copy |
| 10 | Integrated QA and security review | 1–9 | NOT STARTED | Release-candidate evidence and remediation | Policy-specific cases require signed decisions |
| 11 | Production and launch | 10 | NOT STARTED | Restore drill, live smoke evidence and signed go-live | B1–B8 as applicable and owner approval |
| 12 | Post-launch operations | 11 | NOT STARTED | First operations cycle recorded, recurring ownership assigned | Named operator and accepted recovery targets |

Allowed transitions are NOT STARTED → IN PROGRESS → READY FOR REVIEW → COMPLETED. Use BLOCKED only when remaining phase work depends on a missing decision or external action. A change request returns a phase to IN PROGRESS. Record evidence, date and reviewer for each transition. Completion never grants approval to start the next phase.

## Decision register and approved decision log

### Owner-approved baseline

| ID | Decision |
|---|---|
| A1 | Sanjora Atelier serves India, ships domestically and charges INR. An account is required to purchase. Customers can save multiple addresses. Collect name, email, phone and shipping address. |
| A2 | Each jewellery product is one sellable item without size or colour variants. Inventory is finite. Customers may buy any quantity available. No backorders or made-to-order sales. The owner supplies names, prices, descriptions and images and has confirmed image rights. |
| A3 | Standard delivery costs ₹50. Free delivery applies **above** ₹500. On the approved merchandise basis, ₹499.99 and ₹500.00 both incur ₹50, and ₹500.01 ships free. Tax treatment and threshold basis belong to B1. No coupons or discount codes. |
| A4 | Use online Razorpay payments, with a 15-minute checkout reservation and no cash on delivery. Allow cancellations. No voluntary returns, subject to applicable consumer rights. |
| A5 | The business owner is the administrator and must use MFA. Shipping and tracking are managed manually. Publish privacy and shipping policies, terms, cancellation/refund policy and support details. |
| A6 | Use the specified Next.js/React, strict TypeScript, Tailwind, Supabase, Razorpay, Resend and Git/GitHub stack. Use one approved production host. Paid dependencies, business-policy changes and implementation phases need explicit approval. |

### Open issues and blocking owner decisions

“Blocks” identifies the first affected deliverable. An open entry permits work on unrelated tasks and synthetic test cases. Record the dated answer and approving person here before enabling the affected behaviour. Proposed exception handling keeps a case visible to the owner while a policy is unresolved.

| ID | Owner decision in plain language | Why it matters and what it blocks | Evidence needed |
|---|---|---|---|
| B1 | With an Indian accountant, confirm GST registration, selling states, inclusive/exclusive prices, HSN, rates, rounding, tax on delivery, threshold basis, invoicing/credit notes, numbering and record retention. | Affects what the shopper pays and what the invoice must show. Blocks final quote, invoice schema and real payments. Catalogue scaffolding can proceed. | Signed examples including ₹500, interstate/intrastate and a cancellation. Specify invoice issuer and numbering controls if required. |
| B2 | Which Indian PIN codes can the carrier serve? Does each order ship in one parcel? What are dispatch estimates, shipping promises, failed delivery and support procedures? | Six digits establishes format only. Blocks serviceability and published delivery promises. | Owner-supplied allowlist/rules with effective date, supported/unsupported samples and customer-facing wording. |
| B3 | When can a customer cancel? Who approves? What amounts, shipping charges, timing, method, partial-order handling and restocking rules apply? How should captured money be resolved after expiry, duplicate capture or inability to fulfil? | Prevents shipping during cancellation and making an unapproved financial commitment. Blocks automated exception disposition, refund eligibility and public policy. | Worked unpaid, paid, shipped, damaged, unavailable-stock and late-payment examples. Approve refund authority and customer communications. |
| B4 | Confirm business identity, address, customer support and grievance contacts, complaint process, product/material disclosures, remedies and required seller/policy wording with an adviser. | Indian consumer obligations can require a remedy for defective, misdescribed or undelivered goods. Jewellery composition may trigger hallmarking or packaged-goods disclosures. Blocks final product fields where applicable, policy publication and launch. | Approved disclosures, escalation contact, policy versions and sign-off on statutory exceptions. |
| B5 | Who handles privacy requests and incidents? Which fields, processors, regions, notices, legal holds, retention periods, deletion deadlines and age-related rules apply? | Enables a workable deletion process while preserving required accounts and transaction evidence. Blocks production collection and purge schedule. | Approved data inventory, retention schedule by class, notice, contact and incident escalation sheet. |
| B6 | What data loss and downtime can the owner tolerate? Who holds encrypted backups and recovery factors, and who acts if the developer is unavailable? | A lost day of orders has real financial consequences. Blocks launch on Free or selection of an upgrade. | Named custodians, accepted recovery targets and a timed, successful restore. |
| B7 | Approve host, sender/domain/DNS control, authoritative support mailbox and budget for public staging, production, renewals, overages and any backup upgrade. | Enables receipt of real verification links and Razorpay webhooks. Blocks live integrations at the point they need those resources. | Domain ownership, provider account ownership, billing ceilings and explicit spend approval. |
| B8 | Complete merchant onboarding and confirm live payment methods, capture settings, settlement account, refund access and reconciliation responsibility. | Test Mode cannot establish live merchant eligibility or settlement. Blocks launch with live money. | Owner checks dashboard settings and authorizes any real smoke transaction and associated fees. |

Professional review should cover commencement dates as well as the text of the rules. India's DPDP Act and 2025 Rules have phased commencement. Check obligations applicable on launch day, including notice, rights, processors, security and incident reporting. Verify consumer grievance disclosures, itemised total price, applicable packaged-commodity declarations, hallmarking by material/exemption, invoice records and any CERT-In reporting/log location duties with advisers. The plan assumes no tax rate, GST exemption, blanket refusal of remedies or statutory retention period. [DPDP commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf) · [DPDP Rules](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf) · [Consumer Protection (E-Commerce) Rules](https://consumeraffairs.nic.in/sites/default/files/E%20commerce%20rules.pdf) · [CBIC invoice rules](https://cbic-gst.gov.in/gst-invoice-rules.html) · [BIS hallmarking orders](https://www.bis.gov.in/hallmarking-overview/mandatory-hallmarking-order/?lang=en) · [CERT-In directions](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf)

### Non-blocking owner inputs, technical decisions and scope

| Class | Decision and handling |
|---|---|
| Non-blocking N1 | Owner can supply logo, typography, approved images, category labels, copy and alt-text guidance while foundational work proceeds. Record provenance, approval and publication readiness. |
| Non-blocking N2 | Owner can choose catalogue sort order, home merchandising and optional notification wording during storefront review. Use neutral labels in prototypes. |
| Independent T1 | One deployable Next.js application with feature modules. Render public pages on the server. Use client islands for interactive controls. A single deploy and database simplify investigation by one developer. |
| Independent T2 | PostgreSQL transactions arbitrate inventory, money and state transitions. Generate database types from migrations, validate network inputs and use integer paise across interfaces. This keeps concurrent requests consistent. |
| Independent T3 | Store a device-local cart of product IDs and quantities. Reprice on every checkout. Account, address and order data stay on the server. Cross-device carts would add storage and merging without a launch requirement. |
| Independent T4 | Use Supabase Auth plus Resend SMTP for identity mail, Resend API plus a PostgreSQL outbox for commerce mail. Existing database transactions can make a notification durable without another service. |
| Independent T5 | Use one shared internal implementation of each payment/refund transition for webhook and reconciliation callers. Scheduled jobs improve timeliness. Database time and synchronous guards enforce correctness. |
| Proposed, subject to owner cost approval | Vercel Pro for deployment. Supabase Free for development; launch on Free only when recovery, inactivity risk and quotas meet B6, otherwise price Pro. |
| Explicit exclusions | International sales/shipping, COD, variants, backorders, made-to-order, coupons, voluntary returns outside legal obligations, automated couriers, CRM/ERP, accounting suite, microservices, additional databases, Redis, Kubernetes and Docker infrastructure. |
| Deferred only | Cross-device carts, wishlists, advanced analytics, richer search and customer self-service beyond launch scope may be reconsidered on evidence of need. No roadmap commitment. |

## Technology, compatibility and cost evidence

Sources below were checked on 5 December 2026. Figures are published list prices, generally USD before taxes except INR transactions. Separate **verified provider facts** from **project choices**. Final patch pins, account entitlements, renewal quotes, merchant-specific fees, regional settings and actual recovery performance require verification during the indicated phases.

| Component | Verified basis and proposed compatibility check |
|---|---|
| Runtime and framework | Next's support table lists 16.x as supported. Its installation guide requires Node ≥20.9 and its v16 guide TypeScript ≥5.1. Select a patched stable Next 16 release, matched stable React and React DOM 19.2-compatible versions from its peer ranges, matching type packages, and Node 24 LTS (supported by Vercel). The App Router bundles React features selected by Next. Avoid independently pinning React canaries. [Next support](https://nextjs.org/support-policy) · [Next 16 upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16) · [Installation](https://nextjs.org/docs/app/getting-started/installation) · [Node releases](https://nodejs.org/en/about/previous-releases) · [Vercel runtimes](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) |
| Styling and types | Tailwind 4 with its documented PostCSS integration, strict TypeScript from the supported peer range, ESLint CLI with matching Next config. Check Tailwind's modern browser baseline against owner-supported devices. Use Zod for form, action and webhook envelope boundaries. [Tailwind Next guide](https://tailwindcss.com/docs/installation/framework-guides/nextjs) · [Browser support](https://tailwindcss.com/docs/compatibility) · [Zod](https://zod.dev/) |
| Supabase | Managed PostgreSQL version is project-specific. Record server major and use compatible database tools, stable `@supabase/supabase-js` v2 and its documented `@supabase/ssr` pairing, including actual package stability status. Use supported signatures and publishable/secret keys where available. Validate cookie refresh, MFA, grants, migrations and type generation together. [SSR client guide](https://supabase.com/docs/guides/auth/server-side/nextjs) · [API keys](https://supabase.com/docs/guides/getting-started/api-keys) |
| Integrations and tools | Use hosted Razorpay Standard Checkout, Orders/Payments/Refunds APIs, Resend SMTP/HTTPS, native Node cryptography or provider verification helpers. Native fetch suffices for narrow REST calls. Use Node's test runner for compiled TS units, SQL assertions with separate sessions, Playwright for browser flows and axe-core for accessibility. No ORM, external search or queue. |
| Phase 0 version gate | Read current vendor support policies, peer/engine ranges, release notes, security advisories and licences. Select stable patches and lockfile, record exact versions here, reproduce clean install, strict type check, ESLint and production build on Node 24. Check Test Mode integrations in their phases. Re-evaluate an outdated/withdrawn line before approval. No compatibility run has happened yet. |

| Cost class | Commercial use, price and limits | Project response |
|---|---|---|
| Open-source tools | Git, Node, React, Next, TypeScript, Tailwind, Zod, Playwright, axe-core and PostgreSQL have open-source licences suitable for business use subject to their terms. Local tools have no licence fee. | Keep dependency/licence inventory and notices. Use existing hardware. |
| GitHub Free | Free organization/private repository supported. Standard private-repo runners include 2,000 minutes/month and 500 MB artifact storage. Features such as private-repo enforcement can vary by plan. [Plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans) · [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) | Use Linux CI, short artifact lifetimes, no sensitive traces, review-before-merge and manual release approval where automated gates are unavailable. |
| Supabase Free | Two active free projects, 500 MB database/project, 1 GB file storage, 50,000 monthly active users, 5 GB egress plus 5 GB cached egress under the provider's quota rules. Inactive Free projects may pause after one week. Business use of the service is subject to its terms and quotas. Free lacks customer-accessible managed daily restore history/PITR. [Pricing](https://supabase.com/pricing) · [Terms](https://supabase.com/terms) · [Backups](https://supabase.com/docs/guides/platform/backups) | Allocate isolated non-production and production projects within actual organization limits. Track image bytes and traffic. Pro starts at $25/month, includes 7 days of daily backups, and additional project compute can cost more. PITR is an additional cost. |
| Resend Free | Transactional tier lists 3,000 emails/month, 100/day and 3 custom domains. The service agreement covers Free customers. Subject to sender verification, acceptable use and account limits. Pro lists $20/month for 50,000 and removes the daily cap. [Transactional pricing](https://resend.com/pricing?product=transactional) · [Terms](https://resend.com/legal/terms-of-service) | Auth and order messages share quota. Budget verification/reset headroom and alert before exhausting a day's allowance. Verify limits in owner account before enabling the sender. |
| Razorpay | Test Mode simulates payments. Published standard domestic platform fee is 2% plus applicable GST per successful payment, with exceptions by method/contract and no standard setup or annual maintenance fee. [Pricing](https://razorpay.com/pricing/) · [Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) | Reconcile the gross customer charge against order total. Account for fees and settlement net separately. Confirm refund fee treatment, optional instant-refund costs and merchant contract. |
| Production hosting | Vercel Pro starts at $20/month including one deploying seat and usage credit. Extra seats, traffic, functions and image processing can add cost. Hobby is restricted to personal, non-commercial use. Heroku Basic lists $7/month for an always-on web dyno, plus other chargeable usage. [Vercel Pro](https://vercel.com/docs/plans/pro-plan) · [Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines) · [Heroku pricing](https://www.heroku.com/pricing/) | Approve one host. A public staging deployment for this commercial project must also use a permitted plan. Local development can start before any hosting purchase. |
| Business expenses | Domain registration and renewal, carrier and packaging costs, merchant fees, taxes, backup media and professional review depend on owner choices. Domain pricing depends on TLD, registrar and renewal year. | Obtain an actual renewal-inclusive quote. Confirm an existing mailbox can receive customer replies; Resend transactional sending does not supply a staffed support service. |

Indicative monthly fixed service floor with the proposed host and one deploying seat is **$20** using eligible Free services, or **$45** with one Supabase Pro production project. Add domain, taxes, transaction charges, any additional project/seat and usage. These are planning scenarios. No purchase has been authorized. Record thresholds and people who can authorize upgrades in B7.

## Architecture and access boundaries

The browser renders the catalogue and submits purchase intent. A Next.js App Router application on the Node runtime owns pricing, account operations and provider communication. Supabase supplies identity, PostgreSQL and product-image storage. The owner uses the same application through an MFA-protected dashboard. Each effect has one authoritative writer. A payment can survive a disconnected browser or an email outage.

```mermaid
flowchart LR
  subgraph client ["Visitors and owner"]
    browser["Browser"]
  end
  subgraph service ["Application"]
    app["Next.js storefront and server"]
  end
  subgraph datastore ["Supabase"]
    db["PostgreSQL"]
    auth["Auth"]
    files["Storage"]
  end
  subgraph external ["External providers"]
    gatewayPay["Razorpay"]
    mail["Resend"]
  end
  browser -->|"HTTPS"| app
  app -->|"Scoped reads and transaction functions"| db
  app -->|"Sessions and MFA"| auth
  app -->|"Validated product media"| files
  browser -->|"Published image reads"| files
  browser -.->|"Hosted Checkout"| gatewayPay
  app -.->|"Orders and reconciliation"| gatewayPay
  gatewayPay -.->|"Signed events"| app
  auth -.->|"Identity email via SMTP"| mail
  app -.->|"Outbox delivery via API"| mail
```

| Entry or module | Responsibility, access and caching |
|---|---|
| `/`, `/products`, `/products/[slug]`, `/categories/[slug]`, `/search`, policy and contact routes | Server Components read public catalogue projections with published-row filters. Use short-lived public caching and targeted revalidation after committed catalogue edits. Show availability as indicative. Paginate, bound search and allowlist sort fields. Exclude private drafts from pages, metadata, sitemap and image delivery. |
| `/cart`, `/checkout`, `/checkout/result/[id]` | Client cart island and Razorpay launcher. Cart has no personal data. Verified account required for quote, reserve or payment. Result page reads only the authenticated customer's order. Dynamic private responses with `Cache-Control: private, no-store` for sensitive routes. |
| `/auth/*`, `/account/*` | Server Actions handle form mutations. Server-only Supabase SSR client and per-request cookie adapter handle verified identity and refresh. Account pages show own profile, addresses, order history, status, tracking and cancellation requests. Private responses, including redirects/responses setting cookies, bypass shared caches. |
| `/admin/*` | Server Components and actions require owner membership plus current AAL2. Read approved operational projections. Confirm financially sensitive or destructive actions with the item, amount, reason and fresh owner authorization. Keep administrative details and notes out of customer projections. |
| `/api/razorpay/webhook` | Public HTTPS POST, raw-body signature, size bound, durable receipt and quick acknowledgement. No browser session. Separate Test/Live URLs or environment hostnames and secrets. |
| `/api/internal/maintenance` | Host scheduler entry restricted by secret bearer authentication. Bounded batches for holds, inbox, outbox, reconciliation and liveness metrics. Reuse services for authenticated operator recovery. No customer-controlled job selectors. |
| Errors and diagnostics | Map validation, unauthenticated, forbidden/missing, stale quote/stock, rate limit and temporary-provider failure to actionable UI and appropriate HTTP status. Use a generic 404 for inaccessible customer resources. Give a correlation ID for support. Keep stack traces and raw provider errors in restricted, redacted diagnostics. |

Server Components can call server services directly. Server Actions suit same-origin form posts, including address edits and checkout creation. Route Handlers suit provider HTTP contracts, auth token exchange, health and scheduled calls. Use small Client Components for filters needing local state, quantity selection, accessible modals, cart storage and hosted Checkout. Send minimal serializable view models. Mark private imports `server-only`, keep privileged key initialization in a small server subtree, and verify client build output. Payment, inventory and audit assertions belong inside the same database transaction as their writes.

### Proposed directory map

```text
implementation_plan.md                 approvals, decisions, phase evidence and handover
src/app/(store)/                       home, catalogue, product, search and policy pages
src/app/(shopper)/cart/                local cart view
src/app/(shopper)/checkout/            authenticated quote, payment and result
src/app/account/                       protected profile, addresses, orders and tracking
src/app/auth/                          sign-up, sign-in, verify, reset and MFA challenge
src/app/admin/                         protected owner layouts, feature pages and forms
src/app/api/                           Razorpay webhook, internal maintenance and health
src/components/ui/                     shared accessible forms, buttons and messaging
src/features/                          catalogue, cart, orders and admin-specific UI/actions
src/server/auth/                       identity, ownership, owner membership and AAL checks
src/server/db/                         request-scoped clients, narrow RPCs, private job client
src/server/                            checkout, payments, refunds, media, mail and jobs
src/lib/validation/                    transport schemas and safe field allowlists
src/lib/                               pure paise, address formatting and display utilities
src/types/                             generated database and small transport types
src/proxy.ts                           session refresh/routing as required by pinned Next version
supabase/config.toml                   non-secret Supabase CLI/project configuration
supabase/migrations/                   ordered grants, constraints, routines and schema history
tests/unit/  tests/db/  tests/e2e/      deterministic logic, real DB/policy and browser checks
docs/                                  approved recovery/operating instructions when implemented
.github/workflows/                     CI and approved release automation
.env.example                           names and placeholders during Phase 0
```

Co-locate a feature's action and form where this improves readability. Actions delegate immediately to guarded services. Shared client-safe utilities may not import `src/server`. Apply import restrictions, review public environment names and inspect client chunks with known harmless test-secret markers during CI.

### Authentication, permissions and safeguards

1. Use Supabase email/password with confirmation enabled. A server exchange verifies the email/recovery token or PKCE code. Restrict redirect targets to exact configured origins and relative allowlisted paths. Handle expired, reused and link-scanner-consumed tokens with a user-initiated confirmation/resend flow. Password update requires the verified recovery context or a fresh authenticated session. Use generic responses on sign-in/reset and rate-limit resend.
2. Prefer server-managed auth calls throughout this application. Keep both Supabase session tokens in host-only, Secure in HTTPS, HttpOnly, SameSite=Lax cookies with suitable expiry and scope, using a tested server-only refresh path. Supabase's browser-client SSR pattern needs script-readable auth cookies, so using it would change this decision. Verify login, refresh, logout, reset, MFA and concurrent tabs without exposing tokens to JavaScript. Never cache a session-bearing response. Validate claims using supported verification, and revalidate session/user with Auth for high-risk operations and recovery/revocation windows. [SSR guidance](https://supabase.com/docs/guides/auth/server-side/nextjs) · [Session and cookie guidance](https://supabase.com/docs/guides/auth/server-side/advanced-guide)
3. Bootstrap the single existing, verified owner UUID through an approved restricted operator procedure. Membership lives in a private database table. A verified MFA challenge elevates the session to AAL2. Require both membership and the verified JWT assurance level at each privileged server boundary and DB function. Never grant a role using editable profile fields, email address comparison or signup metadata. Isolate initial factor enrolment through a verified owner-controlled handoff; possession of a password on a new device must not suffice to claim the first factor. Provision the membership only after the operator verifies the intended factor under owner control, terminates unexpected sessions and checks the factor list. Apply the same procedure after factor loss. Enrol a second recovery factor where supported, test it, secure dashboard accounts with MFA and keep recovery access under separate custody. Lost factors require verified out-of-band identity, session revocation, audit, supervised re-enrolment and a fresh challenge. [Supabase TOTP MFA](https://supabase.com/docs/guides/auth/auth-mfa/totp)
4. Give public visitors only published catalogue reads. Use a publishable key plus the user's token for customer and owner RPCs. Derive customer ID from the verified database context. Recheck role, ownership, email verification and AAL as appropriate, including direct Data API invocations. Prefer invoker reads where relation grants allow them. For the private base tables in this design, expose narrowly scoped definer RPCs returning only the permitted projection. Use the trusted `email_confirmed_at` identity attribute for a verified-email purchase. Keep anonymous sign-ins disabled for shoppers. Revoke default `PUBLIC` execute and schema/table/sequence privileges and configure default privileges for future objects. Give functions a non-login least-privilege owner, fixed empty/trusted search path, qualified relations and narrowly granted EXECUTE. Apply restrictive grants and RLS together, including view/column exposure and Storage. [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Database functions](https://supabase.com/docs/guides/database/functions)
5. Use a separately constructed server client for provider-verified transitions, job claims, outbox dispatch, operator-approved account deletion and sanitized image publication where privileged access is required. Its secret/service-role bypasses RLS. Isolate these entry points, grant narrowly where possible and explicitly verify allowed input/source. Do not attach user cookies to this client. Owner mutations normally use the owner's session and guarded RPCs. A scheduled machine identity cannot perform an arbitrary customer or admin action.
6. Bound request bodies, item counts per transport packet and query cost without imposing an arbitrary business quantity limit. Validate positive integer quantities and database/provider numeric bounds before multiplication. Use parameterized calls, escaped search input, typed fields and enumerated sorts. Store owner-supplied descriptions as plain text and use React escaping. Permit HTTPS tracking destinations only through approved carrier mappings, with no server fetch of customer URLs. Check Origin/Host on browser mutations and use Next's action protections; enforce CSRF tokens where protection is otherwise absent. GET has no business mutations except provider-designed token exchanges and the dedicated machine-authenticated scheduler endpoint. Protect auth link exchange from scanners and cross-site session confusion.
7. Apply Auth's limits to signup, sign-in, password recovery and MFA. Respect Supabase's trusted-proxy model. Add shared expiring PostgreSQL counters for costly app requests, keyed by account and a short-lived keyed hash of trusted network identifiers where justified. Sensitive public RPCs enforce equivalent limits and stock-hold deduplication themselves. In-memory per-instance counters are insufficient. Protect direct Auth endpoints with provider controls. Test shared-IP fairness, repeated hold abuse, documented provider limits and quota alerts. Additional bot services require evidence and approval. [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits)
8. Serve HTTPS, HSTS after domain verification, `nosniff`, restrictive referrer and permissions policies, and `frame-ancestors` protection. Use route-specific CSP with script nonce or supported hashes, restricted `default-src`, `base-uri`, `object-src`, `form-action`, `frame-src`, `connect-src`, `img-src` and script sources. Load the official Checkout script only on checkout. Derive exact payment frames, network and challenge origins from official integration plus staged Test Mode and enabled methods. Do not grant broad wildcards or publish unverified host lists. Start report-only in staging, remove sensitive report URLs, enforce and test success/failure/issuer authentication. Avoid nonce reuse in cached HTML. [Next CSP guide](https://nextjs.org/docs/app/guides/content-security-policy) · [Razorpay web integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/)
9. Use private staging for uploads and a separate public bucket for approved product derivatives only. Require owner AAL2, enforce byte and decoded pixel limits, inspect actual type, decode and re-encode JPEG/PNG/WebP with a maintained image library such as sharp, strip metadata, reject SVG/HTML/archives and assign server-generated immutable paths. Restrict MIME and size in Storage too. Product publication references only validated objects. Delete unreferenced uploads after grace and check references first. Keep derivatives private until the owner explicitly publishes. Public files can be copied or cached, including after archive. Stage new paths, publish the reviewed derivative at that point, commit the catalogue pointer and clean orphan objects if either system fails. Expose no unpublished originals or personal data. Restrict Next image origins, protocol and paths. [Storage access control](https://supabase.com/docs/guides/storage/security/access-control)

### Secrets, customer records and incident handling

| Classification | Values and handling |
|---|---|
| Public | Canonical site URL, Supabase project URL and publishable/legacy anon key if needed, Razorpay Key ID. Return only what a page needs. Publishable identifiers confer no write authority without policy checks. |
| Private | Supabase secret/legacy service-role key, migration/database credentials, Razorpay key secret, current/previous webhook secrets, Resend API and SMTP credentials, cron bearer, rate-limit HMAC key and backup encryption keys. Isolate by environment and role in provider secret settings. Keep recovery material outside the deployment. |
| Implementation controls | Phase 0 `.env.example` contains placeholders only. Ignore local secret files, keep secrets out of shell history, logs, fixtures, Git, client bundles, preview builds and build-time diagnostics. Restrict provider dashboards and GitHub releases to named MFA-protected accounts. Validate required env values per runtime, environment and feature before enabling it. |
| Rotation and recovery | Inventory each key's custodian, consumers and revocation method. Issue replacement, deploy to correct environment, verify a harmless operation, revoke old key and record time. Keep previous Razorpay webhook secret only through the documented retry/replay overlap with bounded handling. For suspected compromise contain and revoke promptly, reconcile affected periods, invalidate sessions where applicable and review access. Test access recovery using owner-held credentials and protected vendor recovery channels. |

Collect contact and delivery details only for defined purposes. Keep payment account secrets, card numbers, CVV and UPI PINs entirely with Razorpay. Use TLS, restricted provider access, encryption for backups, and minimum customer projections. Logs contain correlation IDs, pseudonymous/internal IDs, transition codes, timings and error classes. Redact email, address, phone, tokens, headers, payloads and query strings from logs, traces and screenshots. An audit record must be understandable without reproducing personal data.

On an authenticated deletion request, verify identity, revoke access, resolve open orders/refunds/legal holds and record a restricted disposition. Delete addresses/profile and Auth identity when authorized, dissociate historical customer references and redact unnecessary snapshot fields after their approved retention window. Keep only required tax/payment evidence with restricted access. Track processor deletion and backup ageing, and reapply deletion/hold records after restoration. Explain the process and any legally required delay to the customer. B5 determines durations and escalation.

### Security risk register and threat model

Use the OWASP four-question process at each trust-boundary change. Model anonymous customers, malicious authenticated users, compromised owner credentials, forged provider messages, leaked secrets and operator mistakes. Assets include identity tokens, personal data, stock, money, media, backups and audit evidence. Boundaries are browser ↔ app, app ↔ Supabase, external provider ↔ webhook, CI ↔ production and human ↔ privileged console. [OWASP threat modelling](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html)

| Risk and surface | Prevent/detect | Residual risk, owner and evidence |
|---|---|---|
| High · account takeover, reset abuse, spoofed owner | Verification, provider throttles, TOTP/AAL2, protected enrolment/recovery, independent checks | Support social engineering. Owner/developer rehearse recovery and revoked-session denial in P2. |
| High · cross-customer reads, direct RPC calls, mass assignment | Per-operation RLS/grants, typed allowlists, database identity, private projections and no public role mutation | New endpoints can reopen access. Developer runs two-account matrix for each migration. |
| High · forged or replayed payment/refund, stale state | Raw-body HMAC, linked IDs/INR/amount, dedupe, monotonic transitions, API reconciliation | Missed events or conflicting facts require owner-visible review, P6–7. |
| High · last-unit race, abandoned hold, double restock | Row locks, database clock, one transition procedure, item-level restock cap | Multi-SKU deadlocks/timeouts need bounded retry. Developer runs concurrent SQL sessions, P5–7. |
| High · exposed credentials, compromised dependency/build | Server-only modules, scoped CI, lockfile, advisories, restricted production deploys and rotation | Third-party compromise. Developer checks dependency and bundle reports each release. |
| High · data loss, provider outage, silent recovery gaps | Encrypted tested backups, object copies, restore reconciliation, distinct environments and alerts | Free-tier data loss window and manual work. Owner signs B6 against measured drill. |
| Medium/high · script injection, forged requests, arbitrary URLs or uploads | Escaping, CSP, origin checks, allowlists, re-encoding, private upload stage and parameterized queries | Hosted payment UX or new image format can change controls. Review staged checkout and upload denials. |
| Medium/high · bot reservations, costly searches, mail exhaustion | Shared throttles, one active equivalent intent, bounded queries and queue monitoring | Legitimate high traffic may hit quotas. Owner reviews alerts and approves capacity. |
| High · sensitive data copied through cache, audit, backup or logs | Public-only cache keys, no-store sessions, redaction, encrypted copies, access reviews and retention | Test with two sessions, scrub logs and drill deletion recovery before launch. |

## PostgreSQL design and data dictionary

Migrations are the record for tables, functions, triggers, indexes, policies, grants and bucket policies. Apply each migration to a clean isolated project and an upgrade fixture. Inspect effective privileges through both SQL roles and the Data API. Design below specifies the base schema. B1/B3 determine any further required invoice, tax-breakdown or partial-cancellation records before enabling those features.

**Notation.** `id` means UUID primary key with database-generated UUID unless a row specifies a shared/composite PK. `ts` means `timestamptz`, `at` means `created_at ts` default database `now()`. `?` permits NULL and defaults to NULL. Other fields are required, supplied on insert unless a default is shown. State fields are text with CHECK allowlists given in the state contract. PKs and unique keys have their own indexes. Listed indexes are additional; index referencing FK columns unless already the leading columns of a listed index/PK. Use UTC instants in storage and IST for customer display. Money uses bigint paise, quantity uses positive int, checked arithmetic uses a widened intermediate. Validate safe integer/provider ranges before serializing to Razorpay. Codes/slugs/IDs use constrained lengths, names and required text are trimmed and non-empty. Use explicit FK actions. Default is RESTRICT, cascade only disposable children and SET NULL only explicitly nullable historical actor references.

**Access notation, by verb.** All application base tables have RLS enabled and live in a schema outside the exposed Data API. Anonymous and authenticated roles have no direct INSERT, UPDATE or DELETE; private tables also have no direct SELECT. The following codes specify the only allowed application operations through narrowly granted projections/functions. Keep domain tables owned by a migration role. Data-access routines that require private tables use a distinct non-login function owner with limited column/table grants and narrowly scoped RLS policies, without BYPASSRLS or table ownership. Use the authenticated caller's claims for self/owner rules. For pure reads where invoker privileges suffice, keep invoker semantics. Privileged worker writes use separate internal-only grants; document any unavoidable bypass. Underlying grants and RLS are tested independently. Where access is delegated through a definer function, it must enforce the same predicate on every call, including every inserted or updated row. Public/owner view results must have explicit column lists. Never expose an unrestricted definer view.

| Code | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| C | Public published rows/columns; AAL2 owner can read drafts | Owner AAL2 catalogue action | Owner AAL2 catalogue action | Archive products/categories. Owner may detach an unreferenced image. |
| U | Current verified user's own rows | Own validated profile/address | Own allowlisted fields | Own saved address; guarded erasure workflow for profile |
| O | Customer sees own safe summary/items/history/tracking. Owner AAL2 sees required operational details | Restricted transition functions | Restricted transition functions | Retention operator only after holds clear |
| W | Private worker, subject-specific support projection for owner AAL2 where stated | Only named trusted function | Only named trusted function | Scheduled retention only |
| L | Restricted named operator or AAL2 audit reader where specified | Append through audited functions | Denied | Restricted retention operator per schedule |

Retention classes are **account** (until superseded/deletion), **catalogue** (archive while referenced), **order** (B1/B5 accounting, grievance and legal holds), **ops** (bounded operational investigation/retry window agreed under B5), and **audit** (restricted B5 security/legal schedule). Disable purge until signed durations exist. For financial actions, audit has no user-accessible edit or delete; log exceptional maintenance separately. Dedupe keys have a retention horizon at least as long as all accepted replay/reconciliation windows; durable financial uniqueness lasts with the financial record.

| Table, purpose | Columns and relationships | Constraints and indexes | Access and retention |
|---|---|---|---|
| `profiles` · customer contact, Auth owns email | `user_id uuid PK → auth.users ON DELETE CASCADE`, `full_name text`, `phone text?`, `at` | Normalize a supplied phone to an internationally dialable format, including +91 numbers; require verified email, delivery name and usable phone at checkout. PK serves lookup. | U. Profile created after verified signup/onboarding. Account. |
| `addresses` · multiple saved destinations | `id`, `user_id uuid → profiles CASCADE`, `recipient text`, `phone text`, `line1 text`, `line2 text?`, `city text`, `state_code text`, `pin text`, `country char(2)='IN'`, `at` | India only, six-digit Indian PIN stored as text, valid state and normalized phone. Index `(user_id,created_at)`. | U. Ownership cannot be edited. Account; edits never mutate order snapshots. |
| `admin_members` · fixed business owner | `user_id uuid PK → auth.users RESTRICT`, `singleton boolean=true`, `at` | UNIQUE singleton with CHECK true allows one owner. No signup path. | W. Membership check returns boolean for caller; insert/remove only approved bootstrap/recovery operator, audited. Retain while owner is active. |
| `categories` · navigation | `id`, `slug text`, `name text`, `published boolean=false`, `at` | Unique lowercase URL-safe slug. Hide category and its products from browsing when unpublished. | C. Catalogue. |
| `products` · one sellable item per product | `id`, `category_id uuid → categories`, `slug text`, `name text`, `description text`, `price_paise bigint`, `published boolean=false`, `at`, `updated_at ts=now()` | Unique slug; positive price within gateway bounds. Index `(category_id,published,id)`. Index search expression only if measured with representative volume. Set updated timestamp on write. | C. Archive, preserve FK. Catalogue. |
| `product_images` · approved derivative references | `id`, `product_id uuid → products`, `object_path text`, `alt text`, `position int`, `at` | UNIQUE path and `(product_id,position)`; nonnegative position and permitted object path. Publish requires at least one validated derivative and appropriate alt text. | C, public only through published product. Catalogue; separate Storage object lifecycle. |
| `inventory` · unsold physical units, including held stock | `product_id uuid PK → products`, `on_hand int=0`, `updated_at ts=now()` | `on_hand ≥ 0`. One row created with each product. All writers lock this row before changes; effective held quantity computed below. | W. Public gets availability only; owner reads count and adjusts through audited delta function. Catalogue. |
| `orders` · checkout intent, contact/price snapshot and commercial state | `id`, `user_id uuid? → auth.users SET NULL`, `intent_key uuid`, `input_hash text`, `receipt text`, `provider_order_id text?`, `gateway_state text='new'`, `state text='awaiting_payment'`, `currency char(3)='INR'`, `merchandise_paise bigint`, `shipping_paise bigint`, `tax_added_paise bigint`, `total_paise bigint`, `contact_email text?`, `shipping_snapshot jsonb`, `pricing_snapshot jsonb`, `accepted_payment_id uuid?`, `at`, `updated_at ts=now()` | Unique `(user_id,intent_key)`, receipt ≤40 unique, provider order unique when present. Unique `(id,accepted_payment_id)` plus composite FK `(id,accepted_payment_id) → payments(order_id,id)` after both tables exist. Currency INR; nonnegative components, positive total = merchandise + shipping + incremental tax. At purchase require contact email and typed recipient/address keys. Only the B5 retention routine may clear personal fields or replace the snapshot with an approved redacted shape after the hold period. Index `(user_id,created_at)` and `(gateway_state,updated_at)`. | O. Customer never sets totals/IDs/states. Order; restrict snapshot visibility and redact under B5. |
| `order_items` · immutable purchased lines | `order_id uuid → orders`, `product_id uuid → products`, `name_snapshot text`, `unit_paise bigint`, `quantity int`, `tax_snapshot jsonb`, `restocked_qty int=0` | PK `(order_id,product_id)`; positive price/quantity; `0 ≤ restocked_qty ≤ quantity`. Quantity and unit price agree with pricing snapshot; checked aggregate equals merchandise subtotal. Index `(product_id,order_id)`. | O. Snapshot fields write-once, restock through approved transition only. Order. |
| `reservations` · one all-or-nothing hold over an order's lines | `order_id uuid PK → orders`, `held_at ts` set by DB, `expires_at ts` set by DB, `state text='held'`, `changed_at ts=now()` | Deadline equals held_at + 15 minutes; immutable. Partial index `(expires_at,order_id)` for held rows. Lines and reservation stored atomically. | W. Owner/customer get own deadline and effective status through order summary. Order or archive after financial reconciliation per B5. |
| `payments` · a row per provider payment attempt | `id`, `order_id uuid → orders`, `provider_payment_id text`, `amount_paise bigint`, `currency char(3)`, `state text`, `at`, `verified_at ts?` | Unique provider payment ID and `(order_id,id)`. Positive amount, INR for accepted records; mismatched observations quarantined in inbox/exception workflow. Index `(order_id,state)` and pending verification age. | O with gateway identifiers restricted to operators. Only verified gateway/reconciliation transitions can bind captured money. Order. |
| `refunds` · durable return-of-funds requests | `id`, `payment_id uuid → payments`, `request_key uuid`, `business_key text`, `provider_refund_id text?`, `amount_paise bigint`, `reason_code text`, `state text='requested'`, `at`, `updated_at ts=now()`, `next_attempt_at ts?` | Unique request key, provider refund ID and `(payment_id,business_key)`; positive amount. Under payment lock, outstanding plus processed refunds ≤ captured amount. Index `(state,next_attempt_at)`. | O, requester sees safe status via own order. Only authorized decision creates intent; worker submits/verifies. Order. |
| `shipments` · manual parcel tracking | `order_id uuid PK → orders`, `state text='unshipped'`, `carrier text?`, `tracking_ref text?`, `dispatched_at ts?`, `delivered_at ts?`, `updated_at ts=now()` | Dispatch requires carrier and dispatch time; tracking required if owner selected trackable service. Delivery time cannot precede dispatch. Index `(state,updated_at)`. | O. Owner AAL2 transitions. Launch design assumes one shipment per order pending B2. Order. |
| `order_history` · append-only commercial/fulfilment/cancellation timeline | `id`, `order_id uuid → orders`, `event_key text`, `kind text`, `from_state text?`, `to_state text`, `actor_id uuid? → auth.users SET NULL`, `reason_code text?`, `at` | UNIQUE `(order_id,event_key)`, index `(order_id,created_at,id)`. Validate kind/state combination; system events may omit actor. Cancellation request/decision uses its own event key. | L with customer-safe own-order projection. Internal case codes restricted. Order. |
| `webhook_events` · durable signed-event inbox | `event_id text PK`, `kind text`, `entity_ref text?`, `provider_order_ref text?`, `facts jsonb`, `body_digest text`, `state text='pending'`, `attempts int=0`, `due_at ts=now()`, `lease_until ts?`, `lease_token uuid?`, `at` | Nonnegative attempts, allowlisted minimal facts; index `(state,due_at)` and `entity_ref`. Event identifiers from provider, immutable digest. | W. Signature verified before insert. Ops; retain dedupe tombstone across allowed replays. |
| `email_outbox` · committed commerce notifications | `id`, `order_id uuid → orders`, `event_key text`, `template text`, `recipient text`, `message_data jsonb`, `state text='pending'`, `attempts int=0`, `due_at ts=now()`, `lease_until ts?`, `lease_token uuid?`, `provider_message_id text?`, `at` | Unique event key, provider message ID when present; nonnegative attempts, allowlisted template and minimal immutable template inputs. Index `(state,due_at)`. | W. Receiver fixed from transaction snapshot. Ops; purge content early, retain dedupe evidence. |
| `admin_audit` · changes to stock, products, refunds, roles and sensitive reads/exports | `id`, `actor_id uuid? → auth.users SET NULL`, `actor_kind text`, `operation text`, `target_type text`, `target_ref text`, `request_id uuid`, `change_summary jsonb`, `at` | Unique `(request_id,operation,target_type,target_ref)`. Index `(target_type,target_ref,created_at)`. Actor kind allowlisted; redact changes, log inventory before/after and adjustment reason. Generic references preserve audit after archive. | L. AAL2 owner can inspect; separate retention privilege. Audit. |
| `reconciliation_cases` · unresolved or unmatched financial/stock evidence | `id`, `case_key text`, `kind text`, `order_id uuid? → orders`, `provider_ref text?`, `observed_facts jsonb`, `state text='open'`, `at`, `updated_at ts=now()`, `resolution_code text?` | Unique case key scoped by provider entity and issue; state open/reviewing/resolved. Index `(state,updated_at)`. Restrict facts to identifiers, amount/currency/status, detection time and reason. | W. Verified worker opens/updates, owner AAL2 investigates via restricted projection and records audited resolution. Financial cases follow order retention; otherwise ops. |
| `rate_buckets` · expiring shared abuse counters | `scope text`, `subject_hash text`, `window_start ts`, `hits int=0`, `expires_at ts` | PK `(scope,subject_hash,window_start)`. Nonnegative hits, expiry after start, index `expires_at`. Atomic increment. | W. Short-lived ops; bound key count and clear on expiry. |
| `privacy_requests` · verified rights requests, record holds and disposition | `id`, `user_id uuid? → auth.users SET NULL`, `order_id uuid? → orders`, `kind text`, `state text='received'`, `reason_code text?`, `due_at ts?`, `at`, `resolved_at ts?` | Kind from erasure/access/correction/hold, state received/verified/deferred/completed/declined. At creation require an identified subject or order. Index `(state,due_at)` and associated subject/order. Enforce open legal holds in purge routines. | W. Customer may submit own request through a guarded action. Privacy operator or owner AAL2 sees minimal case data and records an audited decision. Retain disposition under B5, then erase. |
| `job_progress` · bounded backfill cursor and last healthy run | `job_name text PK`, `cursor_value jsonb?`, `last_success_at ts?`, `lease_until ts?`, `lease_token uuid?`, `last_count int=0` | Allowlisted job name, nonnegative count, paired lease fields. PK supports job lookup. Advance cursor only after durable completion of the page. | W. Worker claims/updates; AAL2 owner sees health summary. Keep latest checkpoint for each configured job. |

Supabase manages `auth.users`, sessions, factors and Storage metadata. Manage users via Auth APIs and object bytes via Storage APIs. A transient cart, derived stock availability and derived aggregate payment/refund status need no separate tables. Published stock reads expose only the minimum availability signal. If GST invoices or partial fulfilment are required, approve the specific document schema and migrations before enabling the dependent path.

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : owns
  AUTH_USERS ||--o| ADMIN_MEMBERS : authorizes
  PROFILES ||--o{ ADDRESSES : saves
  AUTH_USERS o|--o{ ORDERS : places
  CATEGORIES ||--o{ PRODUCTS : groups
  PRODUCTS ||--o{ PRODUCT_IMAGES : illustrates
  PRODUCTS ||--|| INVENTORY : counts
  PRODUCTS ||--o{ ORDER_ITEMS : snapshots
  ORDERS ||--|{ ORDER_ITEMS : includes
  ORDERS ||--|| RESERVATIONS : holds
  ORDERS ||--o{ PAYMENTS : attempts
  PAYMENTS ||--o{ REFUNDS : funds
  ORDERS ||--o| SHIPMENTS : ships
  ORDERS ||--o{ ORDER_HISTORY : records
  ORDERS ||--o{ EMAIL_OUTBOX : notifies
  AUTH_USERS o|--o{ ADMIN_AUDIT : acts
  ORDERS o|--o{ RECONCILIATION_CASES : investigates
  AUTH_USERS o|--o{ PRIVACY_REQUESTS : submits
  ORDERS o|--o{ PRIVACY_REQUESTS : concerns
```

`webhook_events` can precede any local provider mapping and stores external references for later reconciliation. `rate_buckets` and `job_progress` have no customer FK. Cases may be opened before their local order is identified. `admin_audit` links to affected entities by stable internal references. Payment acceptance is a separate, single pointer from the order to a captured payment belonging to that same order.

### Database transaction and state contracts

**Money and checkout.** The client sends product IDs, quantities, owned address reference, quote revision and a persistent checkout intent UUID. Never accept price/discount, tax, delivery charge, total, paid status or user ID from the cart. Aggregate duplicate IDs safely or reject malformed lines. Resolve catalogue publication, fulfilment eligibility and current unit prices server-side from the DB; check saved-address ownership and serviceability and bind the address and contact snapshot. Use approved B1 examples to separate included tax disclosures from tax added to the payable total. Compute merchandise and delivery in paise, using 5,000 shipping and a strict threshold of 50,000. Present a fresh itemized quote for confirmation when its version, address, prices or terms change. The DB routine recomputes and compares the quote under consistent locks before writing snapshots. Snapshot recipient, phone, postal fields, email, unit names/prices, tax basis, shipping/tax policy version and totals. A deferred constraint trigger or validated transaction routine plus revoked bypass writes verifies line totals and cross-table invariants at commit.

**Reserve.** In one PostgreSQL READ COMMITTED transaction serialize equivalent checkout attempts for the authenticated buyer (lock their profile row). Same intent and input returns the previous result; same intent with different canonical input returns conflict. For an equivalent active quote/cart/address submitted in two tabs, reuse the same payable order and deadline. A new deliberate purchase after the first completes starts a new intent. Coordinate catalogue/price and address edits with the snapshot read, using row locks or checked revisions. Acquire inventory locks for every SKU in ascending product ID order. After all locks are acquired use a fresh DB statement/snapshot and wall-clock time to sum quantities in other `held` orders with `expires_at > clock_timestamp()`. Available = on_hand minus effective holds. Recheck the entire basket, then insert order, immutable lines and a hold, or roll everything back. Set one deadline from database time after acquiring locks. Never release a partial basket. Use bounded lock waits/retries with the same intent key. [PostgreSQL row locks](https://www.postgresql.org/docs/current/explicit-locking.html)

**Finalize or release.** For an existing order lock that order first, then involved inventory rows in the same sorted order, then its payment/refund rows in a documented order. All writers use this ordering, including cancellation, stock adjustment and reconciliation. Keep network calls outside transactions. Never lock another order when calculating effective holds. Verified capture consumes only a still-active reservation after checks performed **after lock acquisition**. Decrement on_hand once for every line, mark hold consumed, bind the one accepted payment, confirm order and append history/outbox atomically. An expiry at equality is already expired. Expiry/release changes only reservation state; on_hand had never fallen. New checkouts ignore expired holds immediately, even if the scheduler is offline. The expiry worker locks and rechecks an order before marking it expired. Retry only transient serialization/deadlock errors within a bounded budget.

**Exception handling.** After expiry, a captured payment is a financial fact. Record it as captured and surface `payment_review`, block fulfilment and notify the operator. Never displace another buyer's hold. Default operational treatment is to hold for the B3-approved refund/disposition. Any approved reallocation requires a fresh, all-lines atomic availability check and explicit history; keep this disabled until its separate transition and tests are approved. Treat unexpected extra captures as separate funded liabilities without rebinding the order or consuming stock twice. Mismatched amount, currency or merchant mapping stays quarantined with a correlated case for provider lookup and accounting follow-up. Never discard money because an order was cancelled, expired or restored from backup.

**Refund balance and idempotency.** Lock the payment for all refund creations and reconciliations, including dashboard-originated refunds. Count requested, submitting, unknown, pending and processed amounts against captured principal. A timeout keeps the amount encumbered. A verified terminal failure releases it. Prefer the app as the sole initiation path. If an emergency requires a dashboard refund, pause competing app submissions for that payment and reconcile before resuming. Stock restitution has its own dedupe key and physical evidence.

**Stock corrections.** An owner adjustment locks affected inventory, recomputes live holds and rejects a resulting on_hand below zero or below outstanding holds. Archive a product to stop new sales, preserve existing financial commitments. A cancellation before consumption releases the hold. After consumption, restock only verified resalable quantities under B3, under the order and product locks, increasing on_hand and `restocked_qty` with an immutable event key. A refund alone never adds inventory. A shipped or lost item needs an explicit physical disposition. Use one request key so a repeated owner click cannot add stock twice.

| State dimension | Permitted transitions and evidence |
|---|---|
| Commercial order | `awaiting_payment → confirmed / expired / cancelled / payment_review`. `expired / cancelled → payment_review` on late capture; preserve original reason in history. `confirmed → cancellation_requested → confirmed / cancelled` after decision; requesting pauses dispatch. A funded exception on an already confirmed order opens a payment-specific case while keeping the valid accepted order intact. `payment_review → cancelled` after approved resolution, or `→ confirmed` only with separately approved allocation. Refund and shipment state remain independently visible. |
| Gateway provisioning | `new → creating → linked`; ambiguous response `creating → unknown → linked` after lookup. Definitive absence/failure can allow `→ new` only after safe reconciliation. Dispatch one leased/single-winner call per order; use update time to detect abandoned work. |
| Payment attempt | Record `created / authorized / failed / captured` from verified facts or API. Accept direct observation of later states. Authorized is insufficient for fulfilment. Handle a conflicting failure/late authorization by fetching canonical state; a delayed lower-state event cannot roll back captured money. One accepted captured payment per order. A refunded payment retains its captured amount and refund ledger. |
| Reservation | `held → consumed / released / expired`; all terminal. Effective expiry derives from DB time. No implicit hold extension on retry, refresh, webhook or callback. |
| Shipment | `unshipped → shipped → delivered`, `unshipped → cancelled`, `shipped → exception → delivered` or documented resolution per B2/B3. Require confirmed allocation, captured payment and no pending cancellation to dispatch. A post-dispatch remedy needs its own recorded physical disposition. |
| Refund | `requested → submitting → pending / processed / failed / unknown`; unknown reconciles by stable request/provider identity. Provider may jump straight to processed. Retry ambiguous submissions with same key/body. A verified final failure requires owner review and explicit retry/linked new intent where necessary. Pending/unknown amounts remain encumbered. |
| Inbox/outbox | `pending → processing → done/sent`, transient failure → `retry`, exhausted or ambiguous beyond safe window → `review`. A worker claims with bounded lease and token, commits before I/O, and finalizes only while it owns that token. Completed records retain uniqueness. |

Transition functions check allowed previous state, actor, row version or locked value, amount, source and ownership. New financial facts have unique IDs. History, audit, inventory and notification intent commit with the business change. Reject impossible transitions and expose recoverable conflicts to a human. All financial writes are server/DB-authoritative.

## Razorpay lifecycle and recovery

1. **Start.** After a verified customer confirms the server quote, commit the local order and hold first. Use its immutable UUID as the unique receipt. A single winner creates a Razorpay Order on the server with the exact INR paise total and partial payments disabled. Save the returned order ID with a uniqueness check before exposing Checkout. On timeout keep the same receipt and local order, look up orders by receipt, compare amount/currency and attach exactly one match. Escalate multiple/ambiguous matches. An order receipt aids lookup. The plan assumes no generic Orders API retry guarantee. Avoid issuing a second payable order on an ambiguous response. [Create Order](https://razorpay.com/docs/api/orders/create/) · [Fetch orders by receipt](https://razorpay.com/docs/api/orders/fetch-all/)
2. **Open Checkout.** Verify the stored provider mapping, active hold and owning session again. Return only Key ID, provider order ID, display amount, currency and minimum approved prefill. Use the official Checkout script. The shopper can dismiss it, lose network or retry an attempt. Show pending status and the server deadline. Auto-capture must be configured and tested in both account modes. [Standard integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) · [Capture settings](https://razorpay.com/docs/payments/payments/capture-settings/)
3. **Browser callback.** Post IDs/signature through an authenticated same-origin action. Derive expected provider order ID from the owned local order. Verify HMAC-SHA256 of the stored provider order ID, a literal pipe and payment ID using the API key secret via the provider helper or Node crypto and constant-time comparison of strictly decoded equal-length signatures. Never trust a callback-supplied order mapping. Show “Payment being verified” and refresh the customer's own status. A valid callback may trigger a bounded server lookup; it cannot authorize a paid transition by itself. A missing callback has no effect on a captured payment.
4. **Signed webhook.** Read bounded original request bytes once. Verify `X-Razorpay-Signature` against those bytes with the environment's webhook secret before JSON parsing. Require expected envelope, account identity where supplied, known events and `x-razorpay-event-id`. Subscribe to payment capture/failure, relevant order and refund events. Upsert inbox by event ID transactionally, persist minimal verified facts/IDs and digest; duplicate ID with a different digest opens a review. Return 2xx only after durable receipt (or known identical duplicate/acknowledged irrelevant valid event). Return non-2xx on transient persistence failure, reject invalid signatures and avoid storing unverified payloads. For a fully evidenced capture, apply the short locked transition and mark the receipt processed in the request before acknowledgement when the database is immediately available. Keep external lookups and long lock waits off this path. Persist due work and acknowledge promptly when more evidence or recovery is needed. A duplicate marked pending can trigger a bounded attempt. A crash after commit and before acknowledgement is harmless. [Webhook verification](https://razorpay.com/docs/webhooks/validate-test/) · [Delivery and retries](https://razorpay.com/docs/webhooks/best-practices/)
5. **Confirm.** A verified capture event with complete evidence can drive the shared DB transition. Check canonical merchant/environment, stored Razorpay order ID, payment ID unique to this order, `captured` status, gross amount and INR against the immutable local order. An `order.paid` event without sufficient payment evidence triggers authenticated fetch of order/payment. Fetch on contradictions, missing fields, late events or unmatched mappings. Never interpret `authorized`, aggregate provider order status alone, a signature alone or a settlement net amount as permission to ship. Repeated events with distinct IDs for the same fact must have one effect.
6. **Failures and abandonment.** A failed payment attempt is recorded separately. While a provider order can accept other attempts, leave the hold until explicit termination or its original deadline. If checkout is irrevocably closed, release early through a guarded transition. Dismissing a window does not establish failure. Block new Checkout launch after expiry. A still-open provider window or delayed bank success leads to reconciliation and the late-capture handling described above.
7. **Reconcile.** Use pending inbox records continuously via scheduled batches. Recheck stuck creating/unknown orders, authorizations, pending refunds and recent expired/cancelled orders against authenticated Razorpay APIs. Page results with an overlapping window and durable progress or indexed due-work rows. Include provider-originated captures/refunds with no local match, downtime beyond the normal lookback and owner-issued dashboard refunds. Compare provider totals/counts/IDs to the local ledger and settlement reports daily. Persist unmatched cases as restricted review work with a stable key and last-checked time; manual dashboard/API reconciliation uses the same transitions and can resume when cron is unavailable. Re-enable disabled webhooks after fixing delivery and backfill the full gap. The provider documents a 24-hour delivery retry period. [Webhook best practices](https://razorpay.com/docs/webhooks/best-practices/)
8. **Refund.** Validate approved B3 policy, recent AAL2 owner authority and available refundable balance under the payment lock. Atomically create one refund intent for the business decision plus history/audit. Send a normal refund for the captured payment outside the transaction using that intent UUID in `X-Refund-Idempotency`, identical body on retry. Compare provider payment/refund IDs, amount and currency as available. On timeout/409 keep balance reserved, reconcile and retry the same request safely. Distinguish pending, processed, failed and unresolved. Confirm via signed webhook or authenticated fetch before communicating completion. A dashboard-originated refund must be imported and counted before authorizing more money. Require owner review for permanent errors or unexplained differences. [Idempotent normal refunds](https://razorpay.com/docs/api/refunds/create-normal) · [Refund states](https://razorpay.com/docs/payments/refunds/)

### Successful payment

```mermaid
sequenceDiagram
  participant C as Customer
  participant S as Next.js
  participant D as PostgreSQL
  participant R as Razorpay
  C->>S: Confirm reviewed quote and intent
  S->>D: Lock inventory and commit snapshots and hold
  S->>R: Create INR order with unique receipt
  R-->>S: Provider order ID
  S->>D: Persist mapping
  S-->>C: Launch details and deadline
  C->>R: Authorize via hosted Checkout
  opt Browser returns
    C->>S: Callback IDs and signature
    S-->>C: Verification pending
  end
  R->>S: Signed captured event
  S->>D: Persist verified inbox receipt
  S->>D: Check money and live hold, consume once, confirm and enqueue mail
  S-->>R: Acknowledge durable result
  C->>S: Read own order
  S-->>C: Confirmed order and payment
```

### Failed or abandoned checkout

```mermaid
sequenceDiagram
  participant C as Customer
  participant S as Next.js
  participant D as PostgreSQL
  participant R as Razorpay
  C->>S: Open reserved checkout
  alt Attempt fails
    R->>S: Signed failed attempt
    S->>D: Record failure and check other attempts
    S-->>C: Retry available while hold is live
  else Browser closes
    C-->>S: No completion evidence
  end
  S->>D: Evaluate deadline using database time
  D-->>S: Expired units available to other buyers
  opt Capture arrives after expiry
    R->>S: Signed late capture
    S->>D: Record captured funds and open review
    S-->>C: Show payment under review
  end
```

### Cancellation and refund

```mermaid
sequenceDiagram
  participant C as Customer
  participant A as Owner with MFA
  participant S as Next.js
  participant D as PostgreSQL
  participant R as Razorpay
  C->>S: Request cancellation for own order
  S->>D: Record request and block conflicting dispatch
  A->>S: Approve eligible remedy and amount
  S->>D: Lock payment and persist one refund intent
  S->>R: Submit refund with stored idempotency key
  alt Provider response ambiguous
    S->>D: Preserve pending liability
    S->>R: Reconcile or retry same request
  else Provider returns refund ID
    S->>D: Record provider mapping
  end
  R->>S: Signed refund update
  S->>D: Apply verified result, audit and enqueue update
  C->>S: Read refund and shipment status
```

## Customer storefront, owner dashboard and email

| Launch experience | Interaction and acceptance |
|---|---|
| Discover products | Mobile-first homepage, catalogue, category and product detail routes with owner imagery/descriptions, current display price, availability, search, category/availability filtering, sorting and pagination. Empty/archived/out-of-stock cases have accessible explanations. Define reusable type, spacing, image ratio, focus and error components after owner visual approval. |
| Shop and manage account | Cart handles reload, stale items, quantity edits, sign-in return and corrupt local data. Server rechecks available stock and price. Registration, verification, recovery, profile and multiple addresses have labelled fields. Confirm address, itemized total, delivery and cancellation terms before paying; receipt and order history show independent payment, dispatch, cancellation and refund progress. |
| Get support | Publish approved contact, legal seller identity, grievance route, terms, privacy, shipping, cancellation/refund policy and legally required remedies. Link from footer and checkout. Make status recoverable from account even when email fails. |
| Operate the store | Protected owner overview highlights open orders, low/zero availability, pending cancellations, captured-funds exceptions, failed refunds, stuck jobs and email failures. Manage categories, products, images, stock deltas and archive actions. Review orders, provider references and status, update carrier/tracking and manually dispatch. Confirm refund amount, target, reason and stock disposition; show audit history. |
| Accessibility, performance and SEO | Semantic landmarks, keyboard focus/order, labelled inputs, live error/status announcements, readable contrast, reduced motion and adequate touch targets. Provide alt text, meaningful headings, canonical URLs and unique metadata, sitemap for published products, robots/noindex for private/search cases as appropriate, accurate Product structured data and stable image dimensions. Treat robots as indexing hints. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |

**Identity mail (P2).** Supabase Auth generates and validates verification and password-reset tokens. Supply Resend as custom SMTP with TLS, scoped sender credentials, verified domain and exact redirect allowlist. Disable link tracking for authentication, protect tokens from logs, browser prefetch and referrer leakage. Supabase's default SMTP has recipient and rate limitations unsuitable for a public shop. Test expiry, reuse, request throttling and delivery to real controlled test inboxes. Keep a separate small sender budget for authentication. [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [Resend SMTP setup](https://resend.com/docs/send-with-supabase-smtp)

**Commerce mail (P6–8).** Create a durable outbox row with the business transaction. Templates cover order confirmation and payment receipt (one combined message when simultaneous), shipping/tracking, cancellation confirmation and refund progress/failure requiring contact. Include a safe account link and minimal details. Version templates, render plain-text and HTML equivalents and escape owner/customer strings. DNS owner publishes Resend-provided SPF and DKIM records with correct alignment and a reviewed DMARC policy; avoid duplicate SPF records at one name. Review bounces, suppression and delivery status, and provide a customer support route for corrections. Keep test recipients allowlisted on staging. [Resend domain verification](https://resend.com/docs/dashboard/domains/introduction)

**Delivery contract.** Claim a small due batch with row locks, `SKIP LOCKED`, lease expiry and a claim token. Commit, send with the stable event key as the Resend idempotency key, then persist message ID/outcome conditionally. Retry transient throttles/outages with bounded exponential backoff and jitter. Permanent invalid addresses, exhausted attempts and ambiguous acceptance outside Resend's 24-hour idempotency window go to operator review; check provider logs before resending. “Sent” means accepted by Resend, with bounces/delivery tracked separately in provider logs or via an approved verified event integration if later needed. Mail errors never revert money, stock or orders. [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys)

## Environments, deployment and production operations

| Consideration | Vercel Pro · recommended | Heroku Basic · alternative |
|---|---|---|
| Compatibility and maintenance | Native Next builds, managed previews, CDN, image optimization and server functions fit App Router with little configuration. | Node buildpack with supported engines, production build/start binding to platform port. Own caching, image costs, memory and dyno sizing; ephemeral disk is unsuitable for records/media. |
| Commercial use and spend | Pro from $20/month for the initial seat, usage/seat costs as above. GitHub deployment ownership and number of deploying seats matter. | Paid web dyno from $7/month. Eco sleeps and is a poor fit for payment callbacks. Budget scheduler dyno time, any staging dyno and optional add-ons. |
| Scheduling and webhook availability | Pro cron supports per-minute schedules. Invocations can overlap or be missed; failed jobs need app recovery. Use a stable public HTTPS webhook with prompt durable acknowledgement and protect preview routes. | Scheduler has best-effort 10-minute/hourly/daily choices. Jobs run in separately billed one-off dynos. Use always-on web dyno and the same inbox, deadlines and reconciliation. |
| Configuration and connectivity | Separate preview/staging/production secrets. Use Supabase HTTPS Data API/RPC for runtime. Use direct/session-pooler connections suitable for migration/backup tools. Confirm region latency and permitted data locations. | Config vars per app, same HTTPS API and migration path. Keep process state disposable and use an approved region. |
| HTTPS, logs and scale | Managed TLS/domain setup, runtime logs and platform metrics. Scale within concurrency, function duration and billing limits. Use database audit/exception queues for durable operational evidence. | Custom domains and automated certificate management on eligible paid dynos. Logs have generation-specific retention. Scale dyno size/count within plan; test memory and image workloads. |
| Git and rollback | GitHub preview → CI → approved production promotion. Revert/promote a known-good deployment compatible with current DB and secrets. | GitHub deploy/release and release rollback within plan history. Keep rollback-compatible schema; restore config carefully. |
| Solo-developer trade-off | Higher base price buys a simpler Next.js release and cache workflow. | Lower web-dyno price can suit a stricter budget if owner accepts operational work. |

Use just one platform. Keep jobs and Route Handlers portable, secrets external and object bytes in Supabase. Revisit host choice if measured cost or availability differs materially from this comparison. [Vercel Pro](https://vercel.com/docs/plans/pro-plan) · [Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing) · [Cron behaviour](https://vercel.com/docs/cron-jobs/manage-cron-jobs) · [Heroku pricing](https://www.heroku.com/pricing/) · [Node support](https://devcenter.heroku.com/articles/nodejs-support) · [Scheduler](https://devcenter.heroku.com/articles/scheduler) · [Certificates](https://devcenter.heroku.com/articles/automated-certificate-management) · [Heroku logs](https://devcenter.heroku.com/articles/logging) · [Supabase connections](https://supabase.com/docs/guides/database/connecting-to-postgres)

### Release and maintenance runbook

- **Isolation.** Local Next uses test credentials and synthetic data. Give the hosted non-production Supabase project to staging/integration; serialize database reset suites and keep fixture users distinct from exploratory sessions. Develop additive migrations in an isolated disposable test database or an explicitly reserved scratch project window. Production has separate Supabase/Auth/Storage, domain, deployment, keys, Razorpay Live webhook and SMTP/API credentials. Use sandbox recipients or a non-prod subdomain. No production data in routine dev, PR jobs or previews. Public Razorpay Test webhook gets a stable, narrowly exposed URL; previews remain protected and untrusted PRs get no privileged credentials. Paid branching or Docker is unnecessary.
- **CI and promotions.** Work on a short branch. After authorized commits, run locked install, lint, types, unit/database tests, E2E and production build. Review dependency and migration diffs. Exercise signed test webhooks on a protected staging deployment with just the webhook endpoint reachable to Razorpay. Promote the exact reviewed revision after developer approval. Production environment variables, migration credential and release rights stay outside PR builds.
- **Migrations.** Version every change. Rehearse empty and populated upgrades on staging, inspect row locks, grants, query plans and data compatibility. Back up before risky changes. Expand with additive nullable fields/constraints, deploy compatible readers/writers, backfill in bounded batches, validate, then contract separately after the rollback window. Use one migration runner with a DB lock and applied-version history. Stop on failure, repair forward where safe; destructive migrations or restoration need explicit approval. Code rollback does not rewind DB transactions, provider charges or mail.
- **Scheduling.** The proposed operating cadence is to process signed inbox/outbox promptly, run a bounded sweep every minute on Vercel Pro (every ten minutes on Basic Scheduler), reconcile unresolved items at bounded backoff and compare daily provider reports. Lock jobs or lease rows to tolerate overlapping invocations. Use indexed due-work queries, stable keys, small batches and request timeouts below the host limit. Persist last successful run, batch counts and oldest outstanding age in a private operations record. An authenticated operator can run a bounded recovery independently of cron. Customer status checks may request a throttled authenticated provider lookup. Alert on stale heartbeats and missing webhooks even when no new failures were logged.
- **Monitor.** Keep a minimal public `/api/health` liveness result and a protected readiness check for database access, applied migration and worker heartbeat. Separate dependency outages from app failure. Track webhook non-2xx, last receipt, oldest pending order/refund/email, payment discrepancies, cancellations awaiting response, backup age, DB space, media/egress, Auth/email and host use. Owner reviews actionable cases daily. Developer investigates stale due work after two expected sweeps and backs up/reconciles manually during outages. Route alerts to an owner-controlled existing channel independent of commerce email; verify delivery. No new paid monitoring service assumed.
- **Quotas and billing.** Review usage weekly and on campaigns. Propose warnings at 70% and 90% of the lower of daily/monthly limits; alert sooner if the remaining budget cannot cover expected auth emails. Apply provider spend controls/budgets where supported, disable optional add-ons and review Vercel seat auto-approval. Distinguish spend notifications from hard caps. Agree any pause behaviour with the owner because an automatic shutdown can interrupt checkout. Optimise media dimensions/cache and remove stale approved data before buying capacity. Require explicit approval for upgrades.
- **Recovery objectives.** The proposed recovery point is ≤24 hours and recovery time ≤4 hours, with full financial reconciliation since the backup. B6 requires the owner to accept the targets after a timed restore. Ask the owner how many orders could be lost in that window. Provider evidence can reconstruct payments but may not reconstruct shipping addresses or line snapshots. A stricter objective may require more frequent encrypted exports or Pro/PITR with additional spend.
- **Backup inventory.** On Free, schedule and verify daily encrypted logical exports to owner-controlled storage outside the Supabase project, plus a separately protected offline copy. Use version-compatible native PostgreSQL dump/restore tools on a protected machine for the Docker-free path. Follow the provider's documented scope and restore ordering, explicitly handling managed schemas and platform-owned roles, covering application schema/data, functions, roles/grants/RLS, Auth users/identities/factors as supported, and Storage metadata. Supabase-managed schemas/roles and secrets require special handling. Record row counts, data scopes, checksums, migration version, timestamp and backup-tool version. Separately copy Storage object bytes, policy/configuration manifests, Auth redirect/SMTP/DNS settings and provider/webhook configuration. Escrow secrets independently. Protect the backup host, encryption keys, access list and retention schedule. Do not put dumps in GitHub artifacts. If an approved, reliable off-project backup destination/runner is unavailable, treat B6 as open. [Database backups](https://supabase.com/docs/guides/platform/backups) · [CLI backup/restore](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) · [Auth migration](https://supabase.com/kb/troubleshooting/migrating-auth-users-between-projects)
- **Restore drill.** Before launch and at least quarterly thereafter, use an isolated, restricted restore destination under B5, with outbound mail, fulfilment and payment jobs disabled and no live keys. Validate manifest/checksums, restore supported roles/schema/data and object bytes, recreate config/secrets, run privilege checks, verify representative sign-in/re-enrolment and policy enforcement, snapshots, payments, holds, permissions and image hashes. Check what the tools omitted. Client sessions may need invalidation and owner factors may need secure re-enrolment. Record measured RPO/RTO and missing assets. If two Free slots are in use, reserve an isolated restoration window or approve a temporary project. Never overwrite the sole working environment to prove recovery.
- **Return to service.** Freeze selling/dispatch during incident recovery. Reconcile orders, captures, refunds, stock, physical dispatches, privacy deletions and sent mail from the backup timestamp through the gap before enabling workers. Cancel obsolete holds; suppress ambiguous outbox deliveries until provider records are checked. Quarantine unmatched money and verify physical stock with the owner. Restore webhook delivery/replay, observe a controlled flow and get release approval. Use a tested restore point and audit decisions; repair or roll forward after a bad migration.
- **Incident response.** Assign owner as business contact and developer as technical lead. Record times in UTC, scope exposure and preserve minimal access-controlled evidence. Pause affected writes or Checkout, keep acknowledgements only if events are durable, rotate compromised keys and contain affected sessions. Escalate personal-data/payment incidents to the owner, providers and qualified adviser for applicable notification deadlines. Communicate status through the approved contact, reconcile, verify recovery and record corrective actions.

## Verification matrix

All tests use the owned project or isolated provider Test Mode with synthetic identities except a separately approved launch smoke. Record environment, revision, migration head, fixtures, actual result and outstanding failures. Synthetic fixtures exercise edge cases; real integration evidence is required before a commercial feature can be called complete.

| Category and tool | Cases and measurable pass condition |
|---|---|
| Static quality and dependencies | Locked clean install, `tsc --noEmit`, ESLint CLI and production build return success. Review npm audit and relevant vendor advisories; no unresolved exploitable critical/high finding at release. Verify client chunks have zero secret markers. |
| Unit/domain | Table-driven paise math, aggregate overflow, invalid quantities, fresh/stale quote, Indian PIN and normalized phone, sort allowlist, snapshot schema and every defined transition. Assert expected values including ₹499.99, ₹500, ₹500.01. Reject fractional/negative/unsafe input. |
| Integration and database integrity | Migrate empty and upgrade prior representative populated DB. Run negative quantity/stock, duplicate IDs, invalid FK, mutable snapshot, wrong payment binding, total mismatch, over-refund and double-restock assertions. Every invalid write rejected for the relevant runtime roles. |
| RLS/authorization | Fixture actors anonymous, customers A/B, owner AAL1/AAL2, revoked owner, restricted worker. Test SELECT/INSERT/UPDATE/DELETE, RPC, media and private cache on both action and direct API paths. Zero cross-account reads/writes, self-role grants or AAL1 admin successes. |
| Authentication | Real controlled verification and recovery mail, valid/expired/reused links, restricted redirects, MFA enrol/challenge/recovery, logout/revocation, two parallel refreshes and abuse throttles. Protected action requires current identity; generic public errors reveal no account enumeration. |
| Inventory concurrency | Start independent sessions against one last unit and overlapping multi-item baskets. In at least 100 synchronized pairs, exactly one last-unit hold wins, losers get stock conflicts, counters stay valid and an order reserves all lines or none. Also race archive/price change, expiry, capture, cancel, dispatch, admin adjustment and retry. |
| Payment integrity in Test Mode | Verify provider order ID/amount/INR, callback alone, valid/invalid signatures, altered client price, distinct attempts, duplicate/out-of-order events, repeated checkout, lost create response and provider/DB outage. Captured valid payment plus active hold yields one confirmed order, one stock consumption and one notification event. |
| Expiry and reconciliation | At 14:59, 15:00 and after expiry, with worker stopped, availability and finalization follow DB time. Give last unit to another buyer then process late capture. Original buyer has recorded liability/review, later buyer retains stock; recovery works with no browser callback. |
| Refund and fulfilment | Repeat cancellation during dispatch and duplicate/timeout a refund. Test failed, processed, provider-issued and competing requests. Pending + processed ≤ capture, no double refund/restock, no shipment while blocked and no “refunded” message before verified result. |
| Email and outage recovery | Simulate SMTP limit, Resend timeout after acceptance, HTTP 429/5xx, bounce, worker crash, delayed duplicate and DB outage before webhook ACK. Business state persists, work is recoverable once, ambiguous aged sends surface for review and verified inbox survives restart. |
| Responsive and accessibility | Playwright on phone/tablet/desktop including 320px, keyboard-only purchase and owner refund flow, focus return, zoom and screen-reader labels; test actual mobile payment handoff. Zero critical/serious automated accessibility issues and complete manual WCAG 2.2 AA review of essential journeys. |
| Performance and SEO | For representative mobile public pages, propose LCP ≤2.5s, CLS ≤0.1 under recorded test conditions; target field INP ≤200ms at 75th percentile when enough traffic exists. Record three repeatable baseline runs, image sizes, canonical/metadata/sitemap validity and private-page indexing checks. |
| Production smoke and recovery | Rehearse rollback and isolated restore within B6 targets. On approved production, check TLS, live health, login/MFA, catalogue, actual delivery settings, webhook reachability and mail. Execute live charge/refund only on explicit owner approval, reconcile its real IDs and fees, and record any otherwise unverified live step. |

Automated results must be accompanied by review of authorization boundaries, financial reconciliation, human procedures and provider configuration. A passing suite alone cannot establish production security.

## Implementation roadmap

The following 13 cards use the baseline above. In every phase the developer inspects the current project first, works only within the authorized scope, records actual test results and obtains explicit developer review before the next phase. A named owner gate applies only to the affected business output. File names and actions are proposed destinations or contracts.

### Phase 0 — Requirements, architecture and project setup

**Objective.** Make the first build reproducible and give the owner a clear list of decisions and costs.  
**Scope.** Requirements, version and licence choices, approvals, repository foundation and environment contracts.  
**Prerequisites.** Reviewed planning baseline and explicit authorization to start.  
**Dependencies.** None.  
**Blocking business decisions.** None for local setup. B7 before purchases, external accounts or public staging.

- [ ] Inspect the root again and record any work since this baseline. Classify each open decision with owner and due phase.
- [ ] Check exact package engines, peer dependencies, support dates, advisories and commercial terms. Enter an exact version and licence matrix here.
- [ ] Set up the approved App Router skeleton, strict TypeScript, Tailwind and ESLint; run a clean production build.
- [ ] Define local/non-production/production configuration and validate missing/wrong-environment values. Add ignored local env files and a placeholder-only `.env.example`.
- [ ] Prepare Git/GitHub workflow, CI quality commands and release authority with the developer. Seek separate authorization before commits/pushes.
- [ ] Review cost scenarios, ownership, decision deadlines and the locked dependency choices. Record approvals without filling unanswered policies.

**Expected files/modules.** Root package manifest/lockfile, TypeScript, Next, PostCSS and ESLint config, minimal `src/app`, `.gitignore`, `.env.example`, CI workflow and this plan.  
**Database changes.** None.  
**Endpoints/actions.** Basic local application entry only.  
**Security requirements.** No real credentials in the repo or untrusted CI; review dependency licences, actions and versions.  
**Edge cases.** Node mismatch on host, withdrawn patch, existing files, paid staging or seat auto-add.  
**Tests.** Clean install, lint, strict types, build and client-secret sentinel inspection.  
**Acceptance criteria.** One documented toolchain reproduces a production build with all quality commands passing; every open owner issue has an ID/gate.  
**Definition of done.** Baseline pinned and reviewed, environment names and phase evidence recorded.  
**Manual verification.** From a clean working copy start the app using documented placeholders/test config, verify a safe missing-env error and inspect public output.  
**Approvals.** Developer signs scope, versions and Git workflow. Owner approves any proposed expenditure.  
**Risks and rollback.** If a dependency or host is incompatible, return to the last verified lockfile or adjust the proposed pin and document why.

### Phase 1 — Database and security foundation

**Objective.** Demonstrate the data boundary before placing customer information behind it.  
**Scope.** Base relations, migrations, grants, roles, constraints, indexes and test harness.  
**Prerequisites.** Isolated project/database and protected migration credentials.  
**Dependencies.** Phase 0.  
**Blocking business decisions.** None for the base schema. B1/B5 gate final statutory fields and retention jobs.

- [ ] Create versioned baseline migrations for catalogue, identity links, order snapshots, financial facts and operational records in the dictionary.
- [ ] Add FK/index coverage, money/quantity checks, unique business keys, state checks and immutable snapshot protections. Exercise an invalid fixture for each.
- [ ] Revoke default grants/function execution; enable RLS for all app tables and define the exposed API schema, private routines and named runtime privileges.
- [ ] Generate database types and fixtures for customers A/B and two assurance levels. Keep production identities and credentials out of fixtures.
- [ ] Rebuild from empty and upgrade a populated fixture; compare resulting schema, effective privileges and constraint failures.
- [ ] Record privilege matrices and backup scopes for schema, Auth and Storage. Defer business-specific functions to their feature phase with deny-by-default grants.

**Expected files/modules.** `supabase/config.toml`, `supabase/migrations`, `src/server/db`, `src/types/database`, `tests/db`.  
**Database changes.** Base dictionary, grants, constraints and indexes. Tighten policy-dependent constraints only after approval.  
**Endpoints/actions.** DB migration and test entry points; catalogue/transaction RPCs remain closed until implemented.  
**Security requirements.** Private schemas, guarded EXECUTE, qualified function names, RLS and separate migration/runtime credentials.  
**Edge cases.** Default grants on newly created functions, nullable owners after erasure, composite FK ordering and unindexed policy joins.  
**Tests.** Real PostgreSQL migrations, catalog inspection, FK/unique/check failures and role-by-verb denials.  
**Acceptance criteria.** Two clean replays/upgrades converge; every private table denies direct public access and every negative integrity case fails as expected.  
**Definition of done.** Schema and permission report reviewed against the dictionary, with open legal additions identified.  
**Manual verification.** Inspect exposed schemas using public and ordinary user credentials; verify protected financial rows cannot be read or inserted.  
**Approvals.** Developer approves migration baseline; owner/legal decision required only for disputed retention or invoice fields.  
**Risks and rollback.** In isolation restore the prior fixture and replay. For later production, use expand/contract and reviewed forward repairs.

### Phase 2 — Authentication and authorization

**Objective.** Establish verified customer identity and an independently protected owner account.  
**Scope.** Registration, verification, sign-in/out, SSR sessions, recovery, owner bootstrap and TOTP.  
**Prerequisites.** Test Auth settings, controlled email recipients and a verified test sender for end-to-end email.  
**Dependencies.** Phase 1.  
**Blocking business decisions.** B7/domain custody affects actual SMTP delivery. Owner identity and recovery custody required for real owner enrolment.

- [ ] Set exact Auth redirect allowlists, enable verified email, configure Resend SMTP and test verification/reset on the controlled domain.
- [ ] Implement server-only cookie exchange/refresh, sign-in/out and password change. Verify expired/reused links and generic recovery responses.
- [ ] Add profile onboarding and self-only read/write guards. Test direct object access for A and B at the action and database layers.
- [ ] Bootstrap owner membership with verified UUID and supervised TOTP enrolment. Challenge owner on sign-in and require AAL2 in each admin action and RPC.
- [ ] Apply provider throttling, shared account/IP controls where needed and audit recovery events. Rehearse factor loss/revocation in non-production.

**Expected files/modules.** `src/app/auth`, `src/app/account`, `src/proxy.ts`, `src/server/auth`, Auth DB functions, mail templates and auth tests.  
**Database changes.** Self-profile RPC/policies, owner membership and MFA guard functions, rate windows and access audit.  
**Endpoints/actions.** Auth confirmation/exchange, register, signIn, signOut, requestReset, updatePassword, enrol/challengeFactor and saveProfile.  
**Security requirements.** Server-side identity verification, HTTPS cookies, redirect allowlist, no client-writable roles, no shared auth cache.  
**Edge cases.** Link scanners, revoked owner, same email with mixed case, concurrent refresh, lost factor, throttled or undelivered SMTP.  
**Tests.** Auth and authorization rows in verification matrix including two-account tests, real test mail, AAL1 rejection and recovery.  
**Acceptance criteria.** Verified shopper can sign in and reset; unverified shopper cannot purchase; only allowlisted owner at AAL2 can pass protected probes.  
**Definition of done.** Verified recovery/denial evidence, owner recovery procedure and segregated secrets recorded.  
**Manual verification.** Use two private browsers, exchange login/recovery links, challenge owner, sign out and repeat a protected read.  
**Approvals.** Developer reviews guards. Owner confirms recovery custody before production enrolment.  
**Risks and rollback.** Lock down admin access if MFA fails. Revert the session integration and restore supervised access with an auditable recovery procedure.

### Phase 3 — Product and inventory administration

**Objective.** Let the owner safely publish and maintain the sellable catalogue.  
**Scope.** Categories, products, validated images, opening stock, stock deltas, archiving and audit.  
**Prerequisites.** Working owner MFA, isolated buckets and test imagery with usage rights.  
**Dependencies.** Phases 1–2.  
**Blocking business decisions.** B4 product disclosures and N1 content gate publication of real goods.

- [ ] Build owner forms for category/product fields, explicit paise conversion, draft state and archive confirmation.
- [ ] Implement private upload, byte/dimension validation, re-encoding and separate derivative publication. Verify direct unauthenticated writes fail.
- [ ] Implement product creation with an inventory row in the same transaction and owner adjustments with unique request ID, reason and before/after audit.
- [ ] Require publishable category, approved descriptive fields and validated imagery before publishing; invalidate affected public catalogue paths on commit.
- [ ] Archive a product referenced by an order fixture and verify all historical snapshots, stock history and applicable delivery links remain readable.

**Expected files/modules.** `src/app/admin/products`, `src/app/admin/categories`, `src/features/catalogue`, `src/server/media`, inventory and Storage migrations.  
**Database changes.** Catalogue CRUD routines, conditional public read projections, inventory adjustment and audit routines, bucket policies.  
**Endpoints/actions.** saveCategory, saveProduct, uploadProductImage, publishProduct, archiveProduct, adjustStock.  
**Security requirements.** Owner+AAL2 for writes. Validate files on server, guard Storage directly, reject privileged fields and redact audit payloads.  
**Edge cases.** Duplicate slug, malformed media, stale stock edit, retried adjustment, failed derivative publication, archived product with history.  
**Tests.** File-type/size denials, direct Storage authorization, archive/history test and concurrent stock adjustments.  
**Acceptance criteria.** Non-owner and AAL1 writes all fail. A repeated adjustment applies once; archival leaves past purchase records intact.  
**Definition of done.** Owner can create, inspect, publish, update and archive a test product with a complete change trail.  
**Manual verification.** Sign in as owner, upload a valid and an invalid image, set opening stock, archive the item and inspect audit.  
**Approvals.** Developer reviews media/stock controls. Owner approves catalogue content before customer publication.  
**Risks and rollback.** Unpublish incorrect products, restore a previous approved derivative reference and use compensating stock adjustments.

### Phase 4 — Customer storefront

**Objective.** Make published jewellery discoverable and understandable on a phone or desktop.  
**Scope.** Public home, catalogue, categories, search/filter, detail pages, policy/contact surfaces and design primitives.  
**Prerequisites.** Published test catalogue and owner content workflow.  
**Dependencies.** Phase 3.  
**Blocking business decisions.** B2–B5 and N1 for final copy/disclosures only.

- [ ] Implement public-only catalogue/detail projections with pagination, approved search/sort filters and bounded query input.
- [ ] Build semantic home, category, list and detail views with responsive images, availability and INR display.
- [ ] Build footer, contact and policy routes for approved copy; identify draft content clearly in restricted staging.
- [ ] Add empty, archived, unavailable and failed-load states. Verify cache invalidation after an owner edit.
- [ ] Add public metadata and stable URLs, and test keyboard traversal, mobile layout and absence of draft/private data.

**Expected files/modules.** `src/app/(store)`, `src/features/catalogue`, `src/components/ui`, public catalogue queries and metadata.  
**Database changes.** Read projections/grants and justified query indexes only.  
**Endpoints/actions.** GET public store, category, product, search and policy pages.  
**Security requirements.** Allowlist query fields, escape content, limit cache to public projections and exclude private media.  
**Edge cases.** Empty category, removed item, stale cached availability, long names/alt text, oversized filter and no results.  
**Tests.** Published-only integration, search boundaries, cache revalidation and browser checks at 320px and desktop.  
**Acceptance criteria.** All launch discovery routes work with keyboard and touch; direct access to draft fixtures yields no draft content.  
**Definition of done.** Discover-to-detail journey reviewed with representative approved content or identified publication gates.  
**Manual verification.** Search, filter, open an item, unpublish it as owner and revisit its public URL and sitemap.  
**Approvals.** Developer reviews data/cache boundary. Owner approves merchandising, claims and policies for public release.  
**Risks and rollback.** Invalidate stale pages and revert a public UI release independently of catalogue data.

### Phase 5 — Shopping cart and checkout foundation

**Objective.** Turn a cart into a reproducible quote and an exclusive 15-minute stock hold.  
**Scope.** Device cart, addresses, server pricing, serviceability and atomic multi-item reservations.  
**Prerequisites.** Auth, catalogue and inventory adjustments work. Synthetic tax/serviceability examples can exercise interfaces.  
**Dependencies.** Phases 1–4.  
**Blocking business decisions.** B1 and B2 before real quotes and checkout eligibility.

- [ ] Store only IDs and quantities locally. Handle edits, reload, corrupt/stale cart, unavailable items and post-login continuation.
- [ ] Build own-address list/create/edit/delete. Validate domestic fields at quote and reserve time. Apply the same versioned owner-approved serviceability rules in the database transaction. Store the matching rule revision on the order. No courier API is required.
- [ ] Calculate itemized prices, tax components and strict ₹500 threshold on the server. Bind the reviewed quote to address/version and request fresh confirmation on change.
- [ ] Implement the multi-SKU transaction, immutable snapshots, fixed deadline, equivalent-intent reuse and derived active availability.
- [ ] Add on-demand expiry checks, guarded release and a bounded sweep. Simulate a stopped worker and simultaneous last-unit checkouts.
- [ ] Run the concurrency and paise matrix, including admin adjustments during a hold, edit races and retries without extending TTL.

**Expected files/modules.** `src/app/(shopper)`, `src/app/account/addresses`, `src/features/cart`, `src/server/checkout`, reservation/pricing migrations, DB and browser tests.  
**Database changes.** Owned address RPCs, quote validation, immutable lines/snapshots, lock-ordered hold/release and sweep routines.  
**Endpoints/actions.** manageAddress, quoteCheckout, reserveCheckout and readCheckoutStatus.  
**Security requirements.** Verified user, own address, server price/tax/fee authority, shared throttle, safe integer bounds and no client-supplied state.  
**Edge cases.** Exactly ₹500, different input with reused key, stale address, coupon-like injected field, expiry at equality and two final-unit buyers.  
**Tests.** Verification matrix for unit math, database constraints, repeated requests and at least 100 synchronized races.  
**Acceptance criteria.** Exactly one winner per last-unit race, zero partial holds/negative values, no unintended extra order and the original deadline on retry.  
**Definition of done.** Quote and hold contracts documented with actual concurrency evidence; owner examples match before commercial enablement.  
**Manual verification.** Put the last test item in two accounts, confirm simultaneously and repeat after expiry with the worker paused.  
**Approvals.** Developer reviews isolation/locking. Owner/accountant sign pricing and owner signs shipping examples.  
**Risks and rollback.** Disable new reservations, let existing holds expire or release via guarded routine, and reconcile active records before changing logic.

### Phase 6 — Razorpay payment integration

**Objective.** Bind verified money to exactly one eligible order while keeping all exceptional captures visible.  
**Scope.** Order provisioning, Checkout, callback, signed webhook inbox, capture finalization, late funds and reconciliation.  
**Prerequisites.** Active holds, Razorpay Test account, stable receiving URL and environment-specific secrets.  
**Dependencies.** Phase 5.  
**Blocking business decisions.** B7 for commercial staging cost; B3 for final exceptional-funds disposition. B8 is a live release gate.

- [ ] Implement single-winner provider order creation and receipt-based recovery; test timeout before mapping persistence.
- [ ] Launch official Checkout from a verified live hold, verify the browser callback and display pending/confirmed/review from the backend.
- [ ] Validate raw webhook bytes, durable dedupe and event schema; verify invalid signature and DB outage paths.
- [ ] Implement captured-state and amount/currency/order checks, atomic consume/confirm/history/outbox and safe late/duplicate-capture review.
- [ ] Add API reconciliation, operator-visible cases and a recoverable scheduler batch. Record a missing callback, unordered delivery and dropped webhook recovered by API.
- [ ] Validate CSP in Test Mode, auto-capture setting and retry behaviour with real provider test transactions.

**Expected files/modules.** `src/server/payments`, checkout/result UI, `src/app/api/razorpay/webhook`, maintenance services, payment/inbox migrations and test fixtures.  
**Database changes.** Gateway mapping/provisioning state, capture transition, worker claims, financial uniqueness and reconciliation cases/checkpoints.  
**Endpoints/actions.** beginPayment, verifyCheckoutCallback, own order status, POST webhook and protected maintenance.  
**Security requirements.** Node-only secrets, raw HMAC, exact monetary and merchant binding, duplicate protection, no browser fulfillment authority.  
**Edge cases.** Multiple attempts per order, forged callback, duplicate event ID, authorized-only payment, capture after release and provider downtime.  
**Tests.** Test Mode happy path plus the payment and expiry matrix, dependency timeouts and scheduler-off recovery.  
**Acceptance criteria.** One funded valid order consumes exactly once; mismatches and late funds produce visible cases; callback alone confirms zero orders.  
**Definition of done.** Redacted evidence connects receipt, order, payment, inventory and reconciliation for every path.  
**Manual verification.** Complete a test payment, close the browser before return, inspect own order and verify Razorpay/dashboard figures against the DB.  
**Approvals.** Developer signs the payment review. Owner signs exception policy before automated disposition.  
**Risks and rollback.** Pause new Checkout launches while continuing webhook receipt/reconciliation; never delete pending money or regenerate ambiguous orders.

### Phase 7 — Order management and fulfilment

**Objective.** Enable the owner and customer to follow an order through shipment, cancellation and any refund.  
**Scope.** Order confirmation/history/detail, owner dashboard, manual tracking, cancellation, restitution and approved invoicing.  
**Prerequisites.** Captured test order, reviewed policy examples and approved support workflow.  
**Dependencies.** Phases 2, 5 and 6.  
**Blocking business decisions.** B1 invoice requirements, B2 service/dispatch, B3 cancellation/refund/restock and B4 remedies.

- [ ] Build own-order list/detail/tracking with immutable display snapshots and a customer-safe timeline.
- [ ] Build owner overview, operational order detail, payment exception list and audited access to shipment/contact data.
- [ ] Add cancellation request, approval/rejection and dispatch transitions with shared order lock; confirm carrier, tracking and timelines.
- [ ] Implement refund balance reservation, stable financial request key, provider call/reconciliation and controlled physical restock.
- [ ] Implement the accountant-approved invoice/credit-note workflow if required; verify numbering, immutability and delivery with signed examples.
- [ ] Implement privacy request intake, legal-hold checks, controlled account erasure/redaction and record of processor/backup follow-up.

**Expected files/modules.** `src/app/account/orders`, `src/app/admin/orders`, `src/server/refunds`, fulfilment/privacy modules, order/refund migrations.  
**Database changes.** Guarded cancellation, dispatch, refund, restock, privacy and history functions; approved invoice or partial-line changes through reviewed migrations.  
**Endpoints/actions.** requestCancellation, decideCancellation, dispatchShipment, updateTracking, requestRefund, reconcileRefund and requestAccountDeletion.  
**Security requirements.** Ownership filters, fresh AAL2 for financial actions, immutable evidence, confirmed amounts/reasons and restricted data export.  
**Edge cases.** Dispatch/cancel race, two refund attempts, refund recorded outside app, archived product, deletion with pending refund or legal hold.  
**Tests.** Refund/fulfilment matrix, cross-account order detail, workflow transitions, physical restock boundaries and test erasure with retained records.  
**Acceptance criteria.** No double shipment/refund/restock in retries; all approved policy examples produce the expected amount, history, stock and customer-visible status.  
**Definition of done.** Owner rehearses fulfilment and cancellation, and developer can reconcile all test liabilities.  
**Manual verification.** Place a test order, update tracking, try a conflicting cancellation, then exercise an eligible separate order through refund and audit.  
**Approvals.** Owner signs workflow, remedy language and refund authority. Developer signs monetary and privacy controls.  
**Risks and rollback.** Stop dispatch/refund initiation on inconsistency; continue recording incoming provider facts and use the approved audited recovery procedure.

### Phase 8 — Transactional emails

**Objective.** Deliver the right message once per business event as far as provider evidence permits.  
**Scope.** Commerce templates, Resend API delivery, retries, suppression and operator review. Identity SMTP is already a P2 dependency.  
**Prerequisites.** Durable events, verified sender, controlled test recipients and approved support address.  
**Dependencies.** Phases 2, 6 and 7.  
**Blocking business decisions.** B7 sender ownership and final customer-facing wording.

- [ ] Map each payment/order/shipping/cancellation/refund event to a versioned text and HTML template, combining simultaneous confirmations.
- [ ] Bind each transition to a unique outbox event, preserving an immutable minimum-data template payload.
- [ ] Implement lease-and-send worker, stable Resend idempotency key, bounded retry, permanent-failure handling and aged ambiguous-send review.
- [ ] Verify SPF, DKIM and DMARC alignment, reply path, bounce/suppression review and daily/monthly quota alerts.
- [ ] Simulate a worker crash after Resend acceptance and confirm recovery without altering order or stock.

**Expected files/modules.** `src/server/mail`, templates, maintenance worker, owner email exception view and delivery tests.  
**Database changes.** Outbox claims, lease recovery, conditional finalization, dedupe and retention routines.  
**Endpoints/actions.** Existing maintenance entry and AAL2 operator review/retry action.  
**Security requirements.** Server-only sending keys, escaped variables, test-recipient allowlist, redacted logs and bounded retry authority.  
**Edge cases.** Shared daily quota, 429, bounce, invalid recipient, template revision during retry, ambiguous acceptance beyond 24 hours.  
**Tests.** Deliver each template to a controlled mailbox, force provider failure and replay a duplicate financial event.  
**Acceptance criteria.** One event key for each intended message, zero duplicate sends in tested retry window, ambiguous aged messages visible and zero order rollbacks.  
**Definition of done.** DNS and delivery evidence recorded, failure-handling drill completed, and owner can locate stuck notifications.  
**Manual verification.** Inspect received text/HTML, links and authentication headers; find the order in account history while mail is unavailable.  
**Approvals.** Owner approves sender, tone and replies. Developer approves retry/dedupe behaviour.  
**Risks and rollback.** Pause commerce sending, preserve outbox entries, correct templates/keys and resume after checking prior provider acceptance.

### Phase 9 — UI refinement, performance and SEO

**Objective.** Make the complete purchase journey accessible, responsive and ready for publication.  
**Scope.** Approved visual design, keyboard/screen-reader flows, mobile performance, public metadata and policy publication readiness.  
**Prerequisites.** End-to-end journeys and representative owner content.  
**Dependencies.** Phases 4–8.  
**Blocking business decisions.** N1/N2, approved policies, seller identity and legally required product information for final release.

- [ ] Review typography, content hierarchy, imagery and form language with owner; apply approved tokens to shared components.
- [ ] Resolve keyboard order, focus recovery, error announcements, contrast, touch targets and reflow, including payment-provider handoff.
- [ ] Measure three mobile runs, size images appropriately, reserve layout space and reduce unnecessary client JS.
- [ ] Verify canonical metadata, Product structured data, sitemap, noindex and robots behaviour with published and archived fixtures.
- [ ] Compare every published price, delivery promise, policy/contact link and product disclosure with signed content.

**Expected files/modules.** Shared UI, global styles, route metadata, sitemap/robots, image configuration and browser audit records.  
**Database changes.** None anticipated; measured indexes or new content fields require migration review.  
**Endpoints/actions.** Public metadata, sitemap and robots routes; existing customer and owner flows.  
**Security requirements.** No personal data in metadata/cache, retained CSP/input protections and exact public image origins.  
**Edge cases.** Long product names, missing image, browser zoom, reduced motion, slow network and third-party frame focus.  
**Tests.** Responsive/accessibility and performance/SEO rows in the verification matrix.  
**Acceptance criteria.** Keyboard completes launch journeys, no serious/critical automated accessibility issue, valid metadata and recorded performance budgets met or explicitly reviewed.  
**Definition of done.** Signed visual/content review and documented manual accessibility checks on representative devices.  
**Manual verification.** Complete a mobile and keyboard-only purchase, inspect focus after payment return, and review search-engine preview data.  
**Approvals.** Owner signs content/branding; developer signs performance and accessibility evidence.  
**Risks and rollback.** Revert a layout/optimization if it breaks checkout or accessibility, and invalidate affected public caches.

### Phase 10 — Comprehensive testing and security review

**Objective.** Verify the release candidate across identity, money, inventory, privacy and recovery boundaries.  
**Scope.** Integrated QA, threat review, negative authorization cases, Test Mode, failure drills and remediation.  
**Prerequisites.** Controlled staging environment, approved scenarios and repeatable data setup.  
**Dependencies.** Phases 1–9.  
**Blocking business decisions.** Signed decision examples for policy-specific tests; other categories can run independently.

- [ ] Run all verification matrix categories against the same release candidate; record test mode, revision and evidence per category.
- [ ] Exercise direct API/RPC/Storage and application boundaries with each fixture role, including expired sessions and cross-customer reads.
- [ ] Run last-unit, multi-SKU, expiry/capture, cancellation/dispatch and refund concurrency tests with actual independent transactions.
- [ ] Rehearse provider outages, job loss, stale webhook mappings, restore/rollback, key rotation and account deletion; compare real test-mode provider evidence.
- [ ] Review dependency advisories, service grants, upload rules, production build/client boundaries, log redaction and remaining risks. Fix and rerun affected cases.

**Expected files/modules.** `tests/unit`, `tests/db`, `tests/e2e`, approved fixes, CI reports, operating instructions and this plan.  
**Database changes.** Only reviewed fixes with migrations and replay tests.  
**Endpoints/actions.** All launch entry points, including machine-authenticated handlers and direct data interfaces.  
**Security requirements.** Isolate synthetic test identities; keep test credentials, screenshots, traces and provider evidence private and redacted.  
**Edge cases.** A green UI hiding a failed database assertion, repeated events with different IDs, missed live configuration and restore gaps.  
**Tests.** Full matrix, repeat critical races, assessor walkthrough of threat register and manual checkout/refund/accessibility journeys.  
**Acceptance criteria.** Every matrix row has evidence or a stated failure; release requires all essential criteria met and zero unresolved critical/high exploitable issue or financial integrity defect.  
**Definition of done.** Corrected release candidate retested, residual operational risks and owner gates explicitly recorded.  
**Manual verification.** Independently follow account A/B and owner journeys, compare provider dashboard to local ledger, inspect overdue cases and verify recovery evidence.  
**Approvals.** Developer signs technical readiness; owner accepts business behaviour and remaining launch decisions.  
**Risks and rollback.** Reopen the affected phase for a scoped fix and rerun impacted suites before release approval.

### Phase 11 — Production deployment and launch

**Objective.** Enable real purchases only when money, customer data and recovery can be operated safely.  
**Scope.** Single approved host, live configuration, migration, DNS/TLS, sender, monitoring, smoke, rollback and business release.  
**Prerequisites.** Release candidate, provider access, merchant activation, approved budget, operator contacts and isolated restore evidence.  
**Dependencies.** Phase 10.  
**Blocking business decisions.** Resolve B1–B8 for applicable production behaviour. Require specific authorization before live charges or deployment.

- [ ] Verify owner-controlled DNS, sender authentication, domain renewal, TLS, provider MFA, live capture settings and stable webhook URL.
- [ ] Compare production environment allowlist, keys, region, DB version and cost controls with the approved manifest. Confirm staging cannot reach live services.
- [ ] Back up, rehearse restore, measure B6 targets, apply reviewed production migrations once and record schema/data checks.
- [ ] Deploy the reviewed revision with Checkout initially closed. Configure scheduler authentication, status alerts, quota thresholds and owner recovery access.
- [ ] Run production smoke, mail and monitoring checks. With explicit approval run a small real purchase/refund and reconcile fees, IDs, stock and settlement follow-up.
- [ ] Review evidence, open authorized purchases, watch the first real orders and record the rollback contact and release timestamp.

**Expected files/modules.** Host config, CI release workflow, operations/recovery instructions, environment inventory without values and this plan.  
**Database changes.** Approved migration set only, production RLS/grant verification, owner membership and lawful retention configuration.  
**Endpoints/actions.** Live HTTPS domain, health/readiness, verified webhook, protected maintenance and owner recovery workflow.  
**Security requirements.** Isolate production secrets, prevent preview leakage, enable MFA and enforce CSP/TLS, backup encryption and minimum operator access.  
**Edge cases.** DNS propagation, disabled webhook, SMTP suppression, paused DB, incompatible prior deployment, alert channel failure.  
**Tests.** Production smoke/restore row, monitor a legitimate webhook, verify unauthorized read denial and complete non-destructive owner login check.  
**Acceptance criteria.** Approved recovery objectives met; no unexplained money/stock differences; support, policies, alerts, backup and release authorization verified.  
**Definition of done.** Owner authorizes sales, developer records exact release/migration and evidence, and a named person watches the first settlements.  
**Manual verification.** From the public domain follow an approved smoke order through account view, dashboard, provider evidence and transactional inbox.  
**Approvals.** Owner approves costs, policy, any live money and go-live. Developer approves production-impacting migration/deployment and rollback readiness.  
**Risks and rollback.** Close new checkout first, keep valid webhook intake/reconciliation, restore a compatible deployment and use approved DB recovery only when necessary.

### Phase 12 — Post-launch maintenance

**Objective.** Keep inventory, customer communications and the money ledger trustworthy after launch.  
**Scope.** Recurring operations, incident handling, patches, access review, backups, reconciliation, retention and capacity.  
**Prerequisites.** Live handover, named owner/developer, provider access and signed operating targets.  
**Dependencies.** Phase 11.  
**Blocking business decisions.** B5/B6 schedules and a named budget/recovery decision-maker.

- [ ] Daily, compare Razorpay captures/refunds/settlements and cash discrepancies against orders, review expired holds, pending cases, worker age, bounces and backup timestamps.
- [ ] Weekly, review quotas/spend and platform advisories, verify backup integrity and prioritize security fixes with a staged rollback plan.
- [ ] Monthly, review role/secret access, privacy requests, approved retention purges, stock discrepancies and merchant support incidents.
- [ ] Quarterly and after material infrastructure changes, restore an isolated backup, recheck recovery targets and rehearse provider/owner recovery.
- [ ] Record incidents, decisions, actual operations evidence and proposed improvements. Reopen a scoped phase before changing an approved policy or architecture.

**Expected files/modules.** Operations records, approved dependency/migration updates, incident notes and this plan.  
**Database changes.** Approved retention, repairs and future migrations only; never erase unexplained financial facts.  
**Endpoints/actions.** Existing reconciliation/maintenance, audit, privacy and health entry points.  
**Security requirements.** Rotate on compromise, keep production access least-privileged, validate restored privacy state and review provider advisories.  
**Edge cases.** Inactive-store pause, missing daily report, exhausted quota, lost owner device, key compromise and late payment after long downtime.  
**Tests.** Restore drill, Test Mode regression after provider changes, production smoke after release and first operations cycle evidence.  
**Acceptance criteria.** Every expected duty has a person and cadence, first daily reconciliation balances or has owned cases, and failed backups/late jobs trigger a tested alert.  
**Definition of done.** First maintenance cycle accepted and recurring responsibilities transferred; ongoing duties continue for the life of the store.  
**Manual verification.** Owner opens yesterday's order/provider totals and cases; developer finds the latest encrypted backup, restore record and alert escalation.  
**Approvals.** Owner signs operating cadence and any upgrade. Developer approves each maintenance change and production-impacting action.  
**Risks and rollback.** Pause only the affected workflow when safe, preserve durable intake and use the incident and reconciliation runbook before resuming.

## Implementation rules, change log and handover

1. Read this document, inspect the actual project and verify the current checkpoint before making changes. Implement only the approved phase and scope. Obtain explicit developer approval to advance.
2. Preserve approved business and architectural decisions. Log a proposed change, alternatives, effects on data/security/cost and the decision-maker. Obtain owner approval for business policy or paid services and developer approval for architecture changes.
3. Keep changes small and related. Preserve existing work, use native stack capabilities, keep real secrets outside Git and retain security controls in tests. Use synthetic data for testing and genuine provider integration to verify production features.
4. Run applicable linting, type checking, build and tests. Report failures, skipped checks and their consequences verbatim enough to reproduce. Mark a task complete only after verification.
5. Use short-lived branches and reviewable commits grouped by behaviour/migration. Describe the intended commit and its evidence. Commit or push only when authorized. Stop before destructive commands or production-impacting operations needing approval.
6. Update this plan after every approved milestone. In clear language record what changed, files, significant decisions, tests/actual results, unresolved issues, security impact, manual checks, reviewer and recommended next phase. Update tracker, risks, open issues and checkpoint together.

| Date | Implementation change log | Approval/evidence |
|---|---|---|
| 2026-12-05 | Planning baseline created in an initially empty root. No implementation milestone has been started. | Owner brief, directory inspection and linked official documentation. Implementation approval pending. |

### Final planning review

| Perspective | Finding addressed in this plan | Evidence still required |
|---|---|---|
| Architecture | One deployable application, separate trust boundaries and small guarded RPCs. Identity SMTP moved to P2, durable financial notification intent to P6, dispatch to P8. | Exact package pins, target device compatibility and clean build in P0. |
| Application security | A hidden admin page would leave direct actions/RPCs exposed. Require independent DB and server checks, supervised owner enrolment, verified AAL2, private cache and redacted logs. | Direct API/Storage, MFA, revoked-session and CSP evidence in P2/P3/P6/P10. |
| Database | A job-only expiry or application-only stock check permits incorrect last-unit sales. Locks, fresh DB time, immutable order snapshots and cross-table invariants address these races. | Concurrent sessions and rollback after mid-basket failure in P5/P10. |
| Payments | Capture may outlive the browser or hold. Duplicate attempts, unknown provider responses, dashboard refunds and restore gaps require a ledger and visible reconciliation cases. | Test Mode signed events, recovery and owner policy for funded exceptions. |
| QA | One happy-path payment misses cross-account access, external outages and the ₹500 boundary. Verification matrix and phase gates specify negative, concurrency and manual cases. | Actual evidence per release; this document records design only. |
| Operations | Free-tier limits include inactive projects, finite email capacity and missing managed restore history. A database-only backup omits image bytes. Paid hosting, backup custody, extra seats and service fees need budget decisions. | Owner-approved spend, representative quota forecast and timed restore before launch. |
| Solo maintenance | Local cart, one stock count per SKU, one database inbox/outbox and manual fulfilment keep support tractable. No separate queue, scheduler service or database is needed. | Owner handover covering daily exceptions, backup ownership and how to pause checkout. |

**Working assumptions to verify.** A device-local cart meets launch needs. One shipment per order is a provisional data-model choice pending B2. The owner can supply a domain, support contact and supervised recovery custody. Hosting estimates assume one deploying seat and usage within allowances. Native PostgreSQL backup tooling, an off-project destination, exact library pins, live account settings and recovery times all require evidence in their assigned phases.

**Current checkpoint.** Planning delivered for review. The workspace contained no implementation to verify. All 13 phases remain NOT STARTED.

**Recommended next task.** The developer reviews this baseline and authorizes Phase 0 explicitly. Once approved, inspect the root again, verify and pin the compatible toolchain, then record the owner and due phase for B1–B8. GST, cancellation and privacy decisions can proceed alongside foundational development until their respective gates.


Below are the components which I will be using, the components need to be implemented via a prompt or cli.
Ask me for a prompt while working at the frontend part and while implementing these components. I'll provide it to you:

Lightswind UI components for a jewellery website
About 50 of Lightswind UI's roughly 340 components fit a jewellery store. They are grouped below by the page where each one goes, and every name links to its demo and code. Components marked (Pro) need a paid Lightswind plan; the rest are free.

Homepage hero
Use one 3D or shader effect per hero. The 3D Model Viewer is the strongest fit, because it shows a real piece.
Component-	Where to use it:
1. 3D Model Viewer-
Hero, or "View in 3D" on product pages: a rotating ring or pendant (GLB file) under studio lighting
2. Satin Flow-
Main hero background; looks like the silk lining of a jewellery box
3. Fluid Chrome-
Liquid-metal background for gold and silver collection banners
4. Animated Prism (Pro)-
Diamond collection hero; light splits into colours like a cut stone
5. Sparkle Particles-
A light glitter layer over hero images
6. 3D Glass Coin Carousel-
Gold and silver coins section: engraved coins circling a headline
7. Hero Parallax (Pro)-
Hero headline over a tilted wall of product photos

Collections and galleries
These show many pieces at once, for collection pages and homepage sections.
Component-	Where to use it:
1. 3D Image Ring-
"Shop by collection" (Bridal, Daily Wear, Temple): customers drag to rotate a ring of images
2. 3D Showcase Carousel (Pro)-
Best sellers: rotates, pauses and zooms in on hover
3. Halo Gallery (Pro)-
Featured pieces on a ring of photo cards
4. Focus Cards (Pro)-
Category strip (Rings, Necklaces, Earrings, Bangles); the hovered card opens wide
5. 3D Image Pageflip-
Digital catalogue or bridal lookbook with magazine page flips
6. Cool Slide Gallery-
New arrivals in a coverflow gallery
7. 3D Image Carousel-
Offer and sale banners
8. 3D Image Slider-
Another option for offer banners
9. Seasonal Hover Cards-
Festive and seasonal collections, such as Diwali or wedding season
10. Parallax Scroll (Pro)-
Lookbook or Instagram feed in a staggered photo grid

Product page
Zoom matters most here: buyers want to see stones, settings and the hallmark up close.
Component-	Where to use it:
Lens-
Magnifier for close-ups of stones, settings and the hallmark stamp
Magnifying Zoom (Pro)-
Another image zoom option
3D Perspective Card-
Product cards that tilt with a light glint, so metal looks polished
Tabs-
Details, Price breakup (making charges, GST) and Care
Accordion-
Metal purity, stone specs, shipping and returns
Toggle Group-
Metal colour (yellow, rose, white gold) and karat (18K, 22K)
Select-
Ring and bangle size
Stepper-
Quantity selector
Hover Card-
Pop-ups that explain terms like "BIS Hallmark" or "VVS1"
Volt Rating (Pro)-
Star rating for reviews

Shop and listing page
These help customers find a piece quickly across many products.
Component-	Where to use it:
Navigation Menu-
Category drop-down menu in the header
Expandable Search Bar-
Search in the header
Range Slider-
Price and weight filters
Checkbox-
Filters for metal, stone and occasion
Image Reveal-
Text list of categories that shows a floating photo on hover
Skeleton-
Placeholders while product cards load
Pagination-
Paging through results
Breadcrumb-
Path such as Home › Rings › Engagement Rings

Cart, wishlist and checkout
Small animated feedback here makes adding a piece to the bag feel rewarding.
Component-	Where to use it:
Add To Cart Button (Pro)-
Animated "Added" button on product pages
Animated Cart Button (Pro)-
Another cart button, with items dropping into the cart
Like Button (Pro)-
Wishlist heart
Drawer-
Cart that slides in from the side
Toast-
"Added to bag" message
Dialog-
Quick-view pop-up from listing pages
Input OTP-
Phone login and cash-on-delivery checks

Ready-made e-commerce blocks
Blocks are whole page sections. Starting from these and adding the components above saves a lot of build time. See all e-commerce blocks.
Block-	Where to use it:
Product detail-
Starting layout for the product page
Cart slide-out-
Cart
Checkout-
Checkout flow
Category grid-
"Shop by category" on the homepage
Wishlist-
Wishlist page
Reviews summary-
Ratings breakdown on product pages

Trust and brand story
Jewellery is a high-value purchase, so certifications, history and reviews need to be easy to see.
Component-	Where to use it:
Top Sticky Bar-
Announcement bar: free insured shipping, today's gold rate
Sliding Logo Marquee-
Certification and payment logos (BIS Hallmark, IGI/GIA, payment partners)
Count Up-
Numbers such as "25 years" and "10,000+ customers"
Odometer Counter (Pro)-
Rolling digits, for example a daily gold rate
Scroll Timeline-
Brand history
Sticky Scroll Layout (Pro)-
How a piece is made: design, casting, stone setting, polishing
Bento Grid (Pro)-
"Why us": lifetime exchange, certified stones, free resizing
Trusted Users-
Customer avatars and review count
World Map-
Store locations or countries you ship to

Text and buttons
These add finishing touches to headings and calls to action across the site.
Component-	Where to use it:
Shiny Text-
Gold shimmer on headings like "Bridal Collection"
Looping Words-
Heading that cycles through Rings, Necklaces, Earrings
Flip Words (Pro)-
Another word rotator for headings
Scroll Reveal-
Brand story text that appears as visitors scroll
Shine Button-
"Shop Now" button with a light sweep
Glass Metal Button (Pro)-
Button with a chrome or metal finish
Sparkle Cursor-
Sparkle trail behind the mouse; desktop hero only

Design tips
•	Keep motion light. Luxury sites look best with one heavy 3D background (Satin Flow, Fluid Chrome or Animated Prism) per page.
•	On phones, show a still image in place of WebGL effects so pages load quickly.
•	Use animated buttons and counters sparingly, on the actions that matter most.

Sources
•	Lightswind UI components
•	Lightswind Pro components
•	Lightswind e-commerce blocks
