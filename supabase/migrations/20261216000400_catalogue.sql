-- Storage metadata is supplied by Supabase. Only the isolated media service writes bytes.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('atelier-stage','atelier-stage',false,1048576,array['image/webp']),
       ('atelier-public','atelier-public',true,1048576,array['image/webp']);
create policy protect_catalogue on storage.objects as restrictive to anon, authenticated
  using (bucket_id not in ('atelier-stage','atelier-public'))
  with check (bucket_id not in ('atelier-stage','atelier-public'));
grant usage on schema storage to atelier_routines;
grant select(bucket_id,name) on storage.objects to atelier_routines;
create policy catalogue_files on storage.objects for select to atelier_routines
  using (bucket_id in ('atelier-stage','atelier-public'));

grant select,insert,update(name,slug,description,material,size_spec,occasion_tags,hsn,claim_text,price_paise,published,updated_at)
  on app_private.products to atelier_routines;
grant select,insert(product_id),update(on_hand,updated_at) on app_private.inventory to atelier_routines;
grant select,insert,update(object_path,alt) on app_private.product_images to atelier_routines;
grant select,update(published,name) on app_private.categories to atelier_routines;
grant select,insert,delete on app_private.product_groups to atelier_routines;
grant select,insert on app_private.inventory_movements to atelier_routines;
grant select(product_id,quantity,order_id) on app_private.order_items to atelier_routines;
grant select(order_id,state,expires_at) on app_private.reservations to atelier_routines;
grant select(operation,target_ref,target_type,request_id,change_summary,created_at) on app_private.admin_audit to atelier_routines;
create policy catalogue_history on app_private.admin_audit for select to atelier_routines
  using (api.owner_access() and target_type in ('product','category'));
create policy catalogue_log on app_private.admin_audit for insert to atelier_routines
  with check (api.owner_access() and actor_id=app_private.session_user_id() and actor_kind='owner'
    and target_type in ('product','category'));
do $$
declare rel text;
begin
  foreach rel in array array['categories','product_groups','product_images','products','inventory',
    'inventory_movements','reservations','order_items'] loop
    -- Definer RPCs project published rows only. Writes also require live owner identity.
    execute format('create policy catalogue_read on app_private.%I for select to atelier_routines using (true)',rel);
    execute format('create policy catalogue_write on app_private.%I to atelier_routines using (api.owner_access()) with check (api.owner_access())',rel);
  end loop;
end $$;

create function app_private.held(item uuid) returns bigint
language sql volatile set search_path=pg_catalog as $$
  select coalesce(sum(l.quantity),0) from app_private.order_items l
    join app_private.reservations r using(order_id)
    where l.product_id=item and r.state='held' and r.expires_at>clock_timestamp()
$$;

create function app_private.require_owner() returns void language plpgsql set search_path=pg_catalog as $$
begin
  if not api.owner_access() then raise insufficient_privilege; end if;
end $$;

create function app_private.record_change(action text,item uuid,event uuid,summary jsonb) returns void
language sql set search_path=pg_catalog as $$
  insert into app_private.admin_audit(actor_id,actor_kind,operation,target_type,target_ref,request_id,change_summary)
  values(app_private.session_user_id(),'owner',action,case when action='group' then 'category' else 'product' end,item::text,event,summary)
$$;

create function api.adjust_stock(item uuid,event uuid,units int,revision timestamptz,reason text)
returns int language plpgsql security definer set search_path=pg_catalog set lock_timeout='3s' as $$
declare stock app_private.inventory; previous app_private.inventory_movements; summary jsonb;
begin
  perform app_private.require_owner();
  if units is null or units=0 or reason is null or reason not in ('received','damage','correction','return') then
    raise exception 'Invalid adjustment';
  end if;
  select * into strict stock from app_private.inventory where product_id=item for update;
  summary := jsonb_build_object('reason',reason,'delta',units,'revision',extract(epoch from revision));
  select * into previous from app_private.inventory_movements where product_id=item and event_key=event::text;
  if found then
    if not exists(select from app_private.admin_audit where target_ref=item::text and operation='adjust'
      and request_id=event and change_summary=summary) then raise exception 'Changed retry'; end if;
    return previous.balance_after;
  end if;
  -- New statement after locking observes holds committed while this writer waited.
  if stock.updated_at is distinct from revision or stock.on_hand+units < app_private.held(item) then
    raise exception 'Stock changed or reserved';
  end if;
  update app_private.inventory set on_hand=on_hand+units,updated_at=clock_timestamp() where product_id=item;
  insert into app_private.inventory_movements(product_id,event_key,kind,delta,balance_after)
    values(item,event::text,'adjustment',units,stock.on_hand+units);
  perform app_private.record_change('adjust',item,event,summary);
  return stock.on_hand+units;
