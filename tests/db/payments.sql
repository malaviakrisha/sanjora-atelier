-- Run against Phase 5's reserved two-item basket inside its isolated transaction.
do $$
declare
  o app_private.orders;
  a jsonb;
  f jsonb;
  e jsonb;
  result jsonb;
begin
  select * into strict o from app_private.orders where id=current_setting('test.order')::uuid;
  a:=jsonb_build_object('order',o.id,'buyer',o.user_id);
  begin
    perform api.payment_engine('begin',a||jsonb_build_object('buyer',gen_random_uuid()));
    raise exception 'wrong buyer allowed';
  exception when insufficient_privilege then null;
  end;
  assert api.payment_engine('begin',a)->>'state'='new';
  assert api.payment_engine('begin',a)->>'state'='creating';
  perform api.payment_engine('uncertain',a);
  assert api.payment_engine('begin',a)->>'state'='unknown';
  f:=jsonb_build_object('gateway','order_test','amount',o.total_paise,'currency','INR','receipt',o.receipt,
    'status','captured','captured',true,'payment','pay_first','kind','payment.captured');
  begin
    perform api.payment_engine('link',a||jsonb_build_object('facts',f||'{"amount":1}'));
    raise exception 'wrong amount accepted';
  exception when invalid_parameter_value then null;
  end;
  perform api.payment_engine('link',a||jsonb_build_object('facts',f));
  assert api.payment_engine('begin',a)->>'gateway'='order_test';
  e:=jsonb_build_object('event','evt1','facts',f,'digest','digest1');
  assert api.payment_engine('capture',jsonb_build_object('facts',f||'{"currency":"USD"}'))->>'state'='review';
  assert not exists(select from app_private.payments);
  -- Each exception rolls back just that scenario.
  for scenario in 1..4 loop
    begin
      if scenario in (2,3) then perform pg_temp.age(o.id,now()); end if;
      if scenario=3 then update app_private.inventory set on_hand=0 where product_id in
        (select product_id from app_private.order_items where order_id=o.id); end if;
      if scenario=4 then
        update app_private.reservations set state='released' where order_id=o.id;
        update app_private.orders set state='cancelled' where id=o.id;
      end if;
      result:=api.payment_engine('receive',e);
      assert result->>'state'='done';
      assert api.payment_engine('receive',e)=result;
      assert api.payment_engine('receive',e||'{"digest":"other"}')->>'state'='review';
      assert api.payment_engine('capture',e)=result;
      if scenario in (1,2) then
        assert (select state='confirmed' from app_private.orders where id=o.id);
        assert (select count(*)=2 from app_private.inventory_movements where order_id=o.id);
        assert (select kind=case when scenario=2 then 'late' else 'checkout' end
          from app_private.reservations where order_id=o.id and state='consumed');
        perform api.payment_engine('capture',jsonb_build_object('facts',f||'{"payment":"pay_second"}'));
      else
        assert not exists(select from app_private.inventory_movements where order_id=o.id);
        assert (select state=case when scenario=3 then 'payment_review' else 'cancelled' end from app_private.orders where id=o.id);
      end if;
      assert (select count(*)=1 and sum(amount_paise)=o.total_paise from app_private.refunds);
      result:=api.payment_engine('refund','{}');
      assert result->>'key' is not null and api.payment_engine('refund','{}')='{}';
      perform api.payment_engine('refund_result',result||jsonb_build_object('facts',result||'{"status":"processed","refund":"rfnd_test"}'));
      assert (select state='processed' from app_private.refunds);
      assert (select count(*)=1 from app_private.email_outbox where template='refund' and message_data->>'stage'='requested');
      assert (select count(*)=1 from app_private.email_outbox where template='refund' and message_data->>'stage'='processed');
      if scenario=1 then
        perform api.payment_engine('receive',jsonb_build_object('event','evt2','digest','two','facts',
          f||'{"kind":"payment.authorized","status":"authorized"}'));
        result:=api.payment_engine('inbox','{}');
        assert result->>'event'='evt2';
        perform api.payment_engine('resolve',result||jsonb_build_object('facts',f));
        assert (select state='done' from app_private.webhook_events where event_id='evt2');
        perform api.payment_engine('receive',jsonb_build_object('event','evt3','digest','three','facts',
          f||'{"kind":"payment.dispute.created","dispute":"disp_one","stage":"chargeback","disputeStatus":"open","respondBy":1900000000}'));
        assert (select hold and respond_by=to_timestamp(1900000000) from app_private.payment_disputes);
      end if;
      raise sqlstate 'ZX001';
    exception when sqlstate 'ZX001' then null;
    end;
  end loop;
end $$;
rollback;
