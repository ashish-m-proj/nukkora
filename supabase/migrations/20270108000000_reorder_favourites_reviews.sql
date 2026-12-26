create table public.favourites (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  shop_id uuid not null references public.shops on delete cascade,
  primary key (user_id, shop_id));
alter table public.favourites enable row level security;
revoke all on public.favourites from anon, authenticated;
grant select, insert, delete on public.favourites to authenticated;
create policy own on public.favourites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders on delete cascade,
  shop_id uuid not null references public.shops on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text check (length(comment) <= 500),
  created_at timestamptz not null default now());
create index on public.reviews (shop_id, created_at desc);
alter table public.reviews enable row level security;
revoke all on public.reviews from anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant delete on public.reviews to authenticated;
create policy read on public.reviews for select using (
  exists (select 1 from public.shops s where s.id = reviews.shop_id and s.status = 'approved'));
create policy admin_remove on public.reviews for delete to authenticated using (private.is_admin());

-- One review per order, only after the customer has received it.
create function public.add_review(p_order uuid, p_rating integer, p_comment text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare shop uuid;
begin
  select shop_id into shop from public.orders
  where id = p_order and user_id = auth.uid() and status in ('delivered','completed');
  if shop is null or private.is_member(shop) then raise exception 'not_allowed'; end if;
  insert into public.reviews (order_id, shop_id, rating, comment)
  values (p_order, shop, p_rating, nullif(trim(p_comment), ''))
  on conflict (order_id) do nothing;
end $$;

-- Refills the cart from an old order at today's prices. Returns how many items were left out.
create function public.reorder(p_order uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare item record; added integer := 0; skipped integer := 0;
begin
  if not exists (select 1 from public.orders where id = p_order and user_id = auth.uid()) then
    raise exception 'not_allowed';
  end if;
  perform 1 from public.profiles where id = auth.uid() for update;
  delete from public.carts where user_id = auth.uid();
  for item in select shop_product_id, quantity from public.order_items where order_id = p_order loop
    begin
      perform public.set_cart_quantity(item.shop_product_id, item.quantity);
      added := added + 1;
    exception when others then skipped := skipped + 1;
    end;
  end loop;
  -- Raising here also restores the previous cart.
  if added = 0 then raise exception 'nothing_available'; end if;
  return skipped;
end $$;

revoke execute on function public.add_review, public.reorder from public, anon;
grant execute on function public.add_review, public.reorder to authenticated;
