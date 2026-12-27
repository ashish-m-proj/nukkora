-- Read only. Run in the Supabase SQL Editor to find test shops and products and gaps to verify.
select s.id, s.name, s.status, l.name as neighbourhood, l.is_active, s.address_line,
  s.latitude, s.longitude, s.accepting_orders, s.delivery_enabled,
  s.photo_path is null as no_shop_photo,
  count(sp.id) as listings,
  count(sp.id) filter (where sp.photo_path is null) as listings_without_photo,
  (select count(*) from public.orders o where o.shop_id = s.id) as orders
from public.shops s
join public.localities l on l.id = s.locality_id
left join public.shop_products sp on sp.shop_id = s.id and sp.removed_at is null
group by s.id, l.name, l.is_active
order by s.status, s.name;
