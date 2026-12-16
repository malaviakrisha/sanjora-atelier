create table app_private.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  input_hash text not null check (input_hash = btrim(input_hash) and length(input_hash) between 1 and 512),
  receipt text not null check (receipt = btrim(receipt) and length(receipt) between 1 and 512),
  provider_order_id text check (provider_order_id = btrim(provider_order_id) and length(provider_order_id) between 1 and 512),
  gateway_state text not null default 'new' check (gateway_state = btrim(gateway_state) and length(gateway_state) between 1 and 512),
  state text not null default 'awaiting_payment' check (state = btrim(state) and length(state) between 1 and 512),
  currency char(3) not null default 'INR',
  merchandise_paise bigint not null,
  shipping_paise bigint not null,
  included_tax_paise bigint not null,
  rounding_paise bigint not null,
  total_paise bigint not null,
  contact_email text check (contact_email = btrim(contact_email) and length(contact_email) between 1 and 512),
  billing_snapshot jsonb not null check (jsonb_typeof(billing_snapshot) = 'object'),
  shipping_snapshot jsonb not null check (jsonb_typeof(shipping_snapshot) = 'object'),
  policy_version text not null check (policy_version = btrim(policy_version) and length(policy_version) between 1 and 512),
  serviceability_revision text not null check (serviceability_revision = btrim(serviceability_revision) and length(serviceability_revision) between 1 and 512),
  pricing_snapshot jsonb not null check (jsonb_typeof(pricing_snapshot) = 'object'),
  accepted_payment_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (receipt),
  unique (provider_order_id),
  unique (id, user_id, input_hash),
  check (length(receipt) <= 40),
  check (gateway_state in ('new', 'creating', 'unknown', 'linked')),
  check (state in ('awaiting_payment', 'confirmed', 'expired', 'cancelled', 'payment_review')),
  check ((provider_order_id is not null) = (gateway_state = 'linked')),
  check (state <> 'confirmed' or accepted_payment_id is not null),
  check (currency = 'INR' and merchandise_paise > 0 and total_paise between 1 and 9007199254740991),
  check (shipping_paise = case when merchandise_paise < 50000 then 5000 else 0 end),
  check (included_tax_paise between 0 and merchandise_paise::numeric + shipping_paise),
  check (rounding_paise between -49 and 50 and total_paise % 100 = 0),
  check (total_paise = merchandise_paise::numeric + shipping_paise + rounding_paise),
  check (contact_email ~ '^[^@ ]+@[^@ ]+$'),
  check (app_private.valid_address(billing_snapshot) and app_private.valid_address(shipping_snapshot))
);
alter table app_private.orders enable row level security;
create index on app_private.orders (user_id, input_hash, state);
create index on app_private.orders (user_id, created_at);
create index on app_private.orders (gateway_state, updated_at);
create index on app_private.orders (accepted_payment_id);

create table app_private.order_items (
  order_id uuid not null references app_private.orders(id) on delete restrict,
  product_id uuid not null references app_private.products(id) on delete restrict,
  name_snapshot text not null check (name_snapshot = btrim(name_snapshot) and length(name_snapshot) between 1 and 512),
  spec_snapshot jsonb not null check (jsonb_typeof(spec_snapshot) = 'object'),
  hsn_snapshot text not null check (hsn_snapshot = btrim(hsn_snapshot) and length(hsn_snapshot) between 1 and 512),
  unit_paise bigint not null,
  quantity int not null,
  tax_snapshot jsonb not null check (jsonb_typeof(tax_snapshot) = 'object'),
  restocked_qty int not null default 0,
  primary key (order_id, product_id),
  check (unit_paise > 0 and quantity > 0 and restocked_qty between 0 and quantity)
);
alter table app_private.order_items enable row level security;
create index on app_private.order_items (product_id, order_id);

