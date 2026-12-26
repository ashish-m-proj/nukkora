-- Run after the migrations. Everything is rolled back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
select set_config('test.shop', public.submit_shop('Test Store', 'grocery',
  (select id from public.localities limit 1), 'Main road, Patna', '9876543210', 25.6, 85.1)::text, true);
do $$ begin
  begin perform public.review_shop(current_setting('test.shop')::uuid, true); raise exception 'FAIL: owner approved own shop';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}', true);
do $$ begin
  if exists (select 1 from public.shops where id = current_setting('test.shop')::uuid)
     or exists (select 1 from public.shop_private where shop_id = current_setting('test.shop')::uuid) then
    raise exception 'FAIL: stranger can see a pending shop'; end if;
end $$;
select 'PASS' as result;
rollback;
