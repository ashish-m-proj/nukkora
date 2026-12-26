-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
-- a: customer, c: stranger, d: admin
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000c'), ('00000000-0000-0000-0000-00000000000d');
insert into public.admin_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000d', 'support');
insert into public.shops (id, locality_id, name, category, address_line, status, location)
values ('00000000-0000-0000-0000-0000000000f6', (select id from public.localities limit 1), 'Test', 'grocery',
  'Main road', 'approved', extensions.st_point(85.1, 25.6)::extensions.geography);
insert into public.orders (id, user_id, shop_id, fulfilment, payment_method, subtotal, delivery_fee, total, customer_name, phone)
values ('00000000-0000-0000-0000-000000000bb1', '00000000-0000-0000-0000-00000000000a',
  '00000000-0000-0000-0000-0000000000f6', 'pickup', 'cash', 50, 0, 50, 'Asha', '9876543210');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}', true);
do $$ begin
  begin perform public.open_ticket('00000000-0000-0000-0000-000000000bb1', 'This is not my order');
    raise exception 'FAIL: stranger complained';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select public.open_ticket('00000000-0000-0000-0000-000000000bb1', 'One packet was missing');
do $$ begin
  begin perform public.open_ticket('00000000-0000-0000-0000-000000000bb1', 'One packet was missing');
    raise exception 'FAIL: filed twice';
  exception when others then if sqlerrm <> 'already_open' then raise; end if; end;
  begin perform public.close_ticket((select id from public.support_tickets
    where order_id = '00000000-0000-0000-0000-000000000bb1'), 'Closing my own');
    raise exception 'FAIL: customer closed';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","aal":"aal1"}', true);
do $$ begin assert not exists (select 1 from public.support_tickets
  where order_id = '00000000-0000-0000-0000-000000000bb1'), 'stranger can read'; end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","aal":"aal2"}', true);
select public.close_ticket((select id from public.support_tickets
  where order_id = '00000000-0000-0000-0000-000000000bb1'), 'The shop will refund it');
do $$ begin assert (select status from public.support_tickets
  where order_id = '00000000-0000-0000-0000-000000000bb1') = 'closed', 'not closed'; end $$;
select 'PASS' as result;
rollback;
