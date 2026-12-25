-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select set_config('test.shop', public.submit_shop('Test Store', 'grocery',
  (select id from public.localities limit 1), 'Main road, Patna', '9876543210', 25.6, 85.1)::text, true);
select set_config('test.product', public.add_product(current_setting('test.shop')::uuid,
  (select id from public.categories where slug = 'grocery'), 'Test  Atta zz91')::text, true);
select set_config('test.listing', public.save_listing(current_setting('test.shop')::uuid,
  current_setting('test.product')::uuid, 'kg', 5, 250)::text, true);
do $$
declare shop uuid := current_setting('test.shop'); product uuid := current_setting('test.product');
  listing uuid := current_setting('test.listing');
begin
  assert public.add_product(shop, (select id from public.categories where slug = 'grocery'), 'test atta ZZ91') = product,
    'duplicate product created';
  begin perform public.save_listing(shop, product, 'kg', 1, 'NaN'); raise exception 'FAIL: NaN price';
  exception when check_violation then null; end;
  begin update public.shop_products set price = 1 where id = listing; raise exception 'FAIL: direct update';
  exception when insufficient_privilege then null; end;
  assert public.adjust_stock(listing, 3, 'restock') = 3, 'wrong stock';
  begin perform public.adjust_stock(listing, -4); raise exception 'FAIL: negative stock';
  exception when others then if sqlerrm <> 'bad_stock' then raise; end if; end;
  assert (select count(*) from public.inventory_movements where shop_product_id = listing) = 1, 'bad history';
end $$;

-- A stranger sees nothing of a pending shop and cannot change it.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}', true);
do $$
declare shop uuid := current_setting('test.shop'); product uuid := current_setting('test.product');
  listing uuid := current_setting('test.listing');
begin
  assert not exists (select 1 from public.shop_products where id = listing), 'pending listing visible';
  assert not exists (select 1 from public.products where id = product), 'unreviewed product visible';
  assert not exists (select 1 from public.listing_stock where shop_product_id = listing), 'stock visible';
  begin perform public.save_listing(shop, product, 'kg', 5, 1); raise exception 'FAIL: stranger changed price';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
  begin perform public.adjust_stock(listing, 1); raise exception 'FAIL: stranger changed stock';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
  begin perform public.remove_listing(listing); raise exception 'FAIL: stranger removed listing';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;

-- Once the shop is approved, the public sees the listing but not the count.
reset role;
update public.shops set status = 'approved' where id = current_setting('test.shop')::uuid;
set local role anon;
select set_config('request.jwt.claims', '', true);
do $$ begin
  assert exists (select 1 from public.shop_products where id = current_setting('test.listing')::uuid), 'listing hidden';
  assert exists (select 1 from public.products where id = current_setting('test.product')::uuid), 'product hidden';
  begin perform 1 from public.listing_stock; raise exception 'FAIL: public read stock';
  exception when insufficient_privilege then null; end;
end $$;

-- Selling out hides the listing.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select public.adjust_stock(current_setting('test.listing')::uuid, -3);
set local role anon;
select set_config('request.jwt.claims', '', true);
do $$ begin
  assert not exists (select 1 from public.shop_products where id = current_setting('test.listing')::uuid), 'sold out visible';
end $$;
select 'PASS' as result;
rollback;
