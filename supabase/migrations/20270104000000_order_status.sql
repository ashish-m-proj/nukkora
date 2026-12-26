alter table public.orders
  add column status_reason text check (length(status_reason) <= 300),
  add column latitude double precision generated always as (extensions.st_y(location::extensions.geometry)) stored,
  add column longitude double precision generated always as (extensions.st_x(location::extensions.geometry)) stored;

-- The only way an order changes. Shops move it forward; customers may cancel before it is accepted.
create function public.set_order_status(p_order uuid, p_status text, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); o public.orders; item record; is_shop boolean;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  -- Locking the order stops an accept and a cancel both succeeding.
  select * into o from public.orders where id = p_order for update;
  if o.id is null then raise exception 'not_allowed'; end if;
  is_shop := private.is_member(o.shop_id);
  if not (is_shop or o.user_id is not distinct from uid) then raise exception 'not_allowed'; end if;
  if not (
    (is_shop and (
      (o.status = 'pending' and p_status in ('accepted','rejected'))
      or (o.status = 'accepted' and p_status = 'preparing')
      or (o.status = 'preparing' and p_status = case o.fulfilment when 'pickup' then 'ready_for_pickup' else 'out_for_delivery' end)
      or (o.status in ('ready_for_pickup','out_for_delivery') and p_status = 'delivered')
      or (o.status = 'delivered' and p_status = 'completed')
      or (o.status in ('accepted','preparing','ready_for_pickup','out_for_delivery') and p_status = 'cancelled')))
    or (o.user_id = uid and o.status = 'pending' and p_status = 'cancelled')
  ) then raise exception 'bad_transition'; end if;
  if is_shop and p_status in ('rejected','cancelled') and o.user_id is distinct from uid
     and coalesce(length(trim(p_reason)), 0) < 3 then raise exception 'reason_needed'; end if;

  update public.orders set status = p_status, status_reason = nullif(trim(p_reason), '') where id = p_order;
  insert into public.order_status_history (order_id, status, actor_id) values (p_order, p_status, uid);

  if p_status in ('rejected','cancelled') then
    -- Put counted stock back, unless the shop has since stopped counting that item.
    for item in
      select i.shop_product_id as listing, i.quantity from public.order_items i
      join public.shop_products sp on sp.id = i.shop_product_id
      where i.order_id = p_order and i.stock_counted order by sp.id for update of sp
    loop
      update public.listing_stock set quantity = least(quantity + item.quantity, 1000000)
      where shop_product_id = item.listing;
      if found then
        update public.shop_products set in_stock = true where id = item.listing;
        insert into public.inventory_movements (shop_product_id, change, reason, actor_id)
        values (item.listing, item.quantity, 'cancel', uid);
      end if;
    end loop;
  end if;
end $$;
revoke execute on function public.set_order_status from public, anon;
grant execute on function public.set_order_status to authenticated;

-- Live updates. Row level security decides who receives each order.
alter publication supabase_realtime add table public.orders;
