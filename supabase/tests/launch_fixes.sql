-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000d');
insert into public.admin_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000d', 'super_admin');
insert into public.shops (id, locality_id, name, category, address_line, status, location, accepting_orders)
values ('00000000-0000-0000-0000-0000000000f7', (select id from public.localities limit 1), 'Test', 'grocery',
  'Main road', 'approved', extensions.st_point(85.1, 25.6)::extensions.geography, true);
insert into public.shop_private values ('00000000-0000-0000-0000-0000000000f7', '9876543210');
insert into public.commission_rates values ('00000000-0000-0000-0000-0000000000f7', 10);
insert into public.products (id, category_id, name)
select '00000000-0000-0000-0000-0000000000e7', id, 'Zz77 Rice' from public.categories where slug = 'grocery';
insert into public.shop_products (id, shop_id, product_id, unit, unit_quantity, price)
values ('00000000-0000-0000-0000-000000000aa7', '00000000-0000-0000-0000-0000000000f7',
  '00000000-0000-0000-0000-0000000000e7', 'kg', 1, 200);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select public.add_to_cart('00000000-0000-0000-0000-000000000aa7');
reset role;
update public.shop_products set in_stock = false where id = '00000000-0000-0000-0000-000000000aa7';
set local role authenticated;
do $$ begin assert exists (select 1 from public.shop_products where id = '00000000-0000-0000-0000-000000000aa7'),
  'sold out cart item hidden'; end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}', true);
do $$ begin assert not exists (select 1 from public.shop_products where id = '00000000-0000-0000-0000-000000000aa7'),
  'sold out item visible to stranger'; end $$;
reset role;

insert into public.orders (id, user_id, shop_id, status, fulfilment, payment_method, subtotal, delivery_fee, total, customer_name, phone)
values ('00000000-0000-0000-0000-000000000077', '00000000-0000-0000-0000-00000000000a',
  '00000000-0000-0000-0000-0000000000f7', 'delivered', 'pickup', 'cash', 200, 0, 200, 'Asha', '9876543210');
insert into public.order_status_history (order_id, status) values ('00000000-0000-0000-0000-000000000077', 'delivered');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}', true);
do $$ begin assert public.order_shop_phone('00000000-0000-0000-0000-000000000077') is null, 'stranger got phone'; end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
do $$ begin assert public.order_shop_phone('00000000-0000-0000-0000-000000000077') = '9876543210', 'no phone'; end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","aal":"aal2"}', true);
select public.start_refund('00000000-0000-0000-0000-000000000077', 50, 'Damaged item');
select public.finish_refund('00000000-0000-0000-0000-000000000077');
reset role;
do $$ begin
  assert (select amount from public.commissions where order_id = '00000000-0000-0000-0000-000000000077') = 15,
    'commission lost on partial refund';
end $$;
select 'PASS' as result;
rollback;
