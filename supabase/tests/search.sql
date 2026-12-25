-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
select set_config('test.locality', (select id::text from public.localities limit 1), true);
update public.localities set is_active = true where id = current_setting('test.locality')::uuid;
insert into public.shops (id, locality_id, name, category, address_line, status, location)
select v.id::uuid, current_setting('test.locality')::uuid, v.name, 'grocery', 'Main road', v.status,
  extensions.st_point(85.1, 25.6)::extensions.geography
from (values ('00000000-0000-0000-0000-0000000000d1', 'Dear', 'approved'),
             ('00000000-0000-0000-0000-0000000000d2', 'Cheap', 'approved'),
             ('00000000-0000-0000-0000-0000000000d3', 'Waiting', 'pending')) v(id, name, status);
insert into public.products (id, category_id, name)
select '00000000-0000-0000-0000-0000000000e1', id, 'Zz93 Wheat Atta' from public.categories where slug = 'grocery';
insert into public.shop_products (shop_id, product_id, unit, unit_quantity, price)
select v.shop::uuid, '00000000-0000-0000-0000-0000000000e1', 'kg', 5, v.price
from (values ('00000000-0000-0000-0000-0000000000d1', 260),
             ('00000000-0000-0000-0000-0000000000d2', 240),
             ('00000000-0000-0000-0000-0000000000d3', 100)) v(shop, price);
set local role anon;
do $$ begin
  assert (select array_agg(shop) from public.search_listings('atta zz93')) = array['Cheap', 'Dear'], 'wrong results or order';
  assert not exists (select 1 from public.search_listings('zz93 rice')), 'every word must match';
  assert not exists (select 1 from public.search_listings('%%')), 'wildcard treated as a pattern';
  assert not exists (select 1 from public.search_listings('zz93', 25.6, 85.35)), 'far shops listed';
end $$;
select 'PASS' as result;
rollback;
