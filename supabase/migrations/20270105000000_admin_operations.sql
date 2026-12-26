create function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare today timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  return jsonb_build_object(
    'approved_shops', (select count(*) from public.shops where status = 'approved'),
    'orders_today', (select count(*) from public.orders where created_at >= today),
    'open_orders', (select count(*) from public.orders
      where status in ('pending','accepted','preparing','ready_for_pickup','out_for_delivery','delivered')),
    'waiting_too_long', (select count(*) from public.orders
      where status = 'pending' and created_at < now() - interval '15 minutes'),
    'completed_value_30_days', (select coalesce(sum(total), 0) from public.orders
      where status = 'completed' and created_at >= now() - interval '30 days'));
end $$;

-- Suspending hides the shop, stops new orders and cancels unfinished ones.
create function public.set_shop_suspension(p_shop uuid, p_suspend boolean, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare o record; item record;
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  if p_suspend is null or coalesce(length(trim(p_reason)), 0) not between 3 and 200 then
    raise exception 'reason_required';
  end if;
  update public.shops set status = case when p_suspend then 'suspended' else 'approved' end,
    accepting_orders = false
  where id = p_shop and status = case when p_suspend then 'approved' else 'suspended' end;
  if not found then raise exception 'wrong_status'; end if;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), case when p_suspend then 'shop_suspended' else 'shop_reinstated' end,
    jsonb_build_object('shop_id', p_shop, 'reason', trim(p_reason)));
  if not p_suspend then return; end if;

  for o in select id from public.orders where shop_id = p_shop
    and status in ('pending','accepted','preparing','ready_for_pickup','out_for_delivery') for update
  loop
    update public.orders set status = 'cancelled', status_reason = 'This shop is currently unavailable'
    where id = o.id;
    insert into public.order_status_history (order_id, status, actor_id) values (o.id, 'cancelled', auth.uid());
    for item in
      select i.shop_product_id as listing, i.quantity from public.order_items i
      join public.shop_products sp on sp.id = i.shop_product_id
      where i.order_id = o.id and i.stock_counted order by sp.id for update of sp
    loop
      update public.listing_stock set quantity = least(quantity + item.quantity, 1000000)
      where shop_product_id = item.listing;
      if found then
        update public.shop_products set in_stock = true where id = item.listing;
        insert into public.inventory_movements (shop_product_id, change, reason, actor_id)
        values (item.listing, item.quantity, 'cancel', auth.uid());
      end if;
    end loop;
  end loop;
end $$;

revoke execute on function public.admin_overview, public.set_shop_suspension from public, anon;
grant execute on function public.admin_overview, public.set_shop_suspension to authenticated;
