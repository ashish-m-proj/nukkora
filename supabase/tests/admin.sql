-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
-- a: customer, d: admin
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000d');
insert into public.admin_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000d', 'super_admin');
insert into public.shops (id, locality_id, name, category, address_line, status, location, accepting_orders)
values ('00000000-0000-0000-0000-0000000000f5', (select id from public.localities limit 1), 'Test', 'grocery',
  'Main road', 'approved', extensions.st_point(85.1, 25.6)::extensions.geography, true);
insert into public.products (id, category_id, name)
select '00000000-0000-0000-0000-0000000000e5', id, 'Zz97 Tea' from public.categories where slug = 'grocery';
insert into public.shop_products (id, shop_id, product_id, unit, unit_quantity, price)
values ('00000000-0000-0000-0000-000000000aa5', '00000000-0000-0000-0000-0000000000f5',
  '00000000-0000-0000-0000-0000000000e5', 'packet', 1, 90);
insert into public.listing_stock values ('00000000-0000-0000-0000-000000000aa5', 1);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select public.add_to_cart('00000000-0000-0000-0000-000000000aa5');
select set_config('test.order', public.place_order('pickup', 'cash', 'Asha', '9876543210', 90)::text, true);
do $$ begin
  begin perform public.admin_overview(); raise exception 'FAIL: customer saw overview';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
  begin perform public.set_shop_suspension('00000000-0000-0000-0000-0000000000f5', true, 'no reason');
    raise exception 'FAIL: customer suspended';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
-- An admin without the second factor has no admin powers.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","aal":"aal1"}', true);
do $$ begin
  begin perform public.admin_overview(); raise exception 'FAIL: no second factor';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","aal":"aal2"}', true);
do $$ begin
  assert (public.admin_overview()->>'open_orders')::int >= 1, 'order not counted';
  perform public.set_shop_suspension('00000000-0000-0000-0000-0000000000f5', true, 'Test suspension');
  assert (select status from public.orders where id = current_setting('test.order')::uuid) = 'cancelled', 'order left open';
  assert (select quantity from public.listing_stock where shop_product_id = '00000000-0000-0000-0000-000000000aa5') = 1,
    'stock not returned';
  assert (select status from public.shops where id = '00000000-0000-0000-0000-0000000000f5') = 'suspended', 'not suspended';
  perform public.set_shop_suspension('00000000-0000-0000-0000-0000000000f5', false, 'Test over');
  assert not (select accepting_orders from public.shops where id = '00000000-0000-0000-0000-0000000000f5'), 'orders reopened';
end $$;
select 'PASS' as result;
rollback;
