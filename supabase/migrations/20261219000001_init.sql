-- CloutBoard initial schema.
--
-- Authority model: only the Cloudflare Worker (using the Supabase service role) reads or writes these tables.
-- The browser never talks to the database: RLS is enabled on every table and anon/authenticated get no grants.
--
-- Money is stored in integer cents. A bid exists only after a verified payment: the Worker records a pending
-- `orders` row, the customer pays at Dodo checkout, and the verified webhook calls `apply_paid_order`, which credits
-- the paid amount to the listing (all-time) and to the UTC-date period (Today) in one transaction.
-- Daily periods are never deleted: "Today" is simply the rows for the current UTC date.

-- gen_random_uuid() is built into Postgres 13+; no extension needed.

-- ---------------------------------------------------------------------------------------------------------------
-- Listings
-- ---------------------------------------------------------------------------------------------------------------
create table public.listings (
  id               text primary key,                         -- URL slug, e.g. "studiomira"
  listing_seq      bigint generated always as identity unique, -- creation order: equal amounts keep the earlier listing higher
  handle           text not null check (handle ~ '^@[A-Za-z0-9._-]{2,30}$'),
  handle_key       text generated always as (lower(handle)) stored,
  platform         text not null check (platform in ('Instagram', 'YouTube')),
  category         text not null check (category in ('Gaming','Beauty','Finance','Comedy','Fitness','Lifestyle','Music','Tech')),
  description      text not null default 'New to the board.' check (char_length(description) <= 200),
  audience         integer not null default 0 check (audience >= 0),
  all_time_cents   bigint not null default 0 check (all_time_cents >= 0),
  hidden           boolean not null default false,           -- moderation: hidden listings are excluded from every public read
  created_at       timestamptz not null default now(),
  last_credit_at   timestamptz,
  unique (handle_key, platform)
);

-- Per-UTC-day totals. Today board = rows for the current UTC date with cents > 0.
create table public.daily_totals (
  listing_id   text not null references public.listings(id) on delete cascade,
  period_date  date not null,
  cents        bigint not null default 0 check (cents >= 0),
  primary key (listing_id, period_date)
);
create index daily_totals_period_idx on public.daily_totals (period_date, cents desc);

-- ---------------------------------------------------------------------------------------------------------------
-- Orders (one per checkout attempt) and the credit ledger
-- ---------------------------------------------------------------------------------------------------------------
create table public.orders (
  id                    uuid primary key default gen_random_uuid(),
  kind                  text not null check (kind in ('claim', 'bid')),
  mode                  text not null check (mode in ('today', 'all')),
  -- claim: the handle being listed; bid: the target listing
  handle                text check (handle is null or handle ~ '^@[A-Za-z0-9._-]{2,30}$'),
  platform              text check (platform is null or platform in ('Instagram', 'YouTube')),
  category              text check (category is null or category in ('Gaming','Beauty','Finance','Comedy','Fitness','Lifestyle','Music','Tech')),
  target_listing_id     text references public.listings(id),
  requested_cents       bigint not null check (requested_cents > 0), -- the total the customer asked to reach
  charge_cents          bigint not null check (charge_cents > 0),    -- what the customer pays (and what gets credited)
  status                text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'review')),
  provider              text not null default 'dodo',
  checkout_session_id   text unique,
  payment_id            text unique,
  credited_listing_id   text references public.listings(id),
  created_at            timestamptz not null default now(),
  paid_at               timestamptz,
  check ((kind = 'claim' and handle is not null and platform is not null and category is not null and target_listing_id is null)
      or (kind = 'bid'   and target_listing_id is not null and handle is null))
);
create index orders_status_idx on public.orders (status, created_at);

create table public.credits (
  id           bigint generated always as identity primary key,
  order_id     uuid not null unique references public.orders(id), -- an order is credited at most once
  listing_id   text not null references public.listings(id) on delete cascade,
  cents        bigint not null check (cents > 0),
  period_date  date not null,
  created_at   timestamptz not null default now()
);
create index credits_recent_idx on public.credits (created_at desc);

-- Every received webhook, keyed by its `webhook-id` header, so redeliveries are recognised.
create table public.webhook_events (
  webhook_id   text primary key,
  event_type   text not null,
  received_at  timestamptz not null default now(),
  payload      jsonb not null
);

-- ---------------------------------------------------------------------------------------------------------------
-- Lock everything down: the Worker uses the service role (bypasses RLS); nobody else gets anything.
-- ---------------------------------------------------------------------------------------------------------------
alter table public.listings       enable row level security;
alter table public.daily_totals   enable row level security;
alter table public.orders         enable row level security;
alter table public.credits        enable row level security;
alter table public.webhook_events enable row level security;

revoke all on public.listings, public.daily_totals, public.orders, public.credits, public.webhook_events from anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.utc_today() returns date
language sql stable as $$ select (now() at time zone 'utc')::date $$;

