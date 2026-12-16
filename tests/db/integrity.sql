begin;
set local search_path = app_private, pg_catalog;
create function pg_temp.reject(stmt text, expected text default '23514') returns void
language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlstate = expected then return; end if;
    raise;
  end;
  raise exception 'Expected % for %', expected, stmt;
end $$;

do $$
begin
  if (select count(*) from profiles) <> 3 or (select count(*) from categories) <> 14
    or (select count(*) from product_groups) <> 2 or (select count(*) from inventory where on_hand=0) <> 1
    then raise exception 'fixture lost'; end if;
end $$;

insert into orders(id,user_id,input_hash,receipt,merchandise_paise,shipping_paise,included_tax_paise,
 rounding_paise,total_paise,contact_email,billing_snapshot,shipping_snapshot,policy_version,serviceability_revision,pricing_snapshot)
select ('20000000-0000-4000-8000-00000000000'||n)::uuid,
 ('00000000-0000-4000-8000-00000000000'||n)::uuid,'hash','receipt'||n,50000,0,0,0,50000,
 'test@example.invalid', addr, addr, 'v1','v1','{}'
from generate_series(1,2) n cross join (values
 ('{"recipient":"Fixture","country":"IN","phone":"+919999999999","line1":"Synthetic","city":"Test","state_code":"MH","pin":"400001"}'::jsonb)) a(addr);
insert into order_items(order_id,product_id,name_snapshot,spec_snapshot,hsn_snapshot,unit_paise,quantity,tax_snapshot)
select o.id,p.id,p.name,'{}','7117',50000,1,'{}' from orders o cross join products p;
insert into checkout_intents select user_id,gen_random_uuid(),id,input_hash,now() from orders;
insert into checkout_intents select user_id,gen_random_uuid(),id,input_hash,now() from orders;
insert into reservations(order_id,attempt,kind) select id,1,'checkout' from orders;
insert into shipments(order_id) select id from orders;
insert into payments(order_id,provider_payment_id,amount_paise,currency,state)
select id,receipt,50000,'INR','captured' from orders;
insert into tax_documents(order_id,kind,number,event_key,snapshot)
select id,'invoice',receipt,receipt,'{}' from orders;
insert into admin_audit(actor_id,actor_kind,operation,target_type,target_ref,request_id,change_summary)
select user_id,'owner','test','test','fixture',gen_random_uuid(),'{}' from admin_members;

select pg_temp.reject($q$insert into admin_members(user_id) select user_id from profiles where full_name='Test 1'$q$,'23505');
select pg_temp.reject($q$update profiles set phone='wrong'$q$);
select pg_temp.reject($q$update inventory set on_hand=-1$q$);
select pg_temp.reject($q$update products set price_paise=0$q$);
select pg_temp.reject($q$update products set slug='bad slug'$q$);
select pg_temp.reject($q$insert into product_groups select * from product_groups$q$,'23505');
select pg_temp.reject($q$insert into product_groups select id,gen_random_uuid(),0,now() from products$q$,'23503');
select pg_temp.reject($q$update orders set state='paid'$q$);
select pg_temp.reject($q$update orders set total_paise=1$q$);
select pg_temp.reject($q$update orders set shipping_snapshot='{}'$q$);
select pg_temp.reject($q$update orders set accepted_payment_id=(select id from payments where provider_payment_id='receipt2') where receipt='receipt1'$q$,'23503');
select pg_temp.reject($q$update order_items set quantity=2$q$);
select pg_temp.reject($q$update order_items set restocked_qty=2$q$);
select pg_temp.reject($q$insert into checkout_intents select * from checkout_intents$q$,'23505');
select pg_temp.reject($q$insert into checkout_intents select user_id,gen_random_uuid(),id,'wrong',now() from orders$q$,'23503');
select pg_temp.reject($q$insert into reservations(order_id,attempt,kind,state) select id,2,'late','consumed' from orders$q$,'23505');
select pg_temp.reject($q$update reservations set expires_at=now()$q$);
update auth.users set email_confirmed_at=now();
insert into auth.sessions(id,user_id,aal,factor_id) select id,id,'aal2',id from auth.users;
insert into auth.mfa_factors select id,id,'totp','verified' from auth.users;
set local request.jwt.claims='{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000003","session_id":"00000000-0000-4000-8000-000000000003","aal":"aal2"}';
do $$
declare sku uuid:=(select id from products); stamp timestamptz;
begin
  perform api.adjust_stock(sku,gen_random_uuid(),2,(select updated_at from inventory),'received');
  stamp:=(select updated_at from inventory);
  begin
    perform api.adjust_stock(sku,gen_random_uuid(),-1,stamp,'damage');
    raise exception 'Hold violation' using errcode='23514';
  exception when raise_exception then null; end;
  perform api.product_state(sku,(select updated_at from products),'archive',null,null,false);
  assert (select count(*)=2 from order_items where name_snapshot='Fixture');
  assert (select count(*)=2 from shipments);
  assert (select sum(delta)=2 from inventory_movements);
