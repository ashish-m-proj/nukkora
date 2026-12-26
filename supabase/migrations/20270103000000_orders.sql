-- Orders keep their own copy of names and prices, so later edits never change history.
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles on delete set null,
  shop_id uuid not null references public.shops,
  status text not null default 'pending' check (status in ('pending','accepted','preparing','ready_for_pickup',
    'out_for_delivery','delivered','completed','rejected','cancelled','refund_pending','refunded')),
  fulfilment text not null check (fulfilment in ('pickup','delivery')),
  payment_method text not null check (payment_method in ('cash','upi')),
  subtotal numeric(12,2) not null check (subtotal > 0),
  delivery_fee numeric(8,2) not null check (delivery_fee >= 0),
  total numeric(12,2) not null check (total = subtotal + delivery_fee),
  customer_name text not null check (length(customer_name) between 2 and 80),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  address text check (length(address) between 10 and 300),
  location extensions.geography(point, 4326),
  note text check (length(note) <= 300),
  created_at timestamptz not null default now(),
  check (fulfilment = 'pickup' or (address is not null and location is not null)));
create index on public.orders (user_id, created_at desc);
create index on public.orders (shop_id, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  shop_product_id uuid references public.shop_products on delete set null,
  product_name text not null,
  unit text not null,
  unit_quantity numeric(10,3) not null,
  price numeric(10,2) not null,
  quantity integer not null check (quantity between 1 and 99),
  line_total numeric(12,2) not null check (line_total = price * quantity),
  stock_counted boolean not null);
create index on public.order_items (order_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  status text not null,
  actor_id uuid,
  created_at timestamptz not null default now());
create index on public.order_status_history (order_id, created_at);

alter table public.inventory_movements drop constraint inventory_movements_reason_check;
alter table public.inventory_movements add constraint inventory_movements_reason_check
  check (reason in ('count','restock','damage','order','cancel'));

-- The customer who placed it, the shop's members and admins.
create function private.can_see_order(wanted uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.orders o where o.id = wanted
    and (o.user_id = auth.uid() or private.is_member(o.shop_id) or private.is_admin())) $$;

do $$ declare t text; begin
  foreach t in array array['orders','order_items','order_status_history'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop; end $$;
create policy read on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or private.is_member(shop_id) or private.is_admin());
create policy read on public.order_items for select to authenticated using (private.can_see_order(order_id));
create policy read on public.order_status_history for select to authenticated using (private.can_see_order(order_id));

-- Turns the caller's cart into an order. p_expected_total is never used as the price:
-- it only stops the order if prices changed after the customer saw them.
create function public.place_order(p_fulfilment text, p_payment text, p_name text, p_phone text,
  p_expected_total numeric, p_address text default null, p_lat double precision default null,
  p_lng double precision default null, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); shop public.shops; item record; new_id uuid;
  here extensions.geography; goods numeric := 0; fee numeric := 0; counted numeric;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  -- One order or cart change at a time, so a double click cannot order twice.
  perform 1 from public.profiles where id = uid for update;
  select s.* into shop from public.carts c join public.shops s on s.id = c.shop_id
  where c.user_id = uid for share of s;
  if shop.id is null then raise exception 'empty_cart'; end if;
  if shop.status <> 'approved' or not shop.accepting_orders then raise exception 'shop_closed'; end if;
  if (select count(*) from public.orders where user_id = uid and status = 'pending') >= 3 then
    raise exception 'too_many_pending';
  end if;
  if p_fulfilment is null or p_fulfilment not in ('pickup','delivery') then raise exception 'bad_details'; end if;
  if p_fulfilment = 'delivery' then
    if not shop.delivery_enabled then raise exception 'no_delivery'; end if;
    if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180
       or coalesce(length(trim(p_address)), 0) < 10 then raise exception 'bad_details'; end if;
    here := extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography;
    if not extensions.st_dwithin(shop.location, here, shop.delivery_radius_km * 1000) then
      raise exception 'too_far';
    end if;
    fee := shop.delivery_fee;
  end if;

  insert into public.orders (user_id, shop_id, fulfilment, payment_method, subtotal, delivery_fee, total,
    customer_name, phone, address, location, note)
  values (uid, shop.id, p_fulfilment, p_payment, 1, 0, 1, trim(p_name), p_phone,
    case when p_fulfilment = 'delivery' then trim(p_address) end, here, nullif(trim(p_note), ''))
  returning id into new_id;

  -- Listings are locked in a fixed order, so two buyers cannot take the same stock or deadlock.
  for item in
    select sp.id, sp.shop_id, sp.price, sp.unit, sp.unit_quantity, sp.is_available, sp.in_stock,
      sp.removed_at, p.name, c.quantity
    from public.cart_items c
    join public.shop_products sp on sp.id = c.shop_product_id
    join public.products p on p.id = sp.product_id
    where c.user_id = uid order by sp.id for update of sp
  loop
    if item.shop_id <> shop.id or not item.is_available or not item.in_stock or item.removed_at is not null then
      raise exception 'unavailable';
    end if;
    select quantity into counted from public.listing_stock where shop_product_id = item.id;
    if counted is not null then
      if counted < item.quantity then raise exception 'not_enough'; end if;
      update public.listing_stock set quantity = counted - item.quantity where shop_product_id = item.id;
      update public.shop_products set in_stock = counted > item.quantity where id = item.id;
      insert into public.inventory_movements (shop_product_id, change, reason, actor_id)
      values (item.id, -item.quantity, 'order', uid);
    end if;
    insert into public.order_items (order_id, shop_product_id, product_name, unit, unit_quantity, price,
      quantity, line_total, stock_counted)
    values (new_id, item.id, item.name, item.unit, item.unit_quantity, item.price,
      item.quantity, item.price * item.quantity, counted is not null);
    goods := goods + item.price * item.quantity;
  end loop;

  if goods = 0 then raise exception 'empty_cart'; end if;
  if p_fulfilment = 'delivery' and goods < shop.min_delivery_order then raise exception 'below_minimum'; end if;
  if p_expected_total is distinct from goods + fee then raise exception 'price_changed'; end if;
  update public.orders set subtotal = goods, delivery_fee = fee, total = goods + fee where id = new_id;
  insert into public.order_status_history (order_id, status, actor_id) values (new_id, 'pending', uid);
  delete from public.carts where user_id = uid;
  return new_id;
end $$;

revoke execute on function public.place_order from public, anon;
grant execute on function public.place_order to authenticated;
