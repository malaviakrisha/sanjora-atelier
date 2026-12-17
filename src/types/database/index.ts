// Generated from PostgreSQL by tests/db/run.mjs. Private rows only.
// int8 is decimal text at the driver boundary. Validate JSON before use.
export interface PrivateRows {
  addresses: {
    id: string;
    user_id: string;
    recipient: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    state_code: string;
    pin: string;
    country: string;
    created_at: Date;
  };
  admin_audit: {
    id: string;
    actor_id: string | null;
    actor_kind: string;
    operation: string;
    target_type: string;
    target_ref: string;
    request_id: string;
    change_summary: unknown;
    created_at: Date;
  };
  admin_members: {
    user_id: string;
    singleton: boolean;
    created_at: Date;
  };
  cart_items: {
    user_id: string;
    product_id: string;
    quantity: number;
    updated_at: Date;
  };
  cart_merges: {
    user_id: string;
    merge_key: string;
    input_hash: string;
    created_at: Date;
  };
  categories: {
    id: string;
    kind: string;
    slug: string;
    name: string;
    position: number;
    published: boolean;
    created_at: Date;
  };
  checkout_intents: {
    user_id: string;
    intent_key: string;
    order_id: string;
    input_hash: string;
    created_at: Date;
  };
  document_counters: {
    financial_year: number;
    kind: string;
    last_number: number;
  };
  email_outbox: {
    id: string;
    order_id: string | null;
    event_key: string;
    template: string;
    recipient: string | null;
    message_data: unknown | null;
    redacted_at: Date | null;
    state: string;
    attempts: number;
    due_at: Date;
    lease_until: Date | null;
    lease_token: string | null;
    provider_message_id: string | null;
    created_at: Date;
    request_body: string | null;
    first_send_at: Date | null;
    accepted_at: Date | null;
    issue: string | null;
    daily_used: number | null;
    monthly_used: number | null;
    observed_at: Date | null;
  };
  gateway_checks: {
    order_id: string;
    due_at: Date;
    attempts: number;
  };
  inventory: {
    product_id: string;
    on_hand: number;
    updated_at: Date;
  };
  inventory_movements: {
    id: string;
    product_id: string;
    order_id: string | null;
    event_key: string;
    kind: string;
    delta: number;
    balance_after: number;
    created_at: Date;
  };
  job_progress: {
    job_name: string;
    cursor_value: unknown | null;
    last_success_at: Date | null;
    lease_until: Date | null;
    lease_token: string | null;
    last_count: number;
  };
  order_history: {
    id: string;
    order_id: string;
    event_key: string;
    kind: string;
    from_state: string | null;
    to_state: string;
    actor_id: string | null;
    reason_code: string | null;
    created_at: Date;
  };
  order_items: {
    order_id: string;
    product_id: string;
    name_snapshot: string;
    spec_snapshot: unknown;
    hsn_snapshot: string;
    unit_paise: string;
    quantity: number;
    tax_snapshot: unknown;
    restocked_qty: number;
  };
  orders: {
    id: string;
    user_id: string | null;
    input_hash: string;
    receipt: string;
    provider_order_id: string | null;
    gateway_state: string;
    state: string;
    currency: string;
    merchandise_paise: string;
    shipping_paise: string;
    included_tax_paise: string;
    rounding_paise: string;
    total_paise: string;
    contact_email: string | null;
    billing_snapshot: unknown;
    shipping_snapshot: unknown;
    policy_version: string;
    serviceability_revision: string;
    pricing_snapshot: unknown;
    accepted_payment_id: string | null;
    created_at: Date;
    updated_at: Date;
  };
  payment_disputes: {
    id: string;
    payment_id: string;
    provider_dispute_id: string;
    stage: string;
    status: string;
    respond_by: Date | null;
    hold: boolean;
    evidence_refs: unknown;
    created_at: Date;
    updated_at: Date;
  };
  payments: {
    id: string;
    order_id: string;
    provider_payment_id: string;
    amount_paise: string;
    currency: string;
    state: string;
    created_at: Date;
    verified_at: Date | null;
  };
  privacy_requests: {
    id: string;
    user_id: string | null;
    order_id: string | null;
    kind: string;
    state: string;
    reason_code: string | null;
    due_at: Date | null;
    created_at: Date;
    resolved_at: Date | null;
  };
  product_groups: {
    product_id: string;
    category_id: string;
    featured_position: number | null;
    created_at: Date;
  };
  product_images: {
    id: string;
    product_id: string;
    object_path: string;
    alt: string;
    position: number;
    created_at: Date;
  };
  products: {
    id: string;
    slug: string;
    name: string;
    description: string;
    material: string;
    size_spec: string | null;
    occasion_tags: string[];
    claim_text: string | null;
    hsn: string | null;
    price_paise: string;
    published: boolean;
    created_at: Date;
    updated_at: Date;
  };
  profiles: {
    user_id: string;
    full_name: string;
    phone: string | null;
    last_active_at: Date;
    warning_sent_at: Date | null;
    created_at: Date;
  };
  rate_buckets: {
    scope: string;
    subject_hash: string;
    window_start: Date;
    hits: number;
    expires_at: Date;
  };
  reconciliation_cases: {
    id: string;
    case_key: string;
    kind: string;
    order_id: string | null;
    provider_ref: string | null;
    observed_facts: unknown;
    state: string;
    created_at: Date;
    updated_at: Date;
    resolution_code: string | null;
    next_action_at: Date | null;
  };
  refunds: {
    id: string;
    payment_id: string;
    request_key: string;
    business_key: string;
    provider_refund_id: string | null;
    amount_paise: string;
    reason_code: string;
    origin: string;
    bank_reference: string | null;
    state: string;
    created_at: Date;
    updated_at: Date;
    next_attempt_at: Date | null;
  };
  reservations: {
    id: string;
    order_id: string;
    attempt: number;
    kind: string;
    held_at: Date;
    expires_at: Date;
    state: string;
    changed_at: Date;
  };
  service_areas: {
    revision: string;
    pin_prefixes: string[];
    active: boolean;
    created_at: Date;
  };
  shipments: {
    order_id: string;
    state: string;
    carrier: string | null;
    tracking_ref: string | null;
    tracking_url: string | null;
    awb_at: Date | null;
    handoff_at: Date | null;
    proof_path: string | null;
    inspection_at: Date | null;
    dispatched_at: Date | null;
    delivered_at: Date | null;
    updated_at: Date;
  };
  store_controls: {
    singleton: boolean;
    paused: boolean;
    reason_code: string | null;
    updated_at: Date;
  };
  tax_documents: {
    id: string;
    order_id: string;
    kind: string;
    number: string;
    event_key: string;
    invoice_id: string | null;
    issued_at: Date;
    snapshot: unknown;
    pdf_path: string | null;
  };
  tax_policies: {
    version: string;
    seller_state: string;
    rates: unknown;
    active: boolean;
    created_at: Date;
  };
  tracking_rules: {
    carrier: string;
    prefix: string;
  };
  webhook_events: {
    event_id: string;
    kind: string;
    entity_ref: string | null;
    provider_order_ref: string | null;
    facts: unknown;
    body_digest: string;
    state: string;
    attempts: number;
    due_at: Date;
    lease_until: Date | null;
    lease_token: string | null;
    created_at: Date;
  };
}
