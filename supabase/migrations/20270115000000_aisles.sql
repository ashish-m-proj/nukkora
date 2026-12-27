-- A shop's own grouping of its listings, such as Dal or Oil.
alter table public.shop_products add column aisle text check (length(aisle) between 2 and 30);
create function public.set_aisle(p_listing uuid, p_aisle text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.manages_listing(p_listing) then raise exception 'not_allowed'; end if;
  update public.shop_products set aisle = nullif(trim(p_aisle), '') where id = p_listing;
end $$;
revoke execute on function public.set_aisle from public, anon;
grant execute on function public.set_aisle to authenticated;