create table app_private.reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app_private.orders(id) on delete restrict,
  attempt int not null,
  kind text not null check (kind = btrim(kind) and length(kind) between 1 and 512),
  held_at timestamptz not null,
  expires_at timestamptz not null,
  state text not null default 'held' check (state = btrim(state) and length(state) between 1 and 512),
  changed_at timestamptz not null default now(),
  unique (order_id, attempt),
  check ((kind = 'checkout' and attempt = 1) or (kind = 'late' and attempt > 1 and state = 'consumed')),
  check (state in ('held', 'consumed', 'expired', 'released')),
  check (expires_at = held_at + interval '15 minutes')
);
alter table app_private.reservations enable row level security;
create index on app_private.reservations (expires_at, order_id) where state = 'held';

create table app_private.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app_private.orders(id) on delete restrict,
  provider_payment_id text not null check (provider_payment_id = btrim(provider_payment_id) and length(provider_payment_id) between 1 and 512),
  amount_paise bigint not null,
  currency char(3) not null,
  state text not null check (state = btrim(state) and length(state) between 1 and 512),
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  unique (provider_payment_id),
  unique (order_id, id),
  check (amount_paise > 0 and currency = 'INR'),
  check (state in ('created', 'authorized', 'captured', 'failed'))
);
alter table app_private.payments enable row level security;
create index on app_private.payments (order_id, state);
create index on app_private.payments (created_at) where verified_at is null;

create table app_private.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references app_private.payments(id) on delete restrict,
  request_key uuid not null,
  business_key text not null check (business_key = btrim(business_key) and length(business_key) between 1 and 512),
  provider_refund_id text check (provider_refund_id = btrim(provider_refund_id) and length(provider_refund_id) between 1 and 512),
  amount_paise bigint not null,
  reason_code text not null check (reason_code = btrim(reason_code) and length(reason_code) between 1 and 512),
  origin text not null check (origin = btrim(origin) and length(origin) between 1 and 512),
  bank_reference text check (bank_reference = btrim(bank_reference) and length(bank_reference) between 1 and 512),
  state text not null default 'requested' check (state = btrim(state) and length(state) between 1 and 512),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  next_attempt_at timestamptz,
  unique (request_key),
  unique (provider_refund_id),
  unique (payment_id, business_key),
  check (amount_paise > 0),
  check (state in ('requested', 'submitting', 'pending', 'unknown', 'processed', 'failed')),
  check (origin in ('automatic', 'owner', 'live_test', 'dashboard'))
);
alter table app_private.refunds enable row level security;
create index on app_private.refunds (state, next_attempt_at);

create table app_private.shipments (
  order_id uuid not null references app_private.orders(id) on delete restrict,
  state text not null default 'unshipped' check (state = btrim(state) and length(state) between 1 and 512),
  carrier text check (carrier = btrim(carrier) and length(carrier) between 1 and 512),
  tracking_ref text check (tracking_ref = btrim(tracking_ref) and length(tracking_ref) between 1 and 512),
  tracking_url text check (tracking_url = btrim(tracking_url) and length(tracking_url) between 1 and 512),
  awb_at timestamptz,
  handoff_at timestamptz,
  proof_path text check (proof_path = btrim(proof_path) and length(proof_path) between 1 and 512),
  inspection_at timestamptz,
  dispatched_at timestamptz,
  delivered_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (order_id),
  check (state in ('unshipped', 'processing', 'packed', 'awb_recorded', 'shipped', 'delivered', 'exception', 'returned', 'lost', 'cancelled')),
  check (tracking_url ~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]]*)?$'),
  check (awb_at is null or (carrier is not null and tracking_ref is not null and tracking_url is not null)),
  check (state <> 'awb_recorded' or awb_at is not null),
  check (state not in ('shipped','delivered','exception','returned','lost') or dispatched_at is not null),
  check (state <> 'delivered' or delivered_at is not null),
  check (delivered_at is null or (dispatched_at is not null and delivered_at >= dispatched_at))
);
alter table app_private.shipments enable row level security;
create index on app_private.shipments (state, updated_at);

