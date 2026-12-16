-- Phase 5 contracts with synthetic tax and PIN rules. Everything here rolls back.
begin;
update auth.users set email_confirmed_at=now();
insert into auth.sessions(id,user_id,aal,factor_id) select id,id,'aal2',id from auth.users;
insert into auth.mfa_factors select id,id,'totp','verified' from auth.users;
update app_private.categories set published = slug='rings';
insert into app_private.products(id,slug,name,description,material,hsn,price_paise,published)
select ('20000000-0000-4000-8000-00000000000'||n)::uuid, s, initcap(s), 'Synthetic', 'Test finish', h, p, v
from (values (1,'below','7117',49999,true),(2,'exact','7113',50000,true),(3,'above','7117',50001,true),
  (4,'tie','7117',49950,true),(5,'down','7117',50049,true),(6,'hidden','7117',1000,false),
  (7,'nohsn',null,1000,true),(8,'soldout','7117',1000,true)) t(n,s,h,p,v);
insert into app_private.product_images(product_id,object_path,alt,position)
select id,'products/'||id||'/sample.webp','Sample',0 from app_private.products where id::text like '20000000-%';
insert into app_private.product_groups(product_id,category_id)
select p.id,c.id from app_private.products p, app_private.categories c
where p.id::text like '20000000-%' and c.slug='rings';
update app_private.inventory set on_hand=case when product_id::text like '%8' then 0 else 3 end
where product_id::text like '20000000-%';
insert into app_private.tax_policies(version,seller_state,rates,active)
values ('synthetic-v1','MH','{"7117":300,"7113":300}',true);
insert into app_private.service_areas(revision,pin_prefixes,active) values ('synthetic-v1','{4,560}',true);

create function pg_temp.buyer(n int) returns void language sql as $$
  select set_config('request.jwt.claims',format('{"role":"authenticated","sub":"00000000-0000-4000-8000-00000000000%s","session_id":"00000000-0000-4000-8000-00000000000%s","aal":"aal2"}',n,n),true)
$$;
create function pg_temp.line(n int, q int) returns jsonb language sql as $$
  select jsonb_build_object('id','20000000-0000-4000-8000-00000000000'||n,'quantity',q)
$$;
create function pg_temp.age(target uuid, until timestamptz) returns void language sql as $$
  -- Test-only clock substitute. Production rows can never be moved like this.
  alter table app_private.reservations disable trigger user;
  update app_private.reservations set held_at=until-interval '15 minutes', expires_at=until
    where order_id=target and state='held';
  alter table app_private.reservations enable trigger user;
$$;
grant execute on function pg_temp.buyer(int), pg_temp.line(int,int) to authenticated;

