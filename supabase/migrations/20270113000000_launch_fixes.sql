-- A customer can still read what is in their own cart after it sells out or is hidden,
-- so the cart can name the item instead of showing "Item".
create policy in_own_cart on public.shop_products for select to authenticated
  using (exists (select 1 from public.cart_items c
    where c.shop_product_id = shop_products.id and c.user_id = (select auth.uid())));

-- A refund on a delivered order that was never marked completed must still leave
-- commission on the money the shop keeps.
create or replace function public.finish_refund(p_order uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  update public.orders set status = 'refunded' where id = p_order and status = 'refund_pending';
  if not found then raise exception 'bad_refund'; end if;
  update public.refunds set paid_at = now() where order_id = p_order;
  insert into public.commissions (order_id, shop_id, percent, amount)
  select o.id, o.shop_id, r.percent, round(o.subtotal * r.percent / 100, 2)
  from public.orders o join public.commission_rates r on r.shop_id = o.shop_id and r.percent > 0
  where o.id = p_order and exists (select 1 from public.order_status_history h
    where h.order_id = o.id and h.status = 'delivered')
  on conflict (order_id) do nothing;
  -- Commission is reduced in proportion to the money returned.
  update public.commissions c set amount = round(c.amount * (1 - r.amount / o.total), 2)
  from public.refunds r, public.orders o where c.order_id = p_order and r.order_id = p_order and o.id = p_order;
  insert into public.order_status_history (order_id, status, actor_id) values (p_order, 'refunded', auth.uid());
end $$;

-- The shop's number, only for its customer and only while an accepted order is in progress.
create function public.order_shop_phone(p_order uuid)
returns text language sql stable security definer set search_path = '' as $$
  select s.owner_phone from public.orders o join public.shop_private s on s.shop_id = o.shop_id
  where o.id = p_order and o.user_id = auth.uid()
    and o.status in ('accepted','preparing','ready_for_pickup','out_for_delivery','delivered') $$;
revoke execute on function public.order_shop_phone from public, anon;
grant execute on function public.order_shop_phone to authenticated;
