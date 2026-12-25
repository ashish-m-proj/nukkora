-- Approved shops in launched neighbourhoods. With a location: within 5 km, nearest first.
-- Runs with the caller's own permissions, so row level security still applies.
create function public.nearby_shops(p_lat double precision default null,
  p_lng double precision default null, p_locality uuid default null)
returns table (id uuid, name text, category text, address_line text, photo_path text,
  locality text, distance_m integer)
language sql stable set search_path = '' as $$
  select s.id, s.name, s.category, s.address_line, s.photo_path, l.name,
    round(extensions.st_distance(s.location, here.point))::integer
  from public.shops s
  join public.localities l on l.id = s.locality_id and l.is_active
  cross join (select extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography as point) here
  where s.status = 'approved'
    and (p_locality is null or s.locality_id = p_locality)
    and (here.point is null or extensions.st_dwithin(s.location, here.point, 5000))
  order by extensions.st_distance(s.location, here.point), s.name
  limit 50
$$;
grant execute on function public.nearby_shops to anon, authenticated;
