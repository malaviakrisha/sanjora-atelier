# Sanjora Atelier implementation plan

**Baseline approved · 16 December 2026 · Phase 4 local storefront in progress**

Sanjora Atelier sells everyday silver and anti-tarnish fashion jewellery in India. This plan records the developer's answers to Q1–Q40 and the work still requiring business, accountant (CA) or legal confirmation. Two developers share delivery and review. The owner controls business policy, spending and launch.

## Reading and maintaining this plan

Start with the decision register and progress tracker. Before implementing a phase, read its card together with the schema, transaction contracts, permissions and acceptance tests it references. Record approvals, evidence and changed decisions here. It should be possible to reconstruct why an order was charged, why a unit of stock moved and what the customer saw using the resulting system.

**Jump to** [decisions](#decision-register-and-approved-decision-log) · [costs and compatibility](#technology-compatibility-and-cost-evidence) · [architecture](#architecture-and-access-boundaries) · [database dictionary](#postgresql-design-and-data-dictionary) · [payment lifecycle](#razorpay-lifecycle-and-recovery) · [operations](#environments-deployment-and-production-operations) · [verification](#verification-matrix) · [phase cards](#implementation-roadmap) · [handover](#implementation-rules-change-log-and-handover) · [catalogue](#catalogue-and-discovery) · [GST and invoices](#accounting-and-tax-documents) · [delivery and refunds](#delivery-cancellation-and-remedies) · [ownership and privacy](#ownership-legal-review-and-customer-information) · [Lightswind](#lightswind-component-selection)

### Progress tracker

| Phase | Name | Technical dependencies | Current status | Completion evidence | Outstanding gate |
|---|---|---|---|---|---|
| 0 | Requirements, architecture and setup | Baseline approved | READY FOR REVIEW | Local checks passed. Requester verified http://127.0.0.1:3000 on 16 December 2026 | Peer review confirmed. Remote CI and Heroku deferred by requester |
| 1 | Database and security foundation | 0 | READY FOR REVIEW | [Local database verification](src/server/db/README.md) passed on 16 December 2026 | Peer review confirmed. Baseline sign-off tracked separately |
| 2 | Authentication and authorization | 1 | READY FOR REVIEW | [Local browser and database checks](tests/auth/README.md) passed with synthetic identities | Peer review confirmed. Human rehearsal pending. B5/B7 before real use, delivery in P8 |
| 3 | Catalogue and inventory administration | 1, 2 | READY FOR REVIEW | [Local catalogue tests](tests/PHASE3.md) with synthetic listings | Peer review confirmed. Manual checks, isolated Storage verification, N1 and B4 for actual publication |
| 4 | Customer storefront | 3 | IN PROGRESS | [Local discovery and guest browser checks](tests/PHASE4.md) passed | N1/N2, B2–B5 only for affected content, developer prompts for selected components |
| 5 | Cart and checkout | 1–4 | READY FOR REVIEW | [Local cart, quote, hold and race checks](tests/PHASE5.md) passed with synthetic rules | Peer review confirmed. B1/B2 before real pricing and serviceability, Q24 sync and B5 retention confirmation |
| 6 | Razorpay payments | 5 | IN PROGRESS | [Local payment checks and outstanding evidence](tests/PHASE6.md) | B7 for stable Test URL, B3 for applicable exception wording. Live activation deferred |
| 7 | Orders and fulfilment | 2, 5, 6 | IN PROGRESS | [Local order and parcel workflow](tests/PHASE7.md) with synthetic payments | B1–B5, Test Mode evidence and owner rehearsal pending. Prior work peer-reviewed |
| 8 | Transactional email | 2, 6, 7 | IN PROGRESS | [Local mail worker, retry and retention evidence](tests/PHASE8.md) | B7, owner copy and sender approval, private invoice PDFs, developer review and real controlled delivery remain open |
| 9 | UI, performance and SEO | 4–8 | NOT STARTED | Written visual, mobile, keyboard, metadata and performance review | N1/N2 for final sign-off, B1–B5 for applicable claims and policies |
| 10 | Pre-production QA and security | 1–9 | NOT STARTED | Both developers sign release-readiness checklist | Signed scenarios, staging restore drill, production checks reserved for P11 |
| 11 | Production and launch | 10 | NOT STARTED | Human-run release, smoke evidence or documented live-money waiver, owner go-live | B1–B8 as applicable, both developers and owner under Q34–35 |
| 12 | Post-launch operations | 11 | NOT STARTED | First operations cycle recorded, recurring ownership assigned | Named primary and backup, B5–B7 and written maintenance terms |

Allowed transitions are NOT STARTED → IN PROGRESS → READY FOR REVIEW → COMPLETED. Use BLOCKED only when remaining phase work depends on a missing decision or external action. A change request returns a phase to IN PROGRESS. Record evidence, date and reviewer for each transition. Completion never grants approval to start the next phase.

## Decision register and approved decision log

### Owner-approved baseline

Q numbers refer to the 15 December questionnaire. Q1–8 cover delivery team and tooling, Q9–25 cover selling and fulfilment, Q26–33 cover identity and operations, and Q34–40 cover permissions, design and technical corrections. **Recorded** denotes a supplied requirement or developer decision. **Proposed** denotes a recommendation awaiting the indicated confirmation. **Pending** denotes missing information or conflicting answers. A technical approval does not certify a legal interpretation, authorize spending or supply missing owner data. The updated answers supersede the earlier threshold, hosting choice, local-only cart assumption and manual cancellation proposal. The Q24 account-cart design remains a recommendation until confirmed.

| ID | Decision |
|---|---|
| A1 | Sanjora Atelier serves India, ships domestically and charges INR. An account is required to purchase. Customers can save multiple addresses. Collect name, email, phone and shipping address. |
| A2 · Q9–13 | Each listing has finite stock, price, name, description, material, size information, category/collection assignments, applicable occasion and owner images. Any available positive quantity can be bought. No variants, backorders or made-to-order sales. Publish distinct finishes and fixed sizes as separate listings with separate stock. Mark adjustable/free-size pieces in their specifications. Image rights confirmed. |
| A3 · Q14 | Charge ₹50 below ₹500 and ship free **at ₹500 or above** on the GST-inclusive merchandise subtotal before delivery and final invoice rounding. ₹499.99 costs ₹50 to ship. ₹500.00 and ₹500.01 ship free. No coupons or discount codes. The reference to post-discount value adds no promotional feature. CA review of the tax breakdown remains B1. |
| A4 · Q12, Q16–22 | Online prepaid Razorpay only. Checkout holds stock for 15 minutes. One parcel per order. Allow whole-order cancellation only before Ready to Ship (packing complete). No partial customer cancellations, COD or cash refunds for preference. See [inputs 3–5](#phase-7-owner-inputs) for voluntary credit and exchange terms. Preserve consumer remedies and the claims review described under B3/B4. |
| A5 · Q16, Q26–30 | The owner is the only store administrator, with TOTP MFA. The owner handles support, delivers directly and records order status. Publish approved support, grievance, terms, privacy, shipping and cancellation/refund information. |
| A6 · Q1–8, Q34–40 | One Next.js/React application, strict TypeScript, Tailwind, Supabase PostgreSQL/Auth/Storage, Razorpay, Resend, Git and private GitHub. Heroku is selected. Scope, spending and release permissions follow the [operating rules](#implementation-rules-change-log-and-handover). |

### Open issues and blocking owner decisions

Each row records what is known and the outstanding sign-off. Continue independent work with synthetic fixtures. Record dated evidence here before activating a gated behaviour.

| Gate | Recorded direction | Pending decision, evidence and first affected work |
|---|---|---|
| B1 · Q14–15, Q27 | [Phase 7 input 1](#phase-7-owner-inputs) applies to imitation jewellery and the proposed ATJ series. GST-inclusive MRP, automatic GST invoice, credit notes and tax reports. See [accounting rules](#accounting-and-tax-documents). | Owner supplies confirmed registration status, GSTIN, registered name/address and state. CA signs classifications, rates, inclusive delivery, place of supply, rounding, numbering, examples and retention before real quotes (P5), financial documents (P7) or live payments. |
| B2 · Q12, Q16–17 | Owner delivers one parcel directly without a third-party courier. See [inputs 2–3](#phase-7-owner-inputs). | Confirm owner delivery coverage, proof of delivery, loss evidence and insurance. No deduction for non-delivery. P4 estimates, P5 eligibility, P7 shipping. |
| B3 · Q18–23, Q35, Q39 | Whole-order automatic cancellation before Ready to Ship, full refunds, immediate eligible restock, automatic duplicate refund and late reallocation as below. Owner handles in-policy manual refunds after launch. | Resolve [inputs 3–5 and 7](#phase-7-owner-inputs) on claims, exchange costs and credit accounting, dispute escalation/fees, business-day calendar and any written partial-fulfilment exception. P6–7. Technical corrections approved, with unresolved cases routed to review. |
| B4 · Q13, Q22, Q25–27 | Developers draft terms, privacy, shipping, cancellation/refund and grievance policies. Owner approves, lawyer reviews before launch. | Owner supplies legal business name, principal address, business phone, email, hours, grievance officer name/designation, evidence for product claims and final policy text. Validate remedies and any applicable packaging/hallmarking disclosures before publication, P3–4/9 and live onboarding. |
| B5 · Q24, Q27, Q38 | Minimize data, preserve required finance records and dedupe evidence. Email body purge at 90 days is approved. See [input 6](#phase-7-owner-inputs) for deletion, billing and retention conflicts. | Confirm applicable law and commencement, age, privacy contacts, rights, retention by class, incident timing, processors and permitted locations, including hosting, mail, logs and backups. P2 enrolment policy, P5 cart retention, P7 erasure, P11 real data. |
| B6 · Q8, Q32–33 | Supabase Free selected for production. Developers responsible for backups. Proposed maximum data loss 24 hours and downtime four hours. | Q8 asks for daily external backups while Q32 defers backups. Confirm whether only paid backup upgrades are deferred. Decide runner, destination, keys, alerts, fallback, frequency and cost, then measure and approve recovery before launch. See [runbook](#release-and-maintenance-runbook). |
| B7 · Q7–8, Q26, Q28–30, Q33 | Heroku student credits first, paid Heroku after expiry subject to approval. GitHub, Supabase and Resend Free. Domain purchase and Resend setup follow local testing. | Resolve account ownership, actual domain, admin/support/sender addresses, developer names, account roles, student eligibility, region, monitoring, licences, renewal, monthly cap and overages before the affected setup or purchase. Every future upgrade needs permission. |
| B8 · Q23, Q31, Q35, Q40 | Razorpay Test Mode verification after P8 implementation. Owner owns merchant identity, completes KYC and controls the business settlement account. Live activation follows local testing and public policies. | Confirm merchant approval, account methods/capture, settlement bank, disputes and reconciliation. P11 requires the approved live test or written acceptance of its omission, technical sign-off and owner launch decision. |

Professional review should cover commencement dates as well as the text of the rules. India's DPDP Act and 2025 Rules have phased commencement. Check obligations applicable on launch day, including notice, rights, processors, security and incident reporting. Verify consumer grievance disclosures, itemised total price, applicable packaged-commodity declarations, hallmarking by material/exemption, invoice records and any CERT-In reporting/log location duties with advisers. The plan assumes no tax rate, GST exemption, blanket refusal of remedies or statutory retention period. [DPDP commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf) · [DPDP Rules](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf) · [Consumer Protection (E-Commerce) Rules](https://consumeraffairs.nic.in/sites/default/files/E%20commerce%20rules.pdf) · [CBIC invoice rules](https://cbic-gst.gov.in/gst-invoice-rules.html) · [BIS hallmarking orders](https://www.bis.gov.in/hallmarking-overview/mandatory-hallmarking-order/?lang=en) · [CERT-In directions](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf)

### Phase 7 owner inputs

The requester supplied eight responses and follow-up clarifications on 17 December 2026. They document business preferences and security requirements. They do not establish GST registration, CA or legal sign-off, completed live tests, or launch approval. Peer review of the preceding implementation was confirmed separately. Where a response conflicts with A1–A6, keep the affected change pending clarification. Use synthetic examples only.

1. **GST and numbering · B1.** The requester confirmed the proposed same-state 1.5% + 1.5% and interstate 3% split. The requester expects registration from the first interstate taxable sale. Confirm actual registration, applicability and exemptions with the CA. For qualifying imitation jewellery use HSN 7117 at 3% in draft examples, split into 1.5% CGST and 1.5% SGST for same-state sales or 3% IGST interstate. Keep silver classification separate. The requested invoice series starts at `ATJ/26-27/0001`, increases sequentially, resets on 1 April IST and stays within 16 characters. Keep credit notes separate. The requester suggested 18% on separately billed delivery unless composite. A separate line alone does not establish tax treatment. Obtain signed delivery and rounding examples before activation. See the [CBIC rate schedule](https://cbic-gst.gov.in/hindi/gst-goods-services-rates.html), [CGST Act sections 8, 15, 23 and 24](https://cbic-gst.gov.in/hindi/CGST-bill-e.html) and [invoice numbering guidance](https://cbic-gst.gov.in/hindi/sectoral-faq.html).
2. **Delivery · B2.** The owner delivers directly. Ready to Ship records completed packing. Starting delivery records dispatch and queues an update. Track the order in the account without a third-party courier, AWB or external URL. Proof of delivery and loss evidence remain open.
3. **Return charges · B2–B3.** Retain A3 unchanged. Delivery costs ₹50 below ₹500 and is free at ₹500 or more. Deduct ₹100 (₹50 forward and ₹50 reverse) only on eligible customer-requested preference returns after delivery, including orders that shipped free. Charge nothing for cancellation, non-delivery, RTO without delivery, defects, transit damage, missing goods or wrong items. Never reduce the automatic full cancellation refund or exception refunds. Confirm the accounting basis for credits, low-value or partial returns and any exchange fee before settlement. Never stack a further pickup charge automatically.
4. **Claims · B3–B4.** The requested reporting window is 48 hours from delivery for transit damage, missing items and wrong products. For missing or damaged items the owner requests an unedited, continuous 360-degree video from breaking the seal through inspection. Do not extend that video requirement to wrong-item-only claims. Replacement is preferred first, with refund or store credit if unavailable. For confirmed transit loss the requested choice is full refund or immediate reshipment. Define acceptable loss evidence, alternative proof, video privacy, customer choice and late-claim handling with counsel. No automated rejection or forced credit. See [Consumer Protection (E-Commerce) Rules, rules 4(8) and 7(4)](https://consumeraffairs.gov.in/public/upload/files/E%20commerce%20rules_1732703966.pdf).
5. **Authority and exceptions · B3–B4.** The owner handles support, including credits and replacements up to ₹1,000, and alone initiates manual monetary refunds. Preserve policy-driven automatic refunds. For preference requests within 5 days of delivery, offer store credit valid for 6 months or one size/design exchange per order. No preference cash refund. Require unworn, unused items with original tags, anti-tarnish zip pouches and brand box intact. Exclude earrings and nose pins from voluntary returns and exchanges. Preserve damaged or incorrect item claims and applicable statutory remedies. Confirm eligibility, fees, credit accounting and consumer rights before activation.
6. **Privacy · B4–B5.** Collect only necessary customer details. Explain that the owner uses contact and address information for delivery. Disclose any actual sharing and its purpose without implying a third-party courier. Reconcile billing information with invoice requirements. Razorpay alone processes card and UPI credentials. Never store card or UPI credentials on store servers. Retain necessary transaction IDs, amounts and statuses. Provide marketing opt-out and profile deletion on request, subject to identity verification, legal holds and approved retention. The requested eight-year retention for orders and invoices is a business proposal pending CA and legal confirmation of scope and start date. [CGST Act section 36](https://cbic-gst.gov.in/hindi/CGST-bill-e.html) generally measures 72 months from the annual return due date, with extensions for certain proceedings. Check the [DPDP rules and commencement](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa) before activation.
7. **Cancellation and rehearsal · A4, B2–B4, B8.** The owner marks Ready to Ship when packing finishes. This single event ends self-service cancellation. Later requests go to the owner for return review. Omit COD entirely. The two requested ₹1 live scenarios are prepaid and cancelled. Verify webhooks, email and stock. Resolve the delivery fee under A3 and obtain P11 approvals before any live test. Display only the owner's approved public WhatsApp number as plain text when supplied. Leave it blank for now. No WhatsApp integration or automated messages. Razorpay Test Mode verification follows Phase 8 implementation.
8. **Payment and security · Q23, Q38–40.** Browser redirects never establish payment. Verify signed `payment.captured` evidence and exact binding on the server. Preserve the existing authenticated provider recovery path when a webhook is missing. Confirm any requirement to make webhook delivery mandatory before removing recovery. Keep hosted HTTPS, OTP and login throttling, private server environment secrets, owner TOTP MFA and revocation checks. The response specifies requirements. The requester confirms second-developer review of prior work. Provider testing and release verification remain outstanding.

### Non-blocking owner inputs, technical decisions and scope

| Class | Decision and handling |
|---|---|
| N1 · Q9–13, Q25 | Owner will provide a CSV/Excel catalogue and a shared Google Drive photo folder with approved names, descriptions, GST-inclusive prices, opening stock, specifications, labels and imagery before launch. Verify each row and image mapping. No lab certificates expected. Use owner-supplied “925 Sterling Silver Authenticity” or “Anti-Tarnish Warranty” text/badges only on substantiated listings with approved terms. No automated Drive integration implied. |
| N2 · Q25, Q36–37 | Owner supplies logo (SVG and PNG), colours, brand story, About Us, care copy, collections and featured products. Developers propose two directions with typography, palette, homepage and product mock-ups. Owner chooses one and signs final appearance and text in writing. N1/N2 permit earlier development and gate actual publication. **Recorded 16 December 2026:** owner chose A · Rose and ivory, relayed by the requester. Final written sign-off pending. |
| T1 · Q1–6 | Two developers, one modular Next.js deployable, server-rendered catalogue and small interactive elements. Codex may choose compatible versions, folder structure, conventions and routine details within the authorized phase. Major dependencies, external services and architecture changes require explicit developer approval. |
| T2 · Q38–39 | Database transactions govern inventory, money, dispatch and transitions. Generate types from migrations, validate inputs and use integer paise. Preserve actor erasure exceptions, stock history, durable checkout keys and dispute controls below. |
| T3 · Q24 | Recommended design for P5 is an account-synced cart with browser-only guests and merge on login. This supersedes the local-only design assumption. Confirm the recommended 30-day inactivity policy under B5. |
| T4 · Q29, Q40 | Supabase Auth issues identity links. Resend SMTP delivers them after local testing. Commerce notifications use the Resend API and a PostgreSQL outbox. |
| T5 · Q39 | Reuse one verified transition per provider fact across webhooks and reconciliation. Database time and locked guards remain correct during scheduler outages. |
| Excluded | International shipping, cash on delivery, selectable variants, backorders, made-to-order, coupon codes, preference cash refunds, automated courier services, CRM/ERP, full accounting suite, extra databases, Redis, Kubernetes and Docker infrastructure. GST documents and reports are in scope. |
| Deferred | Wishlists, customer reviews/ratings, promotions, gold-rate feeds, advanced analytics, unsupported filters and extra messaging integrations require separate selection and approval. |

### Catalogue and discovery

**Q9–13, Q25.** Maintain the following main category order across navigation and category groups.

1. Necklaces & Chains
2. Earrings
3. Rings
4. Bracelets & Bangles
5. Anklets
6. Combo Sets / Gift Boxes

Allow a product in multiple categories and multiple tag-based or smart collections simultaneously. Collections are **New Arrivals**, **Bestsellers**, **Daily Wear**, **Office Wear**, **Party Wear**, **Anti-Tarnish Essentials**, **Under ₹999** and **Gifting**. Use a strict below-₹999 listing price for that budget collection. Ask before changing the tier. Use owner tags/manual curation until a smart ranking or recency rule is approved. Avoid duplicate results when combining memberships.

Within each group propose Featured/manual order as default, plus Newest and price ascending/descending. Launch filters are category, collection, price and in-stock. Store material, size and occasion where supplied. Enable further filters such as occasion, metal or stone only with sufficient structured data and owner selection. No required diamond reports, daily metal pricing or making-charge fields. For example, list gold-plated and silver-plated finishes separately. A fixed size 6 and size 7 also get distinct listings. Adjustable sizing is descriptive.

### Accounting and tax documents

**Q14–15, subject to CA sign-off.** Registration is reported as current or planned before launch. Confirm status and GSTIN. Model imitation/anti-tarnish base-metal pieces under HSN 7117 and sterling silver under HSN 7113, both proposed at 3%. Confirm classification per listing. Reverse-calculate the tax embedded in MRP and taxable delivery. For the same state propose 1.5% CGST plus 1.5% SGST, for interstate supply 3% IGST. Confirm place-of-supply cases, including any applicable UT treatment, with the CA. Treat the quoted ₹50 shipping as inclusive for the draft examples and confirm the composite-supply treatment before use.

Use exact intermediate arithmetic. Show tax to two decimals per item and keep the components equal to the charged gross through an explicit CA-approved paise allocation. Determine free delivery on merchandise before rounding. Round the final payable invoice total to the nearest rupee, with 50 paise rounding up. Store the signed rounding adjustment. The displayed checkout total, captured paise and invoice total must match. Example fixtures before CA approval — ₹499.99 + ₹50 rounds to ₹550, ₹500 + ₹0 to ₹500, ₹500.01 + ₹0 to ₹500. Never add included GST again. Test multi-quantity and mixed HSN baskets, half-rupee ties, mixed tax components, cancellations and credit-note totals.

For each confirmed prepaid sale issue one private downloadable PDF GST invoice and email it to the customer. Preserve brand, registered name, GSTIN and address, document number/date, order ID, customer name, billing and shipping addresses, state/place of supply, item names, HSN, quantities, taxable values, tax components, shipping, rounding, total in figures and words and an “Authorized Signatory” footer. Collect billing details at checkout with an explicit same-as-shipping choice. Generate sequential, concurrency-safe financial-year numbers such as `ATJ/26-27/0001` and `CN/26-27/0001`, separate series resetting 1 April IST, maximum 16 characters pending CA confirmation. Never reuse voided numbers.

Link each credit note to the original invoice and its economic adjustment. Cover post-invoice cancellation, refund or accepted return once, even when cancellation and refund events both arrive. Avoid issuing another sales invoice for a duplicate payment. Confirm tax-document timing for exceptional captured funds with the CA. Provide restricted, audited CSV/Excel tax exports by period, including credit notes. Protect spreadsheet cells against formula injection. Keep invoices and credit notes reproducible from immutable records and recheck authorization on download. Q15 asks for at least eight years of records/report availability. Q27 suggests 72 months from the annual-return due date plus applicable holds. These are different clocks. Preserve the eight-year business requirement and any longer applicable obligation pending CA/legal confirmation of start dates and scope. Never purge during a hold. [CBIC invoice rules](https://cbic-gst.gov.in/gst-invoice-rules.html) · [CBIC GST records](https://cbic-gst.gov.in/accnt-record-rules.html)

### Delivery, cancellation and remedies

- **Q16.** The owner delivers directly to serviceable Indian PIN codes, one parcel per order. Mark Ready to Ship at packing completion, then start delivery and confirm receipt. Queue an account tracking update at dispatch. No external tracking or courier integration. Dispatch target is 24–48 hours (1–2 business days). Estimated delivery is 2–4 business days for Mumbai and metros and 4–7 elsewhere. Confirm coverage, calendar and start time before showing estimates. Keep the insurance requirement above ₹5,000 pending confirmation of how owner delivery is covered.
- **Q17.** For an undelivered parcel returned to the owner, charge no fee. Keep returned stock unavailable until receipt and inspection. The fixed ₹100 deduction applies exclusively to eligible preference returns after delivery, even with free original delivery. Follow [inputs 2–5](#phase-7-owner-inputs). Confirm any reshipment cost separately.
- **Q18–20.** A verified buyer may cancel the entire order before the owner marks Ready to Ship. Packing completion and readiness are a single transition. After that point hide cancellation and route requests to owner return review. To remove one item cancel and reorder. Immediately release unconsumed holds or restock consumed units once and automatically initiate a full refund of captured money including delivery. An unpaid cancellation has no refund until any later capture is reconciled. Returned/RTO goods remain unavailable until warehouse receipt and manual inspection for wear, plating damage and resale suitability.
- **Q19, Q22.** Apply the [updated claims and preference proposals](#phase-7-owner-inputs) to draft examples only. Route reports to owner review. Preserve remedies for incorrect, missing, defective or misdescribed goods independently of voluntary exchange conditions. Keep claims evidence private. The store covers both directions for a wrong item. Response, pickup and inspection commitments need final policy approval.
- **Refund communication.** Initiate approved damage/return refunds within 24–48 hours of approval, to the original method. Explain the estimated 5–7 business days for customer credit separately from initiation. Owner/support tracks delays and failures with the provider reference (RRN/ARN when available). Never promise bank completion on an internal deadline.

### Ownership, legal review and customer information

- **Q26–27.** Publish confirmed business and grievance details in the footer and Contact page. Suggested defaults are `support@<domain>`, owner as grievance officer, Mon–Sat 10:00–18:00 IST, first response within one business day. Provide the officer's name and designation and use a business phone. Review the 48-hour complaint acknowledgement and one-month resolution requirements with counsel. Developers draft the policies, the owner approves final versions and a lawyer reviews before launch. Store the accepted policy version per checkout.
- **Q27 proposals.** Limit processing to account and order purposes, omit advertising trackers, require opt-in before any marketing, and review an 18+ sign-up declaration and terms. Send rights requests to the confirmed support or privacy mailbox. Owner responds within 30 days. Counsel must confirm the applicable grievance window and scope of the proposed 90-day outer limit. Offer “Delete my account” with email confirmation and a 30-day processing target. Erase personal profile, saved addresses and carts when authorized. Explain any restricted records retained for law or disputes.
- **Proposed retention.** Active accounts retain profile/address data. After three years of inactivity send a warning and allow 48 hours before eligible erasure, rechecking activity and holds. Proposed cart inactivity is 30 days, security/access logs one year and financial records as in B1. Remove email bodies at 90 days under Q38, retaining minimal deduplication metadata. Confirm durations, applicable thresholds, backup ageing and precise clocks before running purges. Keep time-stamped delivery metadata for disputes, without retaining raw message bodies beyond the approved period.
- **Incidents.** Owner handles regulator and customer communication. Developers contain and investigate. Escalate immediately to counsel. Review notification without delay to affected customers and the Board, detailed Board reporting within 72 hours where applicable and CERT-In's possible six-hour clock. Confirm commencement dates and reportable incident categories. Internal response windows never extend a statutory deadline. [DPDP Rules](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf) · [CERT-In directions](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf)
- **Q28 ownership pending.** Owner selects and registers a domain such as `sanjoraatelier.com` or an Indian domain in the owner's/business's name, with registrar lock and auto-renewal after cost approval. Availability is unverified. The business controls registrar and Razorpay. The answers assign GitHub, Heroku, Supabase, Resend and business email to developers while also proposing a business-owned GitHub organization, one developer as second owner and owner control of business accounts. Record legal owner, billing owner, recovery contact and delegated operators for each before connecting or transferring accounts. Recommended resolution is business ownership and least-privilege developer invitations. Proposed custody is individual MFA accounts and an owner-controlled password-manager vault with restricted access to recovery material. Never share routine sign-in credentials.
- **Q30, Q38.** Dedicated owner-controlled admin mailbox (suggested `admin@<domain>`, actual address pending), individual MFA for all service holders including Heroku. Named setup and recovery operators still needed — [Developer 1 name] and [Developer 2 name]. See the [authentication procedure](#authentication-permissions-and-safeguards).

## Technology, compatibility and cost evidence

Technical references originally checked on 5 December 2026. Hosting and recovery decisions revised on 15 December. Treat list prices, quotas and version lines as planning evidence. Verify supported versions, eligibility, actual account entitlements, region, billing and renewals before use.

| Component | Verified basis and proposed compatibility check |
|---|---|
| Runtime and framework | Next's support table lists 16.x as supported. Its installation guide requires Node ≥20.9 and its v16 guide TypeScript ≥5.1. Select a patched stable Next 16 release, matched stable React and React DOM 19.3 versions from its peer ranges, matching type packages, and Node 24 LTS subject to the selected Heroku buildpack. The App Router bundles React features selected by Next. Avoid independently pinning React canaries. [Next support](https://nextjs.org/support-policy) · [Next 16 upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16) · [Installation](https://nextjs.org/docs/app/getting-started/installation) · [Node releases](https://nodejs.org/en/about/previous-releases) · [Heroku Node support](https://devcenter.heroku.com/articles/nodejs-support) |
| Styling and types | Tailwind 4 with its documented PostCSS integration, strict TypeScript from the supported peer range, ESLint CLI with matching Next plugin. Check Tailwind's modern browser baseline against owner-supported devices. Use Zod for form, action and webhook envelope boundaries. [Tailwind Next guide](https://tailwindcss.com/docs/installation/framework-guides/nextjs) · [Browser support](https://tailwindcss.com/docs/compatibility) · [Zod](https://zod.dev/) |
| Supabase | Managed PostgreSQL version is project-specific. Record server major and use compatible database tools, stable `@supabase/supabase-js` v2 and its documented `@supabase/ssr` pairing, including actual package stability status. Use supported signatures and publishable/secret keys where available. Validate cookie refresh, MFA, grants, migrations and type generation together. [SSR client guide](https://supabase.com/docs/guides/auth/server-side/nextjs) · [API keys](https://supabase.com/docs/guides/getting-started/api-keys) |
| Integrations and tools | Use hosted Razorpay Standard Checkout, Orders/Payments/Refunds APIs, Resend SMTP/HTTPS, native Node cryptography or provider verification helpers. Native fetch suffices for narrow REST calls. Use Node's test runner for compiled TS units, SQL assertions with separate sessions, Playwright for browser flows and axe-core for accessibility. No ORM, external search or queue. |
| Phase 0 version gate | Read current vendor support policies, peer/engine ranges, release notes, security advisories and licences. Select stable patches and lockfile, record exact versions here, reproduce clean install, strict type check, ESLint and production build on Node 24. Check Test Mode integrations in their phases. Codex may choose compatible versions within the approved stack. Escalate major dependencies, new services and architectural changes. |

| Cost class | Commercial use, price and limits | Project response |
|---|---|---|
| Open-source tools | Git, Node, React, Next, TypeScript, Tailwind, Zod, Playwright, axe-core and PostgreSQL have open-source licences suitable for business use subject to their terms. Local tools have no licence fee. | Keep dependency/licence inventory and notices. Use existing hardware. |
| GitHub Free | Free organization/private repository supported. Standard private-repo runners include 2,000 minutes/month and 500 MB artifact storage. The team chose mandatory manual peer review on private GitHub Free. [Plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans) · [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) | Use Linux CI, short artifact lifetimes, no sensitive traces, the other developer's review before merging and explicit release approval. Verify actual settings before relying on automatic enforcement. |
| Supabase Free | Two active free projects, 500 MB database/project, 1 GB file storage, 50,000 monthly active users, 5 GB egress plus 5 GB cached egress under the provider's quota rules. Inactive Free projects may pause after one week. Business use of the service is subject to its terms and quotas. Free lacks customer-accessible managed daily restore history/PITR. [Pricing](https://supabase.com/pricing) · [Terms](https://supabase.com/terms) · [Backups](https://supabase.com/docs/guides/platform/backups) | Allocate isolated non-production and production projects within actual organization limits. Track image bytes and traffic. Pro starts at $25/month, includes 7 days of daily backups, and additional project compute can cost more. PITR is an additional cost. |
| Resend Free | Transactional tier lists 3,000 emails/month, 100/day and 3 custom domains. The service agreement covers Free customers. Subject to sender verification, acceptable use and account limits. Pro lists $20/month for 50,000 and removes the daily cap. [Transactional pricing](https://resend.com/pricing?product=transactional) · [Terms](https://resend.com/legal/terms-of-service) | Auth and order messages share quota. Budget verification/reset headroom and alert before exhausting a day's allowance. Verify limits in owner account before enabling the sender. |
| Razorpay | Test Mode simulates payments. Published standard domestic platform fee is 2% plus applicable GST per successful payment, with exceptions by method/contract and no standard setup or annual maintenance fee. [Pricing](https://razorpay.com/pricing/) · [Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) | Reconcile the gross customer charge against order total. Account for fees and settlement net separately. Confirm refund fee treatment, optional instant-refund costs and merchant contract. |
| Heroku · Q7–8 | Use existing student credits where eligible, then move to paid Heroku with permission. Confirm remaining credits, expiry, commercial use, account ownership, access for both developers, card exposure and actual charges before connecting the repository. [Student offer](https://www.heroku.com/github-students/) · [Heroku pricing](https://www.heroku.com/pricing/) | Choose a non-sleeping web dyno for live webhooks. Budget additional staging, scheduled jobs, traffic and any paid add-ons. Credits offset eligible usage and can be exhausted. |
| Business expenses | Domain registration and renewal, carrier and packaging costs, merchant fees, taxes, backup media and professional review depend on owner choices. Domain pricing depends on TLD, registrar and renewal year. | Obtain an actual renewal-inclusive quote. Confirm an existing mailbox can receive customer replies; Resend transactional sending does not supply a staffed support service. |

**Budget decision.** Use Supabase Free including production, Resend Free and GitHub Free. The intended Heroku starting cost is covered by available student credits. Monthly maximum and overages are pending B7. Request permission for every upgrade, paid licence, additional service and paid hosting transition. Recheck before credits expire. The business is proposed to pay subscriptions and agree developer maintenance fees in writing.

### Phase 0 local setup and verification

On 16 December 2026 the root contained the two planning documents and Git metadata. There was no existing package manifest, application or CI workflow. Git checks were skipped under Q4. B1–B8 above list responsible parties and affected phases. Developers review technical choices before merge. B7 requires owner confirmation before provisioning or spending.

| Locked component | Licence | Compatibility and purpose |
|---|---|---|
| Node 24.24.0 and npm 11.21.3 | MIT with bundled notices and Artistic-2.0 respectively | npm requires Node ^20.17 or ≥22.9. Heroku lists Node 24 support through 30 April 2028. Verify exact buildpack patch availability before staging. |
| Next 16.5.2, React and React DOM 19.3.1 | MIT | Node ≥20.9. Next accepts React 19 and DOM requires React ^19.3.1. Check [release history](https://github.com/vercel/next.js/releases) and [security advisories](https://github.com/vercel/next.js/security/advisories) before promotion. |
| TypeScript 6.0.3, @types/node 24.19.5, @types/react 19.3.4, @types/react-dom 19.3.0 | Apache-2.0 for TypeScript, MIT for types | TypeScript requires Node ≥14.17. DOM types require React types ^19.3.0. Strict app checks and generated route types. |
| Tailwind CSS and @tailwindcss/postcss 4.3.5, PostCSS 8.5.35 | MIT | Tailwind 4 PostCSS integration. PostCSS supports Node ≥14 on modern lines. |
| ESLint 10.17.0, @next/eslint-plugin-next 16.5.2, typescript-eslint 8.76.0 | MIT | Node ≥24 on this line. Parser supports ESLint 10 and TypeScript ≥4.8.4 and <6.1. Full Next preset brings React, import and JSX accessibility plugins whose peer ranges stop at [retired ESLint 9](https://eslint.org/version-support/). Use Next recommended and Core Web Vitals plus TypeScript recommended rules directly. Revisit those additional checks before storefront work. |
| [checkout 7.0.1](https://github.com/actions/checkout/releases) and [setup-node 7.2.0](https://github.com/actions/setup-node/releases) | MIT | Pinned to commit IDs in the manual workflow. No saved checkout credentials, package cache, secrets, artifacts or deploy job. |

Keep third-party notices. Review redistribution obligations before shipping binaries or modified dependencies, especially native image libraries (LGPL), Lightning CSS (MPL) and caniuse-lite data (CC BY). The private application has no public licence grant. Recheck the lockfile, advisory status and maintained release lines with each upgrade. Future integrations remain uninstalled.

**Reproduce locally.** Use the pinned Node and npm above. In this Windows workspace the isolated tools can be selected for one PowerShell session with the following line. Other clean copies can use a version manager with `.nvmrc` and the declared npm version.

```powershell
$env:Path="$PWD\.tools\node_modules\node-win-x64\bin;$PWD\.tools\node_modules\.bin;$env:Path"
```

```powershell
node --version
npm.cmd --version
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm.cmd ci --ignore-scripts --strict-peer-deps
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
$env:SUPABASE_SECRET_KEY="synthetic-sentinel-phase0"
npm.cmd run build
npm.cmd run check:client
npm.cmd start -- -H 127.0.0.1
```

Use a clean session with synthetic data only. Open http://127.0.0.1:3000 and expect the Sanjora Atelier opening notice. Stop with Ctrl+C. Use `npm.cmd run dev` for development. With environment variables unset, `node next.config.mjs` exercises the missing APP_ENV error directly without loading local files. The sentinel check scans static assets and prerendered output. Repeat for each new private integration.

**Configuration.** Set APP_ENV independently of NODE_ENV at build and start. Use local with an HTTP loopback APP_ORIGIN, staging with a separate HTTPS test origin and production with the approved HTTPS origin. Supply the exact origin without path or trailing slash. Next configuration validates syntax and environment class. B7 must establish the exact host allowlist before remote setup. Future names in `.env.example` are reserved. Validate each service's required values and account identity before activation, including separate Test and Live payment keys. No real keys for local checks or CI. Keep migration credentials out of the web runtime.

**Local evidence, 16 December 2026.** A clean dependency install with lifecycle scripts disabled passed strict peer resolution. The release build produced a static home page. Checked 22 output files and the served HTML without finding the synthetic secret. A temporary local production server returned HTTP 200 for the opening page and stylesheet with the expected Tailwind utility. Loading the config directly without APP_ENV failed with `Missing or invalid APP_ENV`. No remote CI, account, Heroku build, Git revision check or visual browser review was performed. Remaining risks include exact buildpack availability, hosted origin approval and the narrower lint coverage above.

**Review and budget.** A human may manually dispatch the Linux check on a reviewed revision within approved quota. One job has a 15-minute timeout. No automatic runs or paid overages authorized. Retain the other developer's manual PR approval and Q34–35 release gates. As an illustration at published prices, one Basic dyno is $7/month and two are $14/month. If the full $13/month student offer applies, that leaves $0 or $1 respectively before other charges. After expiry budget the full price. Confirm remaining eligibility and get spending approval first. No service was provisioned.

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
| `/`, `/products`, `/products/[slug]`, `/categories/[slug]`, `/search`, policy and contact routes | Server Components read public catalogue projections with published-row filters. Use short-lived public caching and targeted revalidation after committed catalogue edits. Refresh visible stock at least every 60 seconds, on return to the page and after mutations. Keep stock reads fresh independently of cached pages. Show Sold out or Only N left from current sellable quantity. Recheck on add and checkout. Paginate, bound search and allowlist sort fields. Exclude private drafts from pages, metadata, sitemap and image delivery. |
| `/cart`, `/checkout`, `/checkout/result/[id]` | Guest cart stays in the browser. Under Q24, merge on login and sync the account cart through self-only reads/writes. Carts never reserve stock. Verify the account for quotes, holds, payments and own-order results. Send private, no-store responses. |
| `/auth/*`, `/account/*` | Server Actions handle form mutations. Server-only Supabase SSR client and per-request cookie adapter handle verified identity and refresh. Account pages show own profile, addresses, order history, status, tracking and eligible whole-order cancellation, invoice access and deletion requests. Private responses, including redirects/responses setting cookies, bypass shared caches. |
| `/admin/*` | Server Components and actions require owner membership plus current AAL2. Read approved operational projections. Confirm manual financial or destructive actions with the item, amount, reason and fresh owner authorization. Enforce approved automatic transitions through restricted services. Keep administrative details and notes out of customer projections. |
| `/api/razorpay/webhook` | Public HTTPS POST, raw-body signature, size bound, durable receipt and quick acknowledgement. No browser session. Separate Test/Live URLs or environment hostnames and secrets. |
| `/api/internal/maintenance` | Host scheduler entry restricted by secret bearer authentication. Bounded batches for holds, inbox, outbox, reconciliation and liveness metrics. Reuse services for authenticated operator recovery. No customer-controlled job selectors. |
| Errors and diagnostics | Map validation, unauthenticated, forbidden/missing, stale quote/stock, rate limit and temporary-provider failure to actionable UI and appropriate HTTP status. Use a generic 404 for inaccessible customer resources. Give a correlation ID for support. Restrict stack traces to redacted diagnostics and store safe provider error codes. |

Server Components can call server services directly. Server Actions suit same-origin form posts, including address edits and checkout creation. Route Handlers suit provider HTTP contracts, auth token exchange, health and scheduled calls. Use small Client Components for filters needing local state, quantity selection, accessible modals, guest cart storage and account sync and hosted Checkout. Send minimal serializable view models. Mark private imports `server-only`, keep privileged key initialization in a small server subtree, and verify client build output. Payment, inventory and audit assertions belong inside the same database transaction as their writes.

### Proposed directory map

```text
implementation_plan.md                 approvals, decisions, phase evidence and handover
src/app/(store)/                       home, catalogue, product, search and policy pages
src/app/(shopper)/cart/                guest and account cart view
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

1. Use Supabase email/password with confirmation enabled. A server exchange verifies the email/recovery token or PKCE code. Restrict redirect targets to exact configured origins and relative allowlisted paths. Handle expired, reused and link-scanner-consumed tokens with a user-initiated confirmation/resend flow. Password update requires the verified recovery context or a fresh authenticated session. Use generic responses on sign-in/reset and rate-limit resend. Test proposed age acknowledgement and terms only under the approved B5 policy. Local-only link tests precede real SMTP delivery.
2. Prefer server-managed auth calls throughout this application. Keep both Supabase session tokens in host-only, Secure in HTTPS, HttpOnly, SameSite=Lax cookies with suitable expiry and scope, using a tested server-only refresh path. Supabase's browser-client SSR pattern needs script-readable auth cookies, so using it would change this decision. Verify login, refresh, logout, reset, MFA and concurrent tabs without exposing tokens to JavaScript. Never cache a session-bearing response. Validate claims using supported verification, and revalidate session/user with Auth for high-risk operations and recovery/revocation windows. [SSR guidance](https://supabase.com/docs/guides/auth/server-side/nextjs) · [Session and cookie guidance](https://supabase.com/docs/guides/auth/server-side/advanced-guide)
3. **Supervised owner MFA (Q30, Q34, Q38).** Only a named human developer with the other developer observing may run the approved one-time production bootstrap. Verify the dedicated owner UUID, owner-controlled TOTP enrolment on the primary phone and separate backup device, factor list and unexpected sessions before activating membership. Disable the bootstrap immediately and record the audit. Require private membership, current AAL2 and live session validity on each privileged action and direct RPC. Check revocation and factor changes independently of stale JWTs. Never trust editable metadata or email for roles. Test signed-out, removed-factor and revoked-owner denial. On phone loss use the backup factor, revoke lost access and replace it. For loss of both devices require an identity-verified video call, the other developer's explicit approval, session revocation, audited MFA reset and supervised re-enrolment. Keep access suspended until a fresh challenge. No agent may access production. [Supabase MFA](https://supabase.com/docs/guides/auth/auth-mfa) · [Session validity](https://supabase.com/docs/guides/auth/sessions)
4. Give public visitors only published catalogue reads. Use a publishable key plus the user's token for customer and owner RPCs. Derive customer ID from the verified database context. Recheck role, ownership, email verification and AAL as appropriate, including direct Data API invocations. Prefer invoker reads where relation grants allow them. For the private base tables in this design, expose narrowly scoped definer RPCs returning only the permitted projection. Use the trusted `email_confirmed_at` identity attribute for a verified-email purchase. Keep anonymous sign-ins disabled for shoppers. Revoke default `PUBLIC` execute and schema/table/sequence privileges and configure default privileges for future objects. Give functions a non-login least-privilege owner, fixed empty/trusted search path, qualified relations and narrowly granted EXECUTE. Apply restrictive grants and RLS together, including view/column exposure and Storage. [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Database functions](https://supabase.com/docs/guides/database/functions)
5. Use a separately constructed server client for provider-verified transitions, strictly policy-bound automatic cancellations/refunds, job claims, outbox dispatch, operator-approved account deletion and sanitized image publication where privileged access is required. Its secret/service-role bypasses RLS. Isolate these entry points, grant narrowly where possible and explicitly verify allowed input/source. Do not attach user cookies to this client. Owner mutations normally use the owner's session and guarded RPCs. A scheduled machine identity cannot perform an arbitrary customer or admin action.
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
| Rotation and recovery | Inventory each key's custodian, consumers and revocation method. Issue replacement, deploy to correct environment, verify a harmless operation, revoke old key and record time. Keep previous Razorpay webhook secret only through the documented retry/replay overlap with bounded handling. Apply Q34 approval rules. For a leaked key the on-call human can rotate immediately and report within 24 hours. For suspected compromise contain and revoke promptly, reconcile affected periods, invalidate sessions where applicable and review access. Test access recovery using owner-held credentials and protected vendor recovery channels. |

Collect contact and delivery details only for defined purposes. Keep payment account secrets, card numbers, CVV and UPI PINs entirely with Razorpay. Use TLS, restricted provider access, encryption for backups, and minimum customer projections. Logs contain correlation IDs, pseudonymous/internal IDs, transition codes, timings and error classes. Redact email, address, phone, tokens, headers, payloads and query strings from logs, traces and screenshots. An audit record must be understandable without reproducing personal data.

On an authenticated deletion request, verify identity, revoke access, resolve open orders/refunds/legal holds and record a restricted disposition. Delete carts, addresses/profile and Auth identity when authorized, dissociate historical customer references and redact unnecessary snapshot fields after their approved retention window. Retire identity links in append-only audit/history only via the narrowly authorized erasure procedure. Keep event facts immutable and record the redaction separately. Keep only required tax/payment evidence with restricted access. Track processor deletion and backup ageing, and reapply deletion/hold records after restoration. Explain the process and any legally required delay to the customer. B5 determines durations and escalation.

### Security risk register and threat model

Use the OWASP four-question process at each trust-boundary change. Model anonymous customers, malicious authenticated users, compromised owner credentials, forged provider messages, leaked secrets and operator mistakes. Assets include identity tokens, personal data, stock, money, media, backups and audit evidence. Boundaries are browser ↔ app, app ↔ Supabase, external provider ↔ webhook, CI ↔ production and human ↔ privileged console. [OWASP threat modelling](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html)

| Risk and surface | Prevent/detect | Residual risk, owner and evidence |
|---|---|---|
| High · account takeover, reset abuse, spoofed owner | Verification, provider throttles, TOTP/AAL2, protected enrolment/recovery, independent checks | Support social engineering. Owner/developer rehearse recovery and revoked-session denial in P2. |
| High · cross-customer reads, direct RPC calls, mass assignment | Per-operation RLS/grants, typed allowlists, database identity, private projections and no public role mutation | New endpoints can reopen access. Developer runs two-account matrix for each migration. |
| High · forged or replayed payment/refund, stale state | Raw-body HMAC, linked IDs/INR/amount, dedupe, monotonic transitions, API reconciliation | Missed events or conflicting facts require owner-visible review, P6–7. |
| High · last-unit race, abandoned hold, double restock | Row locks, database clock, one transition procedure, item-level restock cap | Multi-SKU deadlocks/timeouts need bounded retry. Developer runs concurrent SQL sessions, P5–7. |
| High · exposed credentials, compromised dependency/build | Server-only modules, scoped CI, lockfile, advisories, restricted production deploys and rotation | Third-party compromise. Developer checks dependency and bundle reports each release. |
| High · data loss, provider outage, silent recovery gaps | Encrypted tested backups, object copies, restore reconciliation, distinct environments and alerts | Free-tier data loss window and manual work. Two developers rehearse failover and owner signs B6 against measured drill. |
| Medium/high · script injection, forged requests, arbitrary URLs or uploads | Escaping, CSP, origin checks, allowlists, re-encoding, private upload stage and parameterized queries | Hosted payment UX or new image format can change controls. Review staged checkout and upload denials. |
| Medium/high · bot reservations, costly searches, mail exhaustion | Shared throttles, one active equivalent intent, bounded queries and queue monitoring | Legitimate high traffic may hit quotas. Owner and on-call developer review alerts and approves capacity. |
| High · sensitive data copied through cache, audit, backup or logs | Public-only cache keys, no-store sessions, redaction, encrypted copies, access reviews and retention | Test with two sessions, scrub logs and drill deletion recovery before launch. |
| High · dispute, refund or cancellation races owner delivery | Lock dispatch against financial holds, readiness and cancellation. Evidence, alerts and due dates stay visible. | Owner reviews disputes, developers test the races, missed events and escalation before launch. |

## PostgreSQL design and data dictionary

Migrations are the record for tables, functions, triggers, indexes, policies, grants and bucket policies. Apply each migration to a clean isolated project and an upgrade fixture. Inspect effective privileges through both SQL roles and the Data API. Design below specifies the base schema. Q38–39 approve the database and payment corrections. Design for Q14–15 tax records, with real calculations and publication gated by B1. Tables supporting recommendations describe their intended shape pending the associated sign-off.

**Notation.** `id` means UUID primary key with database-generated UUID unless a row specifies a shared/composite PK. `ts` means `timestamptz`, `at` means `created_at ts` default database `now()`. `?` permits NULL and defaults to NULL. Other fields are required, supplied on insert unless a default is shown. State fields are text with CHECK allowlists given in the state contract. PKs and unique keys have their own indexes. Listed indexes are additional; index referencing FK columns unless already the leading columns of a listed index/PK. Use UTC instants in storage and IST for customer display. Money uses bigint paise, quantity uses positive int, checked arithmetic uses a widened intermediate. Validate safe integer/provider ranges before serializing to Razorpay. Codes/slugs/IDs use constrained lengths, names and required text are trimmed and non-empty. Use explicit FK actions. Default is RESTRICT, cascade only disposable children and SET NULL only explicitly nullable historical actor references.

**Access notation, by verb.** All application base tables have RLS enabled and live in a schema outside the exposed Data API. Anonymous and authenticated roles have no direct INSERT, UPDATE or DELETE; private tables also have no direct SELECT. The following codes specify the only allowed application operations through narrowly granted projections/functions. Keep domain tables owned by a migration role. Data-access routines that require private tables use a distinct non-login function owner with limited column/table grants and narrowly scoped RLS policies, without BYPASSRLS or table ownership. Use the authenticated caller's claims for self/owner rules. For pure reads where invoker privileges suffice, keep invoker semantics. Privileged worker writes use separate internal-only grants; document any unavoidable bypass. Underlying grants and RLS are tested independently. Where access is delegated through a definer function, it must enforce the same predicate on every call, including every inserted or updated row. Public/owner view results must have explicit column lists. Never expose an unrestricted definer view.

| Code | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| C | Public published rows/columns; AAL2 owner can read drafts | Owner AAL2 catalogue action | Owner AAL2 catalogue action | Archive products/categories. Owner may detach a membership/tag or unreferenced image. |
| U | Current verified user's own rows | Own validated profile/address/cart | Own allowlisted fields | Own saved address or cart line, approved expiry/erasure routine for account data |
| O | Customer sees own safe summary/items/history/tracking. Owner AAL2 sees required operational details | Restricted transition functions | Restricted transition functions | Retention operator only after holds clear |
| W | Private worker, subject-specific support projection for owner AAL2 where stated | Only named trusted function | Only named trusted function | Scheduled retention only |
| L | Restricted named operator or AAL2 audit reader where specified | Append through audited functions | Immutable facts. Only the approved erasure routine may unlink a personal actor reference, with a separate audit entry | Restricted retention operator per schedule |

Retention classes are **account** (until superseded/deletion), **catalogue** (archive while referenced), **order** (B1/B5 accounting, grievance and legal holds), **ops** (bounded operational investigation/retry window agreed under B5), and **audit** (restricted B5 security/legal schedule). Disable purge until signed durations exist. For financial actions, audit has no user-accessible edit or delete; log exceptional maintenance separately. Dedupe keys have a retention horizon at least as long as all accepted replay/reconciliation windows; durable financial uniqueness lasts with the financial record.

| Table, purpose | Columns and relationships | Constraints and indexes | Access and retention |
|---|---|---|---|
| `profiles` · customer contact, Auth owns email | `user_id uuid PK → auth.users ON DELETE CASCADE`, `full_name text`, `phone text?`, `last_active_at ts=now()`, `warning_sent_at ts?`, `at` | Normalize a supplied phone to an internationally dialable format, including +91 numbers; require verified email, delivery name and usable phone at checkout. Index `last_active_at` for approved inactivity review. | U. Profile created after verified signup/onboarding. Account. |
| `addresses` · multiple saved destinations | `id`, `user_id uuid → profiles CASCADE`, `recipient text`, `phone text`, `line1 text`, `line2 text?`, `city text`, `state_code text`, `pin text`, `country char(2)='IN'`, `at` | India only, six-digit Indian PIN stored as text, valid state and normalized phone. Index `(user_id,created_at)`. | U. Ownership cannot be edited. Account; edits never mutate order snapshots. |
| `admin_members` · fixed business owner | `user_id uuid PK → auth.users RESTRICT`, `singleton boolean=true`, `at` | UNIQUE singleton with CHECK true allows one owner. No signup path. | W. Membership check returns boolean for caller; insert/remove only approved bootstrap/recovery operator, audited. Retain while owner is active. |
| `categories` · ordered main groups and collections | `id`, `kind text`, `slug text`, `name text`, `position int`, `published boolean=false`, `at` | Kind category/collection, unique URL-safe slug, nonnegative position. Index `(kind,published,position)`. Seed the approved sequence. | C. Catalogue. |
| `product_groups` · multiple assignments | `product_id uuid → products`, `category_id uuid → categories`, `featured_position int?`, `at` | PK `(product_id,category_id)`, nonnegative manual position, index `(category_id,featured_position,product_id)`. Enforce at least one active main category at publication. Expose a listing once across matches. | C. Catalogue. |
| `products` · a sellable listing per finish or fixed size | `id`, `slug text`, `name text`, `description text`, `material text`, `size_spec text?`, `occasion_tags text[]` default empty, `claim_text text?`, `hsn text?`, `price_paise bigint`, `published boolean=false`, `at`, `updated_at ts=now()` | Unique slug, positive GST-inclusive price within gateway bounds. Validate claims, HSN and size when applicable. Index `(published,created_at,id)`. Hide when no published main category applies. | C. Archive and preserve FK. Catalogue. |
| `product_images` · approved derivative references | `id`, `product_id uuid → products`, `object_path text`, `alt text`, `position int`, `at` | UNIQUE path and `(product_id,position)`; nonnegative position and permitted object path. Publish requires at least one validated derivative and appropriate alt text. | C, public only through published product. Catalogue; separate Storage object lifecycle. |
| `inventory` · unsold physical units, including held stock | `product_id uuid PK → products`, `on_hand int=0`, `updated_at ts=now()` | `on_hand ≥ 0`. One row created with each product. All writers lock this row before changes; effective held quantity computed below. | W. Public gets sellable quantity only; owner reads count and adjusts through audited delta function. Catalogue. |
| `orders` · checkout intent, contact/price snapshot and commercial state | `id`, `user_id uuid? → auth.users SET NULL`, `input_hash text`, `receipt text`, `provider_order_id text?`, `gateway_state text='new'`, `state text='awaiting_payment'`, `currency char(3)='INR'`, `merchandise_paise bigint`, `shipping_paise bigint`, `included_tax_paise bigint`, `rounding_paise bigint`, `total_paise bigint`, `contact_email text?`, `billing_snapshot jsonb`, `shipping_snapshot jsonb`, `policy_version text`, `serviceability_revision text`, `pricing_snapshot jsonb`, `accepted_payment_id uuid?`, `at`, `updated_at ts=now()` | Index `(user_id,input_hash,state)` for equivalent active checkout. Receipt ≤40 unique, provider order unique when present. Composite FK `(id,accepted_payment_id) → payments(order_id,id)` after both tables exist. Currency INR; nonnegative gross and included tax. Positive total = inclusive merchandise + inclusive delivery + signed rounding adjustment. Check approved rounding and tax reconciliations. At purchase require contact email and typed recipient/address keys. Only the B5 retention routine may clear personal fields or replace the snapshot with an approved redacted shape after the hold period. Index `(user_id,created_at)` and `(gateway_state,updated_at)`. | O. Customer never sets totals/IDs/states. Order; restrict snapshot visibility and redact under B5. |
| `order_items` · immutable purchased lines | `order_id uuid → orders`, `product_id uuid → products`, `name_snapshot text`, `spec_snapshot jsonb`, `hsn_snapshot text`, `unit_paise bigint`, `quantity int`, `tax_snapshot jsonb`, `restocked_qty int=0` | PK `(order_id,product_id)`; positive price/quantity; `0 ≤ restocked_qty ≤ quantity`. Quantity and unit price agree with pricing snapshot; checked aggregate equals merchandise subtotal. Index `(product_id,order_id)`. | O. Snapshot fields write-once, restock through approved transition only. Order. |
| `reservations` · auditable basket allocation attempts | `id`, `order_id uuid → orders`, `attempt int`, `kind text`, `held_at ts`, `expires_at ts`, `state text='held'`, `changed_at ts=now()` | Unique `(order_id,attempt)`, positive attempt. One original checkout and at most one held or consumed allocation per order via partial uniqueness. Deadline fixed by DB at start + 15 minutes. Index held `(expires_at,order_id)`. A late reallocation creates a new attempt consumed in the same transaction. | W. Own summary exposes effective status/deadline. Order. |
| `payments` · a row per provider payment attempt | `id`, `order_id uuid → orders`, `provider_payment_id text`, `amount_paise bigint`, `currency char(3)`, `state text`, `at`, `verified_at ts?` | Unique provider payment ID and `(order_id,id)`. Positive amount, INR for accepted records; mismatched observations quarantined in inbox/exception workflow. Index `(order_id,state)` and pending verification age. | O with gateway identifiers restricted to operators. Only verified gateway/reconciliation transitions can bind captured money. Order. |
| `refunds` · durable return-of-funds requests | `id`, `payment_id uuid → payments`, `request_key uuid`, `business_key text`, `provider_refund_id text?`, `amount_paise bigint`, `reason_code text`, `origin text`, `bank_reference text?`, `state text='requested'`, `at`, `updated_at ts=now()`, `next_attempt_at ts?` | Unique request key, provider refund ID and `(payment_id,business_key)`; positive amount. Under payment lock, outstanding plus processed refunds ≤ captured amount. Index `(state,next_attempt_at)`. | O, requester sees safe status via own order. Origin automatic policy, owner, authorized live test or imported dashboard event. Worker submits/verifies. Order. |
| `shipments` · manual parcel tracking | `order_id uuid PK → orders`, `state text='unshipped'`, `carrier text?`, `tracking_ref text?`, `tracking_url text?`, `awb_at ts?`, `handoff_at ts?`, `proof_path text?`, `inspection_at ts?`, `dispatched_at ts?`, `delivered_at ts?`, `updated_at ts=now()` | Retain legacy carrier fields for historical records only. Packing closes cancellation. Restrict private proof and inspection data. Delivery time cannot precede dispatch. Index `(state,updated_at)`. | O. Owner AAL2 transitions. One outbound parcel confirmed. Record reverse logistics and any remedy separately in the case history. Order. |
| `order_history` · append-only commercial/fulfilment/cancellation timeline | `id`, `order_id uuid → orders`, `event_key text`, `kind text`, `from_state text?`, `to_state text`, `actor_id uuid? → auth.users SET NULL`, `reason_code text?`, `at` | UNIQUE `(order_id,event_key)`, index `(order_id,created_at,id)`. Validate kind/state combination; system events may omit actor. Each cancellation, dispatch, financial hold and remedy has a distinct event key. | L with customer-safe own-order projection. Internal case codes restricted. Order. |
| `webhook_events` · durable signed-event inbox | `event_id text PK`, `kind text`, `entity_ref text?`, `provider_order_ref text?`, `facts jsonb`, `body_digest text`, `state text='pending'`, `attempts int=0`, `due_at ts=now()`, `lease_until ts?`, `lease_token uuid?`, `at` | Nonnegative attempts, allowlisted minimal facts; index `(state,due_at)` and `entity_ref`. Event identifiers from provider, immutable digest. | W. Signature verified before insert. Ops; retain dedupe tombstone across allowed replays. |
| `email_outbox` · committed commerce notifications | `id`, `order_id uuid? → orders`, `event_key text`, `template text`, `recipient text?`, `message_data jsonb?`, `redacted_at ts?`, `state text='pending'`, `attempts int=0`, `due_at ts=now()`, `lease_until ts?`, `lease_token uuid?`, `provider_message_id text?`, `at` | Unique event key, provider message ID when present; nonnegative attempts, allowlisted template and minimal immutable inputs while deliverable. Commerce requires an order. Restrict non-order usage to approved security and account notices. Index `(state,due_at)`. | W. Receiver fixed during delivery. After 90 days erase recipient/body/render inputs and prevent further replay. Retain template/type, order ID, provider message ID and unique event/idempotency key. Escalate unresolved jobs before expiry. Ops. |
| `admin_audit` · changes to stock, products, refunds, roles and sensitive reads/exports | `id`, `actor_id uuid? → auth.users SET NULL`, `actor_kind text`, `operation text`, `target_type text`, `target_ref text`, `request_id uuid`, `change_summary jsonb`, `at` | Unique `(request_id,operation,target_type,target_ref)`. Index `(target_type,target_ref,created_at)`. Actor kind allowlisted; redact changes, log inventory before/after and adjustment reason. Generic references preserve audit after archive. | L. AAL2 owner can inspect; separate retention privilege. Audit. |
| `reconciliation_cases` · unresolved or unmatched financial/stock evidence | `id`, `case_key text`, `kind text`, `order_id uuid? → orders`, `provider_ref text?`, `observed_facts jsonb`, `state text='open'`, `at`, `updated_at ts=now()`, `resolution_code text?`, `next_action_at ts?` | Unique case key scoped by provider entity and issue; state open/reviewing/resolved. Index `(state,next_action_at)`. Restrict facts to identifiers, amount/currency/status, detection time and reason. | W. Verified worker opens/updates, owner AAL2 investigates via restricted projection and records audited resolution. Financial cases follow order retention; otherwise ops. |
| `rate_buckets` · expiring shared abuse counters | `scope text`, `subject_hash text`, `window_start ts`, `hits int=0`, `expires_at ts` | PK `(scope,subject_hash,window_start)`. Nonnegative hits, expiry after start, index `expires_at`. Atomic increment. | W. Short-lived ops; bound key count and clear on expiry. |
| `privacy_requests` · verified rights requests, record holds and disposition | `id`, `user_id uuid? → auth.users SET NULL`, `order_id uuid? → orders`, `kind text`, `state text='received'`, `reason_code text?`, `due_at ts?`, `at`, `resolved_at ts?` | Kind from erasure/access/correction/hold, state received/verified/deferred/completed/declined. At creation require an identified subject or order. Index `(state,due_at)` and associated subject/order. Enforce open legal holds in purge routines. | W. Customer may submit own request through a guarded action. Privacy operator or owner AAL2 sees minimal case data and records an audited decision. Retain disposition under B5, then erase. |
| `job_progress` · bounded backfill cursor and last healthy run | `job_name text PK`, `cursor_value jsonb?`, `last_success_at ts?`, `lease_until ts?`, `lease_token uuid?`, `last_count int=0` | Allowlisted job name, nonnegative count, paired lease fields. PK supports job lookup. Advance cursor only after durable completion of the page. | W. Worker claims/updates; AAL2 owner sees health summary. Keep latest checkpoint for each configured job. |
| `cart_items` · synced signed-in basket (Q24 design) | `user_id uuid → profiles CASCADE`, `product_id uuid → products`, `quantity int`, `updated_at ts=now()` | PK `(user_id,product_id)`, positive quantity, index `updated_at`. Use latest basket activity for inactivity expiry. Record last interaction on changes including removal of a line when items remain. Never reserve or trust stored prices. | U. Account, proposed 30-day inactivity and deletion cleanup. |
| `cart_merges` · idempotent login merge | `user_id uuid → profiles CASCADE`, `merge_key uuid`, `input_hash text`, `at` | PK `(user_id,merge_key)`, index creation time. Reject changed input for a used key. | W. Scoped merge routine only. Retain through accepted merge retry window, expire obsolete guest payloads. |
| `checkout_intents` · every client key including aliases | `user_id uuid → profiles CASCADE`, `intent_key uuid`, `order_id uuid → orders`, `input_hash text`, `at` | PK `(user_id,intent_key)`, index `order_id`. Guard same buyer/order and lock buyer before mapping. | W. Return only own result. Preserve through replay window and active liabilities, retire on approved account erasure. |
| `inventory_movements` · reconstruct stock | `id`, `product_id uuid → products`, `order_id uuid? → orders`, `event_key text`, `kind text`, `delta int`, `balance_after int`, `at` | Unique `(product_id,event_key)`, nonzero signed delta, nonnegative balance. Index `(product_id,created_at)`. Record opening stock, adjustments, consumption and restocking. Holds are tracked by reservations. | L. Append with each physical count change. Audit/order. |
| `document_counters` · serialized fiscal numbering | `financial_year int`, `kind text`, `last_number int=0` | Composite PK year/kind, invoice or credit, nonnegative counter. Lock and advance with issuance. | W. Finance writer only. Order retention. |
| `tax_documents` · reproducible invoice and credit ledger | `id`, `order_id uuid → orders`, `kind text`, `number text`, `event_key text`, `invoice_id uuid? → tax_documents`, `issued_at ts=now()`, `snapshot jsonb`, `pdf_path text?` | Unique number and event key, one sale invoice per order, credits reference that order's original invoice. Limit number to 16 characters pending CA review. Index `(order_id,issued_at)`. Freeze snapshot and totals, permit guarded PDF completion. | O. Authenticated own download, AAL2 exports, private storage. B1/B5. |
| `payment_disputes` · provider deadlines and dispatch holds | `id`, `payment_id uuid → payments`, `provider_dispute_id text`, `stage text`, `status text`, `respond_by ts?`, `hold boolean=true`, `evidence_refs jsonb`, `at`, `updated_at ts=now()` | Unique provider ID, validate supported stages and status, index `(hold,respond_by)`. Unmatched events remain in reconciliation. | W. Verified ingestion and authorized owner decisions, customer sees safe hold status. Order plus dispute hold. |
| `store_controls` · checkout pause | `singleton boolean PK=true`, `paused boolean=false`, `reason_code text?`, `updated_at ts=now()` | Check singleton true. Guard new checkout at reservation and provider launch. | W. Only approved owner or human incident procedure can change it, with L audit. Retain current setting. |

Supabase manages Auth, session, factor and Storage metadata. Use supported APIs. Product assets, private accounting PDFs and restricted dispute evidence use separate access rules. Derive sellable stock and financial status from current records. Document all guarded write paths, including scheduled redaction and the narrow append-only actor unlink exception. Product changes never rewrite sale documents.

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : owns
  AUTH_USERS ||--o| ADMIN_MEMBERS : authorizes
  PROFILES ||--o{ ADDRESSES : saves
  AUTH_USERS o|--o{ ORDERS : places
  PRODUCTS ||--o{ PRODUCT_GROUPS : assigned
  CATEGORIES ||--o{ PRODUCT_GROUPS : contains
  PROFILES ||--o{ CART_ITEMS : saves
  PRODUCTS ||--o{ CART_ITEMS : references
  PROFILES ||--o{ CART_MERGES : deduplicates
  PROFILES ||--o{ CHECKOUT_INTENTS : initiates
  ORDERS ||--o{ CHECKOUT_INTENTS : resolves
  PRODUCTS ||--o{ INVENTORY_MOVEMENTS : changes
  ORDERS o|--o{ INVENTORY_MOVEMENTS : explains
  ORDERS ||--o{ TAX_DOCUMENTS : issues
  TAX_DOCUMENTS o|--o{ TAX_DOCUMENTS : credits
  PAYMENTS ||--o{ PAYMENT_DISPUTES : contests
  PRODUCTS ||--o{ PRODUCT_IMAGES : illustrates
  PRODUCTS ||--|| INVENTORY : counts
  PRODUCTS ||--o{ ORDER_ITEMS : snapshots
  ORDERS ||--|{ ORDER_ITEMS : includes
  ORDERS ||--|{ RESERVATIONS : allocates
  ORDERS ||--o{ PAYMENTS : attempts
  PAYMENTS ||--o{ REFUNDS : funds
  ORDERS ||--o| SHIPMENTS : ships
  ORDERS ||--o{ ORDER_HISTORY : records
  ORDERS o|--o{ EMAIL_OUTBOX : notifies
  AUTH_USERS o|--o{ ADMIN_AUDIT : acts
  ORDERS o|--o{ RECONCILIATION_CASES : investigates
  AUTH_USERS o|--o{ PRIVACY_REQUESTS : submits
  ORDERS o|--o{ PRIVACY_REQUESTS : concerns
```

`webhook_events` can precede any local provider mapping and stores external references for later reconciliation. `rate_buckets`, `document_counters`, `store_controls` and `job_progress` are independent of customer identity. Cases may be opened before their local order is identified. `admin_audit` links to affected entities by stable internal references. Payment acceptance is a separate, single pointer from the order to a captured payment belonging to that same order.

### Database transaction and state contracts

**Cart (Q24 recommended design).** Guests keep IDs, quantities and a merge key locally. At login merge once under a per-customer lock. Retain the same merge key on retry and clear guest data only after a durable result. Proposed overlap rule is to sum identical lines with checked arithmetic and ask the buyer to resolve shortages or unpublished items. Never silently drop lines or reserve stock. Resync account reads after changes and across devices. Validate availability on add, show “Sold out” or “Only N left”, refresh visible stock at least every 60 seconds and check again at checkout. Expire inactive carts after 30 days subject to B5, including stale guest state on next visit.

**Money and checkout.** The client supplies product IDs, quantities, owned address, billing choice, quote version and persistent intent UUID. Recheck the verified buyer, pause control, sellability, stock, publication, serviceability and prices under consistent locks. Use the [accounting rules](#accounting-and-tax-documents). Delivery is 5,000 paise if inclusive merchandise is below 50,000 paise and zero otherwise. Round the final gross total once and reconcile the signed adjustment with the gateway amount. Ignore client monetary values and paid status. Reconfirm any changed quote, terms, price or address. Snapshot recipient, phone, postal fields, email, billing, HSN, item details, tax components, inclusivity, rounding, PIN rule and policy version. Verify line sums and payable total at commit through constraints or restricted routines.

**Reserve.** In one PostgreSQL READ COMMITTED transaction serialize equivalent checkout attempts for the authenticated buyer (lock their profile row). Look up the authenticated user's persistent intent mapping before creating anything, even when the original checkout has completed. Identical key and input returns the previous result. Same key with changed canonical input returns conflict. For an equivalent active quote/cart/address submitted in two tabs, persist both intent keys against the same payable order and deadline in that transaction. A retry of either key after payment still returns that order. A new deliberate purchase after the first completes starts a new intent. Coordinate catalogue/price and address edits with the snapshot read, using row locks or checked revisions. Acquire inventory locks for every SKU in ascending product ID order. After all locks are acquired use a fresh DB statement/snapshot and wall-clock time to sum quantities in other `held` orders with `expires_at > clock_timestamp()`. Available = on_hand minus effective holds. Recheck the entire basket, then insert order, intent mapping, immutable lines and a hold, or roll everything back. Set one original deadline from database time after acquiring locks. Compute hold sums per product from held allocation attempts only. Never double-count terminal attempts or their order lines. Never release a partial basket. Use bounded lock waits/retries with the same intent key. [PostgreSQL row locks](https://www.postgresql.org/docs/current/explicit-locking.html)

**Finalize or release.** For an existing order lock that order first, then involved inventory rows in the same sorted order, then its payment/refund rows in a documented order. All writers use this ordering, including cancellation, stock adjustment and reconciliation. Keep network calls outside transactions. Never lock another order when calculating effective holds. For an ordinary verified capture, consume only an active hold after checks performed **after lock acquisition**. Route expiry to the separate Q39 path. Decrement on_hand once for every line, mark hold consumed, bind the one accepted payment, confirm order and append movements, history, invoice issuance intent and outbox atomically. Use the confirmed order as durable work for any unfinished invoice generation. Do not let PDF rendering or mail block payment recording. An expiry at equality is already expired. Expiry/release changes only reservation state; on_hand had never fallen. New checkouts ignore expired holds immediately, even if the scheduler is offline. The expiry worker locks and rechecks an order before marking it expired. Retry only transient serialization/deadlock errors within a bounded budget.

**Exceptional captures (Q21, Q39).** Record verified money once regardless of order state. A customer-cancelled or explicitly released checkout never reopens on capture. Refund its captured amount in full under the cancellation policy. For an already funded order, deduplicate by payment ID and automatically refund each genuine extra capture in full once, preserving the accepted payment, allocation and invoice. Invalid merchant, amount, currency or mapping goes to restricted reconciliation, with no automatic allocation or blind refund.

For a matching expired checkout, lock order, all lines' inventory and payment using the standard order. Mark the original hold expired, then recheck availability net of all other active holds. If the entire original basket is available and the order remains eligible, create and consume a fresh late allocation in one transaction, record movements and confirm at the original paid prices. Keep the old deadline and history. A repeated event must see the accepted payment and do nothing. If any item is unavailable, leave all stock untouched, enter `payment_review`, block dispatch and initiate a full refund including delivery within one business day. No partial shipment by default. A customer exception requires written agreement and a separately supported adjustment under B1/B3. For damaged stock or an inventory error preventing fulfilment, the owner contacts the customer within one business day and refunds the full charge without cancellation fee.

**Customer clock.** Show “Payment received, confirming your order” immediately upon verified receipt while unresolved. Enqueue the review email immediately and monitor delivery attempts against a one-hour deadline. Escalate failures to owner/support for manual contact. Give the customer the final outcome within one business day, with verified shipment or refund status and any remaining bank timeline. Escalate unresolved cases before that deadline. Track actual dispatch and bank credit separately. Never label a pending refund processed. Store review start and next action in the case, alert on overdue work and reconcile to closure.

**Refund balance and idempotency.** Lock the payment for all refund creations and reconciliations, including dashboard-originated refunds. Count requested, submitting, unknown, pending and processed amounts against captured principal. A timeout keeps the amount encumbered. A verified terminal failure releases it. Prefer the app as the sole initiation path. If an emergency requires a dashboard refund, pause competing app submissions for that payment and reconcile before resuming. Stock restitution has its own dedupe key and physical evidence. Separate live-test authority from automatic in-policy actions and owner-initiated routine refunds. Require a stable business key per remedy, including duplicate capture and unfulfillable order. Distinguish verified refund failure from uncertain submission before freeing refundable balance.

**Cancellation, dispatch and stock.** Serialize cancellation, readiness and delivery on the same order lock. Recheck ownership, status, readiness cutoff, payment and dispute state inside the transaction. For a whole-order cancellation before the cutoff, release a live hold or restore consumed quantities immediately, issue one stock movement per line and a single full refund intent if captured. Link any credit note to the invoice. Replays return the result. After cutoff, offer support and require physical receipt and manual inspection before restocking returned items. Limit cumulative restocking to the original line quantity. A refund alone never adds stock. Owner-approved stock corrections use locked deltas with before/after audit, reject negative balances or displacement of holds, and preserve archived product history. Any known damaged stock is quarantined from sellable stock.

| State dimension | Permitted transitions and evidence |
|---|---|
| Commercial order | `awaiting_payment → confirmed / expired / cancelled / payment_review`. `expired → confirmed` only via a new atomic late allocation, otherwise `expired → payment_review → cancelled` for unavailable stock. `confirmed → cancelled` automatically before cutoff. A late capture on a cancelled order leaves it cancelled and opens the refund record. Track extra money, disputes and exceptional remedies separately. |
| Gateway provisioning | `new → creating → linked`; ambiguous response `creating → unknown → linked` after lookup. Definitive absence/failure can allow `→ new` only after safe reconciliation. Dispatch one leased/single-winner call per order; use update time to detect abandoned work. |
| Payment attempt | Record `created / authorized / failed / captured` from verified facts or API. Accept direct observation of later states. Authorized is insufficient for fulfilment. Handle a conflicting failure/late authorization by fetching canonical state; a delayed lower-state event cannot roll back captured money. One accepted captured payment per order. A refunded payment retains its captured amount and refund ledger. |
| Reservation | Each attempt goes `held → consumed / released / expired` once. Terminal attempts stay immutable. Original deadline fixed at 15 minutes. A verified late payment can create and consume a distinct attempt under Q39 without extending the original timer. |
| Shipment | `unshipped → processing → packed → shipped → delivered`. Display `packed` as Ready to Ship. The owner delivers directly. Any pre-cutoff state can transition to cancelled. `shipped → exception → delivered / returned / lost` with tracked disposition. Gate readiness and dispatch on current confirmed allocation and verified accepted capture. Block cancellation conflicts, open dispute/financial holds, full or pending refunds against the accepted payment and unresolved partial adjustments. A refund of a distinct duplicate payment leaves a valid sale intact. Recheck before physical handoff. |
| Refund | `requested → submitting → pending / processed / failed / unknown`; unknown reconciles by stable request/provider identity. Provider may jump straight to processed. Retry ambiguous submissions with same key/body. A verified final failure requires owner review and explicit retry/linked new intent where necessary. Pending/unknown amounts remain encumbered. |
| Dispute | Verified opened or updated dispute → investigation/hold → owner accept or contest → verified provider outcome. Do not infer resolution from an older event. Only clear the hold after an audited owner decision and financial eligibility check. |
| Inbox/outbox | `pending → processing → done/sent`, transient failure → `retry`, exhausted or ambiguous beyond safe window → `review`. A worker claims with bounded lease and token, commits before I/O, and finalizes only while it owns that token. Completed records retain uniqueness. |

Transition functions check allowed previous state, actor, row version or locked value, amount, source and ownership. New financial facts have unique IDs. History, audit, inventory and notification intent commit with the business change. Reject impossible transitions and expose recoverable conflicts to a human. All financial writes are server/DB-authoritative.

## Razorpay lifecycle and recovery

1. **Start.** After a verified customer confirms the server quote, commit the local order and hold first. Use its immutable UUID as the unique receipt. A single winner creates a Razorpay Order on the server with the exact INR paise total and partial payments disabled. Save the returned order ID with a uniqueness check before exposing Checkout. On timeout keep the same receipt and local order, look up orders by receipt, check exact receipt equality, merchant, amount and currency and attach exactly one matching order. Escalate multiple/ambiguous matches. An order receipt aids lookup. The plan assumes no generic Orders API retry guarantee. Avoid issuing a second payable order on an ambiguous response. [Create Order](https://razorpay.com/docs/api/orders/create/) · [Fetch orders by receipt](https://razorpay.com/docs/api/orders/fetch-all/)
2. **Open Checkout.** Verify the stored provider mapping, active hold, checkout pause status and owning session again. Return only Key ID, provider order ID, display amount, currency and minimum approved prefill. Use the official Checkout script. The shopper can dismiss it, lose network or retry an attempt. Show pending status and the server deadline. Auto-capture must be configured and tested in both account modes. [Standard integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) · [Capture settings](https://razorpay.com/docs/payments/payments/capture-settings/)
3. **Browser callback.** Post IDs/signature through an authenticated same-origin action. Derive expected provider order ID from the owned local order. Verify HMAC-SHA256 of the stored provider order ID, a literal pipe and payment ID using the API key secret via the provider helper or Node crypto and constant-time comparison of strictly decoded equal-length signatures. Never trust a callback-supplied order mapping. Show “Payment being verified” and refresh the customer's own status. A valid callback may trigger a bounded server lookup; it cannot authorize a paid transition by itself. A missing callback has no effect on a captured payment.
4. **Signed webhook.** Read bounded original request bytes once. Verify `X-Razorpay-Signature` against those bytes with the environment's webhook secret before JSON parsing. Require expected envelope, account identity where supplied, known events and `x-razorpay-event-id`. Subscribe to payment capture/failure, relevant order, refund and dispute events. Upsert inbox by event ID transactionally, persist minimal verified facts/IDs and digest; duplicate ID with a different digest opens a review. Return 2xx only after durable receipt (or known identical duplicate/acknowledged irrelevant valid event). Return non-2xx on transient persistence failure, reject invalid signatures and avoid storing unverified payloads. For a fully evidenced capture, apply the short locked transition and mark the receipt processed in the request before acknowledgement when the database is immediately available. Keep external lookups and long lock waits off this path. Persist due work and acknowledge promptly when more evidence or recovery is needed. A duplicate marked pending can trigger a bounded attempt. A crash after commit and before acknowledgement is harmless. [Webhook verification](https://razorpay.com/docs/webhooks/validate-test/) · [Delivery and retries](https://razorpay.com/docs/webhooks/best-practices/)
5. **Confirm.** A verified capture event with complete evidence can drive the shared DB transition. Check canonical merchant/environment, stored Razorpay order ID, payment ID unique to this order, `captured` status, gross amount and INR against the immutable local order. An `order.paid` event without sufficient payment evidence triggers authenticated fetch of order/payment. Fetch on contradictions, missing fields, late events or unmatched mappings. Never interpret `authorized`, aggregate provider order status alone, a signature alone or a settlement net amount as permission to ship. Repeated events with distinct IDs for the same fact must have one effect.
6. **Failures and abandonment.** A failed payment attempt is recorded separately. While a provider order can accept other attempts, leave the hold until explicit termination or its original deadline. If checkout is irrevocably closed, release early through a guarded transition. Dismissing a window does not establish failure. Block new Checkout launch after expiry. A still-open provider window or delayed bank success leads to reconciliation and the late-capture handling described above.
7. **Reconcile.** Use pending inbox records continuously via scheduled batches. Recheck stuck creating/unknown orders, authorizations, pending refunds and recent expired/cancelled orders against authenticated Razorpay APIs. Page results with an overlapping window and durable progress or indexed due-work rows. Include provider-originated captures/refunds with no local match, downtime beyond the normal lookback and owner-issued dashboard refunds. Run daily automated exception checks. Owner compares the restricted payment/refund export to Razorpay settlements weekly, and the accountant checks GST monthly (Q31 recommendation). Persist unmatched cases as restricted review work with a stable key and last-checked time; manual dashboard/API reconciliation uses the same transitions and can resume when cron is unavailable. Re-enable disabled webhooks after fixing delivery and backfill the full gap. The provider documents a 24-hour delivery retry period. [Webhook best practices](https://razorpay.com/docs/webhooks/best-practices/)
8. **Refund.** Check the trusted policy event or authorized actor and available balance. For approved automatic cases the application creates a single refund intent without per-order approval. After launch the owner at fresh AAL2 may issue routine in-policy refunds. See Q34–35 for exceptions and developer-run live tests. Submit outside the transaction with the stored intent UUID in `X-Refund-Idempotency` and identical body on retry. On timeout or in-progress conflict preserve the reserved balance, fetch the outcome and retry with bounded backoff if safe. For a 409 indicating different parameters stop retries and investigate the conflicting payload. Never invent a fresh key to bypass uncertainty. Import dashboard refunds before authorizing further money. Confirm payment ID, refund ID, amount, currency and status via signed event or authenticated fetch before announcing completion. Track pending, processed, failed and unknown separately. [Idempotent normal refunds](https://razorpay.com/docs/api/refunds/create-normal) · [Refund states](https://razorpay.com/docs/payments/refunds/)
9. **Disputes (Q23, Q39).** Receive signed dispute webhooks in the same durable inbox. Show the case and alert the owner and independent channel. Owner receives Razorpay email and checks every business day. Developers help assemble redacted evidence through authorized human access. Preserve the invoice, order timeline, payment ID, delivery address, tracking and proof of delivery, mail evidence and accepted policy version under restricted access. Before dispatch place the order “Under investigation” and block shipping until cleared. After dispatch preserve delivery proof. Owner decides to accept or contest, communicates with Razorpay and approves any fees before escalation. The proposed chargeback, pre-arbitration and arbitration windows are 3, 2 and 1 business days respectively. Use the actual provider `respond_by` and dashboard deadline, verifying missing/conflicting times immediately. Escalate early to avoid default loss. Owner confirmation of responsibilities and policy wording is pending. [Razorpay dispute events](https://razorpay.com/docs/webhooks/disputes/) · [Dispute guide](https://razorpay.com/docs/payments/disputes/)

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
  S->>D: Verify capture, consume eligible hold, confirm and queue invoice and mail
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
    S->>D: Verify binding and lock order, stock and payment
    alt Eligible and all items available
      S->>D: Create and consume fresh allocation at original price
      S-->>C: Order confirmed
    else Insufficient stock
      S->>D: Open review and queue notice and full refund
      S-->>C: Show payment review status
    end
  end
```

### Cancellation and refund

```mermaid
sequenceDiagram
  participant C as Customer
  participant S as Next.js
  participant D as PostgreSQL
  participant R as Razorpay
  C->>S: Cancel own whole order
  S->>D: Lock order and check Ready to Ship cutoff
  alt Cutoff reached
    S-->>C: Direct customer to support
  else Eligible captured order
    S->>D: Cancel, restore stock once and persist full refund intent
    S->>R: Submit refund with stored idempotency key
    alt Provider response ambiguous
      S->>D: Preserve pending liability
      S->>R: Reconcile or retry same request
    else Provider returns refund ID
      S->>D: Record provider mapping
    end
    R->>S: Signed refund update
    S->>D: Apply verified result, audit and enqueue update
  end
  C->>S: Read refund and shipment status
```

## Customer storefront, owner dashboard and email

| Launch experience | Interaction and acceptance |
|---|---|
| Discover products | Proposed home with hero, featured collections, new arrivals, shop by category, short story and verified secure-payment/shipping information. Use Q9–13/Q25 catalogue groups, filters, sort and stock freshness. Show approved specifications, GST-inclusive price and applicable PIN estimate on product pages. |
| Shop and manage account | Guest and signed-in carts per Q24 with shortage resolution, recovery and checkout revalidation. Show billing and delivery details, policies, itemized total, payment review, cancellation cutoff and separate shipment, invoice, dispute and refund statuses. Support profile, address, recovery and privacy journeys. |
| Get support | Publish approved contact, legal seller identity, grievance route, terms, privacy, shipping, cancellation/refund policy and legally required remedies. Link from footer and checkout. Make status recoverable from account even when email fails. |
| Operate the store | Owner dashboard includes inventory movements, manual single-parcel tracking, review deadlines, disputes, refund references, RTO inspections, reconciliation and tax exports, stuck jobs and mail failures. Provide audited Pause checkout with public notice. Block new checkout and payment launches while paused, preserve existing order access, inbound events and reconciliation. |
| Accessibility, performance and SEO | Semantic landmarks, keyboard focus/order, labelled inputs, live error/status announcements, readable contrast, reduced motion and adequate touch targets. Provide alt text, meaningful headings, canonical URLs and unique metadata, sitemap for published products, robots/noindex for private/search cases as appropriate, accurate Product structured data and stable image dimensions. Treat robots as indexing hints. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |

**Identity mail (P2 local, P8 delivery).** Supabase Auth owns verification and reset tokens. Exercise link exchanges locally with synthetic fixtures and controlled test tooling. After local testing, purchase the approved domain and configure Resend SMTP with TLS and scoped credentials. Disable tracking for authentication links. Test real controlled recipients, expiry, reuse, scanner-safe exchanges, restricted redirects and throttling before production. [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [Resend SMTP setup](https://resend.com/docs/send-with-supabase-smtp)

**Commerce and service messages (Q29, Q38–40).** Suggested sender is Sanjora Atelier at `orders@<domain>`, reply-to the owner-monitored `support@<domain>`. Avoid no-reply. Developers draft warm, brief, plain-language HTML and text versions. Owner approves wording. Include verification, reset, admin security alerts, order/payment confirmation with private PDF invoice, payment review within one hour, out for delivery with private order link, cancellation confirmation, refund initiated and refund processed. Provide retryable PDF delivery without duplicate invoicing. Use no marketing. Escape content, keep sensitive links private and restrict staging recipients. Set SPF, DKIM and DMARC and test bounces, suppression, quota and replies. Delete body and unnecessary recipient/content data at 90 days, retain type, order ID, provider ID and dedupe key. Confirm any provider-side retention separately. [Resend domains](https://resend.com/docs/dashboard/domains/introduction)

**Delivery contract.** Claim a small due batch with row locks, `SKIP LOCKED`, lease expiry and a claim token. Commit, send with the stable event key as the Resend idempotency key, then persist message ID/outcome conditionally. Retry transient throttles/outages with bounded exponential backoff and jitter. Permanent invalid addresses, exhausted attempts and ambiguous acceptance outside Resend's 24-hour idempotency window go to operator review; check provider logs before resending. “Sent” means accepted by Resend, with bounces/delivery tracked separately in provider logs or via an approved verified event integration if later needed. Mail errors never revert money, stock or orders. [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys)

## Environments, deployment and production operations

**Heroku is the selected host (Q7–8).** Use a supported Node buildpack, production Next.js build/start bound to the assigned port, managed TLS and an always-on web dyno for live checkout. Keep persistent state and files outside the dyno. Size memory against image processing and test latency from India. Use separate config vars for staging and production, protected deployment access, Supabase HTTPS/RPC at runtime and suitable direct/session connections for migrations and exports. Check credits, commercial eligibility, expiry and billing exposure before provisioning. Request approval before the paid transition, any add-on or new service. [Node support](https://devcenter.heroku.com/articles/nodejs-support) · [Pricing](https://www.heroku.com/pricing/) · [Student offer](https://www.heroku.com/github-students/) · [TLS](https://devcenter.heroku.com/articles/automated-certificate-management) · [Database connections](https://supabase.com/docs/guides/database/connecting-to-postgres)

**Region decision pending B5/B7.** Q27 requests Mumbai for Supabase and application processing. Supabase lists Mumbai (`ap-south-1`). Heroku lists Mumbai under Private Spaces, while standard Common Runtime options are US and Europe. Verify the chosen account's access and actual locations of backups, logs and other processors. Obtain owner and legal approval for any alternative location or cost before production provisioning. [Supabase regions](https://supabase.com/docs/guides/platform/regions) · [Heroku regions](https://devcenter.heroku.com/articles/regions)

**Q31 onboarding sequence.** Develop locally first. Run the deferred P6 Razorpay Test Mode verification after Phase 8 implementation with a stable approved public test webhook and synthetic orders. After local tests, obtain the approved domain and configure Resend. Publish reviewed policy/contact pages with sales disabled after the required human approvals, then apply for Razorpay activation promptly. The owner completes KYC in the legal business name and verifies the matching current account. Developers get only required developer roles. Proposed methods are UPI, debit and credit cards including RuPay, and netbanking. Wallets optional, EMI/Pay Later off, COD excluded. Verify auto-capture and supported methods in both modes. Human operators enable Live only in P11 after B8. Keep the prelaunch site separate from authorization to open sales.

### Release and maintenance runbook

- **Isolation.** Local Next uses test credentials and synthetic data. Give the hosted non-production Supabase project to staging/integration; serialize database reset suites and keep fixture users distinct from exploratory sessions. Develop additive migrations in an isolated disposable test database or an explicitly reserved scratch project window. Production has separate Supabase/Auth/Storage, domain, deployment, keys, Razorpay Live webhook and SMTP/API credentials. Use sandbox recipients or a non-prod subdomain. No production data in routine dev, PR jobs or previews. Public Razorpay Test webhook gets a stable, narrowly exposed URL; previews remain protected and untrusted PRs get no privileged credentials. Paid branching or Docker is unnecessary.
- **CI and promotions.** Private GitHub Free, dedicated short-lived branches, scoped commits, PRs and mandatory manual review by the other developer. Run the applicable locked install, lint, type, database, browser and build checks. Separate untrusted PR builds from release credentials. Test signed webhooks at the controlled staging URL. After the applicable approvals, a human promotes the reviewed revision to Heroku with the other developer's approval, checks current migrations and can roll back to a compatible release. Verify automatic deploy triggers are consistent with Q34. No Git action is implied by phase approval.
- **Migrations.** Version every change. Rehearse empty and populated upgrades on staging, inspect row locks, grants, query plans and data compatibility. Back up before risky changes. Expand with additive nullable fields/constraints, deploy compatible readers/writers, backfill in bounded batches, validate, then contract separately after the rollback window. Use one migration runner with a DB lock and applied-version history. Stop on failure, repair forward where safe; destructive migrations or restoration need explicit approval. Code rollback does not rewind DB transactions, provider charges or mail.
- **Scheduling.** Use bounded, idempotent batches for verified events, email, expiry and reconciliation. Subject to account/cost approval, use Heroku Scheduler's ten-minute option for due work plus daily checks. Account for one-off dyno usage and missed or overlapping invocations. Commit job cursors only after durable progress. Track oldest work and heartbeat. Use authenticated, bounded recovery from the operator interface and throttled status reconciliation. Alert independently of job success. Correctness follows DB time, unique keys and transaction guards even while the scheduler is offline. [Heroku Scheduler](https://devcenter.heroku.com/articles/scheduler)
- **Q33 monitoring proposal.** Check `/api/health` every five minutes from an independent uptime monitor. Keep readiness details private. Review Heroku and Supabase dashboards. Alert on site/checkout outage, missing job or backup heartbeat, webhook failures, review queue, overdue email and new disputes. Escalate after two missed sweeps or sooner for customer deadlines. Use the monitor's app/email plus an owner-and-both-developers Telegram or WhatsApp group. Send only redacted incident references. Approve the service/channel, access and costs before enabling it, and test an outage independent of the shop and Resend.
- **Quotas and billing.** Review usage weekly and on campaigns. Propose warnings at 70% and 90% of the lower of daily/monthly limits; alert sooner if the remaining budget cannot cover expected auth emails. Apply provider spend controls/budgets where supported, disable optional add-ons and monitor Heroku student credit expiry and dyno time. Distinguish spend notifications from hard caps. Agree any pause behaviour with the owner because an automatic shutdown can interrupt checkout. Optimise media dimensions/cache and remove stale approved data before buying capacity. Require explicit approval for upgrades.
- **Q8/Q32 recovery decision.** Plan against a proposed recovery point of at most 24 hours and recovery time of at most four hours. Measure both in a timed drill and obtain owner sign-off. Razorpay receipts and payment IDs help recover financial facts. They cannot reconstruct all lost items, addresses, tax snapshots or physical stock actions. Keep a recoverable order snapshot outside the failed database, reconcile the whole gap, escalate unmatched orders and verify fulfilment with the owner before dispatch. A deposit in the settlement report alone cannot authorize shipment.
- **Recommended Free-tier backup location, pending B6.** Use a scheduled, monitored export from a secured, always-on developer-managed machine to a dedicated restricted folder in **business-owned Google Drive** outside Supabase, separate from shared product photos. Use it only after owner approval of access, storage capacity, processing location, retention and any cost. Encrypt locally with a supported tool before upload, limit runner access to the backup destination, keep decryption material separately under owner control with named recovery access, and maintain an encrypted offline copy on a second medium. No production secrets in AI tools, Git, CI artifacts or dyno storage. Confirm an approved alternative destination if Drive is unsuitable.
- **Backup operation.** Developers schedule at least daily exports, with an earlier retry window to meet the 24-hour target. Independently monitor the last verified upload, failed jobs and runner heartbeat. Alert both developers before the age limit. If the runner is offline, the on-call human uses a separately prepared authorized fallback machine and verifies the upload. Record encrypted manifest, counts, timestamps, checksums, migration version and restore-tool versions. Use compatible PostgreSQL tools with tested grant, function, schema, data and supported Auth coverage. Inventory provider-managed omissions, protected settings and recovery steps separately. Copy Storage bytes, including product media, private PDFs and proof, separately from metadata. Preserve B5 deletion and hold records. The owner must resolve Q8/Q32 before relying on this proposed arrangement. [Supabase backups](https://supabase.com/docs/guides/platform/backups) · [Backup and restore](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) · [Auth migration](https://supabase.com/kb/troubleshooting/migrating-auth-users-between-projects)
- **Restore drill.** Before launch, after material changes and at least quarterly thereafter, have authorized humans use an isolated, restricted restore destination under B5, with outbound mail, fulfilment and payment jobs disabled and no live keys. Validate manifest/checksums, restore supported roles/schema/data and object bytes, recreate config/secrets, run privilege checks, verify representative sign-in/re-enrolment and policy enforcement, snapshots, payments, holds, permissions and image hashes. Check what the tools omitted. Client sessions may need invalidation and owner factors may need secure re-enrolment. Record measured RPO/RTO and missing assets. If two Free slots are in use, reserve an isolated restoration window or approve a temporary project. Never overwrite the sole working environment to prove recovery.
- **Return to service.** Freeze selling/dispatch during incident recovery. Reconcile orders, captures, refunds, stock, physical dispatches, privacy deletions and sent mail from the backup timestamp through the gap before enabling workers. Cancel obsolete holds; suppress ambiguous outbox deliveries until provider records are checked. Quarantine unmatched money and verify physical stock with the owner. Restore webhook delivery/replay, observe a controlled flow and get release approval. Use a tested restore point and audit decisions; repair or roll forward after a bad migration.
- **Q33–34 response.** Proposed rota alternates developers weekly with a four-hour outage response target. Owner uses Pause checkout and a public notice if both developers are unreachable and the dashboard works. If it is down, use the independent contact chain. Preserve signed event intake and evidence where possible. Owner handles business and regulatory contact. Developers handle containment and remediation. Apply the exact emergency powers below, record UTC times, assess disclosure deadlines immediately, reconcile and review before resuming. Proposed weekly dependency PRs, critical fixes within 72 hours and routine monthly updates require the approved access and operating agreement.

## Verification matrix

P0–10 use synthetic data and isolated environments. P6 provider evidence comes from deferred Test Mode checks after P8 implementation. P10 verifies every applicable pre-production row on one candidate. Reserve production-only checks and any authorized live payment for human operators in P11. Record environment, revision, migration head, fixtures, actual result and outstanding failures. Synthetic fixtures cannot establish provider delivery or production success.

| Category and tool | Cases and measurable pass condition |
|---|---|
| Static quality and dependencies | Locked clean install, `tsc --noEmit`, ESLint CLI and production build return success. Review npm audit and relevant vendor advisories; no unresolved exploitable critical/high finding at release. Verify client chunks have zero secret markers. |
| Unit/domain and GST | Verify ₹499.99 incurs ₹50 and ₹500.00/₹500.01 ship free before final rounding. Cover HSN splits, delivery GST, place of supply, rounding ties and quantity overflow. Totals match CA examples. Test FY rollover, concurrent invoice issuance, one credit per adjustment and export totals. |
| Integration and database integrity | Migrate empty and upgrade prior representative populated DB. Run negative quantity/stock, duplicate IDs, invalid FK, mutable snapshot, wrong payment binding, total mismatch, over-refund and double-restock assertions. Every invalid write rejected for the relevant runtime roles. |
| Catalogue and cart | A multi-group item appears once per search, a different finish/size has independent inventory, free-size has no selector. Visible stock updates within 60 seconds. Guest merge and cross-device retries apply once with no stock hold. Verify inactivity expiry, own-cart isolation and shortage checks on add. |
| RLS/authorization | Fixture actors anonymous, customers A/B, owner AAL1/AAL2, revoked owner, restricted worker. Test SELECT/INSERT/UPDATE/DELETE, RPC, media and private cache on both action and direct API paths. Test stale AAL2 after sign-out, factor removal and recovery. Zero cross-account reads/writes, self-role grants or AAL1 admin successes. |
| Authentication | Real controlled verification and recovery mail, valid/expired/reused links, restricted redirects, MFA enrol/challenge/recovery, logout/revocation, two parallel refreshes and abuse throttles. Protected action requires current identity; generic public errors reveal no account enumeration. |
| Inventory concurrency | Start independent sessions against one last unit and overlapping multi-item baskets. In at least 100 synchronized pairs, exactly one last-unit hold wins, losers get stock conflicts, counters stay valid and an order reserves all lines or none. Also race archive/price change, expiry, capture, cancel, dispatch, admin adjustment and retry. |
| Payment integrity in Test Mode | Verify provider order ID/amount/INR, callback alone, valid/invalid signatures, altered client price, distinct attempts, duplicate/out-of-order events, two-tab intent aliases replayed after completion, lost create response and provider/DB outage. Captured valid payment plus active hold yields one confirmed order, one stock consumption and one notification event. |
| Expiry and reconciliation | Test 14:59, exactly 15:00 and later with cleanup stopped. An eligible late capture with stock creates one new consumed allocation at the original price. A competing hold or missing line leaves the entire basket unchanged and goes to review/full refund. A cancelled order stays cancelled. Verify immediate status, one-hour notice, one-business-day disposition and automatic full duplicate refund. |
| Refund, dispute and fulfilment | Race cancellation against Ready to Ship and capture. Verify automatic full refund including shipping, one immediate eligible restock and no automatic RTO restock. Exercise ambiguous and conflicting 409s, provider-issued refunds, duplicate credit events, disputes before/after handoff and delayed deadlines. No excess refund, blocked dispatch or duplicate stock or tax adjustment. Test owner-only routine refunds separately from live-test permissions. |
| Email and outage recovery | Simulate SMTP limit, Resend timeout after acceptance, HTTP 429/5xx, bounce, worker crash, delayed duplicate and DB outage before webhook ACK. Test 90-day content purge with surviving dedupe keys. Business state persists, work is recoverable once, ambiguous aged sends surface for review and verified inbox survives restart. |
| Responsive and accessibility | Playwright on phone/tablet/desktop including 320px, keyboard-only purchase and owner refund flow, focus return, zoom and screen-reader labels; test actual mobile payment handoff. Zero critical/serious automated accessibility issues and complete manual WCAG 2.2 AA review of essential journeys. |
| Performance and SEO | For representative mobile public pages, propose LCP ≤2.5s, CLS ≤0.1 under recorded test conditions; target field INP ≤200ms at 75th percentile when enough traffic exists. Record three repeatable baseline runs, image sizes, canonical/metadata/sitemap validity and private-page indexing checks. |
| P11 only · production smoke and recovery | Humans verify TLS, health, access denials, MFA, approved catalogue, tracking, webhooks, mail and alerts. Check the approved real hidden-product payment/refund, IDs, fees and settlement report or record the owner's written waiver and exactly what remains untested. All other smoke checks still apply. |

Automated results must be accompanied by review of authorization boundaries, financial reconciliation, human procedures and provider configuration. A passing suite alone cannot establish production security.

## Implementation roadmap

Each card describes work to perform after its phase is authorized. Apply the two-developer approval and operating rules below to every card. Only the affected deliverable waits for an open owner decision. Date, reviewer and actual evidence belong in the tracker and log. Proposed file paths and action names may evolve within the approved architecture.

### Phase 0 — Requirements, architecture and project setup

**Objective.** Make the first build reproducible and give the owner a clear list of decisions and costs.  
**Scope.** Requirements, version and licence choices, approvals, repository foundation and environment contracts.  
**Prerequisites.** Q1 approves the baseline and authorizes Phase 0. Begin implementation only in a separate implementation task.  
**Dependencies.** None.  
**Blocking business decisions.** None for local setup. B7 before purchases, external accounts or public staging.

- [x] Inspect the root again and record any work since this baseline. Classify each open decision with owner and due phase.
- [x] Check exact package engines, peer dependencies, support dates, advisories and commercial terms. Enter an exact version and licence matrix here.
- [x] Set up the approved App Router skeleton, strict TypeScript, Tailwind and ESLint; run a clean production build.
- [x] Define local/non-production/production configuration and validate missing/wrong-environment values. Add ignored local env files and a placeholder-only `.env.example`.
- [x] Document the private two-developer workflow, manual PR review, approved CI limits and release responsibilities. The requester will commit the plan and AGENTS.md. Seek permission for each agent Git operation.
- [x] Review cost scenarios, ownership, decision deadlines and the locked dependency choices. Record approvals without filling unanswered policies.

**Expected files/modules.** Root package manifest/lockfile, TypeScript, Next, PostCSS and ESLint config, minimal `src/app`, `.gitignore`, `.env.example`, CI workflow and this plan.  
**Database changes.** None.  
**Endpoints/actions.** Basic local application entry only.  
**Security requirements.** No real credentials in the repo or untrusted CI; review dependency licences, actions and versions.  
**Edge cases.** Node/buildpack mismatch, withdrawn patch, existing files, commercial eligibility or expiring student credits.  
**Tests.** Clean install, lint, strict types, build and client-secret sentinel inspection.  
**Acceptance criteria.** One documented toolchain reproduces a production build with all quality commands passing; every open owner issue has an ID/gate.  
**Definition of done.** Baseline pinned and reviewed, environment names and phase evidence recorded.  
**Manual verification.** From a clean working copy start the app using documented placeholders/test config, verify a safe missing-env error and inspect public output.  
**Approvals.** Routine compatible versions, structure and conventions delegated under Q6. Developers review scope and workflow. Owner approves expenditure.  
**Risks and rollback.** If a dependency or host is incompatible, return to the last verified lockfile or adjust the proposed pin and document why.

### Phase 1 — Database and security foundation

**Objective.** Demonstrate the data boundary before placing customer information behind it.  
**Scope.** Base relations, migrations, grants, roles, constraints, indexes and test harness.  
**Prerequisites.** Isolated project/database and protected migration credentials.  
**Dependencies.** Phase 0.  
**Blocking business decisions.** None for the base schema. B1/B5 gate final statutory fields and retention jobs.

- [x] Create versioned migrations for the revised data dictionary, including catalogue groups, checkout aliases, allocation attempts, stock movements, private fiscal records and gated supporting data.
- [x] Add FK/index coverage, money/quantity checks, unique business keys, state checks and immutable snapshot protections. Exercise an invalid fixture for each.
- [x] Revoke default grants/function execution; enable RLS for all app tables and define the exposed API schema, private routines and named runtime privileges.
- [x] Generate database types and fixtures for customers A/B and two assurance levels. Keep production identities and credentials out of fixtures.
- [x] Rebuild from empty and upgrade a populated fixture; compare resulting schema, effective privileges and constraint failures.
- [x] Record privilege matrices and backup scopes for schema, Auth and Storage. Defer business-specific functions to their feature phase with deny-by-default grants.

**Expected files/modules.** `supabase/config.toml`, `supabase/migrations`, `src/server/db`, `src/types/database`, `tests/db`.  
**Database changes.** Base dictionary, grants, constraints and indexes. Tighten policy-dependent constraints only after approval.  
**Endpoints/actions.** DB migration and test entry points; catalogue/transaction RPCs remain closed until implemented.  
**Security requirements.** Private schemas, guarded EXECUTE, qualified function names, RLS and separate migration/runtime credentials.  
**Edge cases.** Multiple group memberships, duplicate active allocation, one parcel per order, private invoice access, actor unlink after approved erasure and policies on new functions.  
**Tests.** Real PostgreSQL migrations, catalog inspection, FK/unique/check failures and role-by-verb denials.  
**Acceptance criteria.** Two clean replays/upgrades converge; every private table denies direct public access and every negative integrity case fails as expected.  
**Definition of done.** Schema and permission report reviewed against the dictionary, with open legal additions identified.  
**Manual verification.** Inspect exposed schemas using public and ordinary user credentials; verify protected financial rows cannot be read or inserted.  
**Approvals.** Developer approves migration baseline; owner/legal decision required only for disputed retention or invoice fields.  
**Risks and rollback.** In isolation restore the prior fixture and replay. For later production, use expand/contract and reviewed forward repairs.

**Local verification, 16 December 2026.** Two migrations create all 30 private tables, seed six categories and eight collections as unpublished and configure an empty API schema. The [permission and recovery report](src/server/db/README.md) includes setup and the effective role matrix. The [test runner](tests/db/run.mjs) uses isolated PostgreSQL 17.12 and PostgREST 16.8. Its separate lockfile pins pg 8.23.1 and the Windows PostgreSQL binary package. No web runtime dependency was added.

- Clean replay and populated upgrade agreed on 410 catalog entries, privileges and generated types. Tested FK indexes, seven privilege checks per table for five roles, default denial under temporary RLS probe grants and negative integrity cases. An initial failure exposed an audit trigger that allowed edits with no mutable fields. Corrected before handover and retested actor unlinking and checkout aliases.
- Local HTTP discovery, reads and inserts checked as anonymous, buyers A and B, and an owner at AAL1 and AAL2. Private relations are absent and the private schema is rejected. Synthetic roles and claims do not verify real Supabase authentication. No hosted access or Storage policies tested. No application RPCs granted.
- Transition functions, provider-specific validation, publication, reserved-stock checks, reconciliation, tax rules and authorized erasure remain in their feature phases. The schema alone cannot authorize transactions. B1/B5 still apply. Verify managed PostgreSQL version and role permissions before any hosted use.

### Phase 2 — Authentication and authorization

**Objective.** Establish verified customer identity and an independently protected owner account.  
**Scope.** Registration, verification, sign-in/out, SSR sessions, recovery, owner bootstrap and TOTP.  
**Prerequisites.** Isolated Auth settings, synthetic identities and safe local link testing. Live email delivery is verified in P8.  
**Dependencies.** Phase 1.  
**Blocking business decisions.** B5 for the proposed age rule. B7 for actual administrator email, named recovery operators and later real sender setup.

- [x] Set exact redirect allowlists and require email verification. Exercise verification/reset in isolation using controlled links. Record real SMTP delivery as pending P8.
- [x] Implement server-only cookie exchange/refresh, sign-in/out and password change. Verify expired/reused links and generic recovery responses.
- [x] Add profile onboarding and self-only read/write guards. Test direct object access for A and B at the action and database layers.
- [x] Rehearse the Q30/Q38 two-person bootstrap, two TOTP devices, factor replacement and loss of both devices with test identities. Require current membership, AAL2 and revocation checks in admin actions and direct RPCs. Synthetic custody simulation only. Human review pending.
- [x] Apply provider throttling, shared account/IP controls where needed and audit recovery events. Rehearse factor loss/revocation in non-production.

**Expected files/modules.** `src/app/auth`, `src/app/account`, `src/proxy.ts`, `src/server/auth`, Auth DB functions, mail templates and auth tests.  
**Database changes.** Self-profile RPC/policies, owner membership and MFA guard functions, rate windows and access audit.  
**Endpoints/actions.** Auth confirmation/exchange, register, signIn, signOut, requestReset, updatePassword, enrol/challengeFactor and saveProfile.  
**Security requirements.** Server-side identity verification, HTTPS cookies, redirect allowlist, no client-writable roles, no shared auth cache.  
**Edge cases.** Link scanners, revoked owner, same email with mixed case, concurrent refresh, lost factor, throttled or undelivered SMTP.  
**Tests.** Two users, local verification and reset exchanges, AAL1 denial, stale tokens, factor revocation and supervised recovery. Record SMTP delivery separately in P8.  
**Acceptance criteria.** Verified shopper can sign in and reset; unverified shopper cannot purchase; only allowlisted owner at AAL2 can pass protected probes.  
**Definition of done.** Local recovery and access denials verified, credentials segregated and real sender tests tracked for P8.  
**Manual verification.** Use two private browsers, exchange login/recovery links, challenge owner, sign out and repeat a protected read.  
**Approvals.** Developer reviews guards. Owner confirms recovery custody before production enrolment.  
**Risks and rollback.** Lock down admin access if MFA fails. Revert the session integration and restore supervised access with an auditable recovery procedure.

**Phase 2 local evidence, 16 December 2026.** The [Windows setup and verification guide](tests/auth/README.md) covers reproducibility and human checkpoints. The local harness builds Supabase Auth 2.199.0 with a Windows listener, captures synthetic messages via Mailpit and uses PostgreSQL 17.12, PostgREST 16.8 and Chrome. Run `npm.cmd run build` then `npm.cmd run dev:auth` to serve the build on port 3100 with the test mailbox on 8100. Do not enter production data. Each run starts a fresh isolated database. Remote CI, hosted Supabase, Heroku and paid services remain deferred.

- [Server actions](src/server/auth/actions.ts) and [proxy](src/proxy.ts) implement same-origin form submission, private cookies, refresh and dynamic account checks. Confirmation and reset links open forms. Only a submitted email code performs an exchange. Password changes use the recovery flow. The account and owner pages are dynamic. The opening page stays static.
- [Auth migration](supabase/migrations/20261216000300_auth.sql) grants authenticated callers four guarded operations and reserves rate limiting for a separate server credential. Raw tables remain private. Auth applies RLS to users, sessions and factors. The non-login routine role gets caller-scoped read policies. Validate managed schema ownership and migration rights before hosted deployment. Local PostgreSQL permits policies that a hosted migration role may not be allowed to create.
- Clean and populated replays agree on 417 catalog entries, grants and generated row types. Browser tests cover two separate customers, confirmation, profile isolation, concurrent refresh after advancing cached expiry, global sign-out, expired and reused recovery codes, password reset and fresh sign-in. Tested AAL1 denial, two device enrollments, backup login, replacement, suspended membership, simulated loss of both factors and re-enrollment. The fixture uses synthetic witness IDs. No actual identity verification, operator approval or production enrollment occurred.
- Local checks include strict types, ESLint, three environment tests, production build, 25-file synthetic secret scan and an npm audit of the new runtime packages. Git checks were skipped under Q4. Human reviewers still need to check the guard code and recovery process, review real hosting permissions and confirm B5/B7. Verify trusted proxy settings and delivery quotas before external testing.

### Phase 3 — Product and inventory administration

**Objective.** Let the owner safely publish and maintain the sellable catalogue.  
**Scope.** Categories, products, validated images, opening stock, stock deltas, archiving and audit.  
**Prerequisites.** Working owner MFA, isolated buckets and test imagery with usage rights.  
**Dependencies.** Phases 1–2.  
**Blocking business decisions.** B4 product disclosures and N1 content gate publication of real goods.

- [x] Build listing and group forms with the six ordered categories, multi-assignment, curated collections, per-listing stock and Q9–13 specifications. Test fixed sizes, adjustable pieces and distinct finishes.
- [x] Implement private upload, byte/dimension validation, re-encoding and separate derivative publication. Verify direct unauthenticated writes fail.
- [x] Record opening inventory atomically. Log every physical movement with event ID, reason and balance. Reconstruct counts after repeated owner-approved adjustments.
- [ ] Require a published main category, owner-approved descriptive fields and validated imagery. Check spreadsheet/photo mappings and substantiated badges. Invalidate affected catalogue views after commit.
- [x] Archive a product referenced by an order fixture and verify all historical snapshots, stock history and applicable delivery links remain readable.

**Expected files/modules.** `src/app/admin/products`, `src/app/admin/categories`, `src/features/catalogue`, `src/server/media`, inventory and Storage migrations.  
**Database changes.** Catalogue CRUD routines, conditional public read projections, inventory adjustment and audit routines, bucket policies.  
**Endpoints/actions.** saveCategory, saveProduct, uploadProductImage, publishProduct, archiveProduct, adjustStock.  
**Security requirements.** Owner+AAL2 for writes. Validate files on server, guard Storage directly, reject privileged fields and redact audit payloads.  
**Edge cases.** Duplicate slug, malformed media, stale stock edit, retried adjustment, failed derivative publication, archived product with history.  
**Tests.** File-type/size denials, direct Storage authorization, archive/history test and concurrent stock adjustments.  
**Acceptance criteria.** Unauthorized writes fail. One listing can belong to multiple categories and collections. A repeated adjustment applies once, stock reconciles and archived orders retain their snapshots.  
**Definition of done.** Owner can create, inspect, publish, update and archive a test product with a complete change trail.  
**Manual verification.** Sign in as owner, upload a valid and an invalid image, set opening stock, archive the item and inspect audit.  
**Approvals.** Developer reviews media/stock controls. Owner approves catalogue content before customer publication.  
**Risks and rollback.** Unpublish incorrect products, restore a previous approved derivative reference and use compensating stock adjustments.

**Phase 3 local evidence, 16 December 2026.** [Review steps and limitations](tests/PHASE3.md). The fourth migration, admin routes, catalogue services and media handlers implement private drafts, group visibility, one reviewed primary image per listing, owner publication and archive, locked stock deltas and movement history. Sharp 0.35.6 was already locked through Next.js and is now a direct dependency for decoding and metadata removal. Source images are discarded. Only sanitized WebP bytes are staged.

Lint, type checking, five unit tests, production build, 27-file synthetic secret scan and npm audit passed. Both PostgreSQL paths matched 427 catalog entries and generated types. PostgREST, separate finishes and sizes, group visibility, concurrent edits, active holds, retries, missing derivatives, archive and history checks passed. Chrome exercised the owner workflow at mobile and desktop widths, plus existing Auth and recovery checks. Local Storage uses test metadata and an in-memory HTTP substitute.

**Review update.** Peer review confirmed by requester on 17 December 2026. Check the media and stock controls manually and verify hosted Storage in an approved isolated environment. Review unreferenced objects after failed copies and confirm retention before cleanup. Previous public copies may be cached. Owner spreadsheet, photo mapping, badge evidence and disclosures remain open under N1/B4. Real publication stays disabled in the app. Phase 4 needs separate authorization.

### Phase 4 — Customer storefront

**Objective.** Make published jewellery discoverable and understandable on a phone or desktop.  
**Scope.** Public home, catalogue, categories, search/filter, detail pages, policy/contact surfaces and design primitives.  
**Prerequisites.** Published test catalogue and owner content workflow.  
**Dependencies.** Phase 3.  
**Blocking business decisions.** B2–B5 and N1/N2 gate affected public copy and verified disclosures. Obtain the developer's prompt and demo/code link per selected Lightswind component.

- [x] Implement published-only discovery with multi-category deduplication, collection, price and availability filters, proposed Featured/Newest/price sorting and bounded pagination.
- [ ] Present two design directions for owner selection. (16 December 2026: desktop and phone screenshots of both directions' home and product pages, taken from the local build with synthetic content, were prepared as a private review page for the requester to share with the owner. The owner chose A · Rose and ivory, relayed by the requester the same day, and Direction B was removed.) Build Q25 home sections and item pages with responsive imagery, accurate stock refreshed within 60 seconds, INR prices and PIN estimates where supported.
- [x] Build footer, contact and policy routes for approved copy; identify draft content clearly in restricted staging.
- [x] Add empty, archived, unavailable and failed-load states. Verify cache invalidation after an owner edit.
- [x] Add public metadata and stable URLs, and test keyboard traversal, mobile layout and absence of draft/private data.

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

**Phase 4 local evidence, 16 December 2026.** [Storefront verification and two layout proposals](tests/PHASE4.md). The fifth migration adds anonymous discovery and sitemap reads. The local home, shop, category, collection, item, public image and draft information routes use uncached public reads. Visible tabs request a refresh every 45 seconds and on return. Non-local storefront publication remains disabled. No contact, policy, brand story, certification or delivery estimate was invented.

Both database paths matched 429 catalog entries and the generated types. Seven unit tests, lint, type checking, production build, 26-file sentinel scan and the Auth browser suite passed. The guest journey covered 320 px and desktop widths, keyboard filters, both home and detail proposals, metadata, public image access, live stock change, draft denial and archive removal from detail, photo and sitemap. Storage is simulated. A simulated discovery outage recovered with Retry. Manual review, hosted cache checks, catalogue scale testing, final component choices and content approvals remain open. Reviewer pending.

### Phase 5 — Shopping cart and checkout foundation

**Objective.** Turn a cart into a reproducible quote and an exclusive 15-minute stock hold.  
**Scope.** Guest and account carts, billing and shipping addresses, server pricing, serviceability and atomic multi-item reservations.  
**Prerequisites.** Auth, catalogue and inventory adjustments work. Synthetic tax/serviceability examples can exercise interfaces.  
**Dependencies.** Phases 1–4.  
**Blocking business decisions.** B1 and B2 for real quotes and coverage. Confirm Q24 sync and B5 inactivity terms before activating them.

- [x] Implement Q24 guest-to-account merge with durable replay handling, cross-device refresh, availability checks on add and expired/cart-shortage recovery. Ensure carts hold zero stock. (Local preview only until Q24 and B5 are confirmed.)
- [x] Build own-address list/create/edit/delete. Validate domestic fields at quote and reserve time. Apply the same versioned owner-approved serviceability rules in the database transaction. Store the matching rule revision on the order. No courier API is required. (Synthetic PIN prefixes until B2.)
- [x] Calculate GST-inclusive paise amounts and tax breakdown. Apply free shipping at ₹500 inclusive before final rounding. Bind the quote to billing/shipping, price and policy revisions and reconfirm changes. (Synthetic allocation until B1.)
- [ ] Persist immutable snapshots and an alias for each equivalent intent key. Replay both tab keys after payment and expiry. Verify a single hold, unchanged deadline and no second payable order. (Done for expiry, release and pause. Replay after payment waits for Phase 6.)
- [x] Add on-demand expiry checks, guarded release and a bounded sweep. Simulate a stopped worker and simultaneous last-unit checkouts.
- [ ] Run the concurrency and paise matrix, including admin adjustments during a hold, edit races and retries without extending TTL. (Paise matrix, 100 last-unit pairs, overlapping baskets, concurrent owner adjustments and TTL-preserving retries pass. Price and address edits after a quote are tested in sequence, not yet as concurrent races.)

**Expected files/modules.** `src/app/(shopper)`, `src/app/account/addresses`, `src/features/cart`, `src/server/checkout`, reservation/pricing migrations, DB and browser tests.  
**Database changes.** Self-only cart and address routines, merge keys, quote validation, immutable snapshots, checkout intent mappings and lock-ordered hold/release functions.  
**Endpoints/actions.** updateCart, mergeGuestCart, manageAddress, quoteCheckout, reserveCheckout and readCheckoutStatus.  
**Security requirements.** Verified user, own address, server price/tax/fee authority, shared throttle, safe integer bounds and no client-supplied state.  
**Edge cases.** Exactly ₹500, different input with reused key, stale address, coupon-like injected field, expiry at equality and two final-unit buyers.  
**Tests.** Verification matrix for unit math, database constraints, repeated requests and at least 100 synchronized races.  
**Acceptance criteria.** One merge per guest payload, no cart reservation, identical order for each intent alias, zero partial holds, one last-unit winner, correct inclusive boundary and final amount.  
**Definition of done.** Quote and hold contracts documented with actual concurrency evidence; owner examples match before commercial enablement.  
**Manual verification.** Put the last test item in two accounts, confirm simultaneously and repeat after expiry with the worker paused.  
**Approvals.** Developer reviews isolation/locking. Owner/accountant sign pricing and owner signs shipping examples.  
**Risks and rollback.** Disable new reservations, let existing holds expire or release via guarded routine, and reconcile active records before changing logic.

**Phase 5 local evidence, 16 December 2026.** [Review steps and limitations](tests/PHASE5.md). The sixth migration adds versioned tax and PIN-coverage tables with no rows, so checkout refuses to quote until B1/B2 rules are inserted. It also adds own-only cart, merge, address, quote, reserve, status and release routines, one pricing routine in integer paise, one hold transition shared by buyers and an unscheduled worker sweep, and an unscheduled 30-day cart purge pending B5. The routines run as the restricted definer and recheck the live session. `/cart`, `/checkout` and `/account/addresses` stay behind the local-preview gate. No new dependency was added.

Both PostgreSQL paths matched 471 catalog entries and the regenerated types on Linux, using the same pinned PostgreSQL 17.12 and PostgREST 16.8 builds. The checkout SQL contracts and 135 synchronized races passed: 100 last-unit pairs, 25 overlapping baskets and 10 owner write-offs, with both outcomes. Lint, type checking, nine unit tests, the production build and the 32-file sentinel scan passed. A disposable Chromium run against the production build passed 13 guest, merge, quote, keyboard, hold, release, two-buyer and stopped-worker checks at desktop and 390 px. Auth in that run was a signed-token stand-in, so repeat the manual steps with the Phase 2 harness. The Phase 2 test that forbade any worker grant now pins the worker's exact Phase 5 grants.

**Review update.** Peer review confirmed by requester on 17 December 2026. Review isolation and lock order. The CA must sign the synthetic tax allocation and the examples (B1), and the owner supplies PIN coverage (B2) before real quotes. Confirm Q24 sync and the B5 inactivity window before activation, and review the proposed size and rate limits in the guide. Replay after payment and the late-capture path belong to Phase 6, which needs separate authorization.

### Phase 6 — Razorpay payment integration

**Objective.** Bind verified money to exactly one eligible order while keeping all exceptional captures visible.  
**Scope.** Order provisioning, Checkout, callback, signed webhook inbox, capture finalization, late funds and reconciliation.  
**Prerequisites.** Active holds, Razorpay Test Mode account, stable approved receiving URL and isolated test secrets. Local development can use an authorized staging webhook hostname without buying the store domain.  
**Dependencies.** Phase 5.  
**Blocking business decisions.** B7 for actual staging resources, B3 for remaining exception details. Q39 authorizes the technical flows. B8 concerns live activation only.

- [ ] Implement single-winner provider order creation and receipt-based recovery; test timeout before mapping persistence.
- [ ] Launch official Checkout from a verified live hold, verify the browser callback and display pending/confirmed/review from the backend.
- [ ] Validate raw webhook bytes, durable dedupe and event schema; verify invalid signature and DB outage paths.
- [ ] Verify capture and binding. Implement original and late allocation transactions, duplicate and unavailable-stock refund intents, review notices and original-price preservation. Test cancelled-order capture.
- [ ] Add authenticated reconciliation, signed dispute ingestion and operator-visible cases with response deadlines and dispatch holds. Check review deadlines with workers delayed.
- [ ] Persist one policy-bound refund intent for a duplicate or unavailable order and exercise Test Mode submission and recovery. P7 extends the same routine to cancellations, claims and owner operations.
- [ ] Validate CSP in Test Mode, auto-capture setting and retry behaviour with real provider test transactions.

**Expected files/modules.** `src/server/payments`, checkout/result UI, `src/app/api/razorpay/webhook`, maintenance services, payment/inbox migrations and test fixtures.  
**Database changes.** Gateway mapping/provisioning state, capture transition, worker claims, financial uniqueness and reconciliation cases/checkpoints.  
**Endpoints/actions.** beginPayment, verifyCheckoutCallback, own order status, POST webhook and protected maintenance.  
**Security requirements.** Node-only secrets, raw HMAC, exact monetary and merchant binding, duplicate protection, no browser fulfillment authority.  
**Edge cases.** Multiple attempts per order, forged callback, duplicate event ID, authorized-only payment, capture after release and provider downtime.  
**Tests.** Test Mode happy path plus the payment and expiry matrix, dependency timeouts and scheduler-off recovery.  
**Acceptance criteria.** A valid eligible payment consumes one full basket at most. Callback alone confirms zero orders. Late in-stock reallocation, insufficient-stock review and automatic duplicate refunds pass independent tests.  
**Definition of done.** Redacted evidence connects receipt, order, payment, inventory and reconciliation for every path.  
**Manual verification.** Complete a test payment, close the browser before return, inspect own order and verify Razorpay/dashboard figures against the DB.  
**Approvals.** Developers review Test Mode evidence. Obtain owner approval for unresolved dispute and exception policy before enabling affected behaviour.  
**Risks and rollback.** Pause new Checkout launches while continuing webhook receipt/reconciliation; never delete pending money or regenerate ambiguous orders.

### Phase 7 — Order management and fulfilment

**Objective.** Enable the owner and customer to follow an order through shipment, cancellation and any refund.  
**Scope.** Order confirmation/history/detail, owner dashboard, manual tracking, cancellation, restitution and approved invoicing.  
**Prerequisites.** Captured test order, reviewed policy examples and approved support workflow.  
**Dependencies.** Phases 2, 5 and 6.  
**Blocking business decisions.** B1 fiscal approvals, B2 delivery exceptions, B3 claims/disputes, B4 remedies and B5 privacy, erasure and holds.

- [ ] Build own-order list/detail/tracking with immutable display snapshots and a customer-safe timeline.
- [ ] Add the owner dashboard, audited contact access, payment/dispute cases, proof of delivery, reconciliation exports, reviewed remedies and Pause checkout. Test that inbound payment events still work while paused.
- [ ] Implement full automatic cancellation before Ready to Ship, combined packing and readiness cutoff, one-parcel tracking, dispute and refund dispatch checks and RTO receipt/inspection.
- [ ] Implement refund balance reservation, automatic and owner-only in-policy paths, stable request keys, provider reconciliation, distinct conflict handling and correctly timed stock movements.
- [ ] Generate private downloadable GST PDFs and sequential credit notes per Q15. Verify downloads, FY numbering, totals, CSV/Excel reports, retry safety and durable mail intent.
- [ ] Implement privacy request intake, legal-hold checks, controlled account erasure/redaction and record of processor/backup follow-up.

**Expected files/modules.** `src/app/account/orders`, `src/app/admin/orders`, `src/server/refunds`, fulfilment/privacy modules, order/refund migrations.  
**Database changes.** Guarded cancellation, dispatch, dispute, refund, restock, privacy and history routines. Implement fiscal numbering, invoice/credit generation and restricted report queries.  
**Endpoints/actions.** cancelWholeOrder, markReadyToShip, dispatchShipment, updateTracking, resolveDispute, inspectReturn, requestRefund, reconcileRefund, downloadInvoice, exportTaxReport, pauseCheckout and requestAccountDeletion.  
**Security requirements.** Own-order checks on customer cancellation/downloads. Fresh AAL2 for manual owner actions, narrowly authorized policy-driven automatic actions and audited private exports.  
**Edge cases.** Dispatch/cancel race, two refund attempts, refund recorded outside app, archived product, deletion with pending refund or legal hold.  
**Tests.** Refund/fulfilment matrix, cross-account order detail, workflow transitions, physical restock boundaries and test erasure with retained records.  
**Acceptance criteria.** No double shipment/refund/restock in retries; all approved policy examples produce the expected amount, history, stock and customer-visible status.  
**Definition of done.** Owner rehearses fulfilment and cancellation, and developer can reconcile all test liabilities.  
**Manual verification.** Place a test order, update tracking, try a conflicting cancellation, then exercise an eligible separate order through refund and audit.  
**Approvals.** Owner signs workflow, remedy language and refund authority. Developer signs monetary and privacy controls.  
**Risks and rollback.** Stop dispatch/refund initiation on inconsistency; continue recording incoming provider facts and use the approved audited recovery procedure.

### Phase 8 — Transactional emails

**Local checkpoint, 17 December 2026.** The worker, private review page and redaction path are implemented. See [local verification and setup](tests/PHASE8.md). Sending is off by default. The initial limits are three claims per call, 90-second leases, six attempts and a 23-hour 50-minute retry window. Confirm limits, templates and retry controls during peer review.

**Objective.** Deliver the right message once per business event as far as provider evidence permits.  
**Scope.** Real identity SMTP delivery, commerce templates, Resend API, retries, suppression and operator review.  
**Prerequisites.** Local tests completed and recorded, durable events and approved domain budget, sender, support address and controlled recipients.  
**Dependencies.** Phases 2, 6 and 7.  
**Blocking business decisions.** B7 domain, sender, ownership and cost approval. Owner approves customer-facing wording.

- [ ] After local testing, register the approved domain and configure Resend Free. Verify Supabase Auth SMTP confirmation/reset with real controlled recipients. Draft and approve Q29 messages, private PDF invoices, review notices and owner delivery emails.
- [ ] Bind each event to one outbox entry. Verify the 90-day body purge removes personal content and preserves type, order ID, provider ID and dedupe key.
- [x] Implement lease-and-send worker, stable Resend idempotency key, bounded retry, permanent-failure handling and aged ambiguous-send review. Local synthetic coverage recorded in [Phase 8](tests/PHASE8.md).
- [ ] Verify SPF, DKIM and DMARC alignment, reply path, bounce/suppression review and daily/monthly quota alerts.
- [x] Simulate a worker crash after Resend acceptance and confirm recovery without altering order or stock. The provider is simulated. Controlled delivery remains open.

**Expected files/modules.** `src/server/mail`, templates, maintenance worker, owner email exception view and delivery tests.  
**Database changes.** Outbox claims, lease recovery, conditional finalization, dedupe and retention routines.  
**Endpoints/actions.** Existing maintenance entry and AAL2 operator review/retry action.  
**Security requirements.** Server-only sending keys, escaped variables, test-recipient allowlist, redacted logs and bounded retry authority.  
**Edge cases.** Shared daily quota, 429, bounce, invalid recipient, template revision during retry, ambiguous acceptance beyond 24 hours.  
**Tests.** Exercise real controlled verification/reset delivery, every template, the one-hour review alert, invoice PDF security, tracking links, crash recovery, aged retries and post-purge replay.  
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
**Blocking business decisions.** N1/N2 permit earlier development. Written owner approval of the selected direction, final assets, policies, seller identity and required claims gates publication.

- [ ] Apply owner-selected typography, palette, hierarchy, imagery and form language. For each chosen Lightswind component obtain prompt, link and required dependency, licence and asset approvals. Review mobile fallback and reduced motion.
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
**Approvals.** Owner signs the final design and all text in writing. Developers verify performance and accessibility.  
**Risks and rollback.** Revert a layout/optimization if it breaks checkout or accessibility, and invalidate affected public caches.

### Phase 10 — Comprehensive testing and security review

**Objective.** Verify the release candidate across identity, money, inventory, privacy and recovery boundaries.  
**Scope.** Integrated QA, threat review, negative authorization cases, Test Mode, failure drills and remediation.  
**Prerequisites.** Controlled staging environment, approved scenarios and repeatable data setup.  
**Dependencies.** Phases 1–9.  
**Blocking business decisions.** Signed decision examples for policy-specific tests; other categories can run independently.

- [ ] Run all pre-production matrix categories against the same release candidate. Record test mode, revision and evidence. Mark production-only smoke as scheduled for P11.
- [ ] Exercise direct API/RPC/Storage and application boundaries with each fixture role, including expired sessions and cross-customer reads.
- [ ] Run last-unit, multi-SKU, alias replay, expiry/capture, cancellation/readiness/dispatch, dispute and refund races with independent transactions. Validate movements, invoices, credits and delivery controls.
- [ ] Rehearse provider outages, job loss, stale webhook mappings, restore/rollback, key rotation and account deletion; compare real test-mode provider evidence.
- [ ] Review dependency advisories, service grants, upload rules, production build/client boundaries, log redaction and remaining risks. Fix and rerun affected cases.

**Expected files/modules.** `tests/unit`, `tests/db`, `tests/e2e`, approved fixes, CI reports, operating instructions and this plan.  
**Database changes.** Only reviewed fixes with migrations and replay tests.  
**Endpoints/actions.** All launch entry points, including machine-authenticated handlers and direct data interfaces.  
**Security requirements.** Isolate synthetic test identities; keep test credentials, screenshots, traces and provider evidence private and redacted.  
**Edge cases.** A green UI hiding a failed database assertion, repeated events with different IDs, missed live configuration and restore gaps.  
**Tests.** Complete pre-production matrix, repeated critical races, threat review and manual Test Mode purchase/refund/accessibility journeys.  
**Acceptance criteria.** All essential pre-production criteria pass, with zero unresolved exploitable critical/high issue or financial integrity defect. Track failed/skipped checks and leave live verification for P11.  
**Definition of done.** Corrected release candidate retested, residual operational risks and owner gates explicitly recorded.  
**Manual verification.** Independently follow account A/B and owner journeys, compare provider dashboard to local ledger, inspect overdue cases and verify recovery evidence.  
**Approvals.** Both developers sign the Phase 10 release-readiness checklist. Owner accepts business behaviour. Separate final launch approval follows P11 checks.  
**Risks and rollback.** Reopen the affected phase for a scoped fix and rerun impacted suites before release approval.

### Phase 11 — Production deployment and launch

**Objective.** Enable real purchases only when money, customer data and recovery can be operated safely.  
**Scope.** Single approved host, live configuration, migration, DNS/TLS, sender, monitoring, smoke, rollback and business release.  
**Prerequisites.** Both developers' P10 signatures, approved domain and operating budget, operator contacts and restore evidence. Complete the public-policy and merchant activation steps below before taking live money.  
**Dependencies.** Phase 10.  
**Blocking business decisions.** Resolve B1–B8 as applicable, especially account custody, region, legal review, KYC, recovery and live-test decision. Q34–35 approval rules apply.

- [ ] Human operators verify DNS, mail, TLS and MFA, publish signed policy and contact pages with sales closed, then complete owner KYC, bank approval, capture and webhook checks. Confirm credit expiry, approved region and recovery operators.
- [ ] Compare production environment allowlist, keys, region, DB version and cost controls with the approved manifest. Confirm staging cannot reach live services.
- [ ] Back up, rehearse restore, measure B6 targets, apply reviewed production migrations once and record schema/data checks.
- [ ] Human operators promote the reviewed Heroku release with checkout paused. Configure authenticated maintenance, independent alerts, cost thresholds and owner recovery under the two-person procedure.
- [ ] Run all non-monetary smoke checks. With owner and both developers approving, restrict a low-priced hidden product to the owner, who pays real money. A human developer runs the full test refund. Verify signed capture, refund, stock, tax records, emails, fees and settlement report. Remove test access. If declined, attach the owner's written acceptance of specific unverified risks to the checklist.
- [ ] Obtain final owner approval after both P10 signatures and the P11 evidence or live-test waiver. Open sales, watch first orders and settlements, and record the release timestamp and rollback contact.

**Expected files/modules.** Host config, CI release workflow, operations/recovery instructions, environment inventory without values and this plan.  
**Database changes.** Approved migration set only, production RLS/grant verification, owner membership and lawful retention configuration.  
**Endpoints/actions.** Live HTTPS domain, health/readiness, verified webhook, protected maintenance and owner recovery workflow.  
**Security requirements.** Isolate production secrets, prevent preview leakage, enable MFA and enforce CSP/TLS, backup encryption and minimum operator access.  
**Edge cases.** DNS propagation, disabled webhook, SMTP suppression, paused DB, incompatible prior deployment, alert channel failure.  
**Tests.** Production smoke and recovery matrix, unauthorized access denial, owner MFA and notification checks. Record exactly which live payment evidence exists or is waived.  
**Acceptance criteria.** Approved recovery objectives met; no unexplained money/stock differences; support, policies, alerts, backup and release authorization verified.  
**Definition of done.** Owner authorizes sales, developer records exact release/migration and evidence, and a named person watches the first settlements.  
**Manual verification.** Verify public pages and private account access. Follow the authorized smoke order across systems or inspect the signed waiver and record outstanding live checks.  
**Approvals.** Other developer authorizes production changes. Owner approves costs, policy, business impact and final launch. Real-money tests require the owner and both developers.  
**Risks and rollback.** Close new checkout first, keep valid webhook intake/reconciliation, restore a compatible deployment and use approved DB recovery only when necessary.

### Phase 12 — Post-launch maintenance

**Objective.** Keep inventory, customer communications and the money ledger trustworthy after launch.  
**Scope.** Recurring operations, incident handling, patches, access review, backups, reconciliation, retention and capacity.  
**Prerequisites.** Live handover, named developers and owner, provider access and signed operating targets.  
**Dependencies.** Phase 11.  
**Blocking business decisions.** B5–B7 retention, backup, alert channels and maintenance terms. Confirm proposed Q33 rota and fees.

- [ ] Daily, review automated discrepancies, payment reviews, exceptions and job/backup health. Owner checks disputes each business day and compares payment/refund exports to settlement reports weekly. Escalate due dates immediately.
- [ ] Rotate on-call weekly under the agreed schedule. Review authorized dependency PRs, provider advisories, quotas, spend and backup integrity. Target critical fixes within 72 hours.
- [ ] Monthly, reconcile GST with the accountant, review routine updates, access, privacy holds, controlled purges and physical stock discrepancies.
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
**Manual verification.** Owner opens the latest settlement report and cases. On-call developer demonstrates backup freshness, recovery and independent alert escalation.  
**Approvals.** Owner signs the operating cadence and upgrades. Apply peer approval to production maintenance and document emergency actions within 24 hours.  
**Risks and rollback.** Pause only the affected workflow when safe, preserve durable intake and use the incident and reconciliation runbook before resuming.

## Implementation rules, change log and handover

1. **Q1–6.** Read this plan and [AGENTS.md](AGENTS.md) before changes. Baseline and Phases 0–2 authorized. Subsequent phases require separate explicit approval. Codex may select compatible versions, structure, conventions and ordinary implementation details in scope. Major dependencies, new services, architectural changes or reduced security require developer review and explicit permission.
2. **Decisions.** Preserve approved requirements. Record proposed changes, impact on security, data and cost, approver and date. Obtain owner approval for business policy, prices, stock corrections, out-of-policy refunds, customer-data changes, deletions, planned downtime and all spending. A documented automatic policy covers its normal transactions. The owner may handle routine in-policy refunds independently after launch.
3. Keep changes small and related. Preserve existing work, use native stack capabilities, keep real secrets outside Git and retain security controls in tests. Use synthetic data for testing and genuine provider integration to verify production features.
4. Run applicable linting, type checking, build and tests. Report failures, skipped checks and their consequences verbatim enough to reproduce. Mark a task complete only after verification.
5. **Git and collaboration.** Two humans work in a private GitHub Free repository on dedicated branches. Submit focused pull requests for mandatory manual review by the other developer. Verify branch protection and deployment triggers. Agents need explicit permission for each Git operation, including inspection, staging, commits, pushes, branch operations and merges. Without permission, inspect files directly and report the Git check as skipped. The requester will commit both Markdown files. Human developers work on their own branches under the review rules. Automation runs only explicitly approved jobs, with no implied permission to merge, alter shared history or deploy. Coordinate destructive operations, branch deletion, force-pushes, rewrites and any removal of someone else's work with the other developer.
6. Update this plan after every approved milestone. In clear language record what changed, files, significant decisions, tests/actual results, unresolved issues, security impact, manual checks, reviewer and recommended next phase. Update tracker, risks, open issues and checkpoint together.
7. **Q34 production boundary.** AI agents never receive production credentials, connect to production or execute live operations. Human operators must obtain explicit approval from the other developer before resets, destructive operations, production migrations, real customer/payment data edits, infrastructure or credential changes, deployments, security reductions or production maintenance. Obtain owner approval as well for the business-impacting operations above. The on-call human may immediately pause checkout, roll back a deployment or rotate a leaked key in an emergency. Record and report within 24 hours. No other emergency powers are implied.
8. **Q35 launch.** The owner and both developers must explicitly approve a live payment/refund test. Owner purchases, human developer refunds. If declined, the owner accepts the unverified risks in writing. Both developers sign P10 readiness and the owner makes the final go-live decision. Routine automated policy outcomes and owner-operated in-policy refunds are separate from live testing.

| Date | Implementation change log | Approval/evidence |
|---|---|---|
| 2026-12-05 | Planning baseline created in an initially empty root. No implementation milestone has been started. | Owner brief, directory inspection and linked official documentation. Approval was pending on this date. Superseded by Q1 below. |
| 2026-12-15 | Q1–Q40 recorded. Baseline and Phase 0 approved. Two developers, manual reviews, Heroku, inclusive ₹500 threshold, updated catalogue, stock, financial and release controls. | Supplied developer answers. Recommendations, missing owner details and CA/legal approvals remain visible in B1–B8. Documentation only. |
| 2026-12-15 | Domain purchase, Resend setup and Razorpay Live are postponed until after local testing. Razorpay Test Mode stays in Phase 6. | Q40. Local Auth flows in P2, actual SMTP in P8, production smoke in P11. Requester handles Git publication. |
| 2026-12-16 | Phase 0 moved from NOT STARTED to IN PROGRESS under the developer’s start request. | Inspected root directly. Local foundation, version matrix, environment tests and manual CI workflow added. Reviewer pending. |
| 2026-12-16 | Phase 0 moved to READY FOR REVIEW. No schema, provider or deployment changes. | Windows, Node 24.24.0 and npm 11.21.3. Clean strict-peer install, audit (zero reported vulnerabilities), lint, route generation, strict types, three configuration tests and production build passed. Reviewer pending. |
| 2026-12-16 | Requester confirmed Phase 0 in the local browser and deferred remote CI and Heroku. Phase 1 moved from NOT STARTED to IN PROGRESS under explicit developer authorization. | Local database testing only. No approval inferred for hosting or peer sign-off. Git inspection skipped under Q4. |
| 2026-12-16 | Phase 1 moved to READY FOR REVIEW. | Both database paths and local HTTP tests passed. Lint, strict types, three environment tests, production build and 22-file secret scan passed. Manual reviewer pending. |
| 2026-12-16 | Phase 2 moved from NOT STARTED to IN PROGRESS on the developer’s request. | Authorized local work only. No approval implied for earlier peer reviews, new business rules or external provisioning. |
| 2026-12-16 | Phase 2 moved to READY FOR REVIEW. | Local Chrome, Auth, database and build checks recorded on the phase card. Reviewer pending. Real delivery and human custody remain separate checks. |
| 2026-12-16 | Requester authorized Phase 3 local implementation. | Synthetic content only. Earlier reviews remain pending. No external provisioning or customer publication. |
| 2026-12-16 | Phase 3 moved to READY FOR REVIEW. | Local database, browser, build and media checks passed. Hosted Storage and manual reviews remain open. |
| 2026-12-16 | Phase 4 moved to IN PROGRESS at the requester’s direction. | Local discovery checks passed. Requester will supply Lightswind prompts one component at a time. No component installation or launch authorized. |
| 2026-12-16 | Owner chose design direction A · Rose and ivory (N2, Q25). | Relayed by the requester in the development session on 16 December 2026. Channel and original wording not supplied; keep the owner's written message with the project records. Direction B and the preview switcher were removed. Final sign-off on appearance and text remains pending until owner logo, colours, photography and copy are applied. |
| 2026-12-16 | Requester authorized Phase 5 local implementation. | Synthetic tax, serviceability and catalogue fixtures only. Q24 account sync and B5 30-day cart expiry are built for review but stay unactivated until confirmed. B1/B2 gate real quotes and coverage. Owner photos follow later under N1. Earlier phase reviews remain pending. |
| 2026-12-16 | Phase 5 moved to READY FOR REVIEW. | Linux database replay and races, unit, lint, type, build, sentinel and disposable browser checks passed with synthetic rules. Developer locking review, CA/owner examples (B1/B2), Q24/B5 activation and a real-Auth manual run remain. |
| 2026-12-16 | Requester authorized Phase 6 after reporting implementation of Phases 3–5 by the other developer. | Local Test Mode code and synthetic checks only. Provider evidence and peer review pending. See [Phase 6](tests/PHASE6.md). |
| 2026-12-17 | Requester authorized starting Phase 7 and explicitly deferred Razorpay Test Mode verification. | Phase 6 remains in progress. Exercise orders locally with synthetic captures. No provider activation, policy change, fiscal issuance or real data processing approved. |
| 2026-12-17 | Requester supplied [Phase 7 inputs 1–8](#phase-7-owner-inputs). | Recorded owner delivery, prepaid-only checkout, invoice format and proposed remedies. Conflicts and external sign-offs remain open. No live tests or new integrations authorized. |
| 2026-12-17 | Requester clarified Phase 7 inputs 2, 3, 5 and 7, revising A4 and Q16–20. | Ready to Ship combines packing and cutoff. Owner delivers and handles support. Omit COD even in rehearsal. No RTO deduction until an approved fixed fee schedule is supplied. |
| 2026-12-17 | Requester confirmed second-developer review of the work presented through Phase 7. | Reviewed baseline accepted. Later changes need separate review. Owner rehearsal, CA and legal sign-off, test payment evidence and launch remain separate. |
| 2026-12-17 | Requester supplied revised commerce, claims, privacy and contact preferences. | Display only an approved public WhatsApp number. No messaging integration. Razorpay Test Mode verification follows Phase 8 implementation. No Phase 8 work or live test is authorized by this scheduling decision. |
| 2026-12-17 | Requester retained the ₹500 inclusive free-shipping threshold and clarified return terms. | The ₹999 delivery proposal and earlier RTO deductions are superseded. Apply ₹100 only to eligible voluntary returns after delivery. No charges for cancellations, non-delivery or product faults. Five-day preference window, six-month credit, maximum one size/design exchange per order. Public WhatsApp number pending. |
| 2026-12-17 | Requester authorized Phase 8. | [Local transactional mail](tests/PHASE8.md) with simulated acceptance, database leases and operator review. No real provider configuration, purchases, scheduling or sends authorized. |

### Final planning review

| Perspective | Finding addressed in this plan | Evidence still required |
|---|---|---|
| Architecture | P2 exercises Auth locally. P6 persists financial events. Test Mode verification follows P8 implementation. P7 issues fiscal documents and P8 verifies Resend delivery. | Compatible pins, Heroku build, provider setup and actual delivery evidence in their assigned phases. |
| Application security | A hidden admin page would leave direct actions/RPCs exposed. Require independent DB and server checks, supervised owner enrolment, verified AAL2, private cache and redacted logs. | Direct API/Storage, MFA, revoked-session and CSP evidence in P2/P3/P6/P10. |
| Database | A job-only expiry or application-only stock check permits incorrect last-unit sales. Locks, fresh DB time, immutable order snapshots and cross-table invariants address these races. | Concurrent sessions and rollback after mid-basket failure in P5/P10. |
| Payments | Equivalent checkout keys, atomic late reallocation, automatic duplicate refunds and dispute holds share verified transitions. | Run Q39 concurrency and reconciliation scenarios in Test Mode. |
| QA | One happy-path payment misses cross-account access, external outages and the ₹500 boundary. Verification matrix and phase gates specify negative, concurrency and manual cases. | Actual evidence per release; this document records design only. |
| Operations | Heroku credits, regional availability, email limits, independent backups and restore requirements affect launch. | Resolve B5–B8 and rehearse downtime, restore, pause and escalation. |
| Two-developer operation | Manual review, one-parcel fulfilment and guarded owner self-service keep operating responsibilities explicit. | Confirm account custody, named recovery operators, independent alerts and maintenance agreement. |

**Decisions still to verify.** Follow B1–B8 for outstanding evidence. In particular, confirm who owns provider accounts, where data may run, how daily off-site backups are funded and operated, the conflicting claims and RTO language, and CA/legal sign-off. Q24, Q25 and Q27–33 recommendations retain their stated approval conditions.

**Current checkpoint.** Phases 6, 7 and 8 are in progress. The requester reported successful Phase 2 login and second-developer review and implementation of Phases 3–5 by the other developer. Earlier gates remain as tracked, including Storage verification and synthetic tax and PIN limits. The requester confirms peer review through the earlier Phase 7 checkpoint. Verify Razorpay Test Mode after Phase 8 implementation. Review the [eight Phase 7 responses](#phase-7-owner-inputs). Complete [payment recovery checks](tests/PHASE6.md), [order workflow checks](tests/PHASE7.md) and B1–B5 decisions before sign-off. Phase 8 has [local evidence and open approvals](tests/PHASE8.md). Phases 9–12 are NOT STARTED.

**Recommended next task.** Both developers should review the guards and rehearse the human recovery process using [local test instructions](tests/auth/README.md). Record the reviewer and outstanding approvals. Review the [Phase 3 controls](tests/PHASE3.md) and [storefront proposals](tests/PHASE4.md). Continue Phase 4 with page-specific component prompts and design review.

## Lightswind component selection

**Q36–37.** Lightswind is a design reference only. During storefront and polish (P4/P9) request the developer's page-specific selection, prompt and demo/code link before implementing each component. The developer will supply the missing links at selection. Record page, exact component, source, licence, reviewed changes and approvals here as selected.

Use the requested per-component command `npx lightswind@latest add <component>` only after inspecting the current package, licence and expected changes and obtaining separate approval for each dependency, including Framer Motion, GSAP or Three.js. Never run `init`. Review copied code, transitive changes and the lockfile before merging. Require owner approval for 3D assets, Pro licences and spending. Test keyboard, touch, reduced motion and mobile performance. Prefer a still image on phones and restrained effects.

| Area | Permitted direction and limits |
|---|---|
| Home, lists and brand | Consider hero, category grid, gallery, navigation, search, skeletons, pagination and accessible controls only when selected. Use approved photography, brand text and facts. Avoid invented awards, certifications, counts, exchange/resizing promises, insurance or gold rates. |
| Product and checkout | Consider zoom, specifications, quantity stepper, cart drawer, confirmation and checkout components. Use separate product pages for fixed sizes/finishes. Omit variant selectors, COD, phone OTP and international shipping examples. |
| Additional features | Wishlist, ratings, reviews, customer imagery, feeds, promotions and extra filters remain outside current approval. Owner approval is required for any new claims or policy, plus developer approval for scope and integrations. |

**Selection progress, 16 December 2026.** The developer requested one component name at a time and supplied the Navigation Menu prompt, [registry URL](https://lightswind.com/r/navigation-menu.json), source and four dependency approvals. The [licence terms](https://lightswind.com/license) permit application customization. The registry returned 401 and the inspected Lightswind CLI 4.0.0 add command required authentication in an isolated folder. The manual source was adapted without paid access or init. The [shared header](src/features/catalogue/navigation.tsx) uses [Navigation Menu](src/components/lightswind/navigation-menu.tsx) across home, browse, detail and information pages. Shop and Help use shared trigger and panel IDs, one open flyout, Next links, keyboard focus return and outside dismissal. Empty indicator and viewport wrappers were omitted. Dependencies are framer-motion 15.0.3 for reduced-motion-aware panels, lucide-react 1.93.0 for chevrons, clsx 2.1.1 and tailwind-merge 3.7.3 for the [class helper](src/lib/utils.ts). npm audit reported zero vulnerabilities. Keyboard, 320 px touch, reduced motion and dismissal checks passed.

**Expandable Search Bar.** The developer supplied the source and [registry URL](https://lightswind.com/r/expandable-search-bar.json). The CLI required an authenticated registry, so the [adapted component](src/components/lightswind/expandable-search-bar.tsx) uses the supplied source and reuses the four Navigation Menu dependencies. It sits in the shared storefront header and submits to the existing catalogue search. The 320 px Chrome check covered touch submission, clear and refocus, Ctrl+K, Escape and reduced motion.

**Breadcrumb.** The developer supplied the source and [registry URL](https://lightswind.com/r/breadcrumb.json). The isolated CLI required registry authentication. The [adapted component](src/components/lightswind/breadcrumb.tsx) reuses the existing icon and class utilities. The category, collection and product routes show Home and All jewellery links followed by the current page. Product trails follow the catalogue hierarchy because a product can belong to several groups. The current page uses aria-current, and separators are hidden from assistive technology. The guest browser test checked all three route types at 320 pixels and followed Home from a collection using Enter.

**Lens.** The developer supplied the source and [registry URL](https://lightswind.com/r/lens.json). The isolated CLI required registry sign-in. The [adapted Lens](src/components/lightswind/lens.tsx) uses the existing Motion, icon and class utilities. Product pages use a 2.5× loupe with mouse tracking, an explicit Zoom control, touch positioning, keyboard movement and reduced-motion support. The magnified copy is inert and hidden from assistive technology. Wheel zoom is disabled on product pages so shoppers can scroll over the photo.

**Pagination.** The developer supplied the source and [registry URL](https://lightswind.com/r/pagination.json). The isolated CLI required registry sign-in. The [adapted Pagination](src/components/lightswind/pagination.tsx) uses the existing icons and class helper. The catalogue shows numbered links and gaps for longer result sets. Next links preserve the route, filters, search and sort. Results continue to use the existing database page size and limit. When results shrink, the controls provide a link back to the last available page.

**Skeleton.** The developer supplied the source and [registry URL](https://lightswind.com/r/skeleton.json). The isolated CLI required registry sign-in. The [adapted Skeleton](src/components/lightswind/skeleton.tsx) uses the existing class helper and CSS animations. Search and page changes show a shared result-grid placeholder while navigation is pending. CSS honors reduced-motion preferences and hides decorative placeholders from assistive technology. The storefront header stays interactive, and direct requests retain their existing HTTP responses. Tailwind now scans all of src so it generates styles from shared components and catalogue features. Chrome checked the search skeleton at 320 pixels with reduced motion and confirmed hidden categories still return 404.

**Checkbox.** The developer supplied the source and [registry URL](https://lightswind.com/r/checkbox.json). The inspected CLI required sign-in. The [adapted Checkbox](src/components/lightswind/checkbox.tsx) reuses the installed icon and class utilities. The storefront uses it for In stock only. The native control owns the checked state, keyboard behavior and form submission. CSS supplies the focus outline, check mark and reduced-motion behavior.

**Range Slider.** The developer supplied the source and [registry URL](https://lightswind.com/r/range-slider.json). The isolated CLI required registry sign-in. The [adapted slider](src/components/lightswind/range-slider.tsx) uses the existing Motion and class utilities. The [catalogue price filter](src/features/catalogue/price-filter.tsx) keeps exact rupee inputs and uses integer paise internally. A parallel public catalogue read supplies the highest listed price so the slider remains stable across searches and pages. An empty catalogue still offers the exact inputs. Chrome checked dragging, touch, keyboard input and exact paise synchronization. Performance of the added read at hosted catalogue scale remains unmeasured.

**Accordion.** The developer supplied the source and [registry URL](https://lightswind.com/r/accordion.json). The CLI was not run because earlier registry checks required sign-in. The [adapted Accordion](src/components/lightswind/accordion.tsx) reuses the installed icons and class helper and adds no dependency. Product pages group material, size and occasion under Details, open by default, and the PIN preview note with Shipping and Cancellations links under Delivery and cancellation. Each trigger is a button inside a level-two heading with aria-expanded and aria-controls, and each panel is a labelled region. Closed panels are inert, so their links are skipped by Tab and hidden from assistive technology. Arrow, Home and End keys move between triggers. Height uses a CSS grid-row transition that reduced motion disables, avoiding layout measurement. Care, warranty and claim sections await approved owner copy (N1/B4). Without JavaScript only the open Details section is readable. Lint, type checking, seven unit tests, production build and the synthetic client secret scan passed. An isolated Chromium page at 320 pixels verified the accessibility tree, keyboard, touch, 48-pixel targets and reduced motion with synthetic content. A later real-page run found the global button style filling the triggers with dark rose, so the triggers now reset it like the sibling Lightswind controls. The production build was then run on Linux against a synthetic stand-in for the catalogue RPCs and public Storage. Chromium confirmed transparent triggers inheriting each direction's colour, keyboard opening and the Shipping link in both directions, Image Reveal loading a category photo through the photo route under the Content Security Policy, the Top Sticky Bar on scroll and an open Shop menu, without console errors. The Windows database and Auth harness remains unrun.

**Image Reveal.** The developer supplied the source and [registry URL](https://lightswind.com/r/image-reveal.json) and chose the home page Shop by category list with a small thumbnail per row on phones. The CLI was not run for the same registry sign-in reason. The [adapted Image Reveal](src/components/lightswind/image-reveal.tsx) reuses the installed Motion, icon and class utilities and adds no dependency. The demo's hotlinked stock photos were removed. Rows are ordinary category links. Each row borrows the same-origin photo of the first product in that category's own Featured order, so the owner steers it with existing manual positions. The [home page](src/features/catalogue/home.tsx) makes one parallel public read per visible category, at most six with the seeded categories. A failed or empty read leaves the row without a photo. On fine hover pointers a decorative photo sits 24 pixels beside the pointer, flipping left near the edge, so it never covers the label. Keyboard focus shows it beside the focused row. Phones show 56-pixel lazy thumbnails instead. Photos are hidden from assistive technology, and reduced motion removes the spring and transitions. The original colour-blend effect was dropped for contrast. Lint, type checking, seven unit tests, production build and the synthetic client scan passed. An isolated Chromium page with synthetic swatches passed 22 checks for pointer placement and edge flip, keyboard order and focus placement, the accessibility tree, phone thumbnails and tap navigation, 80-pixel rows, overflow and reduced motion. Owner choice of category photos and the added reads at hosted scale remain to be reviewed. The full storefront harness was not run on Linux.

**Top Sticky Bar.** The developer supplied the source and [registry URL](https://lightswind.com/r/top-sticky-bar.json). The CLI was not run for the same registry sign-in reason. The [adapted bar](src/components/lightswind/top-sticky-bar.tsx) reuses the installed Motion and class utilities and adds no dependency. The [shared storefront frame](src/features/catalogue/store.tsx) keeps the in-flow preview notice and shows the same notice as a fixed 32-pixel bar once the page scrolls past 160 pixels, so the sample-content warning stays visible. The original kept a hidden bar mounted at zero opacity over the header, so a hidden bar is now unmounted. The copy is aria-hidden and inert, so the notice is announced once. A site-wide 3 rem scroll padding in [global styles](src/app/globals.css) keeps keyboard focus and anchor targets clear of the bar. Reduced motion removes the slide. Any later announcement text, such as the A3 delivery threshold, needs approved wording under B2/B4. Lint, type checking, seven unit tests, production build and the synthetic client scan passed. An isolated Chromium page passed 24 checks at desktop and 320-pixel touch sizes, with and without reduced motion: no bar at the top, threshold, 32-pixel height, single announcement, Shift+Tab focus clear of the bar, unmounting on return, header clicks and overflow. The full storefront harness was not run on Linux.

### Component shortlist for later review

These names preserve the usable candidates from the original notes. The developer supplies the exact links when selecting a component. Verify availability and licence for the selected version. A listing here carries no installation or purchase approval.

| Page or interaction | Candidates to evaluate |
|---|---|
| Hero and collections | 3D Model Viewer, Satin Flow, Fluid Chrome, Animated Prism, Sparkle Particles, 3D Glass Coin Carousel, Hero Parallax. Select at most one heavy effect per page and use only appropriate approved product assets. |
| Galleries | 3D Image Ring, 3D Showcase Carousel, Halo Gallery, Focus Cards, 3D Image Pageflip, Cool Slide Gallery, 3D Image Carousel, 3D Image Slider, Seasonal Hover Cards and Parallax Scroll. Use approved collection content. |
| Product details | Lens, Magnifying Zoom, 3D Perspective Card, Tabs, Accordion, quantity Stepper and Hover Card. Limit care, warranty and tax content to approved facts. |
| Browse and filter | Navigation Menu, Expandable Search Bar, Range Slider, Checkbox, Image Reveal, Skeleton, Pagination and Breadcrumb for approved fields. |
| Purchase flow | Add To Cart Button, Animated Cart Button, Drawer, Toast, Dialog, product detail, cart slide-out, checkout and category grid blocks. Preserve server checks and accessible status messages. |
| Brand and typography | Top Sticky Bar, Sliding Logo Marquee, Scroll Timeline, Sticky Scroll Layout, Bento Grid, Shiny Text, Looping Words, Flip Words, Scroll Reveal, Shine Button, Glass Metal Button and Sparkle Cursor. Use only relevant, approved content and accessible fallbacks. |