-- Picks a free slug for a new listing: "handle", then "handle-platform", then "handle-platform-2", ...
create or replace function public.next_listing_id(p_handle text, p_platform text) returns text
language plpgsql as $$
declare
  base text := regexp_replace(lower(p_handle), '[^a-z0-9]', '', 'g');
  candidate text;
  n int := 1;
begin
  if base = '' then base := 'creator'; end if;
  candidate := base;
  while exists (select 1 from public.listings where id = candidate) loop
    n := n + 1;
    candidate := base || '-' || lower(p_platform) || case when n > 2 then '-' || (n - 1)::text else '' end;
  end loop;
  return candidate;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- Ranked board: the authoritative ranking. Same rules as src/domain/ranking.ts:
-- amount desc, ties keep the earlier listing (listing_seq) higher; Today lists only listings with a credit today.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.ranked_listings(p_mode text, p_category text default null)
returns table (
  id text, handle text, platform text, category text, description text, audience integer,
  all_time_cents bigint, today_cents bigint, value_cents bigint, rank bigint,
  last_credit_at timestamptz, listing_seq bigint
)
language sql stable as $$
  with base as (
    select l.*, coalesce(d.cents, 0) as today_cents
    from public.listings l
    left join public.daily_totals d on d.listing_id = l.id and d.period_date = public.utc_today()
    where not l.hidden
      and (p_category is null or l.category = p_category)
  )
  select b.id, b.handle, b.platform, b.category, b.description, b.audience,
         b.all_time_cents, b.today_cents,
         case when p_mode = 'today' then b.today_cents else b.all_time_cents end as value_cents,
         row_number() over (order by case when p_mode = 'today' then b.today_cents else b.all_time_cents end desc,
                                     b.listing_seq asc) as rank,
         b.last_credit_at, b.listing_seq
  from base b
  where p_mode = 'all' or b.today_cents > 0
  order by rank
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Apply a verified payment. Idempotent: calling it again for the same order changes nothing.
-- Called only by the Worker after verifying the webhook signature and re-fetching the payment from Dodo.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.apply_paid_order(
  p_order_id uuid, p_payment_id text, p_amount_cents bigint, p_paid_at timestamptz default now()
) returns table (listing_id text, created boolean, already_applied boolean)
language plpgsql as $$
#variable_conflict use_column
declare
  o public.orders%rowtype;
  l public.listings%rowtype;
  v_created boolean := false;
  v_period date := (p_paid_at at time zone 'utc')::date;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002';
  end if;

  if o.status = 'paid' then
    return query select o.credited_listing_id, false, true;
    return;
  end if;

  if p_amount_cents is distinct from o.charge_cents then
    update public.orders set status = 'review', payment_id = p_payment_id where id = o.id;
    raise exception 'AMOUNT_MISMATCH' using errcode = 'P0003';
  end if;

  if o.kind = 'claim' then
    -- Serialize claims for the same handle+platform, then find or create the listing.
    perform pg_advisory_xact_lock(hashtextextended(lower(o.handle) || '|' || o.platform, 0));
    select * into l from public.listings where handle_key = lower(o.handle) and platform = o.platform for update;
    if not found then
      insert into public.listings (id, handle, platform, category)
      values (public.next_listing_id(o.handle, o.platform), o.handle, o.platform, o.category)
      returning * into l;
      v_created := true;
    end if;
  else
    select * into l from public.listings where id = o.target_listing_id for update;
    if not found then
      raise exception 'LISTING_NOT_FOUND' using errcode = 'P0002';
    end if;
  end if;

  update public.listings
     set all_time_cents = all_time_cents + o.charge_cents,
         last_credit_at = greatest(coalesce(last_credit_at, p_paid_at), p_paid_at)
   where id = l.id;

  insert into public.daily_totals as d (listing_id, period_date, cents)
  values (l.id, v_period, o.charge_cents)
  on conflict (listing_id, period_date) do update set cents = d.cents + excluded.cents;

  insert into public.credits (order_id, listing_id, cents, period_date, created_at)
  values (o.id, l.id, o.charge_cents, v_period, p_paid_at);

  update public.orders
     set status = 'paid', payment_id = p_payment_id, paid_at = p_paid_at, credited_listing_id = l.id
   where id = o.id;

  return query select l.id, v_created, false;
end $$;

-- Only the service role may execute these.
revoke execute on function public.apply_paid_order(uuid, text, bigint, timestamptz) from public, anon, authenticated;
revoke execute on function public.ranked_listings(text, text) from public, anon, authenticated;
revoke execute on function public.next_listing_id(text, text) from public, anon, authenticated;
grant execute on function public.apply_paid_order(uuid, text, bigint, timestamptz) to service_role;
grant execute on function public.ranked_listings(text, text) to service_role;
grant execute on function public.next_listing_id(text, text) to service_role;
grant select, insert, update on public.listings, public.daily_totals, public.orders, public.credits, public.webhook_events to service_role;
