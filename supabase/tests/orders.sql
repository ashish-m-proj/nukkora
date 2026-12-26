-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
insert into public.shops (id, locality_id, name, category, address_line, status, location,
  accepting_orders, delivery_enabled, delivery_fee, min_delivery_order)
values ('00000000-0000-0000-0000-0000000000f3', (select id from public.localities limit 1), 'Test', 'grocery',
  'Main road', 'approved', extensions.st_point(85.1, 25.6)::extensions.geography, true, true, 20, 100);
insert into public.products (id, category_id, name)
select '00000000-0000-0000-0000-0000000000e3', id, 'Zz95 Sugar' from public.categories where slug = 'grocery';
insert into public.shop_products (id, shop_id, product_id, unit, unit_quantity, price)
values ('00000000-0000-0000-0000-000000000aa3', '00000000-0000-0000-0000-0000000000f3',
  '00000000-0000-0000-0000-0000000000e3', 'kg', 1, 45.50);
insert into public.listing_stock values ('00000000-0000-0000-0000-000000000aa3', 3);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select public.set_cart_quantity('00000000-0000-0000-0000-000000000aa3', 2);
do $$ begin
  begin perform public.place_order('pickup', 'cash', 'Asha', '9876543210', 1);
    raise exception 'FAIL: wrong total accepted';
  exception when others then if sqlerrm <> 'price_changed' then raise; end if; end;
  begin perform public.place_order('delivery', 'cash', 'Asha', '9876543210', 111, 'House 1, Main road', 25.6, 85.1);
    raise exception 'FAIL: below minimum';
  exception when others then if sqlerrm <> 'below_minimum' then raise; end if; end;
  begin perform public.place_order('delivery', 'cash', 'Asha', '9876543210', 111, 'House 1, Main road', 25.6, 85.3);
    raise exception 'FAIL: too far';
  exception when others then if sqlerrm <> 'too_far' then raise; end if; end;
  assert not exists (select 1 from public.orders), 'failed attempt left an order';
  assert (select quantity from public.cart_items) = 2, 'failed attempt changed the cart';
end $$;
select set_config('test.order', public.place_order('pickup', 'upi', 'Asha', '9876543210', 91)::text, true);
do $$ begin
  assert (select total from public.orders) = 91, 'wrong total';
  assert (select line_total from public.order_items) = 91, 'wrong line';
  assert not exists (select 1 from public.carts), 'cart not emptied';
  begin perform public.place_order('pickup', 'cash', 'Asha', '9876543210', 91); raise exception 'FAIL: ordered twice';
  exception when others then if sqlerrm <> 'empty_cart' then raise; end if; end;
  begin update public.orders set total = 1; raise exception 'FAIL: direct write';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}', true);
do $$ begin
  assert not exists (select 1 from public.orders) and not exists (select 1 from public.order_items),
    'another customer''s order visible';
end $$;
reset role;
do $$ begin
  assert (select quantity from public.listing_stock where shop_product_id = '00000000-0000-0000-0000-000000000aa3') = 1,
    'stock not reduced';
  update public.shop_products set price = 99 where id = '00000000-0000-0000-0000-000000000aa3';
  assert (select price from public.order_items where order_id = current_setting('test.order')::uuid) = 45.50,
    'history changed';
end $$;
select 'PASS' as result;
rollback;
