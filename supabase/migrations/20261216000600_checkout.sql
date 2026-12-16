-- Phase 5: carts, own addresses, quotes and exclusive 15-minute checkout holds.
-- The migration adds no tax policy or service area. Checkout refuses to quote until
-- CA-approved tax rules (B1) and owner-approved PIN coverage (B2) are inserted.

create function app_private.valid_rates(rates jsonb) returns boolean
language sql immutable strict set search_path = pg_catalog as $$
  select jsonb_typeof(rates) = 'object' and exists(select from jsonb_each(rates))
    and not exists (
      select from jsonb_each(rates) r
      where r.key !~ '^[0-9]{4,8}$' or jsonb_typeof(r.value) <> 'number'
        or case when r.value::text ~ '^[0-9]{1,4}$' then r.value::text::int > 2800 else true end
    )
$$;

create function app_private.valid_prefixes(prefixes text[]) returns boolean
language sql immutable strict set search_path = pg_catalog as $$
  select cardinality(prefixes) between 1 and 20000
    and not exists (select from unnest(prefixes) p where p is null or p !~ '^[1-9][0-9]{0,5}$')
$$;

-- Versions are immutable so each order's recorded revision keeps its meaning.
create table app_private.tax_policies (
  version text not null check (version = btrim(version) and length(version) between 1 and 64),
  seller_state text not null check (seller_state in ('AN', 'AP', 'AR', 'AS', 'BR', 'CH', 'CG', 'DH', 'DL', 'GA', 'GJ', 'HR', 'HP', 'JK', 'JH', 'KA', 'KL', 'LA', 'LD', 'MP', 'MH', 'MN', 'ML', 'MZ', 'NL', 'OD', 'PY', 'PB', 'RJ', 'SK', 'TN', 'TS', 'TR', 'UP', 'UK', 'WB')),
  rates jsonb not null check (app_private.valid_rates(rates)),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (version)
);
alter table app_private.tax_policies enable row level security;
create unique index single_tax_policy on app_private.tax_policies (active) where active;

create table app_private.service_areas (
  revision text not null check (revision = btrim(revision) and length(revision) between 1 and 64),
  pin_prefixes text[] not null check (app_private.valid_prefixes(pin_prefixes)),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (revision)
);
alter table app_private.service_areas enable row level security;
create unique index single_service_area on app_private.service_areas (active) where active;

create trigger freeze_fields before update or delete on app_private.tax_policies
for each row execute function app_private.freeze_fields('active');
create trigger freeze_fields before update or delete on app_private.service_areas
for each row execute function app_private.freeze_fields('active');

-- Buyer routines. Every routine derives identity from the live session.
grant select (email) on auth.users to atelier_routines;
grant select on app_private.tax_policies, app_private.service_areas to atelier_routines;
grant select (paused) on app_private.store_controls to atelier_routines;
grant select, insert, update (recipient, phone, line1, line2, city, state_code, pin), delete
  on app_private.addresses to atelier_routines;
grant select, insert, update (quantity, updated_at), delete on app_private.cart_items to atelier_routines;
grant select, insert on app_private.cart_merges to atelier_routines;
grant select, insert, update (state, updated_at) on app_private.orders to atelier_routines;
grant select, insert on app_private.order_items to atelier_routines;
grant select, insert, update (state, changed_at) on app_private.reservations to atelier_routines;
grant select, insert on app_private.checkout_intents to atelier_routines;
grant insert on app_private.order_history to atelier_routines;

create policy rules_read on app_private.tax_policies for select to atelier_routines using (true);
create policy rules_read on app_private.service_areas for select to atelier_routines using (true);
create policy controls_read on app_private.store_controls for select to atelier_routines using (true);
create policy address_self on app_private.addresses to atelier_routines
  using (user_id = (select app_private.session_user_id()))
  with check (user_id = (select app_private.session_user_id()));
create policy cart_self on app_private.cart_items to atelier_routines
  using (user_id = (select app_private.session_user_id()))
  with check (user_id = (select app_private.session_user_id()));
create policy merge_self on app_private.cart_merges to atelier_routines
  using (user_id = (select app_private.session_user_id()))
  with check (user_id = (select app_private.session_user_id()));
create policy intent_self on app_private.checkout_intents to atelier_routines
  using (user_id = (select app_private.session_user_id()))
  with check (user_id = (select app_private.session_user_id()));
create policy order_self on app_private.orders to atelier_routines
  using (user_id = (select app_private.session_user_id()))
  with check (user_id = (select app_private.session_user_id()));
create policy order_lines on app_private.order_items for insert to atelier_routines
  with check (exists (select from app_private.orders o
    where o.id = order_id and o.user_id = (select app_private.session_user_id())));
create policy order_hold on app_private.reservations for insert to atelier_routines
  with check (exists (select from app_private.orders o
    where o.id = order_id and o.user_id = (select app_private.session_user_id())));
