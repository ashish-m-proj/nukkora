create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  user_id uuid references public.profiles on delete set null,
  message text not null check (length(message) between 10 and 1000),
  reply text check (length(reply) between 3 and 1000),
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  check (status = 'open' or (reply is not null and closed_at is not null)));
-- One open complaint per order.
create unique index on public.support_tickets (order_id) where status = 'open';
create index on public.support_tickets (status, created_at);

alter table public.support_tickets enable row level security;
revoke all on public.support_tickets from anon, authenticated;
grant select on public.support_tickets to authenticated;
create policy read on public.support_tickets for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());

create function public.open_ticket(p_order uuid, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- Locking the order stops a double click filing twice.
  perform 1 from public.orders where id = p_order and user_id = auth.uid() for update;
  if not found then raise exception 'not_allowed'; end if;
  if coalesce(length(trim(p_message)), 0) not between 10 and 1000 then raise exception 'bad_message'; end if;
  if exists (select 1 from public.support_tickets where order_id = p_order and status = 'open') then
    raise exception 'already_open';
  end if;
  if (select count(*) from public.support_tickets where order_id = p_order) >= 3 then raise exception 'too_many'; end if;
  insert into public.support_tickets (order_id, user_id, message) values (p_order, auth.uid(), trim(p_message));
end $$;

create function public.close_ticket(p_ticket uuid, p_reply text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  if coalesce(length(trim(p_reply)), 0) not between 3 and 1000 then raise exception 'bad_message'; end if;
  update public.support_tickets set reply = trim(p_reply), status = 'closed', closed_at = now()
  where id = p_ticket and status = 'open';
  if not found then raise exception 'not_open'; end if;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'ticket_closed', jsonb_build_object('ticket_id', p_ticket));
end $$;

revoke execute on function public.open_ticket, public.close_ticket from public, anon;
grant execute on function public.open_ticket, public.close_ticket to authenticated;