set local role authenticated;
do $$
declare home uuid; away uuid; far uuid; q jsonb;
begin
  perform pg_temp.buyer(1);
  home:=api.save_address(null,'{"recipient":"Asha Test","phone":"+919800000001","line1":"1 Test Road","city":"Mumbai","state_code":"MH","pin":"400001"}');
  away:=api.save_address(null,'{"recipient":"Asha Test","phone":"+919800000001","line1":"2 Test Road","line2":"Floor 2","city":"Bengaluru","state_code":"KA","pin":"560001"}');
  far:=api.save_address(null,'{"recipient":"Asha Test","phone":"+919800000001","line1":"3 Test Road","city":"Delhi","state_code":"DL","pin":"110001"}');
  assert home is not null and away is not null and far is not null;
  assert api.save_address(null,'{"recipient":"A","phone":"+919800000001","line1":"x","city":"y","state_code":"MH","pin":"400001","gstin":"forged"}') is null;
  assert api.save_address(null,'{"recipient":"A","phone":"+919800000001","line1":"x","city":"y","state_code":"MH","pin":"040001"}') is null;
  assert api.save_address(null,'{"recipient":"A","phone":"+919800000001","line1":"x","city":"y","state_code":"XX","pin":"400001"}') is null;
  assert api.save_address(null,'{"recipient":" ","phone":"+919800000001","line1":"x","city":"y","state_code":"MH","pin":"400001"}') is null;
  assert jsonb_array_length(api.my_addresses())=3;
  perform set_config('test.home',home::text,true);
  perform set_config('test.away',away::text,true);
  perform set_config('test.far',far::text,true);

  -- Paise matrix. Free delivery is decided on inclusive merchandise before rounding.
  q:=api.quote_checkout(jsonb_build_array(pg_temp.line(1,1)),home,null);
  assert q->'issues'='[]' and q->>'merchandise'='49999' and q->>'shipping'='5000';
  assert q->>'rounding'='1' and q->>'total'='55000' and q->>'supply'='intra';
  assert q->'lines'->0->>'tax'='1456' and q->'lines'->0->>'cgst'='728' and q->'lines'->0->>'sgst'='728';
  assert q->'delivery'->>'tax'='146' and q->>'tax'='1602' and q->>'policy'='synthetic-v1';
  q:=api.quote_checkout(jsonb_build_array(pg_temp.line(2,1)),home,null);
  assert q->>'shipping'='0' and q->>'rounding'='0' and q->>'total'='50000' and q->>'tax'='1456';
  q:=api.quote_checkout(jsonb_build_array(pg_temp.line(3,1)),home,null);
  assert q->>'shipping'='0' and q->>'rounding'='-1' and q->>'total'='50000';
  q:=api.quote_checkout(jsonb_build_array(pg_temp.line(4,1)),home,null);
  assert q->>'rounding'='50' and q->>'total'='55000';
  assert q->'lines'->0->>'tax'='1455' and q->'lines'->0->>'cgst'='727' and q->'lines'->0->>'sgst'='728';
  q:=api.quote_checkout(jsonb_build_array(pg_temp.line(5,1)),home,null);
  assert q->>'rounding'='-49' and q->>'total'='50000';
  q:=api.quote_checkout(jsonb_build_array(pg_temp.line(1,2)),home,null);
  assert q->>'merchandise'='99998' and q->>'shipping'='0' and q->>'total'='100000';
  q:=api.quote_checkout(jsonb_build_array(pg_temp.line(2,1),pg_temp.line(1,1)),away,null);
  assert q->>'supply'='inter' and q->>'tax'='2912' and q->>'total'='100000';
  assert q->'lines'->0->>'igst'='1456' and q->'lines'->0->>'cgst'='0';
  assert q->'billingAddress'=q->'shippingAddress' and q->>'billingId' is null;
  assert api.quote_checkout(jsonb_build_array(pg_temp.line(1,1)),home,away)->'billingAddress'->>'state_code'='KA';
  assert api.quote_checkout(jsonb_build_array(pg_temp.line(1,1)),far,null)->'issues'->0->>'code'='unserviceable';
  assert api.quote_checkout(jsonb_build_array(pg_temp.line(1,1)),null,null)->'issues'->0->>'code'='address_required';
  assert api.quote_checkout(jsonb_build_array(pg_temp.line(6,1)),home,null)->'issues'->0->>'code'='unavailable';
  assert api.quote_checkout(jsonb_build_array(pg_temp.line(7,1)),home,null)->'issues'->0->>'code'='tax_unavailable';
  q:=api.quote_checkout(jsonb_build_array(pg_temp.line(8,1)),home,null);
  assert q->'issues'->0->>'code'='short' and q->'issues'->0->>'available'='0';
  -- Strict transport: injected fields, fractional, zero, oversized and duplicate lines.
  declare bad jsonb; begin
    foreach bad in array array[
      jsonb_build_array(pg_temp.line(1,1)||'{"coupon":"SAVE"}'), jsonb_build_array(pg_temp.line(1,1)||'{"price":1}'),
      '[{"id":"20000000-0000-4000-8000-000000000001","quantity":1.5}]', jsonb_build_array(pg_temp.line(1,0)),
      jsonb_build_array(pg_temp.line(1,10001)), jsonb_build_array(pg_temp.line(1,1),pg_temp.line(1,2)),
      '[{"id":"20000000-0000-4000-8000-000000000001","quantity":"1"}]', '[]', '{}'] loop
      begin
        perform api.quote_checkout(bad,home,null);
        raise exception 'accepted %',bad using errcode='P0001';
      exception when invalid_parameter_value then null; end;
    end loop;
  end;

  -- Addresses are private to their owner.
  perform pg_temp.buyer(2);
  assert api.my_addresses()='[]' and not api.delete_address(home);
  assert api.save_address(home,'{"recipient":"Taken","phone":"+919800000002","line1":"x","city":"y","state_code":"MH","pin":"400001"}') is null;
  assert api.quote_checkout(jsonb_build_array(pg_temp.line(1,1)),home,null)->'issues'->0->>'code'='address_required';
  perform set_config('test.other',api.save_address(null,'{"recipient":"Bina Test","phone":"+919800000002","line1":"9 Test Road","city":"Pune","state_code":"MH","pin":"411001"}')::text,true);
