-- The api wrapper resolves caller identity under the existing session policies.
-- Only its non-login role may enter the isolated order routines.
create role atelier_orders nologin noinherit nobypassrls;
grant usage on schema app_private to atelier_orders;
create table app_private.tracking_rules (
  carrier text primary key check (length(carrier) between 1 and 60),
  prefix text not null check (prefix ~ '^https://[A-Za-z0-9.-]+/[A-Za-z0-9/_-]*$')
);
-- B2. No carrier or tracking destinations are enabled by this migration.
alter table app_private.tracking_rules enable row level security;
revoke all on app_private.tracking_rules from public,anon,authenticated,service_role;
create unique index shipment_reference on app_private.shipments(carrier,tracking_ref) where tracking_ref is not null;
create unique index active_erasure on app_private.privacy_requests(user_id)
  where kind='erasure' and state in ('received','verified','deferred');

do $$
declare t text;
begin
  foreach t in array array['orders','order_items','order_history','inventory','reservations',
    'payments','payment_disputes','refunds','shipments','tracking_rules','store_controls',
    'webhook_events','reconciliation_cases'] loop
    execute format('grant select on app_private.%I to atelier_orders',t);
    execute format('create policy order_workflow on app_private.%I to atelier_orders using(true) with check(true)',t);
  end loop;
  foreach t in array array['admin_audit','email_outbox','inventory_movements','privacy_requests'] loop
    execute format('create policy order_write on app_private.%I for insert to atelier_orders with check(true)',t);
  end loop;
end $$;
grant execute on function app_private.valid_address(jsonb) to atelier_orders;
grant insert on app_private.order_history,app_private.shipments,app_private.admin_audit,
  app_private.refunds,app_private.email_outbox,app_private.inventory_movements,
  app_private.privacy_requests to atelier_orders;
grant update(state,updated_at) on app_private.orders to atelier_orders;
grant update(state,changed_at) on app_private.reservations to atelier_orders;
grant update(restocked_qty) on app_private.order_items to atelier_orders;
grant update(on_hand) on app_private.inventory to atelier_orders;
grant update(state,carrier,tracking_ref,tracking_url,awb_at,handoff_at,dispatched_at,delivered_at,
  inspection_at,updated_at) on app_private.shipments to atelier_orders;
grant update(paused,reason_code,updated_at) on app_private.store_controls to atelier_orders;
grant update(verified_at) on app_private.payments to atelier_orders;

