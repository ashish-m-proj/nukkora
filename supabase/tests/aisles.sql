begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}', true);
do $$ begin
  begin perform public.set_aisle(gen_random_uuid(), 'Dal'); raise exception 'FAIL';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
end $$;
rollback;
