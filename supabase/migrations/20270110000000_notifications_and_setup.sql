create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  order_id uuid not null references public.orders on delete cascade,
  for_shop boolean not null,
  status text not null,
  read_at timestamptz,
  created_at timestamptz not null default now());
create index on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
create policy own on public.notifications for select to authenticated using (user_id = (select auth.uid()));

-- Shops hear about new and customer-cancelled orders; customers hear about every other change.
create function private.notify_order() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = new.order_id;
  if new.status = 'pending' or (new.status = 'cancelled' and new.actor_id is not distinct from o.user_id) then
    insert into public.notifications (user_id, order_id, for_shop, status)
    select m.user_id, o.id, true, new.status from public.shop_members m where m.shop_id = o.shop_id;
  elsif o.user_id is not null then
    insert into public.notifications (user_id, order_id, for_shop, status) values (o.user_id, o.id, false, new.status);
  end if;
  return new;
end $$;
create trigger notify_order after insert on public.order_status_history
  for each row execute function private.notify_order();

create function public.read_notifications()
returns void language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null $$;

create function public.set_locality(p_name text, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare city uuid;
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  if coalesce(length(trim(p_name)), 0) not between 2 and 60 then raise exception 'bad_name'; end if;
  select id into city from public.cities where name = 'Patna' and state = 'Bihar';
  insert into public.localities (city_id, name, is_active) values (city, trim(p_name), p_active)
  on conflict (city_id, name) do update set is_active = excluded.is_active;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'locality_set', jsonb_build_object('name', trim(p_name), 'active', p_active));
end $$;

create function public.add_category(p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare clean text := trim(p_name); key text;
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  key := trim(both '-' from regexp_replace(lower(clean), '[^a-z0-9]+', '-', 'g'));
  if length(clean) not between 2 and 40 or key = '' then raise exception 'bad_name'; end if;
  insert into public.categories (slug, name) values (key, clean) on conflict (slug) do nothing;
end $$;

revoke execute on function public.read_notifications, public.set_locality, public.add_category from public, anon;
grant execute on function public.read_notifications, public.set_locality, public.add_category to authenticated;