create policy order_hold_change on app_private.reservations for update to atelier_routines
  using (exists (select from app_private.orders o
    where o.id = order_id and o.user_id = (select app_private.session_user_id())))
  with check (exists (select from app_private.orders o
    where o.id = order_id and o.user_id = (select app_private.session_user_id())));
create policy order_events on app_private.order_history for insert to atelier_routines
  with check (actor_id = (select app_private.session_user_id()) and exists (select from app_private.orders o
    where o.id = order_id and o.user_id = (select app_private.session_user_id())));
-- SELECT ... FOR UPDATE/SHARE also needs an UPDATE policy. These let a buyer routine lock
-- stock and listing rows in the shared order while its WITH CHECK forbids any write.
create policy stock_lock on app_private.inventory for update to atelier_routines
  using (true) with check (false);
create policy listing_lock on app_private.products for update to atelier_routines
  using (true) with check (false);
create policy rate_commerce on app_private.rate_buckets to atelier_routines
  using (scope in ('cart', 'address', 'checkout'))
  with check (scope in ('cart', 'address', 'checkout'));

-- The worker owns cross-customer maintenance only. No API role can execute it.
grant usage on schema app_private to atelier_worker;
grant select, update (state, updated_at) on app_private.orders to atelier_worker;
grant select, update (state, changed_at) on app_private.reservations to atelier_worker;
grant insert on app_private.order_history to atelier_worker;
grant select, delete on app_private.cart_items to atelier_worker;
create policy worker_orders on app_private.orders to atelier_worker using (true) with check (true);
create policy worker_holds on app_private.reservations to atelier_worker using (true) with check (true);
create policy worker_events on app_private.order_history for insert to atelier_worker
  with check (actor_id is null);
create policy worker_carts on app_private.cart_items to atelier_worker using (true);

create function app_private.digest(value jsonb) returns text
language sql immutable strict set search_path = pg_catalog as $$
  select encode(sha256(convert_to(value::text, 'UTF8')), 'hex')
$$;

create function app_private.round_half_up(numerator numeric, denominator numeric) returns bigint
language sql immutable strict set search_path = pg_catalog as $$
  select floor(numerator / denominator + 0.5)::bigint
$$;

-- Strict transport: [{"id": uuid, "quantity": 1..10000}], 1..50 unique lines, no other keys.
create function app_private.basket(lines jsonb) returns table (product_id uuid, quantity int)
language plpgsql immutable set search_path = pg_catalog as $$
begin
  if jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) not between 1 and 50
    or exists (
      select from jsonb_array_elements(lines) l
      where jsonb_typeof(l) <> 'object'
        or exists (select from jsonb_object_keys(l) k where k not in ('id', 'quantity'))
        or jsonb_typeof(l->'id') is distinct from 'string'
        or l->>'id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        or jsonb_typeof(l->'quantity') is distinct from 'number'
        or case when (l->'quantity')::text ~ '^[1-9][0-9]{0,4}$'
          then (l->'quantity')::text::int > 10000 else true end
    )
    or (select count(distinct l->>'id') from jsonb_array_elements(lines) l) <> jsonb_array_length(lines)
  then raise invalid_parameter_value using message = 'Invalid basket'; end if;
  return query select (l->>'id')::uuid, (l->'quantity')::text::int
    from jsonb_array_elements(lines) l order by 1;
end $$;

create function app_private.canonical(lines jsonb) returns jsonb
language sql immutable set search_path = pg_catalog as $$
  select jsonb_agg(jsonb_build_array(b.product_id, b.quantity) order by b.product_id)
  from app_private.basket(lines) b
$$;

-- A listing is sellable while the storefront would show it.
create function app_private.sellable(item uuid) returns boolean
language sql stable set search_path = pg_catalog as $$
  select exists (
    select from app_private.products p
    join app_private.product_images i on i.product_id = p.id and i.position = 0
    where p.id = item and p.published and exists (
      select from app_private.product_groups m join app_private.categories c on c.id = m.category_id
      where m.product_id = p.id and c.kind = 'category' and c.published)
  )
$$;

create function app_private.cart_cards(items uuid[]) returns jsonb
language sql volatile set search_path = pg_catalog as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'slug', p.slug, 'name', p.name,
      'price', p.price_paise, 'material', p.material, 'size', p.size_spec,
      'sellable', app_private.sellable(p.id),
      'available', case when app_private.sellable(p.id)
        then greatest(0, s.on_hand - app_private.held(p.id)) else 0 end)
    order by p.id), '[]'::jsonb)
  from app_private.products p join app_private.inventory s on s.product_id = p.id
  where p.id = any(items)
$$;

