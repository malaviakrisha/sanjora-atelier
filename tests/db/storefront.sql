begin;
update app_private.categories set published=slug in ('rings','earrings','daily-wear');
insert into app_private.products(id,name,slug,description,material,size_spec,price_paise,published)
select gen_random_uuid(),'Ring '||n,'ring-'||n,'Synthetic','Silver','Size '||n,n*1000,n<>15
from generate_series(1,16) n;
insert into app_private.product_images(product_id,object_path,alt,position)
select id,'products/'||id||'/sample.webp','Sample',0 from app_private.products where slug like 'ring-%';
insert into app_private.product_groups(product_id,category_id,featured_position)
select p.id,c.id,case when p.slug='ring-7' and c.slug='rings' then 1 end
from app_private.products p cross join app_private.categories c
where p.slug like 'ring-%' and c.published and (p.slug<>'ring-16' or c.kind='collection');
update app_private.inventory set on_hand=2 where product_id in
  (select id from app_private.products where price_paise>=3000);
set local role anon;
do $$
declare page jsonb;
begin
  page:=api.discover(category=>'rings',collection=>'daily-wear',term=>'sILVer');
  assert (page->>'total')::int=14 and jsonb_array_length(page->'items')=12;
  assert page->'items'->0->>'slug'='ring-7';
  assert jsonb_array_length(api.discover(page_number=>2)->'items')=2;
  assert api.discover(ordering=>'high')->'items'->0->>'slug'='ring-14';
  assert api.discover(ordering=>'low',available_only=>true)->'items'->0->>'slug'='ring-3';
  assert api.discover(minimum=>3000,maximum=>4000)->>'total'='2';
  assert api.discover(term=>'%')->>'total'='0';
  assert api.discover(exact_slug=>'ring-15')->>'total'='0';
  assert api.discover(exact_slug=>'ring-16')->>'total'='0';
  assert api.discover(collection=>'earrings')->>'total'='0';
  assert (select count(*)=14 from api.public_slugs(''));
  assert not exists(select from api.listings('ring-15'));
  begin
    perform api.discover(term=>repeat('x',81));
    raise exception 'Unbounded search';
  exception when invalid_parameter_value then null; end;
  begin
    perform api.discover(ordering=>'unsupported');
    raise exception 'Unknown sort';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
update app_private.products set published=false where slug='ring-7';
set local role anon;
do $$ begin
  assert api.discover(exact_slug=>'ring-7')->>'total'='0';
  assert not exists(select from api.public_slugs('') s where s='ring-7');
end $$;
rollback;
