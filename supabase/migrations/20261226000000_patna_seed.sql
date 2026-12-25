-- Patna is live; each neighbourhood stays hidden until we choose to launch it.
insert into public.cities (name, state, is_active) values ('Patna', 'Bihar', true)
on conflict (name, state) do nothing;

insert into public.localities (city_id, name)
select c.id, l.name
from public.cities c
cross join (values ('Boring Road'), ('Kankarbagh'), ('Patliputra Colony'), ('Rajendra Nagar')) as l(name)
where c.name = 'Patna' and c.state = 'Bihar'
on conflict (city_id, name) do nothing;