create function app_private.order_workflow(actor uuid,op text,target uuid,fields jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
  o app_private.orders;
  s app_private.shipments;
  p app_private.payments;
  result jsonb;
  stamp timestamptz;
  previous text;
  tracking text;
  balance bigint;
  staff boolean := op in ('manage','inspect','contact','pause','resume','processing','packed',
    'awb_recorded','shipped','delivered','returned','restock');
begin
  if actor is null or op is null or jsonb_typeof(fields) is distinct from 'object' then raise insufficient_privilege; end if;
  if op='awb_recorded' then
    if fields-array['carrier','reference']::text[] <> '{}' or jsonb_typeof(fields->'reference') is distinct from 'string'
      or fields->>'reference' !~ '^[A-Za-z0-9_-]{1,64}$' then raise invalid_parameter_value; end if;
    select prefix||(fields->>'reference') into tracking from app_private.tracking_rules where carrier=fields->>'carrier';
    if not found then return '{"status":"carrier"}'; end if;
  elsif fields<>'{}' then raise invalid_parameter_value;
  end if;
  if op='erasure' then
    insert into app_private.privacy_requests(user_id,kind) values(actor,'erasure') on conflict do nothing;
    return '{"status":"received"}';
  elsif op in ('pause','resume') then
    update app_private.store_controls set paused=op='pause',reason_code='owner',updated_at=now()
      where paused is distinct from (op='pause');
    if found then
      insert into app_private.admin_audit(actor_id,actor_kind,operation,target_type,target_ref,request_id,change_summary)
        values(actor,'owner',op,'checkout','store',gen_random_uuid(),'{}');
    end if;
    return '{"status":"saved"}';
  elsif op in ('list','manage') then
    select jsonb_agg(x) into result from (
      select a.id,a.created_at,a.total_paise,a.state,coalesce(b.state,'unshipped') shipment
      from app_private.orders a left join app_private.shipments b on b.order_id=a.id
      where staff or a.user_id=actor order by a.created_at desc,a.id desc limit 100
    ) x;
    return jsonb_build_object('orders',coalesce(result,'[]'),'paused',(select paused from app_private.store_controls));
  end if;

  select * into o from app_private.orders where id=target and (staff or user_id=actor) for update;
  if not found then return '{"status":"missing"}'; end if;
  select * into s from app_private.shipments where order_id=target;
  previous:=coalesce(s.state,'unshipped');
  stamp:=clock_timestamp();
  if op='contact' then
    if o.state<>'confirmed' then return '{"status":"blocked"}'; end if;
    insert into app_private.admin_audit(actor_id,actor_kind,operation,target_type,target_ref,request_id,change_summary)
      values(actor,'owner',op,'order',target::text,gen_random_uuid(),'{}');
    return jsonb_build_object('address',o.shipping_snapshot,'email',o.contact_email);
  elsif op in ('detail','inspect') then
    return jsonb_build_object('id',o.id,'created_at',o.created_at,'state',o.state,'shipment',previous,
      'total_paise',o.total_paise,'shipping',o.shipping_paise,'rounding',o.rounding_paise,
      'carrier',s.carrier,'reference',s.tracking_ref,'url',s.tracking_url,'inspected',s.inspection_at is not null,
      'cancellable',o.state in ('confirmed','awaiting_payment') and s.awb_at is null and s.handoff_at is null
        and previous in ('unshipped','processing','packed'),
      'items',(select jsonb_agg(jsonb_build_object('name',name_snapshot,'unit',unit_paise,'quantity',quantity)
        order by product_id) from app_private.order_items where order_id=target),
      'timeline',(select jsonb_agg(jsonb_build_object('at',created_at,'kind',kind,'state',to_state)
        order by created_at,id) from app_private.order_history where order_id=target
        and kind in ('order','shipment','reservation','refund')),
      'refunds',(select jsonb_agg(jsonb_build_object('state',r.state,'amount',r.amount_paise))
        from app_private.refunds r join app_private.payments m on m.id=r.payment_id where m.order_id=target),
      'carriers',case when staff then (select jsonb_agg(carrier order by carrier) from app_private.tracking_rules) end);
  end if;

  if op in ('cancel','restock') then
    if op='cancel' then
      if o.state='cancelled' then return '{"status":"saved"}'; end if;
      if o.state not in ('confirmed','awaiting_payment') or s.awb_at is not null or s.handoff_at is not null
        or previous not in ('unshipped','processing','packed') then return '{"status":"cutoff"}'; end if;
    elsif previous<>'returned' or s.inspection_at is not null then return '{"status":"blocked"}';
    end if;
    if o.accepted_payment_id is not null then
      perform i.product_id from app_private.inventory i join app_private.order_items l using(product_id)
        where l.order_id=target order by i.product_id for update of i;
      select * into strict p from app_private.payments where id=o.accepted_payment_id for update;
      if p.state<>'captured' or not exists(select from app_private.reservations where order_id=target and state='consumed')
        then raise check_violation; end if;
      if op='cancel' then
        select p.amount_paise-coalesce(sum(amount_paise),0) into balance from app_private.refunds
          where payment_id=p.id and state<>'failed';
        if balance<0 then raise check_violation; end if;
        if balance>0 then
          insert into app_private.refunds(payment_id,request_key,business_key,amount_paise,reason_code,origin)
            values(p.id,gen_random_uuid(),'cancel',balance,'cancelled','automatic');
          insert into app_private.order_history(order_id,event_key,kind,to_state)
            values(target,'cancel:refund','refund','requested');
        end if;
      end if;
      with changed as (
        update app_private.inventory i set on_hand=i.on_hand+l.quantity-l.restocked_qty
          from app_private.order_items l where l.order_id=target and l.product_id=i.product_id and l.restocked_qty<l.quantity
          returning i.product_id,i.on_hand,l.quantity-l.restocked_qty as delta
      )
      insert into app_private.inventory_movements(product_id,order_id,event_key,kind,delta,balance_after)
        select product_id,target,'restore:'||target,'restock',delta,on_hand from changed;
      update app_private.order_items set restocked_qty=quantity where order_id=target and restocked_qty<quantity;
    end if;
    if op='cancel' then
      update app_private.reservations set state=case when expires_at<=stamp then 'expired' else 'released' end,
        changed_at=stamp where order_id=target and state='held';
      update app_private.orders set state='cancelled',updated_at=stamp where id=target;
      insert into app_private.shipments(order_id,state) values(target,'cancelled')
        on conflict(order_id) do update set state='cancelled',updated_at=stamp;
      insert into app_private.order_history(order_id,event_key,kind,from_state,to_state,actor_id)
        values(target,'cancel','order',o.state,'cancelled',actor);
      insert into app_private.email_outbox(order_id,event_key,template,recipient,message_data)
        values(target,'cancel:'||target,'cancellation',o.contact_email,'{}');
      return '{"status":"saved"}';
    end if;
    update app_private.shipments set inspection_at=stamp,updated_at=stamp where order_id=target;
  else
    if not staff or o.state<>'confirmed' then return '{"status":"blocked"}'; end if;
    if previous=op then return '{"status":"saved"}'; end if;
    if (previous,op) not in (('unshipped','processing'),('processing','packed'),('packed','awb_recorded'),
      ('awb_recorded','shipped'),('shipped','delivered'),('shipped','returned')) then return '{"status":"blocked"}'; end if;
    if op in ('processing','packed','awb_recorded','shipped') then
      select * into strict p from app_private.payments where id=o.accepted_payment_id for update;
      if p.state<>'captured' or p.amount_paise<>o.total_paise or p.verified_at is null
        or not exists(select from app_private.reservations where order_id=target and state='consumed')
        or exists(select from app_private.order_items where order_id=target and restocked_qty>0)
        or exists(select from app_private.payment_disputes where payment_id=p.id and hold)
        or exists(select from app_private.refunds where payment_id=p.id and state<>'failed')
        or exists(select from app_private.webhook_events where entity_ref=p.provider_payment_id
          and (kind like 'payment.dispute.%' or kind like 'refund.%') and state<>'done')
        or exists(select from app_private.reconciliation_cases where order_id=target and state<>'resolved'
          and kind not in ('duplicate','ambiguous_order'))
        then return '{"status":"hold"}'; end if;
    end if;
    insert into app_private.shipments(order_id) values(target) on conflict do nothing;
    if op='awb_recorded' then
      update app_private.shipments set awb_at=stamp,carrier=fields->>'carrier',tracking_ref=fields->>'reference',
        tracking_url=tracking where order_id=target;
      insert into app_private.email_outbox(order_id,event_key,template,recipient,message_data)
        values(target,'awb:'||target,'shipping',o.contact_email,fields||jsonb_build_object('url',tracking));
    end if;
    update app_private.shipments set state=op,updated_at=stamp,
      dispatched_at=case when op='shipped' then stamp else dispatched_at end,
      handoff_at=case when op='shipped' then stamp else handoff_at end,
      delivered_at=case when op='delivered' then stamp else delivered_at end where order_id=target;
    insert into app_private.order_history(order_id,event_key,kind,from_state,to_state,actor_id)
      values(target,'parcel:'||op,'shipment',previous,op,actor);
  end if;
  insert into app_private.admin_audit(actor_id,actor_kind,operation,target_type,target_ref,request_id,change_summary)
    values(actor,'owner',op,'order',target::text,gen_random_uuid(),jsonb_build_object('previous',previous));
  return '{"status":"saved"}';
end $$;

create function api.orders_action(op text,target uuid default null,fields jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=app_private.session_user_id();
begin
  if actor is null then raise insufficient_privilege; end if;
  if op not in ('list','detail','cancel','erasure') then
    if api.owner_access() is not true then raise insufficient_privilege; end if;
    -- Require a recent authenticator challenge for private details and mutations.
    if op not in ('manage','inspect') and not exists(
      select from jsonb_array_elements(current_setting('request.jwt.claims',true)::jsonb->'amr') m
        where m->>'method' in ('totp','mfa/totp') and
          (m->>'timestamp')::numeric between extract(epoch from clock_timestamp())-300 and extract(epoch from clock_timestamp())
    ) then return '{"status":"reauth"}'; end if;
  end if;
  return app_private.order_workflow(actor,op,target,fields);
end $$;
grant create on schema app_private to atelier_orders;
alter function app_private.order_workflow(uuid,text,uuid,jsonb) owner to atelier_orders;
revoke create on schema app_private from atelier_orders;
grant create on schema api to atelier_routines;
alter function api.orders_action(text,uuid,jsonb) owner to atelier_routines;
revoke create on schema api from atelier_routines;
revoke all on function app_private.order_workflow(uuid,text,uuid,jsonb),api.orders_action(text,uuid,jsonb)
  from public,anon,authenticated,service_role;
grant execute on function app_private.order_workflow(uuid,text,uuid,jsonb) to atelier_routines;
grant execute on function api.orders_action(text,uuid,jsonb) to authenticated;
