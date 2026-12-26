-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000d');
insert into public.admin_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000d', 'super_admin');
insert into public.shops (id, locality_id, name, category, address_line, status, location, accepting_orders)
values ('00000000-0000-0000-0000-0000000000fb', (select id from public.localities limit 1), 'Test', 'grocery',
  'Main road', 'approved', extensions.st_point(85.1, 25.6)::extensions.geography, true);
insert into public.shop_members (shop_id, user_id, role)
values ('00000000-0000-0000-0000-0000000000fb', '00000000-0000-0000-0000-00000000000b', 'owner');
insert into public.products (id, category_id, name)
select '00000000-0000-0000-0000-0000000000eb', id, 'Zz100 Ghee' from public.categories where slug = 'grocery';
insert into public.shop_products (id, shop_id, product_id, unit, unit_quantity, price)
values ('00000000-0000-0000-0000-000000000aab', '00000000-0000-0000-0000-0000000000fb',
  '00000000-0000-0000-0000-0000000000eb', 'kg', 1, 600);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}', true);
select public.set_promotion('00000000-0000-0000-0000-000000000aab', 550, 3);
select public.request_shop_change('00000000-0000-0000-0000-0000000000fb', 'New Name', 'New address line');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select public.add_to_cart('00000000-0000-0000-0000-000000000aab');
select set_config('test.order', public.place_order('pickup', 'cash', 'Asha', '9876543210', 550)::text, true);
do $$ begin
  begin perform public.set_promotion('00000000-0000-0000-0000-000000000aab', 1, 1); raise exception 'FAIL: stranger set sale';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
  begin perform public.start_refund(current_setting('test.order')::uuid, 10, 'mine'); raise exception 'FAIL: self refund';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
reset role;
update public.orders set status = 'completed' where id = current_setting('test.order')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","aal":"aal2"}', true);
do $$ declare o uuid := current_setting('test.order'); begin
  begin perform public.start_refund(o, 551, 'too much'); raise exception 'FAIL: over refund';
  exception when others then if sqlerrm <> 'bad_refund' then raise; end if; end;
  perform public.start_refund(o, 550, 'Damaged item');
  perform public.finish_refund(o);
  assert (select status from public.orders where id = o) = 'refunded', 'not refunded';
  perform public.review_shop_change((select id from public.shop_change_requests
    where shop_id = '00000000-0000-0000-0000-0000000000fb'), true);
  assert (select name from public.shops where id = '00000000-0000-0000-0000-0000000000fb') = 'New Name', 'change not applied';
end $$;
select 'PASS' as result;
rollback;
