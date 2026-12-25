-- Products on sale in launched neighbourhoods whose name contains every word searched for.
-- Runs with the caller's own permissions, so row level security still applies.
create function public.search_listings(p_query text, p_lat double precision default null,
  p_lng double precision default null, p_locality uuid default null)
returns table (listing_id uuid, product text, unit text, unit_quantity numeric, price numeric,
  photo_path text, shop_id uuid, shop text, distance_m integer)
language sql stable set search_path = '' as $$
  select sp.id, p.name, sp.unit, sp.unit_quantity, sp.price, sp.photo_path, s.id, s.name,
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
  order by lower(p.name), sp.price
  limit 100
$$;
grant execute on function public.search_listings to anon, authenticated;
