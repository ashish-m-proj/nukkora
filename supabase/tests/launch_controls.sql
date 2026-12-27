begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000d');
insert into public.admin_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000d', 'super_admin');
insert into public.shops (id, locality_id, name, category, address_line, status, location)
select v.id::uuid, (select id from public.localities limit 1), 'Test', 'grocery', 'Main road', v.s,
  extensions.st_point(85.1, 25.6)::extensions.geography
from (values ('00000000-0000-0000-0000-0000000000f8','approved'), ('00000000-0000-0000-0000-0000000000f6','pending')) v(id, s);
insert into public.commission_rates values ('00000000-0000-0000-0000-0000000000f8', 10);
insert into public.products (id, category_id, name)
select '00000000-0000-0000-0000-0000000000e8', id, 'Zz88 Dal' from public.categories where slug = 'grocery';
insert into public.shop_products (id, shop_id, product_id, unit, unit_quantity, price)
values ('00000000-0000-0000-0000-000000000aa8', '00000000-0000-0000-0000-0000000000f8', '00000000-0000-0000-0000-0000000000e8', 'kg', 1, 100);
insert into public.orders (id, user_id, shop_id, status, fulfilment, payment_method, subtotal, delivery_fee, total, customer_name, phone)
select v.id::uuid, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f8', v.s, 'pickup', 'cash', 100, 0, 100, 'Asha', '9876543210'
from (values ('00000000-0000-0000-0000-000000000081','pending'), ('00000000-0000-0000-0000-000000000082','ready_for_pickup')) v(id, s);
update public.orders set status = 'delivered' where id = '00000000-0000-0000-0000-000000000082';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
do $$ begin
  begin perform public.admin_cancel_order('00000000-0000-0000-0000-000000000081', 'nope'); raise exception 'FAIL';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
  begin perform public.admin_remove_listing('00000000-0000-0000-0000-000000000aa8'); raise exception 'FAIL';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","aal":"aal2"}', true);
select public.admin_cancel_order('00000000-0000-0000-0000-000000000081', 'Shop not replying');
select public.mark_commission_collected('00000000-0000-0000-0000-0000000000f8', 10);
select public.admin_remove_listing('00000000-0000-0000-0000-000000000aa8');
do $$ begin
  assert (select status from public.orders where id = '00000000-0000-0000-0000-000000000081') = 'cancelled';
  assert (select owed from public.commission_owed() where shop_id = '00000000-0000-0000-0000-0000000000f8') = 0;
  begin perform public.review_shop('00000000-0000-0000-0000-0000000000f6', true); raise exception 'FAIL';
  exception when others then if sqlerrm <> 'visit_needed' then raise; end if; end;
  begin perform public.review_shop('00000000-0000-0000-0000-0000000000f6', true, null, true); raise exception 'FAIL';
  exception when others then if sqlerrm <> 'photo_needed' then raise; end if; end;
end $$;
reset role;
do $$ begin
  begin update public.shop_products set removed_at = null where id = '00000000-0000-0000-0000-000000000aa8'; raise exception 'FAIL';
  exception when others then if sqlerrm <> 'removed_by_admin' then raise; end if; end;
end $$;
select 'PASS' as result;
rollback;
