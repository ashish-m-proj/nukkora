-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select set_config('test.shop', public.submit_shop('Test Store', 'grocery',
  (select id from public.localities limit 1), 'Main road, Patna', '9876543210', 25.6, 85.1)::text, true);
select set_config('test.listing', public.save_listing(current_setting('test.shop')::uuid,
  public.add_product(current_setting('test.shop')::uuid,
    (select id from public.categories where slug = 'grocery'), 'Test Rice zz92'), 'kg', 1, 60)::text, true);
select public.set_listing_photo(current_setting('test.listing')::uuid, current_setting('test.shop') || '/a.jpg');
do $$ begin
  begin perform public.set_listing_photo(current_setting('test.listing')::uuid, 'another-shop/a.jpg');
    raise exception 'FAIL: photo from another folder';
  exception when others then if sqlerrm <> 'bad_path' then raise; end if; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}', true);
do $$ begin
  begin perform public.set_listing_photo(current_setting('test.listing')::uuid, current_setting('test.shop') || '/b.jpg');
    raise exception 'FAIL: stranger set a photo';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
select 'PASS' as result;
rollback;