end $$;

-- Reservation, aliases and replay.
do $$
declare home uuid:=current_setting('test.home'); away uuid:=current_setting('test.away');
  basket jsonb:=jsonb_build_array(pg_temp.line(1,1),pg_temp.line(2,1)); q jsonb; r jsonb; r2 jsonb;
  tab1 uuid:=gen_random_uuid(); tab2 uuid:=gen_random_uuid();
begin
  perform pg_temp.buyer(1);
  q:=api.quote_checkout(basket,home,null);
  r:=api.reserve_checkout(tab1,basket,home,null,repeat('0',64));
  assert r->>'status'='quote_changed' and r->'quote'->>'token'=q->>'token';
  r:=api.reserve_checkout(tab1,basket,home,null,q->>'token');
  assert r->>'status'='reserved' and r->>'state'='awaiting_payment' and r->>'hold'='held' and r->>'total'='100000';
  assert r->>'items'='2';
  r2:=api.reserve_checkout(tab1,basket,home,null,q->>'token');
  assert r2->>'status'='replayed' and r2->>'order'=r->>'order' and r2->>'expiresAt'=r->>'expiresAt';
  assert api.reserve_checkout(tab1,jsonb_build_array(pg_temp.line(1,2)),home,null,q->>'token')->>'status'='conflict';
  assert api.reserve_checkout(tab1,basket,away,null,q->>'token')->>'status'='conflict';
  r2:=api.reserve_checkout(tab2,basket,home,null,q->>'token');
  assert r2->>'status'='reserved' and r2->>'order'=r->>'order' and r2->>'expiresAt'=r->>'expiresAt';
  assert (api.cart_lookup(array['20000000-0000-4000-8000-000000000001'::uuid])->0->>'available')='2';
  perform set_config('test.order',r->>'order',true);
  perform set_config('test.token',q->>'token',true);
  perform set_config('test.tab1',tab1::text,true);
  perform set_config('test.tab2',tab2::text,true);
end $$;
reset role;
do $$
declare o app_private.orders; h app_private.reservations;
begin
  select * into strict o from app_private.orders where id=current_setting('test.order')::uuid;
  select * into strict h from app_private.reservations where order_id=o.id;
  assert o.total_paise=100000 and o.shipping_paise=0 and o.rounding_paise=1 and o.included_tax_paise=2912;
  assert o.contact_email='buyer1@example.test' and o.serviceability_revision='synthetic-v1';
  assert o.shipping_snapshot->>'pin'='400001' and (o.billing_snapshot->>'same_as_shipping')::boolean;
  assert h.expires_at-h.held_at=interval '15 minutes' and h.state='held';
  assert (select count(*) from app_private.checkout_intents where order_id=o.id)=2;
  assert (select count(*) from app_private.order_items where order_id=o.id and tax_snapshot->>'tax'='1456')=2;
  assert (select on_hand from app_private.inventory where product_id='20000000-0000-4000-8000-000000000001')=3;
  -- Snapshots are immutable.
  begin
    update app_private.orders set total_paise=1 where id=o.id;
    raise exception 'snapshot changed' using errcode='P0001';
  exception when check_violation then null; end;
end $$;

-- Owner cannot adjust below active holds. Edits after a quote need reconfirmation.
set local role authenticated;
do $$
declare home uuid:=current_setting('test.home'); q jsonb; r jsonb;
  item uuid:='20000000-0000-4000-8000-000000000002'; rev timestamptz;
