-- Test gateway. Only the server can present verified provider evidence.
create role atelier_payments nologin noinherit nobypassrls;
grant usage on schema app_private, api to atelier_payments;
grant execute on function app_private.valid_address(jsonb) to atelier_payments;
grant usage on schema api to service_role;

create table app_private.gateway_checks (
  order_id uuid primary key references app_private.orders,
  due_at timestamptz not null default now(),
  attempts integer not null default 0
);
alter table app_private.gateway_checks enable row level security;
revoke all on app_private.gateway_checks from public, anon, authenticated, service_role;
create index gateway_checks_due on app_private.gateway_checks(due_at);

do $$
declare t text;
begin
  foreach t in array array['orders','order_items','reservations','inventory','inventory_movements',
    'payments','refunds','payment_disputes','order_history','email_outbox','webhook_events',
    'reconciliation_cases','store_controls','gateway_checks'] loop
    execute format('create policy gateway on app_private.%I to atelier_payments using (true) with check (true)',t);
    execute format('grant select on app_private.%I to atelier_payments',t);
  end loop;
end $$;
grant insert on app_private.reservations, app_private.payments, app_private.inventory_movements,
  app_private.refunds, app_private.payment_disputes, app_private.order_history,
  app_private.email_outbox, app_private.webhook_events, app_private.reconciliation_cases,
  app_private.gateway_checks to atelier_payments;
grant update (state,gateway_state,provider_order_id,accepted_payment_id,updated_at) on app_private.orders to atelier_payments;
grant update (state,changed_at) on app_private.reservations to atelier_payments;
grant update (on_hand) on app_private.inventory to atelier_payments;
grant update (state,verified_at) on app_private.payments to atelier_payments;
grant update (state,next_attempt_at,provider_refund_id,updated_at) on app_private.refunds to atelier_payments;
grant update (state,due_at,attempts,lease_until,lease_token) on app_private.webhook_events to atelier_payments;
grant update (due_at,attempts) on app_private.gateway_checks to atelier_payments;
grant update (status,stage,respond_by,updated_at,hold) on app_private.payment_disputes to atelier_payments;

create function app_private.gateway_case(reason text, target uuid, ref text, deadline timestamptz default now())
returns void language sql set search_path=pg_catalog as $$
  insert into app_private.reconciliation_cases(case_key,kind,order_id,provider_ref,observed_facts,next_action_at)
    values(reason||':'||ref,reason,target,ref,'{}',deadline) on conflict do nothing
$$;

create function app_private.capture_payment(f jsonb) returns text
language plpgsql set search_path=pg_catalog as $$
declare
  o app_private.orders;
  p app_private.payments;
  stamp timestamptz;
  late boolean;
  why text;
  ref text := f->>'payment';