end $$;

create function api.save_category(group_id uuid,label text,visible boolean) returns void
language plpgsql security definer set search_path=pg_catalog as $$
begin
  perform app_private.require_owner();
  -- Preserve approved identities, order and the meaning of the price collection.
  update app_private.categories set published=visible,name=label
    where id=group_id and (name=label or (kind='collection' and slug<>'under-999'));
  if not found then raise exception 'Unknown or fixed group'; end if;
  perform app_private.record_change('group',group_id,gen_random_uuid(),jsonb_build_object('published',visible,'name',label));
end $$;

create function api.save_product(item uuid,revision timestamptz,details jsonb,groups uuid[],opening int)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare p app_private.products; tags text[]; price bigint; summary jsonb;
begin
  perform app_private.require_owner();
  if octet_length(details::text)>100000 or length(details->>'tags')>2048 or jsonb_typeof(details) is distinct from 'object' or exists(
    select from jsonb_each(details) where key not in ('name','slug','description','material','size_spec','tags','hsn','price','claim_text')
      or jsonb_typeof(value)<>'string' or (details->>key ~ '^[[:space:]]+$')
  ) or (details->>'price') !~ '^[0-9]{1,16}$' or nullif(details->>'hsn','') !~ '^([0-9]{4}|[0-9]{6}|[0-9]{8})$'
    or cardinality(groups)>14 or groups is null then raise exception 'Invalid fields'; end if;
  price := (details->>'price')::bigint;
  select coalesce(array_agg(distinct btrim(t)),array[]::text[]) into tags
    from unnest(string_to_array(details->>'tags',',')) t where btrim(t)<>'';
  if cardinality(tags)>32 or exists(select from unnest(tags) t where length(t)>64) or
    (price>=99900 and exists(select from app_private.categories where id=any(groups) and slug='under-999'))
    then raise exception 'Invalid tags or budget collection'; end if;
  p := jsonb_populate_record(null::app_private.products,details);
  summary := jsonb_build_object('pricePaise',price,'groups',groups,'published',false,
    'size',nullif(p.size_spec,''),'tags',tags,'hasClaim',nullif(p.claim_text,'') is not null);
  if item is null then
    if opening is null or opening<0 or revision is not null then raise exception 'Invalid opening'; end if;
    insert into app_private.products(name,slug,description,material,size_spec,occasion_tags,hsn,claim_text,price_paise)
      values(p.name,p.slug,p.description,p.material,nullif(p.size_spec,''),tags,nullif(p.hsn,''),nullif(p.claim_text,''),price)
      returning id into item;
    if opening>0 then
      update app_private.inventory set on_hand=opening where product_id=item;
      insert into app_private.inventory_movements(product_id,event_key,kind,delta,balance_after)
        values(item,'opening','opening',opening,opening);
    end if;
    summary := summary || jsonb_build_object('opening',opening);
  else
    update app_private.products set name=p.name,slug=p.slug,description=p.description,material=p.material,
      size_spec=nullif(p.size_spec,''),occasion_tags=tags,hsn=nullif(p.hsn,''),claim_text=nullif(p.claim_text,''),
      price_paise=price,published=false,updated_at=clock_timestamp()
      where id=item and updated_at=revision and opening is null;
    if not found then raise exception 'Stale product'; end if;
    delete from app_private.product_groups where product_id=item;
  end if;
  insert into app_private.product_groups(product_id,category_id) select item,g from unnest(groups) g;
  perform app_private.record_change('save',item,gen_random_uuid(),summary);
  return item;
end $$;

