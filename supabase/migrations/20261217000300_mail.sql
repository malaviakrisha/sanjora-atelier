-- Commerce mail is separate from Supabase Auth SMTP. No provider I/O under locks.
create role atelier_mail nologin noinherit nobypassrls;
grant usage on schema app_private,api to atelier_mail;

alter table app_private.email_outbox
  add column request_body text check (octet_length(request_body)<=131072),
  add column first_send_at timestamptz,
  add column accepted_at timestamptz,
  add column issue text,
  add column daily_used integer check (daily_used>=0),
  add column monthly_used integer check (monthly_used>=0),
  add column observed_at timestamptz,
  add constraint no_retained_body check(redacted_at is null or request_body is null);
create index mail_retention on app_private.email_outbox(created_at) where redacted_at is null;
create index mail_quotas on app_private.email_outbox(observed_at desc) where observed_at is not null;
create index mail_recovery on app_private.email_outbox(lease_until) where state='processing';

-- Do not replay a pre-migration attempt with unknown acceptance or payload.
update app_private.email_outbox set state='review',issue='legacy',lease_until=null,lease_token=null
  where state in ('processing','retry') or (state='pending' and attempts>0);

create function app_private.protect_mail() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
  if tg_op='DELETE' or old.redacted_at is not null or
    (old.id,old.order_id,old.event_key,old.template,old.created_at) is distinct from
    (new.id,new.order_id,new.event_key,new.template,new.created_at) or
    (old.provider_message_id is not null and old.provider_message_id is distinct from new.provider_message_id) or
    (old.first_send_at is not null and old.first_send_at is distinct from new.first_send_at) or
    (old.state='sent' and new.state<>'sent') or new.attempts<old.attempts then
    raise check_violation;
  end if;
  if new.redacted_at is not null then
    if current_user<>'atelier_mail' or clock_timestamp()<old.created_at+interval '90 days'
      or new.recipient is not null or new.message_data is not null or new.request_body is not null then
      raise check_violation;
    end if;
  elsif (old.recipient,old.message_data) is distinct from (new.recipient,new.message_data)
    or (old.request_body is not null and new.request_body is distinct from old.request_body) then
    raise check_violation;
  end if;
  return new;
end $$;
revoke all on function app_private.protect_mail() from public,anon,authenticated,service_role;
drop trigger freeze_fields on app_private.email_outbox;
create trigger protect_mail before update or delete on app_private.email_outbox
  for each row execute function app_private.protect_mail();

grant select,insert,update(state,attempts,due_at,lease_token,lease_until,provider_message_id,
  request_body,first_send_at,accepted_at,issue,recipient,message_data,redacted_at,daily_used,monthly_used,observed_at)
  on app_private.email_outbox to atelier_mail;
create policy mail_service on app_private.email_outbox to atelier_mail using(true) with check(true);
grant select(order_id,user_id,kind,state) on app_private.privacy_requests to atelier_mail;
create policy mail_holds on app_private.privacy_requests for select to atelier_mail using(kind='hold');
grant select(id,contact_email,user_id) on app_private.orders to atelier_mail;
grant select(id,order_id) on app_private.payments to atelier_mail;
create policy mail_order on app_private.orders for select to atelier_mail using(true);
create policy mail_payment on app_private.payments for select to atelier_mail using(true);
grant insert on app_private.admin_audit to atelier_mail;
create policy mail_audit on app_private.admin_audit for insert to atelier_mail with check(true);

-- Only committed state transitions create mail. Dashboard imports never imply initiation here.
create function app_private.queue_notice() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare target uuid; kind text; key text; data jsonb:='{}';
begin
  if tg_table_name='shipments' then
    if new.state<>'delivered' then return new; end if;
    target:=new.order_id; kind:='delivery'; key:='delivered:'||target;
  elsif tg_table_name='refunds' then
    if new.state not in ('requested','processed') or (new.state='requested' and new.origin='dashboard') then return new; end if;
    select order_id into strict target from app_private.payments where id=new.payment_id;
    kind:='refund'; key:='refund:'||new.id||':'||new.state;
    data:=jsonb_build_object('stage',new.state,'amount',new.amount_paise);
  else raise insufficient_privilege;
  end if;
  insert into app_private.email_outbox(order_id,event_key,template,recipient,message_data)
    select target,key,kind,contact_email,data from app_private.orders where id=target and contact_email is not null
    on conflict(event_key) do nothing;
  return new;