begin
  select * into o from app_private.orders where provider_order_id=f->>'gateway' for update;
  if not found then return 'pending'; end if;
  if f->>'currency' is distinct from 'INR' or f->>'amount' is distinct from o.total_paise::text
    or f->>'status' is distinct from 'captured' or f->'captured' is distinct from 'true'::jsonb
    or coalesce(ref,'') !~ '^pay_[A-Za-z0-9]+$' then
    perform app_private.gateway_case('mismatch',o.id,coalesce(ref,o.receipt));
    return 'review';
  end if;

  perform i.product_id from app_private.inventory i join app_private.order_items l using(product_id)
    where l.order_id=o.id order by i.product_id for update of i;
  stamp := clock_timestamp();
  insert into app_private.payments(order_id,provider_payment_id,amount_paise,currency,state,verified_at)
    values(o.id,ref,o.total_paise,'INR','captured',stamp) on conflict do nothing;
  select * into strict p from app_private.payments where provider_payment_id=ref for update;
  if p.order_id<>o.id or p.amount_paise<>o.total_paise then
    perform app_private.gateway_case('binding',o.id,ref);
    return 'review';
  end if;
  if p.id=o.accepted_payment_id or exists(select from app_private.refunds where payment_id=p.id)
    then return 'done'; end if;
  update app_private.payments set state='captured',verified_at=stamp where id=p.id and state<>'captured';
  late := not exists(select from app_private.reservations where order_id=o.id and state='held' and expires_at>stamp);
  update app_private.reservations set state='expired',changed_at=stamp
    where order_id=o.id and state='held' and expires_at<=stamp;

  if o.state='cancelled' then why:='cancelled';
  elsif o.accepted_payment_id is not null then why:='duplicate';
  elsif o.state='payment_review' then why:='unavailable';
  elsif not exists(select from app_private.order_items where order_id=o.id)
    or exists (
      select from app_private.order_items l left join app_private.inventory i using(product_id)
      where l.order_id=o.id and (i.on_hand is null or i.on_hand < l.quantity + (
        select coalesce(sum(other.quantity),0) from app_private.order_items other
        join app_private.reservations r using(order_id)
        where other.product_id=l.product_id and other.order_id<>o.id and r.state='held' and r.expires_at>stamp
      ))
    ) then why:='unavailable';
  end if;

  if why is not null then
    insert into app_private.refunds(payment_id,request_key,business_key,amount_paise,reason_code,origin)
      values(p.id,gen_random_uuid(),'full',p.amount_paise,why,'automatic');
    if why='unavailable' then
      update app_private.orders set state='payment_review',updated_at=stamp where id=o.id;
    end if;
    perform app_private.gateway_case(why,o.id,ref,stamp+interval '1 hour');
    insert into app_private.email_outbox(order_id,event_key,template,recipient,message_data)
      values(o.id,'review:'||ref,'review',o.contact_email,jsonb_build_object('reason',why));
    insert into app_private.order_history(order_id,event_key,kind,to_state,reason_code)
      values(o.id,'refund:'||ref,'refund','requested',why);
    return 'done';
  end if;

  if late then
    insert into app_private.reservations(order_id,kind,attempt,state) values(o.id,'late',2,'consumed');
  else
    update app_private.reservations set state='consumed',changed_at=stamp where order_id=o.id and state='held';
  end if;
  with changed as (
    update app_private.inventory i set on_hand=i.on_hand-l.quantity from app_private.order_items l
    where l.order_id=o.id and l.product_id=i.product_id returning i.product_id,i.on_hand,l.quantity
  )
  insert into app_private.inventory_movements(product_id,order_id,event_key,kind,delta,balance_after)
    select product_id,o.id,'capture:'||ref,'consumption',-quantity,on_hand from changed;
  update app_private.orders set state='confirmed',accepted_payment_id=p.id,updated_at=stamp where id=o.id;
  insert into app_private.order_history(order_id,event_key,kind,from_state,to_state)
    values(o.id,'capture:'||ref,'order',o.state,'confirmed');
  insert into app_private.email_outbox(order_id,event_key,template,recipient,message_data)
    select o.id,t||':'||o.id,t,o.contact_email,'{}' from unnest(array['confirmation','invoice']) t;
  return 'done';
end $$;

