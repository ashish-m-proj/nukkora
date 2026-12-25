-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select set_config('test.shop', public.submit_shop('Test Store', 'grocery',
  (select id from public.localities limit 1), 'Main road, Patna', '9876543210', 25.6, 85.1)::text, true);
do $$ begin
  begin update public.shops set status = 'approved'; raise exception 'FAIL: direct update allowed';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}', true);
do $$ begin
  begin perform public.update_shop(current_setting('test.shop')::uuid, '9876543210');
    raise exception 'FAIL: stranger edited a shop';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
  begin perform public.set_shop_photo(current_setting('test.shop')::uuid, current_setting('test.shop') || '/x.jpg');
    raise exception 'FAIL: stranger set a photo';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
select 'PASS' as result;
rollback;
