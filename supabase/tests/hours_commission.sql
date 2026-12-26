-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000d');
insert into public.admin_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000d', 'super_admin');
insert into public.shops (id, locality_id, name, category, address_line, status, location)
values ('00000000-0000-0000-0000-0000000000f9', (select id from public.localities limit 1), 'Test', 'grocery',
  'Main road', 'approved', extensions.st_point(85.1, 25.6)::extensions.geography);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
do $$ begin
  begin perform public.set_commission('00000000-0000-0000-0000-0000000000f9', 0); raise exception 'FAIL: customer set rate';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
  begin perform public.set_hours('00000000-0000-0000-0000-0000000000f9', '09:00', '21:00', '{1}'); raise exception 'FAIL: stranger set hours';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","aal":"aal2"}', true);
select public.set_commission('00000000-0000-0000-0000-0000000000f9', 5);
reset role;
-- Open only on a day that is not today.
insert into public.shop_hours values ('00000000-0000-0000-0000-0000000000f9', '00:00', '23:59',
  array[(extract(dow from now() at time zone 'Asia/Kolkata')::int + 1) % 7]);
do $$ begin
  begin
    insert into public.orders (shop_id, fulfilment, payment_method, subtotal, delivery_fee, total, customer_name, phone)
    values ('00000000-0000-0000-0000-0000000000f9', 'pickup', 'cash', 200, 0, 200, 'Asha', '9876543210');
    raise exception 'FAIL: ordered while closed';
  exception when others then if sqlerrm <> 'closed_now' then raise; end if; end;
  delete from public.shop_hours where shop_id = '00000000-0000-0000-0000-0000000000f9';
  insert into public.orders (shop_id, fulfilment, payment_method, subtotal, delivery_fee, total, customer_name, phone)
  values ('00000000-0000-0000-0000-0000000000f9', 'pickup', 'cash', 200, 0, 200, 'Asha', '9876543210');
  update public.orders set status = 'completed' where shop_id = '00000000-0000-0000-0000-0000000000f9';
  assert (select amount from public.commissions where shop_id = '00000000-0000-0000-0000-0000000000f9') = 10, 'wrong commission';
end $$;
select 'PASS' as result;
rollback;
