begin;
update auth.users set email_confirmed_at=now();
insert into auth.sessions(id,user_id,aal,factor_id)
select id,id,'aal1',id from auth.users;
insert into auth.mfa_factors select id,id,'totp','verified' from auth.users;

do $$
declare fn regprocedure; principal text;
begin
  if exists (select from pg_roles where rolname='atelier_routines' and (rolcanlogin or rolbypassrls)) then
    raise exception 'routine role must be restricted';
  end if;
  foreach principal in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(principal,'app_private','usage') or exists (
      select from pg_class where relnamespace='app_private'::regnamespace and relkind='r'
      and has_table_privilege(principal,oid,'select,insert,update,delete')
    ) then raise exception 'private grant: %',principal; end if;
  end loop;
  -- The non-login expiry worker holds exactly its Phase 5 maintenance grants.
  if (select array_agg(c.relname||':'||v order by c.relname||':'||v) from pg_class c
      cross join unnest(array['SELECT','INSERT','UPDATE','DELETE']) v
      where c.relnamespace='app_private'::regnamespace and c.relkind='r'
        and has_table_privilege('atelier_worker',c.oid,v))
    is distinct from array['cart_items:DELETE','cart_items:SELECT','order_history:INSERT','orders:SELECT','reservations:SELECT']
    or (select array_agg(c.relname||'.'||a.attname order by c.relname||'.'||a.attname) from pg_attribute a
      join pg_class c on c.oid=a.attrelid cross join aclexplode(a.attacl) x
      where c.relnamespace='app_private'::regnamespace and x.grantee='atelier_worker'::regrole)
    is distinct from array['orders.state','orders.updated_at','reservations.changed_at','reservations.state']
    or exists (select from pg_proc where pronamespace='api'::regnamespace and has_function_privilege('atelier_worker',oid,'execute'))
  then raise exception 'private grant: atelier_worker'; end if;
  for fn in select oid from pg_proc where pronamespace='api'::regnamespace loop
    if fn='api.mail_worker(text,jsonb)'::regprocedure then
      assert not has_function_privilege('authenticated',fn,'execute') and not has_function_privilege('anon',fn,'execute');
      assert has_function_privilege('service_role',fn,'execute');
      assert (select prosecdef and proowner='atelier_mail'::regrole and 'search_path=pg_catalog'=any(proconfig)
        from pg_proc where oid=fn);
      continue;
    end if;
    if fn='api.payment_engine(text,jsonb)'::regprocedure then
      assert not has_function_privilege('authenticated',fn,'execute') and not has_function_privilege('anon',fn,'execute');
      assert has_function_privilege('service_role',fn,'execute');
      assert (select prosecdef and proowner='atelier_payments'::regrole and 'search_path=pg_catalog'=any(proconfig)
        from pg_proc where oid=fn);
      continue;
    end if;
    if has_function_privilege('anon',fn,'execute') <> (fn in ('api.listings(text)'::regprocedure,
      'api.cart_lookup(uuid[])'::regprocedure,
      'api.discover(text,text,text,bigint,bigint,boolean,text,integer,text)'::regprocedure,
      'api.public_slugs(text)'::regprocedure)) or exists (
      select from pg_proc where oid=fn and (not prosecdef or proowner<>'atelier_routines'::regrole
        or not coalesce('search_path=pg_catalog'=any(proconfig),false))
    ) then raise exception 'unsafe RPC %',fn; end if;
  end loop;
end $$;

set local role service_role;
do $$
begin
  for i in 1..4 loop
    assert api.auth_limit('recover',repeat('a',64));
  end loop;
  assert not api.auth_limit('recover',repeat('a',64));
  assert api.auth_limit('recover',repeat('b',64));
end $$;
reset role;
create function pg_temp.as_user(n int, level text) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',id,
    'role','authenticated','aal',level,'amr',jsonb_build_array(jsonb_build_object('method','otp')))::text,true)
  from (select '00000000-0000-4000-8000-00000000000'||n id) s
$$;
grant execute on function pg_temp.as_user(int,text) to authenticated;
set local role authenticated;
do $$
begin
  perform pg_temp.as_user(1,'aal1');
  assert api.save_profile('Alice',null);
  assert (select full_name='Alice' from api.my_profile());
  assert not api.owner_access();
  assert api.audit_recovery();
  perform pg_temp.as_user(2,'aal2');
  assert (select full_name='Test 2' from api.my_profile());
  assert not api.owner_access();
  assert not api.save_profile('','bad');
  perform pg_temp.as_user(3,'aal1');
  assert not api.owner_access();
  perform pg_temp.as_user(3,'aal2');
  assert not api.owner_access();
end $$;
reset role;
update auth.sessions set aal='aal2';
set local role authenticated;
do $$ begin assert api.owner_access(); perform api.payment_reviews(); end $$;
reset role;
delete from app_private.admin_members;
set local role authenticated;
do $$ begin assert not api.owner_access(); end $$;
reset role;
insert into app_private.admin_members(user_id) select id from auth.users where right(id::text,1)='3';
delete from auth.mfa_factors;
set local role authenticated;
do $$ begin assert not api.owner_access(); end $$;
reset role;
update auth.users set email_confirmed_at=null;
set local role authenticated;
do $$ begin assert not exists(select from api.my_profile()); assert not api.save_profile('unverified',null); end $$;
reset role;
update auth.users set email_confirmed_at=now();
delete from auth.sessions;
set local role authenticated;
do $$ begin assert not exists(select from api.my_profile()); assert not api.owner_access(); end $$;
rollback;
