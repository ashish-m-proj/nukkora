alter table public.shops
  add column category text not null check (category in ('grocery','fruits','vegetables','stationery')),
  add column address_line text not null check (length(address_line) between 5 and 200),
  add column rejection_reason text,
  add column latitude double precision generated always as (extensions.st_y(location::extensions.geometry)) stored,
  add column longitude double precision generated always as (extensions.st_x(location::extensions.geometry)) stored;

-- Approved shop rows are public, so the phone number lives in its own table.
create table public.shop_private (
  shop_id uuid primary key references public.shops on delete cascade,
  owner_phone text not null check (owner_phone ~ '^[6-9][0-9]{9}$'));
alter table public.shop_private enable row level security;
revoke all on public.shop_private from anon, authenticated;
grant select on public.shop_private to authenticated;
create policy read on public.shop_private for select to authenticated
  using (private.is_member(shop_id) or private.is_admin());

-- Shopkeepers register before their neighbourhood launches.
create policy signed_in_read on public.localities for select to authenticated using (true);

create function public.submit_shop(p_name text, p_category text, p_locality uuid, p_address text,
  p_phone text, p_lat double precision, p_lng double precision)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); new_id uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  -- One request at a time per user, so double clicks cannot create two shops.
  perform 1 from public.profiles where id = uid for update;
  if exists (select 1 from public.shops s join public.shop_members m on m.shop_id = s.id
             where m.user_id = uid and s.status = 'pending') then
    raise exception 'already_pending';
  end if;
  if length(trim(p_name)) not between 2 and 80 then raise exception 'bad_name'; end if;
  if p_lat is null or p_lng is null or p_lat not between 25.4 and 25.8 or p_lng not between 84.9 and 85.4 then
    raise exception 'outside_patna';
  end if;
  insert into public.shops (name, category, locality_id, address_line, location)
  values (trim(p_name), p_category, p_locality, trim(p_address),
    extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography)
  returning id into new_id;
  insert into public.shop_members values (new_id, uid, 'owner');
  insert into public.shop_private values (new_id, p_phone);
  return new_id;
end $$;

create function public.review_shop(p_shop uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  if p_approve is null then raise exception 'bad_decision'; end if;
  if not p_approve and coalesce(length(trim(p_reason)), 0) < 3 then raise exception 'reason_required'; end if;
  update public.shops set status = case when p_approve then 'approved' else 'rejected' end,
    rejection_reason = case when p_approve then null else trim(p_reason) end
  where id = p_shop and status = 'pending';
  if not found then raise exception 'not_pending'; end if;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), case when p_approve then 'shop_approved' else 'shop_rejected' end,
    jsonb_build_object('shop_id', p_shop));
end $$;

revoke execute on function public.submit_shop, public.review_shop from public, anon;
grant execute on function public.submit_shop, public.review_shop to authenticated;
