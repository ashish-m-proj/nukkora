-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000d');
insert into public.admin_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000d', 'super_admin');
insert into public.shops (id, locality_id, name, category, address_line, status, location, accepting_orders)
values ('00000000-0000-0000-0000-0000000000f7', (select id from public.localities limit 1), 'Test', 'grocery',
  'Main road', 'approved', extensions.st_point(85.1, 25.6)::extensions.geography, true);
insert into public.products (id, category_id, name)
select v.id::uuid, c.id, v.name from public.categories c,
  (values ('00000000-0000-0000-0000-0000000000e6', 'Zz98 Dal'), ('00000000-0000-0000-0000-0000000000e7', 'Zz98 Daal')) v(id, name)
where c.slug = 'grocery';
insert into public.shop_products (id, shop_id, product_id, unit, unit_quantity, price)
values ('00000000-0000-0000-0000-000000000aa7', '00000000-0000-0000-0000-0000000000f7',
  '00000000-0000-0000-0000-0000000000e7', 'kg', 1, 120);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
do $$ begin
  begin perform public.approve_product('00000000-0000-0000-0000-0000000000e6', 'x y'); raise exception 'FAIL: customer approved';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","aal":"aal2"}', true);
select public.approve_product('00000000-0000-0000-0000-0000000000e6', 'Zz98 Toor Dal');
select public.merge_product('00000000-0000-0000-0000-0000000000e7', '00000000-0000-0000-0000-0000000000e6');
select public.set_customer_block('00000000-0000-0000-0000-00000000000a', 'Fake orders');
do $$ begin
  assert (select product_id from public.shop_products where id = '00000000-0000-0000-0000-000000000aa7')
    = '00000000-0000-0000-0000-0000000000e6', 'listing not moved';
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select public.add_to_cart('00000000-0000-0000-0000-000000000aa7');
do $$ begin
  begin perform public.place_order('pickup', 'cash', 'Asha', '9876543210', 120); raise exception 'FAIL: blocked user ordered';
  exception when others then if sqlerrm <> 'blocked' then raise; end if; end;
end $$;
select 'PASS' as result;
rollback;
