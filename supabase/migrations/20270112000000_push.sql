-- Browsers that asked for alerts. Only known push services are accepted, because the server calls these URLs.
create table public.push_subscriptions (
  endpoint text primary key check (length(endpoint) < 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  user_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now());
create index on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

create function public.save_push(p_endpoint text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  -- A shared phone alerts whoever turned alerts on last.
  insert into public.push_subscriptions (endpoint, user_id) values (p_endpoint, auth.uid())
  on conflict (endpoint) do update set user_id = excluded.user_id, created_at = now();
  delete from public.push_subscriptions where user_id = auth.uid() and endpoint not in (
    select endpoint from public.push_subscriptions where user_id = auth.uid() order by created_at desc limit 5);
end $$;

-- Who to alert after the caller's own change to an order in the last minute.
create function public.push_targets(p_order uuid)
returns setof text language sql stable security definer set search_path = '' as $$
  select s.endpoint from public.orders o
  join public.push_subscriptions s on case when o.user_id = auth.uid()
    then s.user_id in (select m.user_id from public.shop_members m where m.shop_id = o.shop_id)
    else s.user_id = o.user_id end
  where o.id = p_order and exists (select 1 from public.order_status_history h
    where h.order_id = o.id and h.actor_id = auth.uid() and h.created_at > now() - interval '1 minute')
$$;
revoke execute on function public.save_push, public.push_targets from public, anon;
grant execute on function public.save_push, public.push_targets to authenticated;