create table app_private.order_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app_private.orders(id) on delete restrict,
  event_key text not null check (event_key = btrim(event_key) and length(event_key) between 1 and 512),
  kind text not null check (kind = btrim(kind) and length(kind) between 1 and 512),
  from_state text check (from_state = btrim(from_state) and length(from_state) between 1 and 512),
  to_state text not null check (to_state = btrim(to_state) and length(to_state) between 1 and 512),
  actor_id uuid references auth.users(id) on delete set null,
  reason_code text check (reason_code = btrim(reason_code) and length(reason_code) between 1 and 512),
  created_at timestamptz not null default now(),
  unique (order_id, event_key),
  check (kind in ('order', 'shipment', 'refund', 'payment', 'reservation', 'dispute', 'remedy', 'hold'))
);
alter table app_private.order_history enable row level security;
create index on app_private.order_history (order_id, created_at, id);
create index on app_private.order_history (actor_id);

create table app_private.webhook_events (
  event_id text not null check (event_id = btrim(event_id) and length(event_id) between 1 and 512),
  kind text not null check (kind = btrim(kind) and length(kind) between 1 and 512),
  entity_ref text check (entity_ref = btrim(entity_ref) and length(entity_ref) between 1 and 512),
  provider_order_ref text check (provider_order_ref = btrim(provider_order_ref) and length(provider_order_ref) between 1 and 512),
  facts jsonb not null check (jsonb_typeof(facts) = 'object'),
  body_digest text not null check (body_digest = btrim(body_digest) and length(body_digest) between 1 and 512),
  state text not null default 'pending' check (state = btrim(state) and length(state) between 1 and 512),
  attempts int not null default 0,
  due_at timestamptz not null default now(),
  lease_until timestamptz,
  lease_token uuid,
  created_at timestamptz not null default now(),
  primary key (event_id),
  check (state in ('pending', 'processing', 'done', 'retry', 'review')),
  check (attempts >= 0),
  check ((lease_token is null) = (lease_until is null))
);
alter table app_private.webhook_events enable row level security;
create index on app_private.webhook_events (state, due_at);
create index on app_private.webhook_events (entity_ref);

create table app_private.email_outbox (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references app_private.orders(id) on delete restrict,
  event_key text not null check (event_key = btrim(event_key) and length(event_key) between 1 and 512),
  template text not null check (template = btrim(template) and length(template) between 1 and 512),
  recipient text check (recipient = btrim(recipient) and length(recipient) between 1 and 512),
  message_data jsonb check (jsonb_typeof(message_data) = 'object'),
  redacted_at timestamptz,
  state text not null default 'pending' check (state = btrim(state) and length(state) between 1 and 512),
  attempts int not null default 0,
  due_at timestamptz not null default now(),
  lease_until timestamptz,
  lease_token uuid,
  provider_message_id text check (provider_message_id = btrim(provider_message_id) and length(provider_message_id) between 1 and 512),
  created_at timestamptz not null default now(),
  unique (event_key),
  unique (provider_message_id),
  check (state in ('pending', 'processing', 'sent', 'retry', 'review')),
  check (template in ('security', 'account', 'confirmation', 'invoice', 'shipping', 'delivery', 'cancellation', 'refund', 'review', 'payment_result', 'dispute')),
  check (order_id is not null or template in ('security','account')),
  check (attempts >= 0),
  check ((lease_token is null) = (lease_until is null)),
  check ((redacted_at is null and recipient is not null and message_data is not null) or (redacted_at is not null and recipient is null and message_data is null and state in ('sent','review')))
);
alter table app_private.email_outbox enable row level security;
create index on app_private.email_outbox (state, due_at);
create index on app_private.email_outbox (order_id);

create table app_private.admin_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_kind text not null check (actor_kind = btrim(actor_kind) and length(actor_kind) between 1 and 512),
  operation text not null check (operation = btrim(operation) and length(operation) between 1 and 512),
  target_type text not null check (target_type = btrim(target_type) and length(target_type) between 1 and 512),
  target_ref text not null check (target_ref = btrim(target_ref) and length(target_ref) between 1 and 512),
  request_id uuid not null,
  change_summary jsonb not null check (jsonb_typeof(change_summary) = 'object'),
  created_at timestamptz not null default now(),
  unique (request_id, operation, target_type, target_ref),
  check (actor_kind in ('owner', 'system', 'worker', 'operator'))
);
alter table app_private.admin_audit enable row level security;
create index on app_private.admin_audit (target_type, target_ref, created_at);
create index on app_private.admin_audit (actor_id);