end $$;
create trigger refund_notice after insert or update of state on app_private.refunds
  for each row execute function app_private.queue_notice();
create trigger delivered_notice after insert or update of state on app_private.shipments
  for each row execute function app_private.queue_notice();

create function api.mail_worker(op text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=pg_catalog set lock_timeout='1s' as $$
declare
  t timestamptz:=clock_timestamp();
  m app_private.email_outbox;
  amount int;
  reason text:=args->>'reason';
  delay_seconds integer;
begin
  if op='sweep' then
    with expired as (
      select e.id from app_private.email_outbox e where redacted_at is null and created_at<=t-interval '90 days'
        and not exists(select from app_private.privacy_requests h where h.kind='hold'
          and h.state not in ('completed','declined') and (h.order_id=e.order_id or
          h.user_id=(select user_id from app_private.orders where id=e.order_id)))
        and coalesce(lease_until,t)<=t order by created_at limit 100 for update skip locked
    )
    update app_private.email_outbox e set recipient=null,message_data=null,request_body=null,redacted_at=t,
      lease_token=null,lease_until=null,state=case when state='sent' then 'sent' else 'review' end,
      issue=case when state='sent' then null else 'expired' end
      from expired where e.id=expired.id;
    get diagnostics amount=row_count;
    -- Stop before the provider window ends, including when the worker was down.
    with stale as (
      select id from app_private.email_outbox where state in ('pending','processing','retry')
        and (attempts>=6 or first_send_at<=t-interval '23 hours 50 minutes')
        and coalesce(lease_until,t)<=t order by created_at limit 100 for update skip locked
    )
    update app_private.email_outbox e set state='review',lease_token=null,lease_until=null,
      issue=case when first_send_at<=t-interval '23 hours 50 minutes' then 'ambiguous' else 'exhausted' end
      from stale where e.id=stale.id;
    return jsonb_build_object('redacted',amount);
  elsif op='claim' then
    select * into m from app_private.email_outbox
      where ((state in ('pending','retry') and due_at<=t) or (state='processing' and lease_until<=t))
        and attempts<6 and created_at>t-interval '90 days' and redacted_at is null
        and (first_send_at is null or first_send_at>t-interval '23 hours 50 minutes')
      order by (template='review') desc,due_at,id limit 1 for update skip locked;
    if not found then return '{}'; end if;
    update app_private.email_outbox set state='processing',attempts=attempts+1,
      lease_until=t+interval '90 seconds',lease_token=gen_random_uuid()
      where id=m.id returning * into m;
    return jsonb_build_object('id',m.id,'token',m.lease_token,'event',m.event_key,'template',m.template,
      'order',m.order_id,'recipient',m.recipient,'data',m.message_data,'body',m.request_body);
  end if;
  select * into m from app_private.email_outbox where id=(args->>'id')::uuid
    and state='processing' and lease_token=(args->>'token')::uuid for update;
  if not found or m.lease_until<=clock_timestamp() then return '{"status":"stale"}'; end if;
  if op='prepare' then
    if m.lease_until<=clock_timestamp()+interval '15 seconds' or m.created_at<=t-interval '90 days'
      or m.first_send_at<=t-interval '23 hours 50 minutes' then return '{"status":"stale"}'; end if;
    if m.template='invoice' or args->>'body' is null or (args->>'body')::jsonb->>'to' is distinct from m.recipient
      or (m.request_body is not null and m.request_body is distinct from args->>'body') then raise invalid_parameter_value; end if;
    update app_private.email_outbox set request_body=args->>'body',first_send_at=coalesce(first_send_at,t) where id=m.id;
    return '{"status":"ready"}';
  elsif op<>'finish' or op is null then raise invalid_parameter_value;
  end if;
  if reason='accepted' then
    if m.request_body is null or coalesce(args->>'provider','') !~ '^[A-Za-z0-9_-]{1,128}$' then raise invalid_parameter_value; end if;
    m.state:='sent';
  elsif reason in ('timeout','throttled','outage','concurrent') then
    delay_seconds:=greatest(least(86400,coalesce((args->>'retryAfter')::integer,0)),
      (30*power(2,m.attempts-1)+random()*15)::integer);
    if m.attempts>=6 then m.state:='review'; reason:='exhausted';
    elsif m.first_send_at+interval '23 hours 50 minutes'<=t+make_interval(secs=>delay_seconds) then
      m.state:='review'; reason:='ambiguous';
    else m.state:='retry';
    end if;
  elsif reason in ('invalid','suppressed','quota','conflict','unapproved','invoice_pending','configuration','rejected')
    then m.state:='review';
  else raise invalid_parameter_value;
  end if;
  update app_private.email_outbox set state=m.state,lease_token=null,lease_until=null,
    issue=case when m.state='sent' then null else reason end,
    accepted_at=case when m.state='sent' then t end,
    provider_message_id=case when m.state='sent' then args->>'provider' end,
    due_at=case when m.state='retry' then t+make_interval(secs=>delay_seconds) else due_at end,
    daily_used=(args->>'daily')::integer,monthly_used=(args->>'monthly')::integer,
    observed_at=case when (args->>'daily') is not null or (args->>'monthly') is not null then t end
    where id=m.id;
  return jsonb_build_object('status',m.state);
end $$;

-- Only redacted operational fields leave this function. A retry reuses the original
-- body and key, and cannot bypass the worker's allowlist or a terminal outcome.
create function app_private.inspect_mail(actor uuid,target uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare t timestamptz:=clock_timestamp(); items jsonb; usage_stats jsonb;
begin
  if target is not null then
    update app_private.email_outbox set state='retry',due_at=t,issue=null
      where id=target and redacted_at is null and provider_message_id is null
        and created_at>t-interval '90 days' and state='review' and attempts<6
        and (first_send_at is null or first_send_at>t-interval '23 hours 50 minutes')
        and issue in ('quota','configuration','unapproved','rejected');
    if not found then return '{"status":"blocked"}'; end if;
    insert into app_private.admin_audit(actor_id,actor_kind,operation,target_type,target_ref,request_id,change_summary)
      values(actor,'owner','mail_retry','email_outbox',target::text,gen_random_uuid(),'{}');
    return '{"status":"queued"}';
  end if;
  select jsonb_agg(x) into items from (
    select id,order_id,template,created_at,state,attempts,issue,
      template='review' and created_at<=t-interval '1 hour' overdue,
      state='review' and attempts<6 and issue in ('quota','configuration','unapproved','rejected')
        and (first_send_at is null or first_send_at>t-interval '23 hours 50 minutes') retryable
    from app_private.email_outbox where state<>'sent' and redacted_at is null
    order by (template='review') desc, (state='review') desc,created_at limit 100
  ) x;
  select jsonb_build_object('daily',daily_used,'monthly',monthly_used,'at',observed_at)
    into usage_stats from app_private.email_outbox where observed_at is not null order by observed_at desc limit 1;
  return jsonb_build_object('items',coalesce(items,'[]'),'usage',usage_stats);
end $$;

create function api.mail_review(target uuid default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if api.owner_access() is not true then raise insufficient_privilege; end if;
  if target is not null and not exists(
    select from jsonb_array_elements(current_setting('request.jwt.claims',true)::jsonb->'amr') m
      where m->>'method' in ('totp','mfa/totp') and (m->>'timestamp')::numeric between
      extract(epoch from clock_timestamp())-300 and extract(epoch from clock_timestamp())
  ) then return '{"status":"reauth"}'; end if;
  return app_private.inspect_mail(app_private.session_user_id(),target);
end $$;
grant create on schema api,app_private to atelier_mail;
grant create on schema api to atelier_routines;
alter function app_private.queue_notice() owner to atelier_mail;
alter function app_private.inspect_mail(uuid,uuid) owner to atelier_mail;
alter function api.mail_worker(text,jsonb) owner to atelier_mail;
alter function api.mail_review(uuid) owner to atelier_routines;
revoke create on schema api,app_private from atelier_mail;
revoke create on schema api from atelier_routines;
revoke all on function app_private.queue_notice(),app_private.inspect_mail(uuid,uuid),
  api.mail_worker(text,jsonb),api.mail_review(uuid) from public,anon,authenticated,service_role;
grant execute on function app_private.inspect_mail(uuid,uuid) to atelier_routines;
grant execute on function api.mail_worker(text,jsonb) to service_role;
grant execute on function api.mail_review(uuid) to authenticated;
