-- Opening hours. A shop with no row here has not set hours and is not restricted.
create table public.shop_hours (
  shop_id uuid primary key references public.shops on delete cascade,
  opens time not null, closes time not null check (closes > opens),
  days integer[] not null check (cardinality(days) between 1 and 7 and days <@ array[0,1,2,3,4,5,6]));
alter table public.shop_hours enable row level security;
revoke all on public.shop_hours from anon, authenticated;
grant select on public.shop_hours to anon, authenticated;
create policy read on public.shop_hours for select using (true);

create function public.set_hours(p_shop uuid, p_opens time, p_closes time, p_days integer[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_shop) then raise exception 'not_allowed'; end if;
  insert into public.shop_hours values (p_shop, p_opens, p_closes, p_days)
  on conflict (shop_id) do update set opens = excluded.opens, closes = excluded.closes, days = excluded.days;
end $$;

create function private.check_hours() returns trigger
language plpgsql security definer set search_path = '' as $$
declare here timestamp := now() at time zone 'Asia/Kolkata';
begin
  if exists (select 1 from public.shop_hours h where h.shop_id = new.shop_id and not
      (extract(dow from here)::int = any(h.days) and here::time between h.opens and h.closes)) then
    raise exception 'closed_now';
  end if;
  return new;
end $$;
create trigger check_hours before insert on public.orders for each row execute function private.check_hours();

alter table public.addresses
  add column latitude double precision generated always as (extensions.st_y(location::extensions.geometry)) stored,
  add column longitude double precision generated always as (extensions.st_x(location::extensions.geometry)) stored;

-- Commission is only recorded. No money is collected by the platform.
create table public.commission_rates (
  shop_id uuid primary key references public.shops on delete cascade,
  percent numeric(5,2) not null check (percent between 0 and 30));
create table public.commissions (
  order_id uuid primary key references public.orders on delete cascade,
  shop_id uuid not null references public.shops,
  percent numeric(5,2) not null,
  amount numeric(12,2) not null,
  created_at timestamptz not null default now());
do $$ declare t text; begin
  foreach t in array array['commission_rates','commissions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy read on public.%I for select to authenticated using (private.is_member(shop_id) or private.is_admin())', t);
  end loop; end $$;

create function public.set_commission(p_shop uuid, p_percent numeric)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  insert into public.commission_rates values (p_shop, p_percent)
  on conflict (shop_id) do update set percent = excluded.percent;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'commission_set', jsonb_build_object('shop_id', p_shop, 'percent', p_percent));
end $$;

create function private.record_commission() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.commissions (order_id, shop_id, percent, amount)
  select new.id, new.shop_id, r.percent, round(new.subtotal * r.percent / 100, 2)
  from public.commission_rates r where r.shop_id = new.shop_id and r.percent > 0
  on conflict (order_id) do nothing;
  return new;
end $$;
create trigger record_commission after update of status on public.orders
  for each row when (new.status = 'completed') execute function private.record_commission();

revoke execute on function public.set_hours, public.set_commission from public, anon;
grant execute on function public.set_hours, public.set_commission to authenticated;
