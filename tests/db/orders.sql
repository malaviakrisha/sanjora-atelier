-- Synthetic owner delivery with a Phase 5 reservation. Everything rolls back.
create function pg_temp.operator() returns void language plpgsql as $$
begin
  perform pg_temp.buyer(3);
  perform set_config('request.jwt.claims',(current_setting('request.jwt.claims')::jsonb ||
    jsonb_build_object('amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',extract(epoch from now())))))::text,true);
end $$;
do $$
declare t uuid:=current_setting('test.order')::uuid; a jsonb; f jsonb; data jsonb;
begin
  perform pg_temp.buyer(2);
  assert api.orders_action('detail',t)->>'status'='missing';
  assert api.orders_action('cancel',t)->>'status'='missing';
  begin
    perform api.orders_action('manage');
    raise exception 'owner boundary failed';
  exception when insufficient_privilege then null;
  end;
  perform pg_temp.buyer(1);
  assert jsonb_array_length(api.orders_action('list')->'orders')=1;
  perform api.orders_action('erasure');
  perform api.orders_action('erasure');
  assert (select count(*)=1 from app_private.privacy_requests where kind='erasure');
  begin
    assert api.orders_action('cancel',t)->>'status'='saved';
    assert (select state='released' from app_private.reservations where order_id=t);
    assert not exists(select from app_private.refunds);
    raise sqlstate 'ZX001';
  exception when sqlstate 'ZX001' then null;
  end;
  select jsonb_build_object('order',id,'buyer',user_id),
    jsonb_build_object('gateway','order_test','payment','pay_test','amount',total_paise,'currency','INR',
      'receipt',receipt,'status','captured','captured',true,'kind','payment.captured')
    into a,f from app_private.orders where id=t;
  perform api.payment_engine('begin',a);
  perform api.payment_engine('link',a||jsonb_build_object('facts',f));
  perform pg_temp.buyer(3);
  assert api.orders_action('pause')->>'status'='reauth';
  perform pg_temp.operator();
  assert api.orders_action('pause')->>'status'='saved';
  assert api.payment_engine('begin',a)='{}';
  assert api.payment_engine('receive',jsonb_build_object('event','pay1','digest','sample','facts',f))->>'state'='done';
  assert api.orders_action('resume')->>'status'='saved';
  assert api.orders_action('contact',t)->>'email'='buyer1@example.test';
  assert exists(select from app_private.admin_audit where operation='contact');
  assert api.orders_action('shipped',t)->>'status'='blocked';
  assert api.orders_action('processing',t)->>'status'='saved';
  perform pg_temp.buyer(1);
  assert (api.orders_action('detail',t)->>'cancellable')::boolean;
  begin
    perform pg_temp.buyer(1);
    assert api.orders_action('cancel',t)->>'status'='saved';
    assert api.orders_action('cancel',t)->>'status'='saved';
    assert (select count(*)=1 and sum(amount_paise)=100000 from app_private.refunds);
    assert (select count(*)=2 from app_private.inventory_movements where order_id=t and kind='restock');
    perform pg_temp.operator();
    assert api.orders_action('packed',t)->>'status'='blocked';
    raise sqlstate 'ZX001';
  exception when sqlstate 'ZX001' then null;
  end;
  perform pg_temp.operator();
  assert api.orders_action('packed',t)->>'status'='saved';
  assert api.orders_action('awb_recorded',t)->>'status'='blocked';
  assert not exists(select from app_private.email_outbox where template='shipping');
  perform pg_temp.buyer(1);
  data:=api.orders_action('detail',t);
  assert data->>'url' is null and data->>'shipment'='packed' and not (data->>'cancellable')::boolean;
  assert data->>'email' is null and jsonb_array_length(data->'items')=2;
  assert api.orders_action('cancel',t)->>'status'='cutoff';
  perform pg_temp.operator();
  begin
    insert into app_private.payment_disputes(payment_id,provider_dispute_id,stage,status,evidence_refs)
      select accepted_payment_id,'disp_test','chargeback','open','{}' from app_private.orders where id=t;
    assert api.orders_action('shipped',t)->>'status'='hold';
    raise sqlstate 'ZX001';
  exception when sqlstate 'ZX001' then null;
  end;
  assert api.orders_action('shipped',t)->>'status'='saved';
  assert api.orders_action('shipped',t)->>'status'='saved';
  assert (select count(*)=1 from app_private.email_outbox where template='shipping' and message_data->>'method'='owner');
  assert (select awb_at is null and handoff_at is not null and tracking_ref is null from app_private.shipments where order_id=t);
  assert api.orders_action('restock',t)->>'status'='blocked';
  assert api.orders_action('returned',t)->>'status'='saved';
  assert not exists(select from app_private.inventory_movements where order_id=t and kind='restock');
  assert api.orders_action('restock',t)->>'status'='saved';
  assert api.orders_action('restock',t)->>'status'='blocked';
  assert (select count(*)=2 from app_private.inventory_movements where order_id=t and kind='restock');
end $$;
rollback;
