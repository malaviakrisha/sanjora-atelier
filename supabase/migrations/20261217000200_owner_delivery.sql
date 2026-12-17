-- Ready to Ship is the existing packed state. Preserve older AWB rows and audit history.
-- Replace the function body without changing the private owner or execute grants.
revoke update(carrier,tracking_ref,tracking_url,awb_at) on app_private.shipments from atelier_orders;
revoke select on app_private.tracking_rules from atelier_orders;

create or replace function app_private.order_workflow(actor uuid,op text,target uuid,fields jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
  o app_private.orders;
  s app_private.shipments;
  p app_private.payments;
  result jsonb;
  stamp timestamptz;
  previous text;
  balance bigint;
  staff boolean := op in ('manage','inspect','contact','pause','resume','processing','packed',
    'shipped','delivered','returned','restock');
begin
  if actor is null or op is null or jsonb_typeof(fields) is distinct from 'object' then raise insufficient_privilege; end if;
  if fields<>'{}' then raise invalid_parameter_value;
  end if;
  if op='awb_recorded' then return '{"status":"blocked"}'; end if;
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
        and previous in ('unshipped','processing'),
      'items',(select jsonb_agg(jsonb_build_object('name',name_snapshot,'unit',unit_paise,'quantity',quantity)
        order by product_id) from app_private.order_items where order_id=target),
      'timeline',(select jsonb_agg(jsonb_build_object('at',created_at,'kind',kind,'state',to_state)
        order by created_at,id) from app_private.order_history where order_id=target
        and kind in ('order','shipment','reservation','refund')),
      'refunds',(select jsonb_agg(jsonb_build_object('state',r.state,'amount',r.amount_paise))
        from app_private.refunds r join app_private.payments m on m.id=r.payment_id where m.order_id=target));
  end if;

  if op in ('cancel','restock') then
    if op='cancel' then
      if o.state='cancelled' then return '{"status":"saved"}'; end if;
      if o.state not in ('confirmed','awaiting_payment') or s.awb_at is not null or s.handoff_at is not null
        or previous not in ('unshipped','processing') then return '{"status":"cutoff"}'; end if;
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
    if (previous,op) not in (('unshipped','processing'),('processing','packed'),('packed','shipped'),
      ('awb_recorded','shipped'),('shipped','delivered'),('shipped','returned')) then return '{"status":"blocked"}'; end if;
    if op in ('processing','packed','shipped') then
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
    -- The owner starts delivery directly. Older AWB records already queued an email.
    if op='shipped' and previous='packed' then
      insert into app_private.email_outbox(order_id,event_key,template,recipient,message_data)
        values(target,'delivery:'||target,'shipping',o.contact_email,'{"method":"owner"}');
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