create table app_private.reconciliation_cases (
  id uuid primary key default gen_random_uuid(),
  case_key text not null check (case_key = btrim(case_key) and length(case_key) between 1 and 512),
  kind text not null check (kind = btrim(kind) and length(kind) between 1 and 512),
  order_id uuid references app_private.orders(id) on delete restrict,
  provider_ref text check (provider_ref = btrim(provider_ref) and length(provider_ref) between 1 and 512),
  observed_facts jsonb not null check (jsonb_typeof(observed_facts) = 'object'),
  state text not null default 'open' check (state = btrim(state) and length(state) between 1 and 512),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolution_code text check (resolution_code = btrim(resolution_code) and length(resolution_code) between 1 and 512),
  next_action_at timestamptz,
  unique (case_key),
  check (state in ('open', 'reviewing', 'resolved'))
);
alter table app_private.reconciliation_cases enable row level security;
create index on app_private.reconciliation_cases (state, next_action_at);
create index on app_private.reconciliation_cases (order_id);

create table app_private.rate_buckets (
  scope text not null check (scope = btrim(scope) and length(scope) between 1 and 512),
  subject_hash text not null check (subject_hash = btrim(subject_hash) and length(subject_hash) between 1 and 512),
  window_start timestamptz not null,
  hits int not null default 0,
  expires_at timestamptz not null,
  primary key (scope, subject_hash, window_start),
  check (hits >= 0 and expires_at > window_start)
);
alter table app_private.rate_buckets enable row level security;
create index on app_private.rate_buckets (expires_at);

create table app_private.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  order_id uuid references app_private.orders(id) on delete restrict,
  kind text not null check (kind = btrim(kind) and length(kind) between 1 and 512),
  state text not null default 'received' check (state = btrim(state) and length(state) between 1 and 512),
  reason_code text check (reason_code = btrim(reason_code) and length(reason_code) between 1 and 512),
  due_at timestamptz,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check (kind in ('erasure', 'access', 'correction', 'hold')),
  check (state in ('received', 'verified', 'deferred', 'completed', 'declined'))
);
alter table app_private.privacy_requests enable row level security;
create index on app_private.privacy_requests (state, due_at);
create index on app_private.privacy_requests (order_id);
create index on app_private.privacy_requests (user_id);

create table app_private.job_progress (
  job_name text not null check (job_name = btrim(job_name) and length(job_name) between 1 and 512),
  cursor_value jsonb,
  last_success_at timestamptz,
  lease_until timestamptz,
  lease_token uuid,
  last_count int not null default 0,
  primary key (job_name),
  check (job_name in ('expiry', 'reconciliation', 'email', 'refunds', 'retention', 'invoices', 'backups')),
  check (last_count >= 0),
  check ((lease_token is null) = (lease_until is null))
);
alter table app_private.job_progress enable row level security;


create table app_private.cart_items (
  user_id uuid not null references app_private.profiles(user_id) on delete cascade,
  product_id uuid not null references app_private.products(id) on delete restrict,
  quantity int not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id),
  check (quantity > 0)
);
alter table app_private.cart_items enable row level security;
create index on app_private.cart_items (updated_at);
create index on app_private.cart_items (product_id);

create table app_private.cart_merges (
  user_id uuid not null references app_private.profiles(user_id) on delete cascade,
  merge_key uuid not null,
  input_hash text not null check (input_hash = btrim(input_hash) and length(input_hash) between 1 and 512),
  created_at timestamptz not null default now(),
  primary key (user_id, merge_key)
);
alter table app_private.cart_merges enable row level security;
create index on app_private.cart_merges (created_at);

create table app_private.checkout_intents (
  user_id uuid not null references app_private.profiles(user_id) on delete cascade,
  intent_key uuid not null,
  order_id uuid not null references app_private.orders(id) on delete restrict,
  input_hash text not null check (input_hash = btrim(input_hash) and length(input_hash) between 1 and 512),
  created_at timestamptz not null default now(),
  primary key (user_id, intent_key),
  foreign key (order_id, user_id, input_hash) references app_private.orders(id, user_id, input_hash) on delete restrict
);
alter table app_private.checkout_intents enable row level security;
create index on app_private.checkout_intents (order_id);

