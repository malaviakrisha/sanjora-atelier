-- Run as the migration owner. Only api is an application Data API schema.
create schema api;
create schema app_private;
create role atelier_worker nologin noinherit nobypassrls;
create role atelier_routines nologin noinherit nobypassrls;

revoke create on schema public from public, anon, authenticated, service_role;
revoke all on schema api, app_private from public, anon, authenticated, service_role;
grant usage on schema api to anon, authenticated, service_role;
alter default privileges revoke execute on functions from public;
alter default privileges in schema api, app_private revoke all on tables from public, anon, authenticated, service_role;
alter default privileges in schema api, app_private revoke all on sequences from public, anon, authenticated, service_role;
alter default privileges in schema api, app_private revoke all on functions from public, anon, authenticated, service_role;

create function app_private.valid_address(snapshot jsonb) returns boolean
language sql immutable strict set search_path = pg_catalog as $$
  select jsonb_typeof(snapshot) = 'object'
    and snapshot->>'country' = 'IN'
    and snapshot->>'pin' ~ '^[1-9][0-9]{5}$'
    and snapshot->>'phone' ~ '^[+][1-9][0-9]{7,14}$'
    and not exists (
      select from unnest(array['recipient','phone','line1','city','state_code','pin','country']) k
      where jsonb_typeof(snapshot->k) is distinct from 'string' or btrim(snapshot->>k) = ''
    )
$$;

create table app_private.profiles (
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null check (full_name = btrim(full_name) and length(full_name) between 1 and 512),
  phone text check (phone = btrim(phone) and length(phone) between 1 and 512),
  last_active_at timestamptz not null default now(),
  warning_sent_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id),
  check (phone ~ '^[+][1-9][0-9]{7,14}$')
);
alter table app_private.profiles enable row level security;
create index on app_private.profiles (last_active_at);

create table app_private.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_private.profiles(user_id) on delete cascade,
  recipient text not null check (recipient = btrim(recipient) and length(recipient) between 1 and 512),
  phone text not null check (phone = btrim(phone) and length(phone) between 1 and 512),
  line1 text not null check (line1 = btrim(line1) and length(line1) between 1 and 512),
  line2 text check (line2 = btrim(line2) and length(line2) between 1 and 512),
  city text not null check (city = btrim(city) and length(city) between 1 and 512),
  state_code text not null check (state_code = btrim(state_code) and length(state_code) between 1 and 512),
  pin text not null check (pin = btrim(pin) and length(pin) between 1 and 512),
  country char(2) not null default 'IN',
  created_at timestamptz not null default now(),
  check (phone ~ '^[+][1-9][0-9]{7,14}$'),
  check (country = 'IN' and pin ~ '^[1-9][0-9]{5}$'),
  check (state_code in ('AN', 'AP', 'AR', 'AS', 'BR', 'CH', 'CG', 'DH', 'DL', 'GA', 'GJ', 'HR', 'HP', 'JK', 'JH', 'KA', 'KL', 'LA', 'LD', 'MP', 'MH', 'MN', 'ML', 'MZ', 'NL', 'OD', 'PY', 'PB', 'RJ', 'SK', 'TN', 'TS', 'TR', 'UP', 'UK', 'WB'))
);
alter table app_private.addresses enable row level security;
create index on app_private.addresses (user_id, created_at);

create table app_private.admin_members (
  user_id uuid not null references auth.users(id) on delete restrict,
  singleton boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (user_id),
  unique (singleton),
  check (singleton)
);
alter table app_private.admin_members enable row level security;


create table app_private.categories (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind = btrim(kind) and length(kind) between 1 and 512),
  slug text not null check (slug = btrim(slug) and length(slug) between 1 and 512) check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (name = btrim(name) and length(name) between 1 and 512),
  position int not null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  check (kind in ('category', 'collection')),
  unique (slug),
  check (position >= 0)
);
alter table app_private.categories enable row level security;
create index on app_private.categories (kind, published, position);

create table app_private.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug = btrim(slug) and length(slug) between 1 and 512) check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (name = btrim(name) and length(name) between 1 and 512),
  description text not null check (description = btrim(description) and length(description) between 1 and 10000),
  material text not null check (material = btrim(material) and length(material) between 1 and 512),
  size_spec text check (size_spec = btrim(size_spec) and length(size_spec) between 1 and 512),
  occasion_tags text[] not null default '{}',
  claim_text text check (claim_text = btrim(claim_text) and length(claim_text) between 1 and 10000),
  hsn text check (hsn = btrim(hsn) and length(hsn) between 1 and 512),
  price_paise bigint not null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (slug),
  check (price_paise between 1 and 9007199254740991),
  check (hsn ~ '^[0-9]{4,8}$')
);
alter table app_private.products enable row level security;
create index on app_private.products (published, created_at, id);

create table app_private.product_groups (
  product_id uuid not null references app_private.products(id) on delete restrict,
  category_id uuid not null references app_private.categories(id) on delete restrict,
  featured_position int,
  created_at timestamptz not null default now(),
  primary key (product_id, category_id),
  check (featured_position >= 0)
);
alter table app_private.product_groups enable row level security;
create index on app_private.product_groups (category_id, featured_position, product_id);

create table app_private.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references app_private.products(id) on delete restrict,
  object_path text not null check (object_path = btrim(object_path) and length(object_path) between 1 and 512),
  alt text not null check (alt = btrim(alt) and length(alt) between 1 and 512),
  position int not null,
  created_at timestamptz not null default now(),
  unique (object_path),
  unique (product_id, position),
  check (position >= 0),
  check (object_path ~ '^products/[a-z0-9-]+/[a-zA-Z0-9_-]+[.](webp|avif|jpg|png)$')
);
alter table app_private.product_images enable row level security;


create table app_private.inventory (
  product_id uuid not null references app_private.products(id) on delete restrict,
  on_hand int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (product_id),
  check (on_hand >= 0)
);
alter table app_private.inventory enable row level security;


create function app_private.initialize_stock() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  insert into app_private.inventory(product_id) values (new.id);
  return new;
end $$;
create trigger initialize_stock after insert on app_private.products
for each row execute function app_private.initialize_stock();

insert into app_private.categories(kind, slug, name, position) values
  ('category', 'necklaces-chains', 'Necklaces & Chains', 1),
  ('category', 'earrings', 'Earrings', 2),
  ('category', 'rings', 'Rings', 3),
  ('category', 'bracelets-bangles', 'Bracelets & Bangles', 4),
  ('category', 'anklets', 'Anklets', 5),
  ('category', 'combo-sets-gift-boxes', 'Combo Sets / Gift Boxes', 6),
  ('collection', 'new-arrivals', 'New Arrivals', 1),
  ('collection', 'bestsellers', 'Bestsellers', 2),
  ('collection', 'daily-wear', 'Daily Wear', 3),
  ('collection', 'office-wear', 'Office Wear', 4),
  ('collection', 'party-wear', 'Party Wear', 5),
  ('collection', 'anti-tarnish-essentials', 'Anti-Tarnish Essentials', 6),
  ('collection', 'under-999', 'Under ₹999', 7),
  ('collection', 'gifting', 'Gifting', 8);