create function api.payment_engine(operation text, args jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog set lock_timeout='750ms' as $$
declare
  o app_private.orders;
  e app_private.webhook_events;
  p app_private.payments;
  r app_private.refunds;
  f jsonb := args->'facts';
  outcome text := 'pending';
  deadline timestamptz;
begin
  if operation='receive' then
    insert into app_private.webhook_events(event_id,kind,body_digest,entity_ref,provider_order_ref,facts)
      values(args->>'event',f->>'kind',args->>'digest',f->>'payment',f->>'gateway',f)
      on conflict do nothing;
    select * into strict e from app_private.webhook_events where event_id=args->>'event' for update;
    if e.body_digest<>args->>'digest' then
      perform app_private.gateway_case('event_collision',null,e.event_id);
      return '{"state":"review"}';
    end if;
    if e.state in ('done','review') then return jsonb_build_object('state',e.state); end if;
    if e.kind in ('payment.captured','order.paid') and f->>'status'='captured' then
      begin
        outcome := app_private.capture_payment(f);
      exception when lock_not_available then outcome:='pending';
      end;
    elsif e.kind like 'payment.dispute.%' then
      deadline:=to_timestamp((f->>'respondBy')::bigint);
      select * into p from app_private.payments where provider_payment_id=e.entity_ref;
      perform app_private.gateway_case('dispute',p.order_id,f->>'dispute',coalesce(deadline,now()));
      if found and p.id is not null and f->>'stage' in ('retrieval','chargeback','pre_arbitration','arbitration') then
        perform 1 from app_private.orders where id=p.order_id for update;
        insert into app_private.payment_disputes(payment_id,provider_dispute_id,stage,status,respond_by,evidence_refs)
          values(p.id,f->>'dispute',f->>'stage',f->>'disputeStatus',deadline,'{}')
          on conflict(provider_dispute_id) do update set hold=true,
            respond_by=least(app_private.payment_disputes.respond_by,excluded.respond_by), updated_at=now()
            where app_private.payment_disputes.payment_id=excluded.payment_id;
        outcome:='review';
      end if;
    end if;
    update app_private.webhook_events set state=outcome where event_id=e.event_id;
    return jsonb_build_object('state',outcome);
  elsif operation='capture' then
    return jsonb_build_object('state',app_private.capture_payment(f));
  elsif operation='claim' then
    update app_private.gateway_checks set due_at=now()+interval '5 minutes',attempts=attempts+1
      where order_id=(select order_id from app_private.gateway_checks where due_at<=now()
        order by due_at limit 1 for update skip locked) returning order_id into o.id;
    if not found then return '{}'; end if;
    select * into strict o from app_private.orders where id=o.id;
  elsif operation='inbox' then
    update app_private.webhook_events set attempts=attempts+1,state='processing',
      lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes'
      where event_id=(select event_id from app_private.webhook_events
        where state in ('pending','retry','processing') and due_at<=now() and coalesce(lease_until,now())<=now()
        order by due_at limit 1 for update skip locked)
      returning * into e;
    if not found then return '{}'; end if;
    return jsonb_build_object('event',e.event_id,'token',e.lease_token,'facts',e.facts);
  elsif operation='resolve' then
    select * into e from app_private.webhook_events where event_id=args->>'event'
      and lease_token=(args->>'token')::uuid and state='processing' for update;
    if not found then return '{}'; end if;
    select * into o from app_private.orders where provider_order_id=f->>'gateway' for update;
    if f->>'payment' is distinct from e.entity_ref or e.provider_order_ref<>f->>'gateway'
        or f->>'amount' is distinct from o.total_paise::text or f->>'currency' is distinct from 'INR'
        or e.kind like 'payment.dispute.%' then
      outcome:='review';
    elsif f->>'status'='captured' then
      outcome:=app_private.capture_payment(f);
    elsif o.id is not null and f->>'status' in ('authorized','failed','created') then
      insert into app_private.payments(order_id,provider_payment_id,amount_paise,currency,state,verified_at)
        values(o.id,e.entity_ref,o.total_paise,'INR',f->>'status',now()) on conflict do nothing;
      outcome:=case when e.kind in ('payment.captured','order.paid') then 'review' else 'done' end;
    end if;
    if e.kind like 'refund.%' then
      select * into p from app_private.payments where provider_payment_id=e.entity_ref and order_id=o.id for update;
      if p.state='captured' and args->>'refund' = e.facts->>'refund' and args->>'refundPayment'=e.entity_ref
          and args->>'refundCurrency'='INR' and args->>'refundState' in ('processed','failed','pending')
          and (args->>'refundAmount')::bigint between 1 and p.amount_paise then
        select * into r from app_private.refunds where payment_id=p.id and
          (provider_refund_id=args->>'refund' or request_key::text=args->>'receipt') limit 1;
        if found and r.amount_paise=(args->>'refundAmount')::bigint and
            (r.provider_refund_id is null or r.provider_refund_id=args->>'refund') then
          update app_private.refunds set provider_refund_id=args->>'refund',state=args->>'refundState',updated_at=now()
            where id=r.id and state<>'processed';
        elsif not found and not exists(select from app_private.refunds where payment_id=p.id and state in ('submitting','unknown')) then
          insert into app_private.refunds(payment_id,request_key,business_key,provider_refund_id,amount_paise,reason_code,origin,state)
            values(p.id,gen_random_uuid(),'external:'||(args->>'refund'),args->>'refund',(args->>'refundAmount')::bigint,
              'external','dashboard',args->>'refundState');
          perform app_private.gateway_case('dashboard_refund',o.id,args->>'refund');
        else outcome:='review';
        end if;
      else outcome:='review';
      end if;
    end if;
    if outcome='pending' and e.attempts>=5 then outcome:='review'; end if;
    if outcome='review' then perform app_private.gateway_case('unresolved_event',o.id,e.event_id); end if;
    update app_private.webhook_events set state=outcome,lease_token=null,lease_until=null,due_at=now()+interval '2 minutes'
      where event_id=e.event_id;
    return '{}';
  elsif operation='refund' then
    select * into r from app_private.refunds where origin='automatic'
      and state in ('requested','submitting','unknown','pending') and coalesce(next_attempt_at,now())<=now()
      order by created_at limit 1 for update skip locked;
    if not found then return '{}'; end if;
    select * into strict p from app_private.payments where id=r.payment_id for update;
    if p.state<>'captured' or p.amount_paise<>r.amount_paise or exists(
      select from app_private.refunds where payment_id=p.id and id<>r.id and state<>'failed'
    ) or exists(select from app_private.payment_disputes where payment_id=p.id and hold) then
      perform app_private.gateway_case('refund_hold',p.order_id,p.provider_payment_id);
      update app_private.refunds set next_attempt_at=now()+interval '1 hour' where id=r.id;
      return '{}';
    end if;
    update app_private.refunds set next_attempt_at=now()+interval '5 minutes',updated_at=now(),
      state=case when provider_refund_id is null then 'submitting' else 'pending' end where id=r.id;
    return jsonb_build_object('payment',p.provider_payment_id,'key',r.request_key,
      'amount',r.amount_paise,'refund',r.provider_refund_id);
  elsif operation='refund_result' then
    select * into strict r from app_private.refunds where request_key=(args->>'key')::uuid and origin='automatic' for update;
    select * into strict p from app_private.payments where id=r.payment_id;
    if r.state='processed' then return '{}'; end if;
    if f->>'payment' is distinct from p.provider_payment_id or f->>'amount' is distinct from r.amount_paise::text
      or coalesce(f->>'refund','') !~ '^rfnd_[A-Za-z0-9]+$' or f->>'refund'<>r.provider_refund_id
      or coalesce(f->>'status','') not in ('pending','processed','failed') then
      perform app_private.gateway_case('refund_conflict',p.order_id,p.provider_payment_id);
      update app_private.refunds set state='unknown',next_attempt_at='infinity' where id=r.id;
    else
      update app_private.refunds set state=f->>'status',provider_refund_id=f->>'refund',updated_at=now() where id=r.id;
      if f->>'status'='failed' then perform app_private.gateway_case('refund_failed',p.order_id,p.provider_payment_id); end if;
    end if;
    return '{}';
  else
    select * into strict o from app_private.orders where id=(args->>'order')::uuid for update;
    if operation in ('begin','lookup') then
      if o.user_id is null or o.user_id is distinct from (args->>'buyer')::uuid then raise insufficient_privilege; end if;
      if operation='begin' then
        if o.state<>'awaiting_payment' or not exists(select from app_private.reservations
          where order_id=o.id and state='held' and expires_at>clock_timestamp())
          or not exists(select from app_private.store_controls where not paused) then return '{}'; end if;
        if o.gateway_state='new' then
          update app_private.orders set gateway_state='creating',updated_at=now() where id=o.id;
          insert into app_private.gateway_checks(order_id,due_at) values(o.id,now()+interval '1 minute');
        end if;
      end if;
    elsif operation='link' then
      if o.gateway_state not in ('creating','unknown') or f->>'receipt' is distinct from o.receipt
        or f->>'amount' is distinct from o.total_paise::text or f->>'currency' is distinct from 'INR'
        or coalesce(f->>'gateway','') !~ '^order_[A-Za-z0-9]+$' then raise invalid_parameter_value; end if;
      update app_private.orders set provider_order_id=f->>'gateway',gateway_state='linked',updated_at=now() where id=o.id;
      return '{}';
    elsif operation='uncertain' then
      update app_private.orders set gateway_state='unknown' where id=o.id and gateway_state='creating';
      if found or o.gateway_state='unknown' then perform app_private.gateway_case('ambiguous_order',o.id,o.receipt); end if;
      return '{}';
    else raise invalid_parameter_value;
    end if;
  end if;
  return jsonb_build_object('order',o.id,'state',o.gateway_state,'gateway',o.provider_order_id,'receipt',o.receipt,'amount',o.total_paise);
end $$;

grant create on schema app_private, api to atelier_payments;
alter function app_private.gateway_case(text,uuid,text,timestamptz) owner to atelier_payments;
alter function app_private.capture_payment(jsonb) owner to atelier_payments;
alter function api.payment_engine(text,jsonb) owner to atelier_payments;
revoke create on schema app_private, api from atelier_payments;
revoke all on function app_private.gateway_case(text,uuid,text,timestamptz), app_private.capture_payment(jsonb),
  api.payment_engine(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function api.payment_engine(text,jsonb) to service_role;

grant select(kind,order_id,provider_ref,next_action_at,state) on app_private.reconciliation_cases to atelier_routines;
create policy owner_reviews on app_private.reconciliation_cases for select to atelier_routines using (api.owner_access());
create function api.payment_reviews() returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if api.owner_access() is not true then raise insufficient_privilege; end if;
  return (select jsonb_agg(c) from (
    select kind,order_id,provider_ref,next_action_at from app_private.reconciliation_cases
      where state<>'resolved' order by next_action_at limit 100) c);
end $$;
grant create on schema api to atelier_routines;
alter function api.payment_reviews() owner to atelier_routines;
revoke create on schema api from atelier_routines;
revoke all on function api.payment_reviews() from public,anon,service_role;
grant execute on function api.payment_reviews() to authenticated;