end $$;
update reservations set state='expired';
select pg_temp.reject($q$update reservations set state='held'$q$);
insert into reservations(order_id,attempt,kind,state) select id,2,'late','consumed' from orders;
select pg_temp.reject($q$update payments set state='authorized'$q$);
insert into addresses(user_id,recipient,phone,line1,city,state_code,pin)
select user_id,'Fixture','+919999999999','Synthetic','Test','MH','400001' from profiles where full_name='Test 1';
select pg_temp.reject($q$update addresses set user_id=(select user_id from profiles where full_name='Test 2')$q$);
select pg_temp.reject($q$update addresses set pin='123'$q$);
select pg_temp.reject($q$insert into inventory_movements(product_id,event_key,kind,delta,balance_after)
  select id,'test','consumption',1,1 from products$q$);
select pg_temp.reject($q$insert into webhook_events(event_id,kind,facts,body_digest,attempts)
  values ('test','test','{}','fixture',-1)$q$);
select pg_temp.reject($q$insert into document_counters values (2026,'invoice',-1)$q$);
select pg_temp.reject($q$insert into payment_disputes(payment_id,provider_dispute_id,stage,status,evidence_refs)
  select id,'test','unknown','open','{}' from payments$q$);
select pg_temp.reject($q$insert into shipments(order_id) select id from orders$q$,'23505');
select pg_temp.reject($q$update shipments set state='delivered'$q$);
select pg_temp.reject($q$insert into payments(order_id,provider_payment_id,amount_paise,currency,state) select id,'bad',0,'INR','created' from orders$q$);
select pg_temp.reject($q$insert into refunds(payment_id,request_key,business_key,amount_paise,reason_code,origin) select id,gen_random_uuid(),'a',-1,'test','owner' from payments$q$);
select pg_temp.reject($q$update tax_documents set snapshot='{"edited":true}'$q$);
select pg_temp.reject($q$insert into tax_documents(order_id,kind,number,event_key,invoice_id,snapshot)
  select o.id,'credit','credit','credit',t.id,'{}' from orders o join tax_documents t on t.order_id<>o.id limit 1$q$);
select pg_temp.reject($q$delete from admin_audit$q$);
select pg_temp.reject($q$update admin_audit set actor_id=null$q$);
select pg_temp.reject($q$update admin_audit set operation='changed'$q$);
select pg_temp.reject($q$update checkout_intents set intent_key=gen_random_uuid()$q$);
select pg_temp.reject($q$insert into cart_items select user_id,id,0,now() from profiles cross join products$q$);
select pg_temp.reject($q$insert into job_progress(job_name,lease_token) values ('email',gen_random_uuid())$q$);
select pg_temp.reject($q$insert into privacy_requests(kind) values ('hold')$q$);
select pg_temp.reject($q$insert into email_outbox(event_key,template,recipient,message_data) values ('mail','invoice','test@example.invalid','{}')$q$);
rollback;
