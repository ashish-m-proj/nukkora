begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
insert into public.addresses(user_id,line1) values ('00000000-0000-0000-0000-00000000000a','A home');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.addresses) = 0, 'other address visible';
  assert (select count(*) from public.profiles) = 1, 'other profile visible';
  begin
    insert into public.admin_roles values (auth.uid(), 'super_admin');
    raise exception 'self-promotion allowed';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
