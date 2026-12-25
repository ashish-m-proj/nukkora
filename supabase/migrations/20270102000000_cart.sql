-- Each shop chooses whether it takes orders and whether it delivers. Pickup is always offered.
alter table public.shops
  add column accepting_orders boolean not null default false,
  add column delivery_enabled boolean not null default false,
  add column delivery_fee numeric(8,2) not null default 0 check (delivery_fee between 0 and 1000),
  add column min_delivery_order numeric(8,2) not null default 0 check (min_delivery_order between 0 and 10000),
  add column delivery_radius_km numeric(4,1) not null default 2 check (delivery_radius_km between 0.5 and 10);

-- One cart per customer, holding one shop's items. Prices are never stored here.
create table public.carts (
  user_id uuid primary key references public.profiles on delete cascade,
  shop_id uuid not null references public.shops on delete cascade);
create table public.cart_items (
  user_id uuid not null references public.carts on delete cascade,
  shop_product_id uuid not null references public.shop_products on delete cascade,
  quantity integer not null check (quantity between 1 and 99),
  primary key (user_id, shop_product_id));

alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
revoke all on public.carts, public.cart_items from anon, authenticated;
grant select on public.carts, public.cart_items to authenticated;
create policy own on public.carts for select to authenticated using (user_id = (select auth.uid()));
create policy own on public.cart_items for select to authenticated using (user_id = (select auth.uid()));

create function public.set_ordering(p_shop uuid, p_accepting boolean, p_delivery boolean,
  p_fee numeric, p_min numeric, p_radius numeric)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_shop) then raise exception 'not_allowed'; end if;
  update public.shops set accepting_orders = p_accepting, delivery_enabled = p_delivery,
    delivery_fee = p_fee, min_delivery_order = p_min, delivery_radius_km = p_radius
  where id = p_shop and status = 'approved';
  if not found then raise exception 'not_approved'; end if;
end $$;

-- Sets an item's quantity; zero removes it.
create function public.set_cart_quantity(p_listing uuid, p_quantity integer)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); shop uuid; available numeric;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if p_quantity is null or p_quantity not between 0 and 99 then raise exception 'bad_quantity'; end if;
  -- One cart change at a time per customer.
  perform 1 from public.profiles where id = uid for update;
  if p_quantity = 0 then
    delete from public.cart_items where user_id = uid and shop_product_id = p_listing;
    delete from public.carts c where c.user_id = uid
      and not exists (select 1 from public.cart_items i where i.user_id = uid);
    return;
  end if;
  select s.id into shop from public.shop_products sp join public.shops s on s.id = sp.shop_id
  where sp.id = p_listing and sp.is_available and sp.in_stock and sp.removed_at is null
    and s.status = 'approved' and s.accepting_orders;
  if shop is null then raise exception 'unavailable'; end if;
  select quantity into available from public.listing_stock where shop_product_id = p_listing;
  if p_quantity > available then raise exception 'not_enough'; end if;
  insert into public.carts values (uid, shop) on conflict (user_id) do nothing;
  if (select shop_id from public.carts where user_id = uid) <> shop then raise exception 'other_shop'; end if;
  insert into public.cart_items values (uid, p_listing, p_quantity)
  on conflict (user_id, shop_product_id) do update set quantity = excluded.quantity;
end $$;

-- Adds one. With p_replace, a cart from another shop is emptied first.
create function public.add_to_cart(p_listing uuid, p_replace boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.profiles where id = uid for update;
  if p_replace then
    delete from public.carts where user_id = uid
      and shop_id <> (select shop_id from public.shop_products where id = p_listing);
  end if;
  perform public.set_cart_quantity(p_listing,
    coalesce((select quantity from public.cart_items where user_id = uid and shop_product_id = p_listing), 0) + 1);
end $$;

revoke execute on function public.set_ordering, public.set_cart_quantity, public.add_to_cart from public, anon;
grant execute on function public.set_ordering, public.set_cart_quantity, public.add_to_cart to authenticated;
