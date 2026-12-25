alter table public.shops add column photo_path text;

-- All shop writes go through checked functions.
revoke insert, update, delete on public.shops, public.shop_private from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shop-photos', 'shop-photos', true, 819200, array['image/jpeg']);

create policy shop_photos_add on storage.objects for insert to authenticated
  with check (bucket_id = 'shop-photos' and exists (select 1 from public.shop_members m
    where m.user_id = auth.uid() and m.shop_id::text = (storage.foldername(name))[1]));
create policy shop_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'shop-photos' and exists (select 1 from public.shop_members m
    where m.user_id = auth.uid() and m.shop_id::text = (storage.foldername(name))[1]));
create policy shop_photos_remove on storage.objects for delete to authenticated
  using (bucket_id = 'shop-photos' and exists (select 1 from public.shop_members m
    where m.user_id = auth.uid() and m.shop_id::text = (storage.foldername(name))[1]));

create function public.set_shop_photo(p_shop uuid, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_shop) then raise exception 'not_allowed'; end if;
  if p_path is null or p_path not like p_shop::text || '/%' then raise exception 'bad_path'; end if;
  update public.shops set photo_path = p_path where id = p_shop;
end $$;

-- Approved shops: only the phone changes. Pending or rejected: everything can change,
-- and saving a rejected shop sends it back for review.
create function public.update_shop(p_shop uuid, p_phone text, p_name text default null,
  p_category text default null, p_locality uuid default null, p_address text default null,
  p_lat double precision default null, p_lng double precision default null)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); current_status text;
begin
  if uid is null or not private.is_member(p_shop) then raise exception 'not_allowed'; end if;
  -- Same lock as submit_shop, so one user cannot end up with two pending shops.
  perform 1 from public.profiles where id = uid for update;
  select status::text into current_status from public.shops where id = p_shop for update;
  update public.shop_private set owner_phone = p_phone where shop_id = p_shop;
  if current_status not in ('pending', 'rejected') then return; end if;

  if current_status = 'rejected' and exists (select 1 from public.shops s
       join public.shop_members m on m.shop_id = s.id
       where m.user_id = uid and s.status = 'pending') then
    raise exception 'already_pending';
  end if;
  if coalesce(length(trim(p_name)), 0) not between 2 and 80 then raise exception 'bad_name'; end if;
  if (p_lat is null) <> (p_lng is null)
     or p_lat not between 25.4 and 25.8 or p_lng not between 84.9 and 85.4 then
    raise exception 'outside_patna';
  end if;
  update public.shops set name = trim(p_name), category = p_category, locality_id = p_locality,
    address_line = trim(p_address), rejection_reason = null,
    status = case when status = 'rejected' then 'pending' else status end,
    location = case when p_lat is null then location
      else extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography end
  where id = p_shop;
end $$;

revoke execute on function public.set_shop_photo, public.update_shop from public, anon;
grant execute on function public.set_shop_photo, public.update_shop to authenticated;
