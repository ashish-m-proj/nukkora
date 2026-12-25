alter table public.shop_products add column photo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', true, 819200, array['image/jpeg']);

-- Files are stored under the shop's id, and only its members can touch them.
create policy product_photos_add on storage.objects for insert to authenticated
  with check (bucket_id = 'product-photos' and exists (select 1 from public.shop_members m
    where m.user_id = auth.uid() and m.shop_id::text = (storage.foldername(name))[1]));
create policy product_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'product-photos' and exists (select 1 from public.shop_members m
    where m.user_id = auth.uid() and m.shop_id::text = (storage.foldername(name))[1]));
create policy product_photos_remove on storage.objects for delete to authenticated
  using (bucket_id = 'product-photos' and exists (select 1 from public.shop_members m
    where m.user_id = auth.uid() and m.shop_id::text = (storage.foldername(name))[1]));

create function public.set_listing_photo(p_listing uuid, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.manages_listing(p_listing) then raise exception 'not_allowed'; end if;
  update public.shop_products set photo_path = p_path, updated_at = now()
  where id = p_listing and p_path like shop_id::text || '/%';
  if not found then raise exception 'bad_path'; end if;
end $$;

revoke execute on function public.set_listing_photo from public, anon;
grant execute on function public.set_listing_photo to authenticated;