create function api.product_state(item uuid,revision timestamptz,action text,path text,caption text,approved boolean)
returns void language plpgsql security definer set search_path=pg_catalog set lock_timeout='3s' as $$
begin
  perform app_private.require_owner();
  perform from app_private.products where id=item and updated_at=revision for update;
  if not found then raise exception 'Stale product'; end if;
  if action='stage' then
    if path is null or path !~ ('^products/'||item||'/[a-f0-9-]{36}[.]webp$')
      or not exists(select from storage.objects where bucket_id='atelier-stage' and name=path)
      or caption !~ '[^[:space:]]' then raise exception 'Invalid derivative'; end if;
    insert into app_private.product_images(product_id,object_path,alt,position) values(item,path,caption,0)
      on conflict(product_id,position) do update set object_path=excluded.object_path,alt=excluded.alt;
  elsif action='publish' then
    if approved is not true or not exists(
      select from app_private.product_images i join storage.objects o on o.name=i.object_path
      where i.product_id=item and i.position=0 and o.bucket_id='atelier-public' and o.name=path
    ) then raise exception 'Approval or image missing'; end if;
    perform from app_private.categories c join app_private.product_groups g on g.category_id=c.id
      where g.product_id=item and c.kind='category' and c.published for share of c;
    if not found then raise exception 'Publish a main category first'; end if;
  elsif action is distinct from 'archive' then raise exception 'Unknown action';
  end if;
  update app_private.products set published=action='publish',updated_at=clock_timestamp() where id=item;
  perform app_private.record_change(action,item,gen_random_uuid(),jsonb_build_object('image',
    (select object_path from app_private.product_images where product_id=item and position=0)));
end $$;

create function api.listings(listing_slug text) returns setof jsonb
language sql security definer set search_path=pg_catalog as $$
  select jsonb_build_object('slug',p.slug,'name',p.name,'description',p.description,'price',p.price_paise,
    'material',p.material,'size',p.size_spec,'tags',p.occasion_tags,'claim',p.claim_text,
    'available',greatest(0,s.on_hand-app_private.held(p.id)),'image',i.object_path,'alt',i.alt,'groups',g.slugs)
  from app_private.products p join app_private.inventory s on p.id=s.product_id
  join app_private.product_images i on i.product_id=p.id and i.position=0
  join lateral (
    select array_agg(c.slug order by c.kind,c.position) slugs from app_private.product_groups m
    join app_private.categories c on m.category_id=c.id
    where m.product_id=p.id and c.published and (c.slug<>'under-999' or p.price_paise<99900)
    having bool_or(c.kind='category')
  ) g on true
  where p.published and (listing_slug is null or listing_slug=p.slug)
  order by p.created_at desc,p.id limit 50
$$;

create function api.catalogue() returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
  perform app_private.require_owner();
  return jsonb_build_object(
    'groups',array(select to_jsonb(c) from app_private.categories c order by kind,position),
    'items',array(select to_jsonb(p)||jsonb_build_object('stock',s.on_hand,'stockRevision',s.updated_at,
      'held',app_private.held(p.id),'image',i.object_path,'alt',i.alt,
      'groups',array(select category_id from app_private.product_groups where product_id=p.id))
      from app_private.products p join app_private.inventory s on p.id=s.product_id
      left join app_private.product_images i on p.id=i.product_id and i.position=0 order by p.updated_at desc,p.id),
    'history',array(select jsonb_build_object('target',target_ref,'operation',operation,'at',created_at,
      'event',request_id,'summary',change_summary) from app_private.admin_audit order by created_at desc),
    'moves',array(select jsonb_build_object('target',product_id,'event',event_key,'kind',kind,'delta',delta,
      'balance',balance_after,'reason',a.change_summary->>'reason') from app_private.inventory_movements m
      left join app_private.admin_audit a on a.target_ref=m.product_id::text and a.operation='adjust'
        and a.request_id::text=m.event_key order by m.created_at desc)
  );
end $$;

create function api.media_slot() returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
  perform app_private.require_owner();
  return coalesce(app_private.take_slot('owner',encode(sha256(convert_to(app_private.session_user_id()::text,'UTF8')),'hex'),20),false);
end $$;

grant create on schema api,app_private to atelier_routines;
do $$
declare fn regprocedure;
begin
  for fn in select oid from pg_proc where
    (pronamespace='api'::regnamespace and proname in ('catalogue','listings','adjust_stock','save_category','save_product','product_state','media_slot'))
    or (pronamespace='app_private'::regnamespace and proname in ('require_owner','record_change','held')) loop
    execute format('alter function %s owner to atelier_routines',fn);
    execute format('revoke all on function %s from public,anon,authenticated,service_role',fn);
    if (select pronamespace='api'::regnamespace from pg_proc where oid=fn) then
      execute format('grant execute on function %s to authenticated',fn);
    end if;
  end loop;
end $$;
revoke create on schema api,app_private from atelier_routines;
grant execute on function api.listings(text) to anon;
