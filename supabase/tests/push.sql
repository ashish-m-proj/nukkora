-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c');
insert into public.shops (id, locality_id, name, category, address_line, status, location)
values ('00000000-0000-0000-0000-0000000000fc', (select id from public.localities limit 1), 'Test', 'grocery',
  'Main road', 'approved', extensions.st_point(85.1, 25.6)::extensions.geography);
insert into public.shop_members (shop_id, user_id, role)
values ('00000000-0000-0000-0000-0000000000fc', '00000000-0000-0000-0000-00000000000b', 'owner');
insert into public.orders (id, user_id, shop_id, fulfilment, payment_method, subtotal, delivery_fee, total, customer_name, phone)
values ('00000000-0000-0000-0000-000000000bb3', '00000000-0000-0000-0000-00000000000a',
  '00000000-0000-0000-0000-0000000000fc', 'pickup', 'cash', 50, 0, 50, 'Asha', '9876543210');
insert into public.order_status_history (order_id, status, actor_id)
values ('00000000-0000-0000-0000-000000000bb3', 'pending', '00000000-0000-0000-0000-00000000000a');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}', true);
select public.save_push('https://fcm.googleapis.com/fcm/send/test-shop');
do $$ begin
  begin perform public.save_push('https://example.com/steal'); raise exception 'FAIL: unknown host';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}', true);
do $$ begin assert not exists (select 1 from public.push_targets('00000000-0000-0000-0000-000000000bb3')), 'stranger got targets'; end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
do $$ begin assert (select count(*) from public.push_targets('00000000-0000-0000-0000-000000000bb3')) = 1, 'shop not targeted'; end $$;
select 'PASS' as result;
rollback;
