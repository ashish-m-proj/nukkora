-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
insert into public.shops (id, locality_id, name, category, address_line, status, location)
values ('00000000-0000-0000-0000-0000000000fa', (select id from public.localities limit 1), 'Test', 'grocery',
  'Main road', 'approved', extensions.st_point(85.1, 25.6)::extensions.geography);
insert into public.shop_members (shop_id, user_id, role)
values ('00000000-0000-0000-0000-0000000000fa', '00000000-0000-0000-0000-00000000000b', 'owner');
insert into public.orders (id, user_id, shop_id, fulfilment, payment_method, subtotal, delivery_fee, total, customer_name, phone)
values ('00000000-0000-0000-0000-000000000bb2', '00000000-0000-0000-0000-00000000000a',
  '00000000-0000-0000-0000-0000000000fa', 'pickup', 'cash', 50, 0, 50, 'Asha', '9876543210');
insert into public.order_status_history (order_id, status, actor_id)
values ('00000000-0000-0000-0000-000000000bb2', 'pending', '00000000-0000-0000-0000-00000000000a');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}', true);
select public.set_order_status('00000000-0000-0000-0000-000000000bb2', 'accepted');
do $$ begin
  assert (select count(*) from public.notifications) = 1, 'shop should see only its new order alert';
  begin perform public.set_locality('Nowhere', true); raise exception 'FAIL: non-admin launched an area';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
do $$ begin
  assert (select status from public.notifications) = 'accepted', 'customer not told';
  perform public.read_notifications();
  assert (select read_at from public.notifications) is not null, 'not marked read';
end $$;
select 'PASS' as result;
rollback;
