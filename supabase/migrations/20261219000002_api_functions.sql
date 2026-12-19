-- Functions the Worker calls (via PostgREST RPC with the service role), plus visitor counting.
-- Every database access goes through a function, so the Worker never builds SQL or table filters itself.

-- ---------------------------------------------------------------------------------------------------------------
-- Visitors: one row per pseudonymous visitor per UTC day. The Worker sends a SHA-256 of
-- (secret salt, date, IP, user agent); no IP address, cookie or user agent is stored.
-- ---------------------------------------------------------------------------------------------------------------
create table public.daily_visitors (
  period_date   date not null,
  visitor_hash  text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  primary key (period_date, visitor_hash)
);
alter table public.daily_visitors enable row level security;
revoke all on public.daily_visitors from anon, authenticated;
grant select, insert on public.daily_visitors to service_role;

create or replace function public.record_visit(p_hash text) returns void
language sql as $$
  insert into public.daily_visitors (period_date, visitor_hash)
  values (public.utc_today(), p_hash)
  on conflict do nothing
$$;

-- visitors_total = sum of daily unique visitors (a returning visitor counts once per day).
create or replace function public.site_stats()
returns table (visitors_total bigint, visitors_today bigint, total_claimed_cents bigint, listings_count bigint)
language sql stable as $$
  select (select count(*) from public.daily_visitors),
         (select count(*) from public.daily_visitors where period_date = public.utc_today()),
         (select coalesce(sum(all_time_cents), 0)::bigint from public.listings where not hidden),
         (select count(*) from public.listings where not hidden)
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Listing state for quoting a claim or bid (includes hidden listings so they can be refused).
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.listing_state(p_id text default null, p_handle text default null, p_platform text default null)
returns table (id text, handle text, hidden boolean, all_time_cents bigint, today_cents bigint)
language sql stable as $$
  select l.id, l.handle, l.hidden, l.all_time_cents, coalesce(d.cents, 0)
  from public.listings l
  left join public.daily_totals d on d.listing_id = l.id and d.period_date = public.utc_today()
  where (p_id is not null and l.id = p_id)
     or (p_id is null and l.handle_key = lower(p_handle) and l.platform = p_platform)
  limit 1
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.create_order(
  p_kind text, p_mode text, p_handle text, p_platform text, p_category text, p_target text,
  p_requested_cents bigint, p_charge_cents bigint
) returns uuid
language sql as $$
  insert into public.orders (kind, mode, handle, platform, category, target_listing_id, requested_cents, charge_cents)
  values (p_kind, p_mode, p_handle, p_platform, p_category, p_target, p_requested_cents, p_charge_cents)
  returning id
$$;

create or replace function public.set_order_checkout(p_order_id uuid, p_session_id text) returns void
language sql as $$
  update public.orders set checkout_session_id = p_session_id where id = p_order_id and checkout_session_id is null
$$;

create or replace function public.get_order(p_order_id uuid)
returns table (id uuid, status text, charge_cents bigint, credited_listing_id text)
language sql stable as $$
  select o.id, o.status, o.charge_cents, o.credited_listing_id from public.orders o where o.id = p_order_id
$$;

create or replace function public.find_order_by_session(p_session_id text) returns uuid
language sql stable as $$ select id from public.orders where checkout_session_id = p_session_id $$;

-- Only a pending order can be marked failed or flagged for review.
create or replace function public.mark_order(p_order_id uuid, p_status text, p_payment_id text default null) returns void
language plpgsql as $$
begin
  if p_status not in ('failed', 'review') then
    raise exception 'BAD_STATUS' using errcode = 'P0001';
  end if;
  update public.orders
     set status = p_status, payment_id = coalesce(payment_id, p_payment_id)
   where id = p_order_id and status = 'pending';
end $$;

-- Logs a webhook delivery; returns false when this webhook-id was already received (a redelivery).
create or replace function public.record_webhook(p_webhook_id text, p_type text, p_payload jsonb) returns boolean
language plpgsql as $$
begin
  insert into public.webhook_events (webhook_id, event_type, payload) values (p_webhook_id, p_type, p_payload);
  return true;
exception when unique_violation then
  return false;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- Activity: most recently credited listings, newest first.
-- kind: claimed-top (current all-time #1), entered (one credit so far), moved (more than one).
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.recent_activity(p_limit int default 5)
returns table (id text, handle text, kind text, rank bigint, all_time_cents bigint, last_credit_at timestamptz)
language sql stable as $$
  with ranked as (select r.id, r.rank from public.ranked_listings('all') r)
  select l.id, l.handle,
         case when rk.rank = 1 then 'claimed-top'
              when (select count(*) from public.credits c where c.listing_id = l.id) <= 1 then 'entered'
              else 'moved' end,
         rk.rank, l.all_time_cents, l.last_credit_at
  from public.listings l
  join ranked rk on rk.id = l.id
  where l.last_credit_at is not null
  order by l.last_credit_at desc, l.all_time_cents desc
  limit least(greatest(p_limit, 1), 50)
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Lock every function in public down to the service role. (Supabase grants new functions to anon/authenticated
-- by default, which would expose them through the Data API.)
-- ---------------------------------------------------------------------------------------------------------------
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
