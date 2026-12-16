-- The API exposes only explicit RPCs. The definer owns no tables and cannot bypass RLS.
grant usage on schema auth, app_private, api to atelier_routines;
grant select (id, email_confirmed_at, banned_until, deleted_at, is_anonymous) on auth.users to atelier_routines;
grant select (id, user_id, aal, factor_id, not_after) on auth.sessions to atelier_routines;
grant select (id, user_id, status, factor_type) on auth.mfa_factors to atelier_routines;

-- Auth applies its own RLS. Restrict the non-login reader to the caller's identity.
create policy atelier_user on auth.users for select to atelier_routines
  using (id = (current_setting('request.jwt.claims',true)::jsonb->>'sub')::uuid);
create policy atelier_session on auth.sessions for select to atelier_routines
  using (user_id = (current_setting('request.jwt.claims',true)::jsonb->>'sub')::uuid
    and id = (current_setting('request.jwt.claims',true)::jsonb->>'session_id')::uuid);
create policy atelier_factor on auth.mfa_factors for select to atelier_routines
  using (user_id = (current_setting('request.jwt.claims',true)::jsonb->>'sub')::uuid);

grant select (user_id) on app_private.admin_members to atelier_routines;
grant select (user_id, full_name, phone), insert (user_id, full_name, phone),
  update (full_name, phone, last_active_at) on app_private.profiles to atelier_routines;
grant select, insert, update (hits) on app_private.rate_buckets to atelier_routines;
grant insert on app_private.admin_audit to atelier_routines;

create function app_private.session_user_id() returns uuid
language sql stable set search_path = pg_catalog as $$
  select u.id
  from auth.users u join auth.sessions s on s.user_id = u.id
  where u.id = (current_setting('request.jwt.claims', true)::jsonb->>'sub')::uuid
    and s.id = (current_setting('request.jwt.claims', true)::jsonb->>'session_id')::uuid
    and (current_setting('request.jwt.claims', true)::jsonb->>'role') = 'authenticated'
    and u.email_confirmed_at is not null and u.deleted_at is null
    and not coalesce(u.is_anonymous, false)
    and (u.banned_until is null or u.banned_until <= now())
    and (s.not_after is null or s.not_after > now())
$$;

create policy profile_self on app_private.profiles to atelier_routines
  using (user_id = (select app_private.session_user_id()))
  with check (user_id = (select app_private.session_user_id()));
create policy membership_self on app_private.admin_members for select to atelier_routines
  using (user_id = (select app_private.session_user_id()));
create policy rate_internal on app_private.rate_buckets to atelier_routines
  using (scope in ('signin','register','resend','confirm','recover','reset','factor','profile','owner'))
  with check (scope in ('signin','register','resend','confirm','recover','reset','factor','profile','owner'));
create policy recovery_log on app_private.admin_audit for insert to atelier_routines
  with check (actor_id = app_private.session_user_id() and operation = 'password_recovery');

create function app_private.take_slot(bucket text, subject text, ceiling int) returns boolean
language sql volatile set search_path = pg_catalog as $$
  insert into app_private.rate_buckets(scope, subject_hash, window_start, hits, expires_at)
  values (bucket,subject,date_bin('10 minutes',now(),'2000-01-01'::timestamptz),1,now()+interval '20 minutes')
  on conflict (scope,subject_hash,window_start) do update
    set hits = app_private.rate_buckets.hits + 1
    where app_private.rate_buckets.hits < ceiling
  returning true
$$;

create function api.auth_limit(bucket text, subject text) returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if bucket not in ('signin','register','resend','confirm','recover','reset','factor')
    or subject !~ '^[a-f0-9]{64}$' then return false; end if;
  return coalesce(app_private.take_slot(bucket,subject,case when bucket in ('recover','register','resend') then 4 when bucket='factor' then 15 else 10 end),false);
end $$;

create function api.my_profile() returns table(full_name text, phone text)
language sql stable security definer set search_path = pg_catalog as $$
  select p.full_name,p.phone from app_private.profiles p where p.user_id = app_private.session_user_id()
$$;

create function api.save_profile(display_name text, contact_phone text) returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
declare uid uuid := app_private.session_user_id();
begin
  if uid is null or display_name is null or length(btrim(display_name)) not between 1 and 100
    or contact_phone is not null and contact_phone !~ '^[+][1-9][0-9]{7,14}$' then return false; end if;
  if app_private.take_slot('profile',encode(sha256(convert_to(uid::text,'UTF8')),'hex'),30) is not true then return false; end if;
  insert into app_private.profiles(user_id, full_name, phone) values (uid,btrim(display_name),contact_phone)
  on conflict (user_id) do update set full_name=excluded.full_name,phone=excluded.phone,last_active_at=now();
  return true;
end $$;

create function api.owner_access() returns boolean
language sql stable security definer set search_path = pg_catalog as $$
  select exists (
    select from app_private.admin_members m
    join auth.sessions s on s.user_id=m.user_id
    join auth.mfa_factors f on f.id=s.factor_id and f.user_id=m.user_id
    where m.user_id=app_private.session_user_id()
      and s.id=(current_setting('request.jwt.claims',true)::jsonb->>'session_id')::uuid
      and current_setting('request.jwt.claims',true)::jsonb->>'aal'='aal2'
      and s.aal::text='aal2' and f.factor_type::text='totp' and f.status::text='verified'
  )
$$;

create function api.audit_recovery() returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
declare uid uuid := app_private.session_user_id();
begin
  if uid is null or not exists (
    select from jsonb_array_elements(current_setting('request.jwt.claims',true)::jsonb->'amr') m
    where m->>'method'='otp'
  ) then return false; end if;
  insert into app_private.admin_audit(actor_id,actor_kind,operation,target_type,target_ref,request_id,change_summary)
    values(uid,'system','password_recovery','session',current_setting('request.jwt.claims',true)::jsonb->>'session_id',
      (current_setting('request.jwt.claims',true)::jsonb->>'session_id')::uuid,'{"step":"otp_verified"}')
    on conflict do nothing;
  return true;
end $$;

grant create on schema api, app_private to atelier_routines;
alter function app_private.session_user_id() owner to atelier_routines;
alter function app_private.take_slot(text,text,int) owner to atelier_routines;
alter function api.my_profile() owner to atelier_routines;
alter function api.save_profile(text,text) owner to atelier_routines;
alter function api.owner_access() owner to atelier_routines;
alter function api.audit_recovery() owner to atelier_routines;
alter function api.auth_limit(text,text) owner to atelier_routines;
revoke create on schema api, app_private from atelier_routines;
revoke all on function api.my_profile(), api.save_profile(text,text), api.owner_access(),
  api.audit_recovery(), api.auth_limit(text,text), app_private.session_user_id(),
  app_private.take_slot(text,text,int) from public, anon, authenticated, service_role;
grant execute on function api.my_profile(), api.save_profile(text,text), api.owner_access(),
  api.audit_recovery() to authenticated;
grant execute on function api.auth_limit(text,text) to service_role;
