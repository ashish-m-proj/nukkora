-- Shared catalogue (categories, products) and each shop's own listings.
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null);
insert into public.categories (slug, name) values
  ('grocery', 'Grocery'), ('fruits', 'Fruits'), ('vegetables', 'Vegetables'), ('stationery', 'Stationery');

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories,
  name text not null check (length(name) between 2 and 100),
  status text not null default 'unreviewed' check (status in ('unreviewed','approved')),
  created_by_shop uuid references public.shops on delete set null,
  created_at timestamptz not null default now());
create index on public.products (category_id);
create index on public.products (lower(name));

-- Price is for one selling unit, for example 500 gram or 1 packet.
create table public.shop_products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops on delete cascade,
  product_id uuid not null references public.products,
  unit text not null check (unit in ('kg','gram','piece','dozen','litre','ml','packet')),
  unit_quantity numeric(10,3) not null check (unit_quantity between 0.001 and 100000),
  price numeric(10,2) not null check (price between 0.01 and 100000),
  is_available boolean not null default true,
  in_stock boolean not null default true,
  removed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (shop_id, product_id, unit, unit_quantity));
create index on public.shop_products (product_id);

-- Stock counts are private and optional: no row means the shop does not count this item.
create table public.listing_stock (
  shop_product_id uuid primary key references public.shop_products on delete cascade,
  quantity numeric(12,3) not null check (quantity between 0 and 1000000));

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  shop_product_id uuid not null references public.shop_products on delete cascade,
  change numeric(12,3) not null,
  reason text not null check (reason in ('count','restock','damage')),
  actor_id uuid,
  created_at timestamptz not null default now());
create index on public.inventory_movements (shop_product_id, created_at);

create function private.manages_listing(listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shop_products p where p.id = listing and private.is_member(p.shop_id)) $$;

-- All writes go through the functions below.
do $$ declare t text; begin
  foreach t in array array['categories','products','shop_products','listing_stock','inventory_movements'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop; end $$;
grant select on public.categories, public.products, public.shop_products to anon, authenticated;
grant select on public.listing_stock, public.inventory_movements to authenticated;

create policy read on public.categories for select using (true);
create policy public_read on public.shop_products for select using (
  is_available and in_stock and removed_at is null
  and exists (select 1 from public.shops s where s.id = shop_products.shop_id and s.status = 'approved'));
create policy private_read on public.shop_products for select to authenticated
  using (private.is_member(shop_id) or private.is_admin());
-- An unreviewed product is visible only through a listing the reader can already see.
create policy public_read on public.products for select using (
  status = 'approved'
  or exists (select 1 from public.shop_products p where p.product_id = products.id));
create policy private_read on public.products for select to authenticated
  using (private.is_member(created_by_shop) or private.is_admin());
create policy read on public.listing_stock for select to authenticated
  using (private.manages_listing(shop_product_id) or private.is_admin());
create policy read on public.inventory_movements for select to authenticated
  using (private.manages_listing(shop_product_id) or private.is_admin());

create function public.add_product(p_shop uuid, p_category uuid, p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare clean text := regexp_replace(trim(p_name), '\s+', ' ', 'g'); found_id uuid;
begin
  if auth.uid() is null or not private.is_member(p_shop) then raise exception 'not_allowed'; end if;
  -- Locking the shop stops a double click creating the product twice.
  perform 1 from public.shops where id = p_shop and status <> 'suspended' for update;
  if not found then raise exception 'not_allowed'; end if;
  if coalesce(length(clean), 0) not between 2 and 100 then raise exception 'bad_name'; end if;
  select id into found_id from public.products
  where category_id = p_category and lower(name) = lower(clean)
    and (status = 'approved' or created_by_shop = p_shop)
  order by status, created_at limit 1;
  if found_id is not null then return found_id; end if;
  insert into public.products (category_id, name, created_by_shop)
  values (p_category, clean, p_shop) returning id into found_id;
  return found_id;
end $$;

-- Adds a listing, or updates the one with the same product and unit size.
create function public.save_listing(p_shop uuid, p_product uuid, p_unit text,
  p_unit_quantity numeric, p_price numeric, p_available boolean default true)
returns uuid language plpgsql security definer set search_path = '' as $$
declare listing uuid;
begin
  if auth.uid() is null or not private.is_member(p_shop) then raise exception 'not_allowed'; end if;
  if not exists (select 1 from public.shops where id = p_shop and status <> 'suspended') then
    raise exception 'not_allowed';
  end if;
  if not exists (select 1 from public.products
                 where id = p_product and (status = 'approved' or created_by_shop = p_shop)) then
    raise exception 'bad_product';
  end if;
  insert into public.shop_products (shop_id, product_id, unit, unit_quantity, price, is_available)
  values (p_shop, p_product, p_unit, p_unit_quantity, p_price, p_available)
  on conflict (shop_id, product_id, unit, unit_quantity) do update
    set price = excluded.price, is_available = excluded.is_available, removed_at = null, updated_at = now()
  returning id into listing;
  return listing;
end $$;

-- Listings are hidden, not deleted, so stock history survives.
create function public.remove_listing(p_listing uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.manages_listing(p_listing) then raise exception 'not_allowed'; end if;
  update public.shop_products set removed_at = now(), updated_at = now() where id = p_listing;
end $$;

-- Adds to or takes from the count. A null change stops counting the item.
create function public.adjust_stock(p_listing uuid, p_change numeric, p_reason text default 'count')
returns numeric language plpgsql security definer set search_path = '' as $$
declare total numeric;
begin
  if auth.uid() is null or not private.manages_listing(p_listing) then raise exception 'not_allowed'; end if;
  -- One change at a time per listing.
  perform 1 from public.shop_products where id = p_listing for update;
  if p_change is null then
    delete from public.listing_stock where shop_product_id = p_listing;
    update public.shop_products set in_stock = true, updated_at = now() where id = p_listing;
    return null;
  end if;
  total := coalesce((select quantity from public.listing_stock where shop_product_id = p_listing), 0) + p_change;
  if total not between 0 and 1000000 then raise exception 'bad_stock'; end if;
  insert into public.listing_stock values (p_listing, total)
  on conflict (shop_product_id) do update set quantity = excluded.quantity;
  insert into public.inventory_movements (shop_product_id, change, reason, actor_id)
  values (p_listing, p_change, p_reason, auth.uid());
  update public.shop_products set in_stock = total > 0, updated_at = now() where id = p_listing;
  return total;
end $$;

revoke execute on function public.add_product, public.save_listing, public.remove_listing, public.adjust_stock from public, anon;
grant execute on function public.add_product, public.save_listing, public.remove_listing, public.adjust_stock to authenticated;
