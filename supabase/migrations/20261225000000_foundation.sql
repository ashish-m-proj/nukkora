create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
create schema private;

create table public.profiles (id uuid primary key references auth.users on delete cascade,
  full_name text check (length(full_name) <= 100), phone text, created_at timestamptz not null default now());
create table public.cities (id uuid primary key default gen_random_uuid(), name text not null, state text not null,
  is_active boolean not null default false, unique (name, state));
create table public.localities (id uuid primary key default gen_random_uuid(), city_id uuid not null references public.cities,
  name text not null, is_active boolean not null default false, unique (city_id, name));
create table public.addresses (id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade, locality_id uuid references public.localities,
  line1 text not null, location extensions.geography(point,4326), created_at timestamptz not null default now());
create table public.shops (id uuid primary key default gen_random_uuid(), locality_id uuid not null references public.localities,
  name text not null, status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  location extensions.geography(point,4326) not null, created_at timestamptz not null default now());
create table public.shop_members (shop_id uuid references public.shops on delete cascade,
  user_id uuid references public.profiles on delete cascade, role text not null check (role in ('owner','staff')),
  primary key (shop_id, user_id));
create table public.admin_roles (user_id uuid primary key references public.profiles on delete cascade,
  role text not null check (role in ('super_admin','support')));
create table public.audit_logs (id uuid primary key default gen_random_uuid(), actor_id uuid, action text not null,
  details jsonb not null default '{}', created_at timestamptz not null default now());

create index on public.addresses (user_id);
create index on public.shop_members (user_id);
create index on public.shops using gist (location);

create function private.new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles (id) values (new.id); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.new_user();

create function private.is_member(shop uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shop_members where shop_id = shop and user_id = (select auth.uid())) $$;
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()->>'aal') = 'aal2', false)
    and exists (select 1 from public.admin_roles where user_id = (select auth.uid())) $$;
grant usage on schema private to anon, authenticated;

do $$ declare t text; begin
  foreach t in array array['profiles','cities','localities','addresses','shops','shop_members','admin_roles','audit_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop; end $$;

grant select on public.cities, public.localities, public.shops to anon, authenticated;
grant select on public.profiles, public.shop_members, public.admin_roles, public.audit_logs to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant select, insert, update, delete on public.addresses to authenticated;

create policy read on public.cities for select using (is_active);
create policy read on public.localities for select using (is_active);
create policy public_read on public.shops for select using (status = 'approved');
create policy private_read on public.shops for select to authenticated using (private.is_member(id) or private.is_admin());
create policy read on public.profiles for select to authenticated using (id = (select auth.uid()) or private.is_admin());
create policy edit on public.profiles for update to authenticated using (id = (select auth.uid()));
create policy own on public.addresses to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy read on public.shop_members for select to authenticated using (user_id = (select auth.uid()) or private.is_admin());
create policy own on public.admin_roles for select to authenticated using (user_id = (select auth.uid()));
create policy admin on public.audit_logs for select to authenticated using (private.is_admin());
