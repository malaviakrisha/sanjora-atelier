begin;
do $$
declare t regclass; role_name text; verb text; n int := 0;
begin
  if exists (select from pg_class where relnamespace='api'::regnamespace)
    or exists (select from pg_proc where pronamespace='api'::regnamespace)
    or exists (select from pg_policies where schemaname='app_private') then
    raise exception 'unexpected exposed surface';
  end if;
  for t in select oid from pg_class where relnamespace='app_private'::regnamespace and relkind='r' loop
    n := n + 1;
    if not (select relrowsecurity from pg_class where oid=t) then raise exception 'RLS missing %', t; end if;
    foreach role_name in array array['anon','authenticated','service_role','atelier_worker','atelier_routines'] loop
      if has_schema_privilege(role_name,'app_private','usage')
        or has_schema_privilege(role_name,'api','create')
        or exists (select from pg_proc where pronamespace='app_private'::regnamespace
          and has_function_privilege(role_name,oid,'execute')) then raise exception 'schema/routine leak %', role_name; end if;
      foreach verb in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] loop
        if has_table_privilege(role_name,t,verb) then raise exception '% % %',role_name,t,verb; end if;
      end loop;
    end loop;
  end loop;
  if n <> 30 then raise exception 'unexpected table count %', n; end if;
  if exists (
    select from pg_constraint f where f.contype='f' and f.connamespace='app_private'::regnamespace
    and not exists (select from pg_index i where i.indrelid=f.conrelid and i.indpred is null
      and i.indkey[0]=f.conkey[1])
  ) then raise exception 'missing FK index'; end if;
end $$;

-- Give a synthetic role table grants inside this rollback to test RLS separately.
grant usage on schema app_private to rls_probe;
grant select, insert, update, delete on all tables in schema app_private to rls_probe;
set local role rls_probe;
do $$
begin
  if exists (select from app_private.profiles) then raise exception 'RLS read'; end if;
  update app_private.profiles set full_name='Edited';
  if found then raise exception 'RLS update'; end if;
  delete from app_private.profiles;
  if found then raise exception 'RLS delete'; end if;
  begin
    insert into app_private.store_controls default values;
    raise exception 'RLS insert';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set local role anon;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000000","aal":"aal1","role":"anon"}';
do $$
begin
  begin perform * from app_private.profiles; raise exception 'read permitted';
  exception when insufficient_privilege then null; end;
  begin perform * from app_private.tax_documents; raise exception 'invoice read permitted';
  exception when insufficient_privilege then null; end;
  begin insert into app_private.payments default values; raise exception 'payment insert permitted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal1","role":"authenticated"}';
do $$
begin
  begin perform * from app_private.profiles; raise exception 'read permitted';
  exception when insufficient_privilege then null; end;
  begin perform * from app_private.tax_documents; raise exception 'invoice read permitted';
  exception when insufficient_privilege then null; end;
  begin insert into app_private.payments default values; raise exception 'payment insert permitted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1","role":"authenticated"}';
do $$
begin
  begin perform * from app_private.profiles; raise exception 'read permitted';
  exception when insufficient_privilege then null; end;
  begin perform * from app_private.tax_documents; raise exception 'invoice read permitted';
  exception when insufficient_privilege then null; end;
  begin insert into app_private.payments default values; raise exception 'payment insert permitted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal1","role":"authenticated"}';
do $$
begin
  begin perform * from app_private.profiles; raise exception 'read permitted';
  exception when insufficient_privilege then null; end;
  begin perform * from app_private.tax_documents; raise exception 'invoice read permitted';
  exception when insufficient_privilege then null; end;
  begin insert into app_private.payments default values; raise exception 'payment insert permitted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal2","role":"authenticated"}';
do $$
begin
  begin perform * from app_private.profiles; raise exception 'read permitted';
  exception when insufficient_privilege then null; end;
  begin perform * from app_private.tax_documents; raise exception 'invoice read permitted';
  exception when insufficient_privilege then null; end;
  begin insert into app_private.payments default values; raise exception 'payment insert permitted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000000","aal":"aal1","role":"service_role"}';
do $$
begin
  begin perform * from app_private.profiles; raise exception 'read permitted';
  exception when insufficient_privilege then null; end;
  begin perform * from app_private.tax_documents; raise exception 'invoice read permitted';
  exception when insufficient_privilege then null; end;
  begin insert into app_private.payments default values; raise exception 'payment insert permitted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role atelier_worker;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000000","aal":"aal1","role":"atelier_worker"}';
do $$
begin
  begin perform * from app_private.profiles; raise exception 'read permitted';
  exception when insufficient_privilege then null; end;
  begin perform * from app_private.tax_documents; raise exception 'invoice read permitted';
  exception when insufficient_privilege then null; end;
  begin insert into app_private.payments default values; raise exception 'payment insert permitted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
