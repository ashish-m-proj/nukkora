-- Admin can cancel a stuck order. Counted stock goes back.
create function public.admin_cancel_order(p_order uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare item record; shop uuid;
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  if coalesce(length(trim(p_reason)), 0) not between 3 and 300 then raise exception 'reason_needed'; end if;
  update public.orders set status = 'cancelled', status_reason = trim(p_reason)
  where id = p_order and status in ('pending','accepted','preparing','ready_for_pickup','out_for_delivery')
  returning shop_id into shop;
  if shop is null then raise exception 'bad_transition'; end if;
  insert into public.order_status_history (order_id, status, actor_id) values (p_order, 'cancelled', auth.uid());
  insert into public.notifications (user_id, order_id, for_shop, status)
    select m.user_id, p_order, true, 'cancelled' from public.shop_members m where m.shop_id = shop;
  for item in select i.shop_product_id as listing, i.quantity from public.order_items i
    join public.shop_products sp on sp.id = i.shop_product_id
    where i.order_id = p_order and i.stock_counted order by sp.id for update of sp
  loop
    update public.listing_stock set quantity = least(quantity + item.quantity, 1000000) where shop_product_id = item.listing;
    if found then
      update public.shop_products set in_stock = true where id = item.listing;
      insert into public.inventory_movements (shop_product_id, change, reason, actor_id)
      values (item.listing, item.quantity, 'cancel', auth.uid());
    end if;
  end loop;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'order_cancelled', jsonb_build_object('order_id', p_order, 'reason', trim(p_reason)));
end $$;

-- Commission is recorded from delivery, not only when the shop taps "Payment received".
drop trigger record_commission on public.orders;
create trigger record_commission after update of status on public.orders
  for each row when (new.status in ('delivered','completed')) execute function private.record_commission();

alter table public.commissions add column collected numeric(12,2) not null default 0;
create function public.commission_owed()
returns table (shop_id uuid, owed numeric) language sql stable set search_path = '' as $$
  select c.shop_id, sum(c.amount - c.collected) from public.commissions c group by c.shop_id $$;
create function public.mark_commission_collected(p_shop uuid, p_expected numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare due numeric;
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  perform 1 from public.commissions where shop_id = p_shop for update;
  select sum(amount - collected) into due from public.commissions where shop_id = p_shop;
  if due is distinct from p_expected then raise exception 'changed'; end if;
  update public.commissions set collected = amount where shop_id = p_shop;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'commission_collected', jsonb_build_object('shop_id', p_shop, 'amount', due));
end $$;

-- Admin can take down one listing, and the shop cannot switch it back on.
alter table public.shop_products add column removed_by_admin boolean not null default false;
create function private.keep_removed() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.removed_by_admin and new.removed_at is null then raise exception 'removed_by_admin'; end if;
  return new;
end $$;
create trigger keep_removed before update on public.shop_products for each row execute function private.keep_removed();
create function public.admin_remove_listing(p_listing uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  update public.shop_products set removed_at = now(), removed_by_admin = true where id = p_listing;
  if not found then raise exception 'not_found'; end if;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'listing_removed', jsonb_build_object('listing', p_listing));
end $$;

-- Approval needs a shopfront photo and a confirmed visit.
drop function public.review_shop(uuid, boolean, text);
create function public.review_shop(p_shop uuid, p_approve boolean, p_reason text default null, p_visited boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  if p_approve is null then raise exception 'bad_decision'; end if;
  if not p_approve and coalesce(length(trim(p_reason)), 0) < 3 then raise exception 'reason_required'; end if;
  if p_approve and p_visited is not true then raise exception 'visit_needed'; end if;
  if p_approve and exists (select 1 from public.shops where id = p_shop and photo_path is null) then
    raise exception 'photo_needed';
  end if;
  update public.shops set status = case when p_approve then 'approved' else 'rejected' end,
    rejection_reason = case when p_approve then null else trim(p_reason) end
  where id = p_shop and status = 'pending';
  if not found then raise exception 'not_pending'; end if;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), case when p_approve then 'shop_approved' else 'shop_rejected' end,
    jsonb_build_object('shop_id', p_shop));
end $$;

revoke execute on function public.admin_cancel_order, public.commission_owed, public.mark_commission_collected,
  public.admin_remove_listing, public.review_shop from public, anon;
grant execute on function public.admin_cancel_order, public.commission_owed, public.mark_commission_collected,
  public.admin_remove_listing, public.review_shop to authenticated;