create table app_private.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references app_private.products(id) on delete restrict,
  order_id uuid references app_private.orders(id) on delete restrict,
  event_key text not null check (event_key = btrim(event_key) and length(event_key) between 1 and 512),
  kind text not null check (kind = btrim(kind) and length(kind) between 1 and 512),
  delta int not null,
  balance_after int not null,
  created_at timestamptz not null default now(),
  unique (product_id, event_key),
  check (kind in ('opening', 'adjustment', 'consumption', 'restock')),
  check (delta <> 0 and balance_after >= 0),
  check ((kind <> 'consumption' or delta < 0) and (kind not in ('opening','restock') or delta > 0))
);
alter table app_private.inventory_movements enable row level security;
create index on app_private.inventory_movements (product_id, created_at);
create index on app_private.inventory_movements (order_id);

create table app_private.document_counters (
  financial_year int not null,
  kind text not null check (kind = btrim(kind) and length(kind) between 1 and 512),
  last_number int not null default 0,
  primary key (financial_year, kind),
  check (kind in ('invoice', 'credit')),
  check (last_number >= 0)
);
alter table app_private.document_counters enable row level security;


create table app_private.tax_documents (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app_private.orders(id) on delete restrict,
  kind text not null check (kind = btrim(kind) and length(kind) between 1 and 512),
  number text not null check (number = btrim(number) and length(number) between 1 and 512),
  event_key text not null check (event_key = btrim(event_key) and length(event_key) between 1 and 512),
  invoice_id uuid references app_private.tax_documents(id) on delete restrict,
  issued_at timestamptz not null default now(),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  pdf_path text check (pdf_path = btrim(pdf_path) and length(pdf_path) between 1 and 512),
  unique (number),
  unique (event_key),
  check (length(number) <= 16),
  check ((kind = 'invoice' and invoice_id is null) or (kind = 'credit' and invoice_id is not null))
);
alter table app_private.tax_documents enable row level security;
create index on app_private.tax_documents (order_id, issued_at);
create index on app_private.tax_documents (invoice_id);

create table app_private.payment_disputes (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references app_private.payments(id) on delete restrict,
  provider_dispute_id text not null check (provider_dispute_id = btrim(provider_dispute_id) and length(provider_dispute_id) between 1 and 512),
  stage text not null check (stage = btrim(stage) and length(stage) between 1 and 512),
  status text not null check (status = btrim(status) and length(status) between 1 and 512),
  respond_by timestamptz,
  hold boolean not null default true,
  evidence_refs jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_dispute_id),
  check (stage in ('retrieval', 'chargeback', 'pre_arbitration', 'arbitration')),
  check (status in ('open', 'opened', 'under_review', 'won', 'lost', 'closed', 'accepted', 'contested'))
);
alter table app_private.payment_disputes enable row level security;
create index on app_private.payment_disputes (hold, respond_by);
create index on app_private.payment_disputes (payment_id);

create table app_private.store_controls (
  singleton boolean not null default true,
  paused boolean not null default false,
  reason_code text check (reason_code = btrim(reason_code) and length(reason_code) between 1 and 512),
  updated_at timestamptz not null default now(),
  primary key (singleton),
  check (singleton)
);
alter table app_private.store_controls enable row level security;


insert into app_private.store_controls default values;
alter table app_private.orders add constraint accepted_payment_order
  foreign key (id, accepted_payment_id) references app_private.payments(order_id, id) on delete restrict;
create unique index single_allocation on app_private.reservations(order_id)
  where state in ('held','consumed');
create unique index single_invoice on app_private.tax_documents(order_id) where kind = 'invoice';

create function app_private.set_deadline() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  new.held_at := clock_timestamp();
  new.expires_at := new.held_at + interval '15 minutes';
  return new;
end $$;
create trigger set_deadline before insert on app_private.reservations
for each row execute function app_private.set_deadline();

-- Reject edits outside the explicit mutable fields, including unapproved actor unlinking.
create function app_private.freeze_fields() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  -- TG_ARGV is null for fully immutable records. Reject all writes in that case.
  if tg_op = 'DELETE' or tg_nargs = 0 or
     (to_jsonb(old) - tg_argv) is distinct from (to_jsonb(new) - tg_argv) then
    raise check_violation using message = 'protected record: ' || tg_table_name;
  end if;
  return new;
