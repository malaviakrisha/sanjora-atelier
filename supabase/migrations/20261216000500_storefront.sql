-- One row per listing. Group aggregation happens before sorting and paging.
create function api.discover(
  term text default '', category text default null, collection text default null,
  minimum bigint default 0, maximum bigint default 9007199254740991,
  available_only boolean default false, ordering text default 'featured',
  page_number integer default 1, exact_slug text default null
) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb;
begin
  if term is null or length(term)>80 or term ~ '[[:cntrl:]]'
    or minimum is null or maximum is null or minimum<0 or maximum>9007199254740991 or minimum>maximum
    or available_only is null or ordering is null or ordering not in ('featured','newest','low','high')
    or page_number is null or page_number not between 1 and 1000
    or exists(select from unnest(array[category,collection,exact_slug]) s
      where length(s)>512 or s !~ '^[a-z0-9]+(-[a-z0-9]+)*$')
  then raise invalid_parameter_value; end if;

  with visible as materialized (
    select p.id,p.name,p.slug,p.price_paise,p.created_at,p.material,p.size_spec,
      i.alt,g.slugs,g.priority,greatest(0,s.on_hand-app_private.held(p.id)) as available
    from app_private.products p
    join app_private.inventory s on s.product_id=p.id
    join app_private.product_images i on i.product_id=p.id and i.position=0
    join lateral (
      select array_agg(c.slug order by c.kind,c.position) slugs,
        min(m.featured_position) filter(where
          (category is null and collection is null) or c.slug in (category,collection)) priority
      from app_private.product_groups m join app_private.categories c on c.id=m.category_id
      where m.product_id=p.id and c.published and (c.slug<>'under-999' or p.price_paise<99900)
      having bool_or(c.kind='category')
        and (category is null or bool_or(c.kind='category' and c.slug=category))
        and (collection is null or bool_or(c.kind='collection' and c.slug=collection))
    ) g on true
    where p.published and (exact_slug is null or p.slug=exact_slug)
      and p.price_paise between minimum and maximum
      and (term='' or strpos(lower(concat_ws(' ',p.name,p.material,p.size_spec,
        array_to_string(p.occasion_tags,' '),p.description)),lower(term))>0)
  ), ranked as (
    select v.*,row_number() over(order by
      case when ordering='featured' then priority end nulls last,
      case when ordering='low' then price_paise end asc,
      case when ordering='high' then price_paise end desc,
      created_at desc,id) as n
    from visible v where not available_only or available>0
  )
  select jsonb_build_object(
    'groups',array(select jsonb_build_object('slug',slug,'name',name,'kind',kind)
      from app_private.categories where published order by kind,position),
    'total',(select count(*) from ranked),
    'items',array(select jsonb_build_object('slug',slug,'name',name,'price',price_paise,
        'material',material,'size',size_spec,'available',available,'alt',alt,'groups',slugs)
      from ranked where n between (page_number-1)*12+1 and page_number*12 order by n)
  ) into result;
  return result;
end $$;

-- Bounded keyset reads let the sitemap skip large descriptions and stock calculations.
create function api.public_slugs(after_slug text) returns setof text
language sql stable security definer set search_path=pg_catalog as $$
  select p.slug from app_private.products p
  where p.published and length(after_slug)<=512 and p.slug>after_slug
    and exists(select from app_private.product_images i where i.product_id=p.id and i.position=0)
    and exists(select from app_private.product_groups m join app_private.categories c on c.id=m.category_id
      where m.product_id=p.id and c.kind='category' and c.published)
  order by p.slug limit 500
$$;

grant create on schema api to atelier_routines;
alter function api.discover(text,text,text,bigint,bigint,boolean,text,integer,text) owner to atelier_routines;
alter function api.public_slugs(text) owner to atelier_routines;
revoke create on schema api from atelier_routines;
revoke all on function api.discover(text,text,text,bigint,bigint,boolean,text,integer,text),
  api.public_slugs(text) from public,service_role;
grant execute on function api.discover(text,text,text,bigint,bigint,boolean,text,integer,text),
  api.public_slugs(text) to anon,authenticated;
