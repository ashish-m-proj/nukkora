-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
-- a: customer, b: shop owner, c: stranger
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c');
insert into public.shops (id, locality_id, name, category, address_line, status, location, accepting_orders)
values ('00000000-0000-0000-0000-0000000000f4', (select id from public.localities limit 1), 'Test', 'grocery',
  'Main road', 'approved', extensions.st_point(85.1, 25.6)::extensions.geography, true);
insert into public.shop_members (shop_id, user_id, role)
values ('00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-00000000000b', 'owner');
insert into public.products (id, category_id, name)
select '00000000-0000-0000-0000-0000000000e4', id, 'Zz96 Oil' from public.categories where slug = 'grocery';
insert into public.shop_products (id, shop_id, product_id, unit, unit_quantity, price)
values ('00000000-0000-0000-0000-000000000aa4', '00000000-0000-0000-0000-0000000000f4',
  '00000000-0000-0000-0000-0000000000e4', 'litre', 1, 150);
insert into public.listing_stock values ('00000000-0000-0000-0000-000000000aa4', 1);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select public.add_to_cart('00000000-0000-0000-0000-000000000aa4');
select set_config('test.order', public.place_order('pickup', 'cash', 'Asha', '9876543210', 150)::text, true);
do $$ begin
  begin perform public.set_order_status(current_setting('test.order')::uuid, 'accepted'); raise exception 'FAIL: customer accepted';
  exception when others then if sqlerrm <> 'bad_transition' then raise; end if; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}', true);
do $$ begin
  begin perform public.set_order_status(current_setting('test.order')::uuid, 'cancelled'); raise exception 'FAIL: stranger cancelled';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}', true);
do $$ declare o uuid := current_setting('test.order'); begin
  begin perform public.set_order_status(o, 'delivered'); raise exception 'FAIL: skipped steps';
  exception when others then if sqlerrm <> 'bad_transition' then raise; end if; end;
  begin perform public.set_order_status(o, 'rejected'); raise exception 'FAIL: rejected without reason';
  exception when others then if sqlerrm <> 'reason_needed' then raise; end if; end;
  perform public.set_order_status(o, 'rejected', 'Out of oil');
  assert (select quantity from public.listing_stock where shop_product_id = '00000000-0000-0000-0000-000000000aa4') = 1,
    'stock not returned';
  begin perform public.set_order_status(o, 'accepted'); raise exception 'FAIL: revived';
  exception when others then if sqlerrm <> 'bad_transition' then raise; end if; end;
end $$;

-- A full pickup order.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select public.add_to_cart('00000000-0000-0000-0000-000000000aa4');
select set_config('test.order', public.place_order('pickup', 'cash', 'Asha', '9876543210', 150)::text, true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}', true);
do $$ declare step text; begin
  foreach step in array array['accepted','preparing','ready_for_pickup','delivered','completed'] loop
    perform public.set_order_status(current_setting('test.order')::uuid, step);
  end loop;
  assert (select status from public.orders where id = current_setting('test.order')::uuid) = 'completed', 'not completed';
end $$;
select 'PASS' as result;
rollback;