begin
  perform pg_temp.buyer(3);
  select (p->>'stockRevision')::timestamptz into rev from jsonb_array_elements(api.catalogue()->'items') p where p->>'id'=item::text;
  begin
    perform api.adjust_stock(item,gen_random_uuid(),-3,rev,'damage');
    raise exception 'displaced hold' using errcode='P0001';
  exception when raise_exception then
    if sqlerrm<>'Stock changed or reserved' then raise; end if;
  end;
  perform pg_temp.buyer(1);
  q:=api.quote_checkout(jsonb_build_array(pg_temp.line(3,1)),home,null);
  perform api.save_address(home,'{"recipient":"Asha Test","phone":"+919800000001","line1":"1A Test Road","city":"Mumbai","state_code":"MH","pin":"400001"}');
  r:=api.reserve_checkout(gen_random_uuid(),jsonb_build_array(pg_temp.line(3,1)),home,null,q->>'token');
  assert r->>'status'='quote_changed' and r->'quote'->'shippingAddress'->>'line1'='1A Test Road';
  perform set_config('test.token3',r->'quote'->>'token',true);
end $$;
reset role;
update app_private.products set price_paise=50002 where id='20000000-0000-4000-8000-000000000003';
update app_private.store_controls set paused=true;
set local role authenticated;
do $$
declare home uuid:=current_setting('test.home'); r jsonb; n bigint;
begin
  perform pg_temp.buyer(1);
  r:=api.reserve_checkout(gen_random_uuid(),jsonb_build_array(pg_temp.line(3,1)),home,null,current_setting('test.token3'));
  assert r->>'status'='paused';
  -- Replays of an existing key are answered while new checkouts are paused.
  assert api.reserve_checkout(current_setting('test.tab1')::uuid,jsonb_build_array(pg_temp.line(1,1),pg_temp.line(2,1)),
    home,null,current_setting('test.token'))->>'status'='replayed';
end $$;
reset role;
update app_private.store_controls set paused=false;
set local role authenticated;
do $$
declare home uuid:=current_setting('test.home'); r jsonb;
begin
  perform pg_temp.buyer(1);
  r:=api.reserve_checkout(gen_random_uuid(),jsonb_build_array(pg_temp.line(3,1)),home,null,current_setting('test.token3'));
  assert r->>'status'='quote_changed' and r->'quote'->'lines'->0->>'unit'='50002';
  -- Zero partial holds: one short line blocks the whole basket.
  r:=api.quote_checkout(jsonb_build_array(pg_temp.line(5,1),pg_temp.line(8,1)),home,null);
  r:=api.reserve_checkout(gen_random_uuid(),jsonb_build_array(pg_temp.line(5,1),pg_temp.line(8,1)),home,null,r->>'token');
  assert r->>'status'='blocked' and r->'quote'->'issues'->0->>'code'='short';
  assert api.cart_lookup(array['20000000-0000-4000-8000-000000000005'::uuid])->0->>'available'='3';
  r:=api.quote_checkout(jsonb_build_array(pg_temp.line(5,4)),home,null);
  assert api.reserve_checkout(gen_random_uuid(),jsonb_build_array(pg_temp.line(5,4)),home,null,r->>'token')->>'status'='blocked';
end $$;
reset role;
do $$ begin
  assert (select count(*) from app_private.orders)=1 and (select count(*) from app_private.reservations)=1;
end $$;

-- Expiry needs no worker. The deadline is reached at equality and never extended.
select pg_temp.age(current_setting('test.order')::uuid, now());
set local role authenticated;
do $$
declare home uuid:=current_setting('test.home'); basket jsonb:=jsonb_build_array(pg_temp.line(1,1),pg_temp.line(2,1));
  r jsonb; deadline text;
begin
  assert api.cart_lookup(array['20000000-0000-4000-8000-000000000001'::uuid])->0->>'available'='3';
  perform pg_temp.buyer(2);
  assert api.checkout_status(current_setting('test.order')::uuid)->>'status'='not_found';
  assert api.release_checkout(current_setting('test.order')::uuid)->>'status'='not_found';
  perform pg_temp.buyer(1);
  r:=api.checkout_status(current_setting('test.order')::uuid);
  assert r->>'state'='expired' and r->>'hold'='expired';
  deadline:=r->>'expiresAt';
  foreach r in array array[
    api.reserve_checkout(current_setting('test.tab1')::uuid,basket,home,null,current_setting('test.token')),
    api.reserve_checkout(current_setting('test.tab2')::uuid,basket,home,null,current_setting('test.token'))] loop
    assert r->>'status'='replayed' and r->>'order'=current_setting('test.order') and r->>'expiresAt'=deadline;
  end loop;
  -- A deliberate new attempt after expiry gets a new order and deadline. The address
  -- edit above changed the quote, so this purchase confirms a fresh one.
  perform set_config('test.token',api.quote_checkout(basket,home,null)->>'token',true);
  r:=api.reserve_checkout(gen_random_uuid(),basket,home,null,current_setting('test.token'));
  assert r->>'status'='reserved' and r->>'order'<>current_setting('test.order');
  perform set_config('test.second',r->>'order',true);
  r:=api.release_checkout((r->>'order')::uuid);
  assert r->>'state'='cancelled' and r->>'hold'='released';
  assert api.release_checkout((r->>'order')::uuid)->>'state'='cancelled';
  r:=api.reserve_checkout(gen_random_uuid(),basket,home,null,current_setting('test.token'));
  perform set_config('test.third',r->>'order',true);
