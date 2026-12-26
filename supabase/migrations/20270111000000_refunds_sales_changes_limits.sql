-- Sale prices, refund records, shop detail changes and rate limits.
create table public.promotions (
  shop_product_id uuid primary key references public.shop_products on delete cascade,
  sale_price numeric(10,2) not null check (sale_price between 0.01 and 100000),
  ends_at timestamptz not null);
alter table public.promotions enable row level security;
revoke all on public.promotions from anon, authenticated;
grant select on public.promotions to anon, authenticated;
create policy read on public.promotions for select using (
  exists (select 1 from public.shop_products p where p.id = promotions.shop_product_id));

-- The price a customer pays now. Used for display, search and orders alike.
create function public.price_now(listing public.shop_products) returns numeric
language sql stable set search_path = '' as $$
  select least(listing.price, coalesce((select p.sale_price from public.promotions p
    where p.shop_product_id = listing.id and p.ends_at > now()), listing.price)) $$;

-- Zero days ends the sale.
create function public.set_promotion(p_listing uuid, p_price numeric, p_days integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.manages_listing(p_listing) then raise exception 'not_allowed'; end if;
  if p_days = 0 then delete from public.promotions where shop_product_id = p_listing; return; end if;
  if p_days not between 1 and 30 or p_price >= (select price from public.shop_products where id = p_listing) then
    raise exception 'bad_sale';
  end if;
  insert into public.promotions values (p_listing, p_price, now() + make_interval(days => p_days))
  on conflict (shop_product_id) do update set sale_price = excluded.sale_price, ends_at = excluded.ends_at;
end $$;

create or replace function public.place_order(p_fulfilment text, p_payment text, p_name text, p_phone text,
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
    select sp.id, sp.shop_id, public.price_now(sp) as price, sp.unit, sp.unit_quantity, sp.is_available, sp.in_stock,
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

create or replace function public.search_listings(p_query text, p_lat double precision default null,
  p_lng double precision default null, p_locality uuid default null)
returns table (listing_id uuid, product text, unit text, unit_quantity numeric, price numeric,
  photo_path text, shop_id uuid, shop text, distance_m integer)
language sql stable set search_path = '' as $$
  select sp.id, p.name, sp.unit, sp.unit_quantity, public.price_now(sp) as price, sp.photo_path, s.id, s.name,
    round(extensions.st_distance(s.location, here.point))::integer
  from public.shop_products sp
  join public.products p on p.id = sp.product_id
  join public.shops s on s.id = sp.shop_id and s.status = 'approved'
  join public.localities l on l.id = s.locality_id and l.is_active
  cross join (select extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography as point) here
  where sp.is_available and sp.in_stock and sp.removed_at is null
    and length(trim(p_query)) between 2 and 60
    and (select bool_and(position(word in lower(p.name)) > 0)
         from regexp_split_to_table(lower(trim(p_query)), '\s+') word)
    and (p_locality is null or s.locality_id = p_locality)
    and (here.point is null or extensions.st_dwithin(s.location, here.point, 5000))
  order by lower(p.name), public.price_now(sp)
  limit 100
$$;

-- The platform holds no money: this records what a shop owes back and when it was paid.
create table public.refunds (
  order_id uuid primary key references public.orders on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  reason text not null check (length(reason) between 3 and 300),
  created_at timestamptz not null default now(),
  paid_at timestamptz);
alter table public.refunds enable row level security;
revoke all on public.refunds from anon, authenticated;
grant select on public.refunds to authenticated;
create policy read on public.refunds for select to authenticated using (private.can_see_order(order_id));

create function public.start_refund(p_order uuid, p_amount numeric, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  select * into o from public.orders where id = p_order for update;
  if o.status is null or o.status not in ('delivered','completed','cancelled') or p_amount is null
     or not (p_amount > 0 and p_amount <= o.total) then raise exception 'bad_refund'; end if;
  insert into public.refunds (order_id, amount, reason) values (p_order, p_amount, trim(p_reason));
  update public.orders set status = 'refund_pending' where id = p_order;
  insert into public.order_status_history (order_id, status, actor_id) values (p_order, 'refund_pending', auth.uid());
end $$;

create function public.finish_refund(p_order uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  update public.orders set status = 'refunded' where id = p_order and status = 'refund_pending';
  if not found then raise exception 'bad_refund'; end if;
  update public.refunds set paid_at = now() where order_id = p_order;
  -- Commission is reduced in proportion to the money returned.
  update public.commissions c set amount = round(c.amount * (1 - r.amount / o.total), 2)
  from public.refunds r, public.orders o where c.order_id = p_order and r.order_id = p_order and o.id = p_order;
  insert into public.order_status_history (order_id, status, actor_id) values (p_order, 'refunded', auth.uid());
end $$;

create table public.shop_change_requests (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops on delete cascade,
  name text not null check (length(name) between 2 and 80),
  address_line text not null check (length(address_line) between 5 and 200),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null)));
create unique index on public.shop_change_requests (shop_id) where status = 'pending';
alter table public.shop_change_requests enable row level security;
revoke all on public.shop_change_requests from anon, authenticated;
grant select on public.shop_change_requests to authenticated;
create policy read on public.shop_change_requests for select to authenticated
  using (private.is_member(shop_id) or private.is_admin());

create function public.request_shop_change(p_shop uuid, p_name text, p_address text,
  p_lat double precision default null, p_lng double precision default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_shop) then raise exception 'not_allowed'; end if;
  delete from public.shop_change_requests where shop_id = p_shop and status = 'pending';
  insert into public.shop_change_requests (shop_id, name, address_line, latitude, longitude)
  values (p_shop, trim(p_name), trim(p_address), p_lat, p_lng);
end $$;

create function public.review_shop_change(p_request uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.shop_change_requests;
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  update public.shop_change_requests set status = case when p_approve then 'approved' else 'rejected' end
  where id = p_request and status = 'pending' returning * into r;
  if r.id is null then raise exception 'already_done'; end if;
  if p_approve then
    update public.shops set name = r.name, address_line = r.address_line,
      location = coalesce(extensions.st_setsrid(extensions.st_makepoint(r.longitude, r.latitude), 4326)::extensions.geography, location)
    where id = r.shop_id;
  end if;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'shop_change_reviewed', jsonb_build_object('request', p_request, 'approved', p_approve));
end $$;

-- Rate limits against scripted abuse.
create function private.limit_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'orders' then
    if (select count(*) from public.orders where user_id = new.user_id and created_at > now() - interval '1 day') >= 15 then
      raise exception 'rate_limited';
    end if;
  elsif tg_table_name = 'products' then
    if (select count(*) from public.products where created_by_shop = new.created_by_shop
        and created_at > now() - interval '1 day') >= 200 then raise exception 'rate_limited'; end if;
  elsif (select count(*) from public.shop_members where user_id = new.user_id) >= 5 then
    raise exception 'rate_limited';
  end if;
  return new;
end $$;
create trigger limit_orders before insert on public.orders for each row execute function private.limit_rows();
create trigger limit_products before insert on public.products for each row execute function private.limit_rows();
create trigger limit_shops before insert on public.shop_members for each row execute function private.limit_rows();

revoke execute on function public.set_promotion, public.start_refund, public.finish_refund,
  public.request_shop_change, public.review_shop_change from public, anon;
grant execute on function public.set_promotion, public.start_refund, public.finish_refund,
  public.request_shop_change, public.review_shop_change to authenticated;
grant execute on function public.price_now to anon, authenticated;
