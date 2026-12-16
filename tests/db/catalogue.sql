begin;
update auth.users set email_confirmed_at=now();
insert into auth.sessions(id,user_id,aal,factor_id) select id,id,'aal2',id from auth.users;
insert into auth.mfa_factors select id,id,'totp','verified' from auth.users;
set local role anon;
do $$ begin
  assert not exists(select from api.listings(null));
  begin
    insert into storage.objects values('atelier-public','forged');
    raise exception 'Storage bypass';
  exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000001","session_id":"00000000-0000-4000-8000-000000000001","aal":"aal2"}';
do $$ begin
  begin
    perform api.save_category(gen_random_uuid(),'test',true);
    raise exception 'Buyer write';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claims='{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000003","session_id":"00000000-0000-4000-8000-000000000003","aal":"aal2"}';
do $$
declare g jsonb; ids uuid[]; item uuid; rev timestamptz; event uuid:=gen_random_uuid();
  fields jsonb:='{"slug":"test","name":"Sample","price":"99899","material":"Test finish","description":"Sample","tags":"day, office","size_spec":"6"}';
begin
  assert api.media_slot();
  begin
    perform api.save_product(null,null,fields||'{"published":true}',array[]::uuid[],1);
    raise exception 'Unexpected field accepted' using errcode='23514';
  exception when raise_exception then null; end;
  for g in select value from jsonb_array_elements(api.catalogue()->'groups') loop
    if g->>'slug' in ('rings','earrings','daily-wear','under-999') then
      ids:=array_append(ids,(g->>'id')::uuid);
      perform api.save_category((g->>'id')::uuid,g->>'name',true);
    end if;
  end loop;
  assert cardinality(ids)=4;
  begin
    perform api.save_product(null,null,fields||'{"price":"99900"}',ids,1);
    raise exception 'Budget boundary' using errcode='23514';
  exception when raise_exception then null; end;
  item:=api.save_product(null,null,fields,ids,5);
  begin
    perform api.save_product(null,null,fields,ids,5);
    raise exception 'Duplicate';
  exception when unique_violation then null; end;
  rev:=(api.catalogue()->'items'->0->>'stockRevision')::timestamptz;
  assert api.adjust_stock(item,event,-2,rev,'damage')=3;
  assert api.adjust_stock(item,event,-2,rev,'damage')=3;
  begin
    perform api.adjust_stock(item,event,1,rev,'received');
    raise exception 'Changed replay' using errcode='23514';
  exception when raise_exception then null; end;
  begin
    insert into storage.objects values('atelier-stage','forged');
    raise exception 'Direct owner upload';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into storage.objects select 'atelier-stage','products/'||id||'/'||gen_random_uuid()||'.webp'
  from app_private.products where slug='test';
select set_config('test.path',name,true) from storage.objects;
set local role authenticated;
do $$
declare p jsonb:=api.catalogue()->'items'->0;
begin
  perform api.product_state((p->>'id')::uuid,(p->>'updated_at')::timestamptz,'stage',current_setting('test.path'),'Photo',false);
  p:=api.catalogue()->'items'->0;
  begin
    perform api.product_state((p->>'id')::uuid,(p->>'updated_at')::timestamptz,'publish',current_setting('test.path'),null,true);
    raise exception 'Missing copy' using errcode='23514';
  exception when raise_exception then null; end;
  assert not exists(select from api.listings(null));
end $$;
reset role;
insert into storage.objects values('atelier-public',current_setting('test.path'));
set local role authenticated;
do $$
declare p jsonb:=api.catalogue()->'items'->0;
begin
  perform api.product_state((p->>'id')::uuid,(p->>'updated_at')::timestamptz,'publish',current_setting('test.path'),null,true);
  assert (select count(*)=1 and min(jsonb_array_length(l->'groups'))=4 from api.listings(null) l);
  for i in 0..5 loop
    perform api.save_category((api.catalogue()->'groups'->i->>'id')::uuid,api.catalogue()->'groups'->i->>'name',false);
  end loop;
  assert not exists(select from api.listings(null));
  p:=api.catalogue()->'items'->0;
  perform api.product_state((p->>'id')::uuid,(p->>'updated_at')::timestamptz,'archive',null,null,false);
  assert not exists(select from api.listings(null));
  begin
    perform api.save_product((p->>'id')::uuid,(p->>'updated_at')::timestamptz,
      '{"name":"Stale","slug":"old","material":"test","description":"test","price":"1"}',array[]::uuid[],null);
    raise exception 'Stale edit' using errcode='23514';
  exception when raise_exception then null; end;
end $$;
reset role;
do $$ begin
  assert (select sum(delta)=3 and count(*)=2 from app_private.inventory_movements);
end $$;
set local role authenticated;
do $$
declare base jsonb:='{"name":"Ring","price":"75000","description":"Synthetic","material":"Silver finish","size_spec":"6"}';
  other uuid; adjustable uuid; rev timestamptz;
begin
  other:=api.save_product(null,null,base||'{"slug":"silver-7","size_spec":"7"}',array[]::uuid[],4);
  adjustable:=api.save_product(null,null,base||'{"slug":"gold-adjustable","material":"Gold finish","size_spec":"Adjustable"}',array[]::uuid[],0);
  select (p->>'stockRevision')::timestamptz into rev from jsonb_array_elements(api.catalogue()->'items') p
    where p->>'id'=other::text;
  assert api.adjust_stock(other,gen_random_uuid(),1,rev,'received')=5;
  assert exists(select from jsonb_array_elements(api.catalogue()->'items') p
    where p->>'id'=adjustable::text and p->>'stock'='0' and p->>'size_spec'='Adjustable');
  assert exists(select from jsonb_array_elements(api.catalogue()->'items') p
    where p->>'slug'='test' and p->>'stock'='3' and p->>'size_spec'='6');
end $$;
rollback;
