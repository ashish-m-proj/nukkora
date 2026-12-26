alter table public.products drop constraint products_status_check;
alter table public.products add constraint products_status_check check (status in ('unreviewed','approved','merged'));

create function public.approve_product(p_product uuid, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  update public.products set name = trim(p_name), status = 'approved' where id = p_product and status = 'unreviewed';
  if not found then raise exception 'already_done'; end if;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'product_approved', jsonb_build_object('product_id', p_product));
end $$;

-- Moves listings from a duplicate onto an approved product.
create function public.merge_product(p_from uuid, p_into uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  perform 1 from public.products where id = p_into and status = 'approved' for update;
  if not found then raise exception 'bad_target'; end if;
  -- With no creating shop, the old product can no longer be listed by anyone.
  update public.products set status = 'merged', created_by_shop = null where id = p_from and status = 'unreviewed';
  if not found then raise exception 'already_done'; end if;
  -- A shop that already sells the same size of the target keeps that one.
  update public.shop_products d set removed_at = now() where d.product_id = p_from and exists (
    select 1 from public.shop_products k where k.product_id = p_into and k.shop_id = d.shop_id
      and k.unit = d.unit and k.unit_quantity = d.unit_quantity);
  update public.shop_products d set product_id = p_into where d.product_id = p_from and not exists (
    select 1 from public.shop_products k where k.product_id = p_into and k.shop_id = d.shop_id
      and k.unit = d.unit and k.unit_quantity = d.unit_quantity);
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), 'product_merged', jsonb_build_object('from', p_from, 'into', p_into));
end $$;

create table public.blocked_users (
  user_id uuid primary key references public.profiles on delete cascade,
  reason text not null check (length(reason) between 3 and 200),
  created_at timestamptz not null default now());
alter table public.blocked_users enable row level security;
revoke all on public.blocked_users from anon, authenticated;
grant select on public.blocked_users to authenticated;
create policy read on public.blocked_users for select to authenticated using (private.is_admin());

-- A null reason unblocks.
create function public.set_customer_block(p_user uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  if p_reason is null then delete from public.blocked_users where user_id = p_user;
  else insert into public.blocked_users (user_id, reason) values (p_user, trim(p_reason))
    on conflict (user_id) do update set reason = excluded.reason;
  end if;
  insert into public.audit_logs (actor_id, action, details)
  values (auth.uid(), case when p_reason is null then 'customer_unblocked' else 'customer_blocked' end,
    jsonb_build_object('user_id', p_user));
end $$;

create function private.stop_blocked() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.blocked_users where user_id = new.user_id) then raise exception 'blocked'; end if;
  return new;
end $$;
create trigger stop_blocked before insert on public.orders for each row execute function private.stop_blocked();

revoke execute on function public.approve_product, public.merge_product, public.set_customer_block from public, anon;
grant execute on function public.approve_product, public.merge_product, public.set_customer_block to authenticated;
