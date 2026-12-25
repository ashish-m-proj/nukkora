-- Run after the migrations. Needs at least one locality. Everything is rolled back.
begin;
select set_config('test.locality', (select id::text from public.localities limit 1), true);
update public.localities set is_active = true where id = current_setting('test.locality')::uuid;
insert into public.shops (id, locality_id, name, category, address_line, status, location)
select v.id::uuid, current_setting('test.locality')::uuid, v.name, 'grocery', 'Main road', v.status,
  extensions.st_point(v.lng, 25.6)::extensions.geography
from (values ('00000000-0000-0000-0000-0000000000c1', 'Near', 'approved', 85.1),
             ('00000000-0000-0000-0000-0000000000c2', 'Far', 'approved', 85.3),
             ('00000000-0000-0000-0000-0000000000c3', 'Waiting', 'pending', 85.1)) v(id, name, status, lng);
set local role anon;
do $$ begin
  assert exists (select 1 from public.nearby_shops(25.6, 85.1) where id = '00000000-0000-0000-0000-0000000000c1'), 'near shop missing';
  assert not exists (select 1 from public.nearby_shops(25.6, 85.1)
    where id in ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000c3')), 'far or pending shop listed';
  assert exists (select 1 from public.nearby_shops(p_locality => current_setting('test.locality')::uuid)
    where id = '00000000-0000-0000-0000-0000000000c2'), 'neighbourhood list wrong';
end $$;
reset role;
update public.localities set is_active = false where id = current_setting('test.locality')::uuid;
set local role anon;
do $$ begin
  assert not exists (select 1 from public.nearby_shops() where id = '00000000-0000-0000-0000-0000000000c1'), 'unlaunched area listed';
end $$;
select 'PASS' as result;
rollback;