create function app_private.address_snapshot(a app_private.addresses) returns jsonb
language sql immutable set search_path = pg_catalog as $$
  select jsonb_strip_nulls(jsonb_build_object('recipient', a.recipient, 'phone', a.phone,
    'line1', a.line1, 'line2', a.line2, 'city', a.city, 'state_code', a.state_code,
    'pin', a.pin, 'country', a.country))
$$;

-- One pricing routine serves quotes and reservations. Amounts are integer paise.
-- Synthetic until B1: reverse-calculated tax per line, rounded half up to a paisa,
-- CGST takes the lower half of an odd paisa, and delivery uses the highest line rate.
-- The final payable total is rounded once to the nearest rupee with 50 paise rounding up.
create function app_private.price_basket(buyer uuid, lines jsonb, shipping_id uuid, billing_id uuid)
returns jsonb language plpgsql volatile set search_path = pg_catalog as $$
declare
  policy app_private.tax_policies; area app_private.service_areas;
  ship app_private.addresses; bill app_private.addresses;
  issues jsonb := '[]'; priced jsonb := '[]'; line record; rate int; top_rate int := 0;
  gross numeric; tax bigint; merchandise numeric := 0; tax_total bigint := 0;
  shipping bigint; delivery_tax bigint := 0; payable numeric; rounding bigint;
  intra boolean; quote jsonb;
begin
  select * into policy from app_private.tax_policies where active;
  if not found then issues := issues || '[{"code":"pricing_unavailable"}]'; end if;
  select * into area from app_private.service_areas where active;
  if shipping_id is not null then
    select * into ship from app_private.addresses where id = shipping_id and user_id = buyer;
    if not found then issues := issues || '[{"code":"address_required"}]';
    elsif area.revision is null or not exists (
      select from unnest(area.pin_prefixes) p where starts_with(ship.pin, p)) then
      issues := issues || '[{"code":"unserviceable"}]';
    end if;
  else issues := issues || '[{"code":"address_required"}]';
  end if;
  if billing_id is not null then
    select * into bill from app_private.addresses where id = billing_id and user_id = buyer;
    if not found then issues := issues || '[{"code":"billing_required"}]'; end if;
  else bill := ship;
  end if;
  intra := ship.state_code = policy.seller_state;

  for line in
    select b.product_id, b.quantity, p.name, p.slug, p.material, p.size_spec, p.hsn, p.price_paise,
      p.id is not null and app_private.sellable(p.id) as sellable,
      greatest(0, coalesce(s.on_hand, 0) - app_private.held(b.product_id)) as available
    from app_private.basket(lines) b
    left join app_private.products p on p.id = b.product_id
    left join app_private.inventory s on s.product_id = b.product_id
    order by b.product_id
  loop
    if not line.sellable then
      issues := issues || jsonb_build_array(jsonb_build_object('code', 'unavailable', 'id', line.product_id));
      continue;
    elsif line.available < line.quantity then
      issues := issues || jsonb_build_array(jsonb_build_object('code', 'short', 'id', line.product_id,
        'available', line.available));
    end if;
    rate := null;
    if policy.version is not null and line.hsn is not null then
      select r.value::text::int into rate from jsonb_each(policy.rates) r
      where starts_with(line.hsn, r.key) order by length(r.key) desc limit 1;
    end if;
    if policy.version is not null and rate is null then
      issues := issues || jsonb_build_array(jsonb_build_object('code', 'tax_unavailable', 'id', line.product_id));
    end if;
    gross := line.price_paise::numeric * line.quantity;
    tax := case when rate is null then 0 else app_private.round_half_up(gross * rate, 10000 + rate) end;
    top_rate := greatest(top_rate, coalesce(rate, 0));
    merchandise := merchandise + gross;
    tax_total := tax_total + tax;
    priced := priced || jsonb_build_array(jsonb_build_object('id', line.product_id, 'slug', line.slug,
      'name', line.name, 'material', line.material, 'size', line.size_spec, 'hsn', line.hsn,
      'unit', line.price_paise, 'quantity', line.quantity, 'gross', gross, 'rate', rate,
      'taxable', gross - tax, 'tax', tax,
      'cgst', case when intra then tax / 2 else 0 end,
      'sgst', case when intra then tax - tax / 2 else 0 end,
      'igst', case when intra is false then tax else 0 end));
  end loop;

  if merchandise > 9007199254740000 then
    raise invalid_parameter_value using message = 'Basket too large';
  end if;
  shipping := case when merchandise < 50000 then 5000 else 0 end;
  if shipping > 0 and top_rate > 0 then
    delivery_tax := app_private.round_half_up(shipping::numeric * top_rate, 10000 + top_rate);
  end if;
  payable := merchandise + shipping;
  rounding := case when payable % 100 >= 50 then 100 - payable % 100 else -(payable % 100) end;
  quote := jsonb_build_object(
    'lines', priced, 'merchandise', merchandise, 'shipping', shipping,
    'delivery', jsonb_build_object('gross', shipping, 'rate', top_rate, 'tax', delivery_tax,
      'cgst', case when intra then delivery_tax / 2 else 0 end,
      'sgst', case when intra then delivery_tax - delivery_tax / 2 else 0 end,
      'igst', case when intra is false then delivery_tax else 0 end),
    'tax', tax_total + delivery_tax, 'rounding', rounding, 'total', payable + rounding,
    'inclusive', true, 'supply', case when intra then 'intra' when intra is false then 'inter' end,
    'policy', policy.version, 'sellerState', policy.seller_state, 'serviceRevision', area.revision,
    'shippingAddress', case when ship.id is not null then app_private.address_snapshot(ship) end,
    'billingAddress', case when bill.id is not null then app_private.address_snapshot(bill) end,
    'shippingId', ship.id, 'billingId', case when billing_id is null then null else bill.id end);
  -- The token binds prices, tax, addresses, billing choice and rule revisions, never stock counts.
  return quote || jsonb_build_object('token', app_private.digest(quote), 'issues', issues);
