set search_path = app_private, pg_catalog;
insert into profiles(user_id,full_name) select id, 'Test ' || right(id::text,1) from auth.users;
insert into admin_members(user_id) values ('00000000-0000-4000-8000-000000000003');
insert into products(id,slug,name,description,material,price_paise)
values ('10000000-0000-4000-8000-000000000001','fixture','Fixture','Synthetic only','Test',50000);
insert into product_groups(product_id,category_id)
select p.id, c.id from products p cross join categories c where c.position = 1;
reset search_path;