end $$;
reset role;
select pg_temp.age(current_setting('test.third')::uuid, now()-interval '1 second');
do $$ begin
  assert app_private.expire_checkouts(10)=1 and app_private.expire_checkouts(10)=0;
  assert (select state from app_private.orders where id=current_setting('test.third')::uuid)='expired';
  assert (select sum(on_hand) from app_private.inventory where product_id::text like '20000000-%')=21;
  assert not exists(select from app_private.inventory_movements where order_id is not null);
  assert (select count(*) from app_private.order_history where order_id=current_setting('test.third')::uuid)=4;
  begin
    update app_private.reservations set state='held' where order_id=current_setting('test.third')::uuid;
    raise exception 'terminal hold reopened' using errcode='P0001';
  exception when check_violation then null; end;
end $$;

-- Carts never hold stock. Merge applies once per guest payload.
set local role authenticated;
do $$
declare c jsonb; k uuid:=gen_random_uuid(); ghost text:='30000000-0000-4000-8000-000000000001';
begin
  perform pg_temp.buyer(1);
  assert api.update_cart('20000000-0000-4000-8000-000000000001',1)->>'status'='saved';
  c:=api.update_cart('20000000-0000-4000-8000-000000000001',4);
  assert c->>'status'='short' and c->>'available'='3' and c->'lines'->0->>'quantity'='1';
  assert api.update_cart('20000000-0000-4000-8000-000000000006',1)->>'status'='unavailable';
  c:=api.merge_cart(k,jsonb_build_array(pg_temp.line(1,2),pg_temp.line(6,1),jsonb_build_object('id',ghost,'quantity',1)));
  assert c->>'status'='merged' and c->'unknown'=jsonb_build_array(ghost) and jsonb_array_length(c->'lines')=2;
  assert c->'lines'->0->>'quantity'='3' and c->'lines'->1->>'sellable'='false';
  c:=api.merge_cart(k,jsonb_build_array(jsonb_build_object('id',ghost,'quantity',1),pg_temp.line(6,1),pg_temp.line(1,2)));
  assert c->>'status'='replayed' and c->'lines'->0->>'quantity'='3';
  assert api.merge_cart(k,jsonb_build_array(pg_temp.line(1,1)))->>'status'='conflict';
  assert api.merge_cart(gen_random_uuid(),jsonb_build_array(pg_temp.line(1,9999)))->>'status'='too_large';
  assert api.cart_lookup(array['20000000-0000-4000-8000-000000000001'::uuid])->0->>'available'='3';
  -- Lowering a short line is allowed. Raising it is checked.
  assert api.update_cart('20000000-0000-4000-8000-000000000001',2)->>'status'='saved';
  assert api.update_cart('20000000-0000-4000-8000-000000000006',0)->'lines'->0->>'quantity'='2';
  perform pg_temp.buyer(2);
  assert api.my_cart()->'lines'='[]';
  for i in 1..125 loop c:=api.update_cart('20000000-0000-4000-8000-000000000001',0); end loop;
  assert c->>'status'='limited';
end $$;
set local role anon;
do $$ begin
  assert jsonb_array_length(api.cart_lookup(array['20000000-0000-4000-8000-000000000001'::uuid]))=1;
  begin
    perform api.my_cart();
    raise exception 'anonymous cart' using errcode='P0001';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  assert app_private.expire_carts(interval '30 days',100)=0;
end $$;
rollback;