end $$;

create function app_private.limit_buyer(bucket text, buyer uuid, ceiling int) returns boolean
language sql volatile set search_path = pg_catalog as $$
  select coalesce(app_private.take_slot(bucket,
    encode(sha256(convert_to(buyer::text, 'UTF8')), 'hex'), ceiling), false)
$$;

create function app_private.cart_state(buyer uuid) returns jsonb
language sql volatile set search_path = pg_catalog as $$
  select jsonb_build_object('lines', coalesce((
    select jsonb_agg(card || jsonb_build_object('quantity', c.quantity) order by c.product_id)
    from app_private.cart_items c
    join lateral jsonb_array_elements(app_private.cart_cards(array[c.product_id])) card on true
    where c.user_id = buyer), '[]'::jsonb))
$$;

create function api.cart_lookup(items uuid[]) returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if items is null or cardinality(items) > 50 then raise invalid_parameter_value; end if;
  return app_private.cart_cards(items);
end $$;

create function api.my_cart() returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
declare buyer uuid := app_private.session_user_id();
begin
  if buyer is null then raise insufficient_privilege; end if;
  return app_private.cart_state(buyer) || jsonb_build_object('status', 'ok');
end $$;

-- Adds are checked against current availability. Lowering a short line is always allowed.
create function api.update_cart(item uuid, units int) returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
declare buyer uuid := app_private.session_user_id(); current_units int; free int;
begin
  if buyer is null then raise insufficient_privilege; end if;
  if item is null or units is null or units not between 0 and 10000 then raise invalid_parameter_value; end if;
  if not app_private.limit_buyer('cart', buyer, 120) then return jsonb_build_object('status', 'limited'); end if;
  perform from app_private.profiles where user_id = buyer for update;
  if not found then return jsonb_build_object('status', 'profile_required'); end if;
  select quantity into current_units from app_private.cart_items where user_id = buyer and product_id = item;
  if units = 0 then
    delete from app_private.cart_items where user_id = buyer and product_id = item;
  else
    if units > coalesce(current_units, 0) then
      if not app_private.sellable(item) then
        return app_private.cart_state(buyer) || jsonb_build_object('status', 'unavailable');
      end if;
      select greatest(0, on_hand - app_private.held(item)) into free
        from app_private.inventory where product_id = item;
      if free < units then
        return app_private.cart_state(buyer) || jsonb_build_object('status', 'short', 'available', free);
      end if;
      if current_units is null and (select count(*) from app_private.cart_items where user_id = buyer) >= 50 then
        return app_private.cart_state(buyer) || jsonb_build_object('status', 'full');
      end if;
    end if;
    insert into app_private.cart_items(user_id, product_id, quantity) values (buyer, item, units)
      on conflict (user_id, product_id) do update set quantity = excluded.quantity, updated_at = now();
  end if;
  update app_private.profiles set last_active_at = now() where user_id = buyer;
  return app_private.cart_state(buyer) || jsonb_build_object('status', 'saved');
end $$;

