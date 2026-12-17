-- Run against an isolated reserved basket. The provider ID represents a synthetic acceptance.
do $$
declare t uuid:=current_setting('test.order')::uuid; job jsonb; again jsonb; body jsonb;
  before_stock bigint; key text:='review:'||t; claimed uuid;
begin
  select sum(on_hand) into before_stock from app_private.inventory;
  insert into app_private.email_outbox(order_id,event_key,template,recipient,message_data,created_at)
    values(t,key,'review','buyer@example.test','{}',now()-interval '61 minutes');
  perform pg_temp.buyer(1);
  begin
    perform api.mail_review();
    raise exception 'buyer permitted';
  exception when insufficient_privilege then null;
  end;
  perform pg_temp.buyer(3);
  assert (api.mail_review()->'items'->0->>'overdue')::boolean;
  assert api.mail_review()::text not like '%buyer@example.test%';
  job:=api.mail_worker('claim');
  claimed:=(job->>'id')::uuid;
  assert job->>'event'=key and api.mail_worker('claim')='{}';
  body:=jsonb_build_object('body','{"to":"buyer@example.test","text":"test"}');
  assert api.mail_worker('prepare',job||body)->>'status'='ready';
  -- The provider accepted the first request. Simulate a lost acknowledgement.
  update app_private.email_outbox set lease_until=now()-interval '1 second' where id=claimed;
  again:=api.mail_worker('claim');
  assert again->>'body'=body->>'body' and again->>'event'=key and again->>'token'<>job->>'token';
  assert api.mail_worker('finish',job||'{"reason":"accepted","provider":"stale"}')->>'status'='stale';
  begin
    perform api.mail_worker('prepare',again||jsonb_build_object('body','{"to":"buyer@example.test","text":"changed"}'));
    raise exception 'payload changed';
  exception when invalid_parameter_value then null;
  end;
  assert api.mail_worker('prepare',again)->>'status'='ready';
  assert api.mail_worker('finish',again||'{"reason":"accepted","provider":"email_1","daily":89,"monthly":2500}')->>'status'='sent';
  assert api.mail_worker('claim')='{}';
  assert api.mail_review()->'usage'->>'daily'='89';
  assert (select sum(on_hand)=before_stock from app_private.inventory);
  assert (select state='awaiting_payment' from app_private.orders where id=t);

  insert into app_private.email_outbox(order_id,event_key,template,recipient,message_data,state,first_send_at,created_at)
    values(t,'old','confirmation','buyer@example.test','{}','retry',now()-interval '24 hours',now()-interval '25 hours');
  perform api.mail_worker('sweep');
  assert (select issue='ambiguous' and state='review' from app_private.email_outbox where event_key='old');
  insert into app_private.email_outbox(order_id,event_key,template,recipient,message_data)
    values(t,'again','confirmation','buyer@example.test','{}');
  job:=api.mail_worker('claim');
  assert api.mail_worker('finish',job||'{"reason":"throttled","retryAfter":120}')->>'status'='retry';
  assert (select due_at>=now()+interval '120 seconds' from app_private.email_outbox where event_key='again');
  update app_private.email_outbox set due_at=now() where event_key='again';
  job:=api.mail_worker('claim');
  assert api.mail_worker('finish',job||'{"reason":"quota"}')->>'status'='review';
  assert api.mail_review((job->>'id')::uuid)->>'status'='reauth';
  perform set_config('request.jwt.claims',(current_setting('request.jwt.claims')::jsonb ||
    jsonb_build_object('amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',extract(epoch from now())))))::text,true);
  assert api.mail_review((job->>'id')::uuid)->>'status'='queued';
  assert api.mail_review((job->>'id')::uuid)->>'status'='blocked';
  assert api.mail_review((select id from app_private.email_outbox where event_key='old'))->>'status'='blocked';
  job:=api.mail_worker('claim');
  assert api.mail_worker('finish',job||'{"reason":"suppressed"}')->>'status'='review';
  assert api.mail_review((job->>'id')::uuid)->>'status'='blocked';
  -- A new historical fixture avoids relaxing the immutability trigger to simulate time.
  insert into app_private.email_outbox(order_id,event_key,template,recipient,message_data,attempts)
    values(t,'last-try','delivery','buyer@example.test','{}',5);
  job:=api.mail_worker('claim');
  assert api.mail_worker('finish',job||'{"reason":"outage"}')->>'status'='review';
  assert (select issue='exhausted' from app_private.email_outbox where event_key='last-try');
  begin
    update app_private.email_outbox set recipient='other@example.test' where id=claimed;
    raise exception 'recipient changed';
  exception when check_violation then null;
  end;
  insert into app_private.email_outbox(order_id,event_key,template,recipient,message_data,request_body,
    created_at,state,provider_message_id) values(t,'aged','shipping','buyer@example.test','{}','sensitive',
    now()-interval '91 days','sent','email_aged');
  insert into app_private.privacy_requests(order_id,kind) values(t,'hold');
  assert api.mail_worker('sweep')->>'redacted'='0';
  update app_private.privacy_requests set state='completed' where order_id=t and kind='hold';
  assert api.mail_worker('sweep')->>'redacted'='1';
  assert (select recipient is null and request_body is null and message_data is null and template='shipping'
    and order_id=t and provider_message_id='email_aged' from app_private.email_outbox where event_key='aged');
  insert into app_private.email_outbox(order_id,event_key,template,recipient,message_data)
    values(t,'aged','shipping','buyer@example.test','{}') on conflict do nothing;
  assert api.mail_worker('claim')='{}';
end $$;
rollback;
