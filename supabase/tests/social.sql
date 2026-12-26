-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000c');
insert into public.shops (id, locality_id, name, category, address_line, status, location, accepting_orders)
values ('00000000-0000-0000-0000-0000000000f8', (select id from public.localities limit 1), 'Test', 'grocery',
  'Main road', 'approved', extensions.st_point(85.1, 25.6)::extensions.geography, true);
insert into public.products (id, category_id, name)
select '00000000-0000-0000-0000-0000000000e8', id, 'Zz99 Soap' from public.categories where slug = 'grocery';
insert into public.shop_products (id, shop_id, product_id, unit, unit_quantity, price)
values ('00000000-0000-0000-0000-000000000aa8', '00000000-0000-0000-0000-0000000000f8',
  '00000000-0000-0000-0000-0000000000e8', 'piece', 1, 40);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select public.add_to_cart('00000000-0000-0000-0000-000000000aa8');
select set_config('test.order', public.place_order('pickup', 'cash', 'Asha', '9876543210', 40)::text, true);
do $$ begin
  begin perform public.add_review(current_setting('test.order')::uuid, 5); raise exception 'FAIL: reviewed too early';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
  assert public.reorder(current_setting('test.order')::uuid) = 0, 'reorder skipped items';
  assert (select quantity from public.cart_items) = 1, 'cart not refilled';
end $$;
reset role;
update public.orders set status = 'completed' where id = current_setting('test.order')::uuid;
set local role authenticated;
select public.add_review(current_setting('test.order')::uuid, 4, 'Good');
insert into public.favourites (shop_id) values ('00000000-0000-0000-0000-0000000000f8');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}', true);
do $$ begin
  assert not exists (select 1 from public.favourites), 'another person''s saved shops visible';
  begin perform public.reorder(current_setting('test.order')::uuid); raise exception 'FAIL: stranger reordered';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
  delete from public.reviews where shop_id = '00000000-0000-0000-0000-0000000000f8';
  assert exists (select 1 from public.reviews where shop_id = '00000000-0000-0000-0000-0000000000f8'), 'stranger removed review';
end $$;
select 'PASS' as result;
rollback;