-- One merge per guest payload. The key is retained by the browser until a durable result.
-- Identical lines are summed with checked arithmetic. Unknown listings are reported, not stored.
create function api.merge_cart(merge_key uuid, lines jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
declare buyer uuid := app_private.session_user_id(); payload text; previous text; unknown jsonb;
begin
  if buyer is null then raise insufficient_privilege; end if;
  if merge_key is null then raise invalid_parameter_value; end if;
  payload := app_private.digest(app_private.canonical(lines));
  if not app_private.limit_buyer('cart', buyer, 120) then return jsonb_build_object('status', 'limited'); end if;
  perform from app_private.profiles where user_id = buyer for update;
  if not found then return jsonb_build_object('status', 'profile_required'); end if;
  select input_hash into previous from app_private.cart_merges where user_id = buyer and cart_merges.merge_key = merge_cart.merge_key;
  if found then
    return app_private.cart_state(buyer) || jsonb_build_object('status',
      case when previous = payload then 'replayed' else 'conflict' end);
  end if;
  select coalesce(jsonb_agg(b.product_id), '[]') into unknown from app_private.basket(lines) b
    where not exists (select from app_private.products p where p.id = b.product_id);
  if exists (
    select from app_private.basket(lines) b join app_private.cart_items c
      on c.user_id = buyer and c.product_id = b.product_id
    where c.quantity::bigint + b.quantity > 10000
  ) or (select count(*) from (
      select product_id from app_private.cart_items where user_id = buyer
      union select b.product_id from app_private.basket(lines) b
        where exists (select from app_private.products p where p.id = b.product_id)) n) > 50
  then return app_private.cart_state(buyer) || jsonb_build_object('status', 'too_large'); end if;
  insert into app_private.cart_items(user_id, product_id, quantity)
    select buyer, b.product_id, b.quantity from app_private.basket(lines) b
    where exists (select from app_private.products p where p.id = b.product_id)
    on conflict (user_id, product_id) do update
      set quantity = app_private.cart_items.quantity + excluded.quantity, updated_at = now();
  insert into app_private.cart_merges(user_id, merge_key, input_hash) values (buyer, merge_key, payload);
  update app_private.profiles set last_active_at = now() where user_id = buyer;
  return app_private.cart_state(buyer) || jsonb_build_object('status', 'merged', 'unknown', unknown);
end $$;

create function api.my_addresses() returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
declare buyer uuid := app_private.session_user_id();
begin
  if buyer is null then raise insufficient_privilege; end if;
  return coalesce((select jsonb_agg(app_private.address_snapshot(a) || jsonb_build_object('id', a.id)
    order by a.created_at, a.id) from app_private.addresses a where a.user_id = buyer), '[]');
end $$;

-- Allowlisted domestic fields only. Returns the address ID, or null when rejected.
create function api.save_address(address_id uuid, fields jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog as $$
declare buyer uuid := app_private.session_user_id(); a app_private.addresses; saved uuid;
begin
  if buyer is null then raise insufficient_privilege; end if;
  if jsonb_typeof(fields) is distinct from 'object' or exists (
      select from jsonb_each(fields) f
      where f.key not in ('recipient', 'phone', 'line1', 'line2', 'city', 'state_code', 'pin')
        or jsonb_typeof(f.value) <> 'string' or f.value #>> '{}' ~ '[[:cntrl:]]'
        or length(f.value #>> '{}') > case f.key when 'line1' then 200 when 'line2' then 200 else 100 end)
  then return null; end if;
  a := jsonb_populate_record(null::app_private.addresses, fields);
  a.recipient := nullif(btrim(a.recipient), ''); a.line1 := nullif(btrim(a.line1), '');
  a.line2 := nullif(btrim(a.line2), ''); a.city := nullif(btrim(a.city), '');
  a.phone := btrim(a.phone); a.pin := btrim(a.pin); a.state_code := btrim(a.state_code);
  if a.recipient is null or a.line1 is null or a.city is null
    or a.phone !~ '^[+][1-9][0-9]{7,14}$' or a.pin !~ '^[1-9][0-9]{5}$'
    or a.state_code !~ '^[A-Z]{2}$' then return null; end if;
  if not app_private.limit_buyer('address', buyer, 30) then return null; end if;
  if address_id is null then
    if (select count(*) from app_private.addresses where user_id = buyer) >= 20
      or not exists (select from app_private.profiles where user_id = buyer) then return null; end if;
    insert into app_private.addresses(user_id, recipient, phone, line1, line2, city, state_code, pin)
      values (buyer, a.recipient, a.phone, a.line1, a.line2, a.city, a.state_code, a.pin)
      returning id into saved;
  else
    -- Row lock serializes with a reservation reading this address for its snapshot.
    update app_private.addresses set recipient = a.recipient, phone = a.phone, line1 = a.line1,
      line2 = a.line2, city = a.city, state_code = a.state_code, pin = a.pin
      where id = address_id and user_id = buyer returning id into saved;
  end if;
  return saved;
exception when check_violation then return null;
end $$;

create function api.delete_address(address_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
declare buyer uuid := app_private.session_user_id();
begin
  if buyer is null then raise insufficient_privilege; end if;
  if not app_private.limit_buyer('address', buyer, 30) then return false; end if;
  -- Orders keep their own snapshot. Deleting an address never alters history.
  delete from app_private.addresses where id = address_id and user_id = buyer;
  return found;
end $$;

create function api.quote_checkout(lines jsonb, shipping_id uuid, billing_id uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
declare buyer uuid := app_private.session_user_id();
begin
  if buyer is null then raise insufficient_privilege; end if;
  if not app_private.limit_buyer('checkout', buyer, 60) then return jsonb_build_object('status', 'limited'); end if;
  return app_private.price_basket(buyer, lines, shipping_id, billing_id) || jsonb_build_object('status', 'quoted');
end $$;

-- The one transition for ending a checkout hold. Runs with its caller's privileges:
-- a buyer routine for its own order, or the worker sweep. Locks the order, then its hold.
-- Expiry and release change only reservation and order state. on_hand never moved.
create function app_private.settle_hold(target uuid, outcome text, actor uuid) returns text
language plpgsql volatile set search_path = pg_catalog as $$
declare o app_private.orders; r app_private.reservations; next_state text;
begin
  if outcome not in ('expired', 'released') then raise invalid_parameter_value; end if;
  select * into o from app_private.orders where id = target for update;
  if not found then return null; end if;
  select * into r from app_private.reservations where order_id = target and state = 'held' for update;
  if not found or o.state <> 'awaiting_payment' then return o.state; end if;
  -- An expiry at equality is already expired. A release after the deadline records expiry.
  if r.expires_at <= clock_timestamp() then outcome := 'expired';
  elsif outcome = 'expired' then return o.state;
  elsif o.gateway_state <> 'new' then return 'payment_in_progress';
  end if;
  next_state := case outcome when 'expired' then 'expired' else 'cancelled' end;
  update app_private.reservations set state = outcome, changed_at = clock_timestamp() where id = r.id;
  update app_private.orders set state = next_state, updated_at = clock_timestamp() where id = target;
  insert into app_private.order_history(order_id, event_key, kind, from_state, to_state, actor_id, reason_code)
  values (target, 'hold:' || r.attempt || ':' || outcome, 'reservation', 'held', outcome, actor, null),
         (target, 'order:' || next_state, 'order', 'awaiting_payment', next_state, actor,
          case outcome when 'released' then 'buyer_released' else 'hold_expired' end);
  return next_state;
end $$;

create function app_private.checkout_result(target uuid, status text) returns jsonb
language sql volatile set search_path = pg_catalog as $$
  select jsonb_build_object('status', status, 'order', o.id, 'state', o.state, 'total', o.total_paise,
    'expiresAt', r.expires_at, 'hold', r.state, 'items', (select count(*) from app_private.order_items l where l.order_id = o.id))
  from app_private.orders o
  left join app_private.reservations r on r.order_id = o.id and r.kind = 'checkout'
  where o.id = target
$$;

-- READ COMMITTED. Lock order: buyer profile, (equivalent order), inventory rows by ascending
-- product ID, listing rows, then the buyer's addresses. Every stock read happens in fresh
-- statements after all locks, against clock_timestamp(). All lines are held or none.
create function api.reserve_checkout(intent uuid, lines jsonb, shipping_id uuid, billing_id uuid, quote_token text)
returns jsonb language plpgsql security definer set search_path = pg_catalog set lock_timeout = '3s' as $$
declare
  buyer uuid := app_private.session_user_id(); payload text; mapped app_private.checkout_intents;
  equivalent app_private.orders; item uuid; quote jsonb; ship app_private.addresses;
  bill app_private.addresses; email text; created uuid := gen_random_uuid();
begin
  if buyer is null then raise insufficient_privilege; end if;
  if intent is null or quote_token is null or quote_token !~ '^[0-9a-f]{64}$' then raise invalid_parameter_value; end if;
  payload := app_private.digest(jsonb_build_array(app_private.canonical(lines), shipping_id, billing_id, quote_token));
  if not app_private.limit_buyer('checkout', buyer, 60) then return jsonb_build_object('status', 'limited'); end if;
  perform from app_private.profiles where user_id = buyer for update;
  if not found then return jsonb_build_object('status', 'profile_required'); end if;

  -- An existing key always wins, even after payment or expiry.
  select * into mapped from app_private.checkout_intents where user_id = buyer and intent_key = intent;
  if found then
    if mapped.input_hash <> payload then return jsonb_build_object('status', 'conflict'); end if;
    perform app_private.settle_hold(mapped.order_id, 'expired', buyer);
    return app_private.checkout_result(mapped.order_id, 'replayed');
  end if;

  if (select paused from app_private.store_controls) then return jsonb_build_object('status', 'paused'); end if;

  -- A second tab with equivalent input joins the live order and its original deadline.
  select o.* into equivalent from app_private.orders o
    where o.user_id = buyer and o.input_hash = payload and o.state = 'awaiting_payment'
    order by o.created_at desc limit 1 for update;
  if found then
    if exists (select from app_private.reservations r where r.order_id = equivalent.id
        and r.state = 'held' and r.expires_at > clock_timestamp()) then
      insert into app_private.checkout_intents(user_id, intent_key, order_id, input_hash)
        values (buyer, intent, equivalent.id, payload);
      return app_private.checkout_result(equivalent.id, 'reserved');
    elsif equivalent.gateway_state in ('creating', 'unknown') then
      -- Never issue another payable order while a payment order may exist.
      return app_private.checkout_result(equivalent.id, 'payment_pending');
    end if;
    perform app_private.settle_hold(equivalent.id, 'expired', buyer);
  end if;

  for item in select b.product_id from app_private.basket(lines) b order by b.product_id loop
    perform from app_private.inventory where product_id = item for update;
  end loop;
  for item in select b.product_id from app_private.basket(lines) b order by b.product_id loop
    perform from app_private.products where id = item for share;
  end loop;
  perform from app_private.addresses where user_id = buyer and id in (shipping_id, billing_id)
    order by id for share;

  quote := app_private.price_basket(buyer, lines, shipping_id, billing_id);
  if jsonb_array_length(quote->'issues') > 0 then
    return jsonb_build_object('status', 'blocked', 'quote', quote);
  elsif quote->>'token' <> quote_token then
    return jsonb_build_object('status', 'quote_changed', 'quote', quote);
  end if;

  select * into strict ship from app_private.addresses where id = shipping_id and user_id = buyer;
  bill := ship;
  if billing_id is not null then
    select * into strict bill from app_private.addresses where id = billing_id and user_id = buyer;
  end if;
  select u.email into email from auth.users u where u.id = buyer;

  insert into app_private.orders(id, user_id, input_hash, receipt, merchandise_paise, shipping_paise,
    included_tax_paise, rounding_paise, total_paise, contact_email, billing_snapshot, shipping_snapshot,
    policy_version, serviceability_revision, pricing_snapshot)
  values (created, buyer, payload, created::text, (quote->>'merchandise')::bigint, (quote->>'shipping')::bigint,
    (quote->>'tax')::bigint, (quote->>'rounding')::bigint, (quote->>'total')::bigint, email,
    app_private.address_snapshot(bill) || jsonb_build_object('same_as_shipping', billing_id is null),
    app_private.address_snapshot(ship), quote->>'policy', quote->>'serviceRevision',
    jsonb_build_object('token', quote->'token', 'inclusive', true, 'rounding', 'nearest_rupee_half_up',
      'supply', quote->'supply', 'sellerState', quote->'sellerState', 'placeOfSupply', ship.state_code,
      'delivery', quote->'delivery', 'pinRule', quote->'serviceRevision'));
  insert into app_private.order_items(order_id, product_id, name_snapshot, spec_snapshot, hsn_snapshot,
    unit_paise, quantity, tax_snapshot)
  select created, (l->>'id')::uuid, l->>'name',
    jsonb_strip_nulls(jsonb_build_object('slug', l->'slug', 'material', l->'material', 'size', l->'size')),
    l->>'hsn', (l->>'unit')::bigint, (l->>'quantity')::int,
    jsonb_build_object('rate', l->'rate', 'gross', l->'gross', 'taxable', l->'taxable', 'tax', l->'tax',
      'cgst', l->'cgst', 'sgst', l->'sgst', 'igst', l->'igst')
  from jsonb_array_elements(quote->'lines') l;
  insert into app_private.reservations(order_id, attempt, kind, held_at, expires_at)
    values (created, 1, 'checkout', clock_timestamp(), clock_timestamp() + interval '15 minutes');
  insert into app_private.checkout_intents(user_id, intent_key, order_id, input_hash)
    values (buyer, intent, created, payload);
  insert into app_private.order_history(order_id, event_key, kind, from_state, to_state, actor_id)
    values (created, 'order:created', 'order', null, 'awaiting_payment', buyer),
           (created, 'hold:1:held', 'reservation', null, 'held', buyer);
  return app_private.checkout_result(created, 'reserved');
end $$;

create function api.checkout_status(target uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
declare buyer uuid := app_private.session_user_id();
begin
  if buyer is null then raise insufficient_privilege; end if;
  if not exists (select from app_private.orders where id = target and user_id = buyer) then
    return jsonb_build_object('status', 'not_found');
  end if;
  -- On-demand expiry works even while the sweep is stopped.
  perform app_private.settle_hold(target, 'expired', buyer);
  return app_private.checkout_result(target, 'ok');
end $$;

create function api.release_checkout(target uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
declare buyer uuid := app_private.session_user_id(); outcome text;
begin
  if buyer is null then raise insufficient_privilege; end if;
  perform from app_private.profiles where user_id = buyer for update;
  if not exists (select from app_private.orders where id = target and user_id = buyer) then
    return jsonb_build_object('status', 'not_found');
  end if;
  outcome := app_private.settle_hold(target, 'released', buyer);
  return app_private.checkout_result(target, case when outcome = 'payment_in_progress' then outcome else 'ok' end);
end $$;

-- Bounded sweep for a scheduled job. Each order is locked and rechecked by settle_hold.
create function app_private.expire_checkouts(batch int) returns int
language plpgsql security definer set search_path = pg_catalog set lock_timeout = '3s' as $$
declare target uuid; n int := 0;
begin
  if batch is null or batch not between 1 and 500 then raise invalid_parameter_value; end if;
  for target in select r.order_id from app_private.reservations r
    where r.state = 'held' and r.expires_at <= clock_timestamp()
    order by r.expires_at, r.order_id limit batch
  loop
    if app_private.settle_hold(target, 'expired', null) = 'expired' then n := n + 1; end if;
  end loop;
  return n;
end $$;

-- Pending B5: the 30-day inactivity window is proposed. Nothing schedules this yet.
create function app_private.expire_carts(idle interval, batch int) returns int
language plpgsql security definer set search_path = pg_catalog as $$
declare n int;
begin
  if idle is null or idle < interval '1 day' or batch is null or batch not between 1 and 5000 then
    raise invalid_parameter_value;
  end if;
  delete from app_private.cart_items c using (
    select user_id, product_id from app_private.cart_items
    where updated_at < now() - idle order by updated_at limit batch) old
  where c.user_id = old.user_id and c.product_id = old.product_id;
  get diagnostics n = row_count;
  return n;
end $$;

-- Product pages need the listing ID for the cart. The rest of the projection is unchanged.
create or replace function api.listings(listing_slug text) returns setof jsonb
language sql security definer set search_path=pg_catalog as $$
  select jsonb_build_object('id',p.id,'slug',p.slug,'name',p.name,'description',p.description,'price',p.price_paise,
    'material',p.material,'size',p.size_spec,'tags',p.occasion_tags,'claim',p.claim_text,
    'available',greatest(0,s.on_hand-app_private.held(p.id)),'image',i.object_path,'alt',i.alt,'groups',g.slugs)
  from app_private.products p join app_private.inventory s on p.id=s.product_id
  join app_private.product_images i on i.product_id=p.id and i.position=0
  join lateral (
    select array_agg(c.slug order by c.kind,c.position) slugs from app_private.product_groups m
    join app_private.categories c on m.category_id=c.id
    where m.product_id=p.id and c.published and (c.slug<>'under-999' or p.price_paise<99900)
    having bool_or(c.kind='category')
  ) g on true
  where p.published and (listing_slug is null or listing_slug=p.slug)
  order by p.created_at desc,p.id limit 50
$$;

grant create on schema api, app_private to atelier_routines, atelier_worker;
do $$
declare fn regprocedure;
begin
  for fn in select oid from pg_proc where
    (pronamespace = 'api'::regnamespace and proname in ('cart_lookup', 'my_cart', 'update_cart',
      'merge_cart', 'my_addresses', 'save_address', 'delete_address', 'quote_checkout',
      'reserve_checkout', 'checkout_status', 'release_checkout'))
    or (pronamespace = 'app_private'::regnamespace and proname in ('valid_rates', 'valid_prefixes',
      'digest', 'round_half_up', 'basket', 'canonical', 'sellable', 'cart_cards', 'address_snapshot',
      'price_basket', 'limit_buyer', 'cart_state', 'settle_hold', 'checkout_result')) loop
    execute format('alter function %s owner to atelier_routines', fn);
    execute format('revoke all on function %s from public, anon, authenticated, service_role', fn);
  end loop;
  for fn in select oid from pg_proc where pronamespace = 'app_private'::regnamespace
    and proname in ('expire_checkouts', 'expire_carts') loop
    execute format('alter function %s owner to atelier_worker', fn);
    execute format('revoke all on function %s from public, anon, authenticated, service_role', fn);
  end loop;
end $$;
revoke create on schema api, app_private from atelier_routines, atelier_worker;
-- Order snapshots are checked by this constraint function with the inserting role's rights.
grant execute on function app_private.valid_address(jsonb) to atelier_routines, atelier_worker;
-- The worker reuses the single transition and pure helpers with its own privileges.
grant execute on function app_private.settle_hold(uuid, text, uuid) to atelier_worker;
grant execute on function api.cart_lookup(uuid[]) to anon, authenticated;
grant execute on function api.my_cart(), api.update_cart(uuid, int), api.merge_cart(uuid, jsonb),
  api.my_addresses(), api.save_address(uuid, jsonb), api.delete_address(uuid),
  api.quote_checkout(jsonb, uuid, uuid), api.reserve_checkout(uuid, jsonb, uuid, uuid, text),
  api.checkout_status(uuid), api.release_checkout(uuid) to authenticated;
