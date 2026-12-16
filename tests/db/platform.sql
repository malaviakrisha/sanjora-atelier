-- Test substitutes for platform-owned objects, never part of migrations.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key);
insert into auth.users values
 ('00000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-000000000002'),
 ('00000000-0000-4000-8000-000000000003');
create role rls_probe nologin;
alter table auth.users add email_confirmed_at timestamptz, add banned_until timestamptz,
  add deleted_at timestamptz, add is_anonymous boolean default false;
alter table auth.users add email text;
update auth.users set email = 'buyer' || right(id::text, 1) || '@example.test';
create table auth.sessions (id uuid primary key, user_id uuid, aal text, factor_id uuid, not_after timestamptz);
create table auth.mfa_factors (id uuid primary key, user_id uuid, factor_type text, status text);
alter table auth.users enable row level security;
alter table auth.sessions enable row level security;
alter table auth.mfa_factors enable row level security;
