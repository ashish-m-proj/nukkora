-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
insert into public.shops (id, locality_id, name, category, address_line, status, location, accepting_orders)
select v.id::uuid, (select id from public.localities limit 1), 'Test', 'grocery', 'Main road', 'approved',
  extensions.st_point(85.1, 25.6)::extensions.geography, true
from (values ('00000000-0000-0000-0000-0000000000f1'), ('00000000-0000-0000-0000-0000000000f2')) v(id);
insert into public.products (id, category_id, name)
select '00000000-0000-0000-0000-0000000000e2', id, 'Zz94 Salt' from public.categories where slug = 'grocery';
insert into public.shop_products (id, shop_id, product_id, unit, unit_quantity, price)
values ('00000000-0000-0000-0000-000000000aa1', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e2', 'kg', 1, 28),
       ('00000000-0000-0000-0000-000000000aa2', '00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000e2', 'kg', 1, 30);
insert into public.listing_stock values ('00000000-0000-0000-0000-000000000aa1', 2);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select public.add_to_cart('00000000-0000-0000-0000-000000000aa1');
select public.add_to_cart('00000000-0000-0000-0000-000000000aa1');
do $$ begin
  assert (select quantity from public.cart_items) = 2, 'wrong quantity';
  begin perform public.add_to_cart('00000000-0000-0000-0000-000000000aa1'); raise exception 'FAIL: more than stock';
  exception when others then if sqlerrm <> 'not_enough' then raise; end if; end;
  begin perform public.add_to_cart('00000000-0000-0000-0000-000000000aa2'); raise exception 'FAIL: two shops';
  exception when others then if sqlerrm <> 'other_shop' then raise; end if; end;
  begin update public.cart_items set quantity = 50; raise exception 'FAIL: direct write';
  exception when insufficient_privilege then null; end;
  begin perform public.set_ordering('00000000-0000-0000-0000-0000000000f1', true, true, 0, 0, 2);
    raise exception 'FAIL: stranger changed shop';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}', true);
do $$ begin assert not exists (select 1 from public.cart_items), 'another customer''s cart visible'; end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select public.add_to_cart('00000000-0000-0000-0000-000000000aa2', true);
do $$ begin
  assert (select shop_product_id from public.cart_items) = '00000000-0000-0000-0000-000000000aa2', 'cart not replaced';
  perform public.set_cart_quantity('00000000-0000-0000-0000-000000000aa2', 0);
  assert not exists (select 1 from public.carts), 'empty cart left behind';
end $$;
select 'PASS' as result;
rollback;