end $$;

create trigger freeze_fields before update or delete on app_private.orders
for each row execute function app_private.freeze_fields('state', 'gateway_state', 'provider_order_id', 'accepted_payment_id', 'updated_at');
create trigger freeze_fields before update or delete on app_private.order_items
for each row execute function app_private.freeze_fields('restocked_qty');
create trigger freeze_fields before update or delete on app_private.payments
for each row execute function app_private.freeze_fields('state', 'verified_at');
create trigger freeze_fields before update or delete on app_private.reservations
for each row execute function app_private.freeze_fields('state', 'changed_at');
create trigger freeze_fields before update or delete on app_private.checkout_intents
for each row execute function app_private.freeze_fields();
create trigger freeze_fields before update or delete on app_private.payment_disputes
for each row execute function app_private.freeze_fields('stage', 'status', 'hold', 'respond_by', 'evidence_refs', 'updated_at');
create trigger freeze_fields before update or delete on app_private.refunds
for each row execute function app_private.freeze_fields('state', 'provider_refund_id', 'bank_reference', 'updated_at', 'next_attempt_at');
create trigger freeze_fields before update or delete on app_private.admin_audit
for each row execute function app_private.freeze_fields();
create trigger freeze_fields before update or delete on app_private.order_history
for each row execute function app_private.freeze_fields();
create trigger freeze_fields before update or delete on app_private.inventory_movements
for each row execute function app_private.freeze_fields();
create trigger freeze_fields before update or delete on app_private.tax_documents
for each row execute function app_private.freeze_fields('pdf_path');
create trigger freeze_fields before update or delete on app_private.webhook_events
for each row execute function app_private.freeze_fields('state', 'attempts', 'due_at', 'lease_until', 'lease_token');
create trigger freeze_fields before update or delete on app_private.email_outbox
for each row execute function app_private.freeze_fields('state', 'attempts', 'due_at', 'lease_until', 'lease_token', 'provider_message_id');

-- Prevent identity reassignment and reversal of terminal financial facts.
create function app_private.reject_change() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  raise check_violation using message = 'protected transition: ' || tg_table_name;
end $$;
create trigger address_owner before update on app_private.addresses
for each row when (old.user_id is distinct from new.user_id)
execute function app_private.reject_change();
create trigger terminal_allocation before update on app_private.reservations
for each row when (old.state <> 'held') execute function app_private.reject_change();
create trigger captured_payment before update on app_private.payments
for each row when (old.state = 'captured' and new.state <> 'captured')
execute function app_private.reject_change();
create trigger order_binding before update on app_private.orders
for each row when (
  (old.accepted_payment_id is not null and old.accepted_payment_id is distinct from new.accepted_payment_id)
  or (old.provider_order_id is not null and old.provider_order_id is distinct from new.provider_order_id)
  or (old.state = 'cancelled' and new.state <> 'cancelled')
) execute function app_private.reject_change();

create function app_private.validate_insert() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  case tg_table_name
    when 'orders' then
      if new.user_id is null or new.contact_email is null then
        raise check_violation using message = 'buyer and contact required';
      end if;
    when 'privacy_requests' then
      if new.user_id is null and new.order_id is null then
        raise check_violation using message = 'subject required';
      end if;
    when 'tax_documents' then
      if new.kind = 'credit' and not exists (
        select from app_private.tax_documents
        where id = new.invoice_id and order_id = new.order_id and kind = 'invoice'
      ) then raise check_violation using message = 'original invoice required'; end if;
  end case;
  return new;
end $$;

create trigger validate_insert before insert on app_private.orders
for each row execute function app_private.validate_insert();
create trigger validate_insert before insert on app_private.privacy_requests
for each row execute function app_private.validate_insert();
create trigger validate_insert before insert on app_private.tax_documents
for each row execute function app_private.validate_insert();

revoke all on all tables in schema app_private from public, anon, authenticated, service_role;
revoke all on all functions in schema app_private, api from public, anon, authenticated, service_role;
