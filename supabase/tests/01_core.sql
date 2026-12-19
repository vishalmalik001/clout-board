-- Core database tests. Run against a fresh database with the migrations applied:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/01_core.sql
-- Each test raises an exception on failure. The whole file runs in a transaction that is rolled back.
begin;

-- 1. Browser roles can see and do nothing.
set local role anon;
do $$ begin
  begin perform 1 from public.listings; raise exception 'FAIL anon can read listings';
  exception when insufficient_privilege then null; end;
  begin perform public.apply_paid_order(gen_random_uuid(), 'x', 1); raise exception 'FAIL anon can apply orders';
  exception when insufficient_privilege then null; end;
  begin perform * from public.ranked_listings('all'); raise exception 'FAIL anon can rank';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
do $$ begin
  begin perform 1 from public.orders; raise exception 'FAIL authenticated can read orders';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set local role service_role;

-- 2. A paid claim creates the listing and credits all-time + today.
do $$
declare o uuid; r record;
begin
  insert into public.orders (kind, mode, handle, platform, category, requested_cents, charge_cents)
  values ('claim', 'all', '@Studio.Mira', 'Instagram', 'Beauty', 1500, 1500) returning id into o;
  select * into r from public.apply_paid_order(o, 'pay_1', 1500);
  assert r.created and not r.already_applied and r.listing_id = 'studiomira', 'claim create: ' || row(r)::text;
  assert (select all_time_cents from public.listings where id = 'studiomira') = 1500, 'all-time credited';
  assert (select cents from public.daily_totals where listing_id = 'studiomira' and period_date = public.utc_today()) = 1500, 'today credited';
  assert (select status from public.orders where id = o) = 'paid', 'order marked paid';

  -- 3. Replaying the same order changes nothing.
  select * into r from public.apply_paid_order(o, 'pay_1', 1500);
  assert r.already_applied and not r.created, 'replay is a no-op';
  assert (select all_time_cents from public.listings where id = 'studiomira') = 1500, 'replay did not double-credit';
  assert (select count(*) from public.credits where order_id = o) = 1, 'one credit row';
end $$;

-- 4. A paid amount that does not match the order is refused and flagged for review.
do $$
declare o uuid;
begin
  insert into public.orders (kind, mode, target_listing_id, requested_cents, charge_cents)
  values ('bid', 'all', 'studiomira', 2000, 500) returning id into o;
  begin
    perform public.apply_paid_order(o, 'pay_2', 499);
    raise exception 'FAIL mismatch accepted';
  exception when sqlstate 'P0003' then null; end;
end $$;
-- (the review status update is rolled back with the failed statement; the Worker records it separately)

-- 5. Ranking: amount desc, ties keep the earlier listing; Today lists only listings credited today.
do $$
declare o uuid; ids text[];
begin
  -- second listing, same amount as studiomira but created later
  insert into public.orders (kind, mode, handle, platform, category, requested_cents, charge_cents)
  values ('claim', 'all', '@pixelpatch', 'YouTube', 'Gaming', 1500, 1500) returning id into o;
  perform public.apply_paid_order(o, 'pay_3', 1500);
  -- third listing credited yesterday only: in all-time, not in today
  insert into public.orders (kind, mode, handle, platform, category, requested_cents, charge_cents)
  values ('claim', 'all', '@oldtimer', 'YouTube', 'Tech', 9000, 9000) returning id into o;
  perform public.apply_paid_order(o, 'pay_4', 9000, now() - interval '1 day');

  select array_agg(id order by rank) into ids from public.ranked_listings('all');
  assert ids = array['oldtimer', 'studiomira', 'pixelpatch'], 'all-time order: ' || ids::text;
  select array_agg(id order by rank) into ids from public.ranked_listings('today');
  assert ids = array['studiomira', 'pixelpatch'], 'today order (tie keeps earlier, excludes yesterday): ' || ids::text;
  select array_agg(id order by rank) into ids from public.ranked_listings('all', 'Gaming');
  assert ids = array['pixelpatch'], 'category filter: ' || ids::text;

  -- a bid moves pixelpatch above studiomira on both boards
  insert into public.orders (kind, mode, target_listing_id, requested_cents, charge_cents)
  values ('bid', 'today', 'pixelpatch', 2000, 500) returning id into o;
  perform public.apply_paid_order(o, 'pay_5', 500);
  select array_agg(id order by rank) into ids from public.ranked_listings('today');
  assert ids = array['pixelpatch', 'studiomira'], 'after bid: ' || ids::text;

  -- hidden listings disappear from public reads
  update public.listings set hidden = true where id = 'oldtimer';
  select array_agg(id order by rank) into ids from public.ranked_listings('all');
  assert not ('oldtimer' = any(ids)), 'hidden excluded';
  update public.listings set hidden = false where id = 'oldtimer';
end $$;

-- 6. Slug collisions never produce duplicate ids.
do $$
declare o uuid; r record;
begin
  insert into public.orders (kind, mode, handle, platform, category, requested_cents, charge_cents)
  values ('claim', 'all', '@studiomira', 'YouTube', 'Beauty', 500, 500) returning id into o;
  select * into r from public.apply_paid_order(o, 'pay_6', 500);
  assert r.listing_id = 'studiomira-youtube', 'second slug: ' || r.listing_id;
  insert into public.orders (kind, mode, handle, platform, category, requested_cents, charge_cents)
  values ('claim', 'all', '@studio_mira', 'YouTube', 'Beauty', 500, 500) returning id into o;
  select * into r from public.apply_paid_order(o, 'pay_7', 500);
  assert r.listing_id = 'studiomira-youtube-2', 'third slug: ' || r.listing_id;
end $$;

-- 7. A claim for an existing handle (any letter case) raises that listing instead of creating a new one.
do $$
declare o uuid; r record;
begin
  insert into public.orders (kind, mode, handle, platform, category, requested_cents, charge_cents)
  values ('claim', 'all', '@STUDIO.MIRA', 'Instagram', 'Beauty', 2500, 1000) returning id into o;
  select * into r from public.apply_paid_order(o, 'pay_8', 1000);
  assert r.listing_id = 'studiomira' and not r.created, 'existing claim: ' || row(r)::text;
  assert (select all_time_cents from public.listings where id = 'studiomira') = 2500, 'existing claim credited';
end $$;

-- 8. Bad data is rejected by constraints.
do $$ begin
  begin
    insert into public.listings (id, handle, platform, category) values ('x', 'no-at-sign', 'Instagram', 'Tech');
    raise exception 'FAIL invalid handle accepted';
  exception when check_violation then null; end;
  begin
    insert into public.orders (kind, mode, handle, platform, category, requested_cents, charge_cents)
    values ('claim', 'all', '@ok', 'TikTok', 'Tech', 500, 500);
    raise exception 'FAIL invalid platform accepted';
  exception when check_violation then null; end;
  begin
    insert into public.orders (kind, mode, target_listing_id, requested_cents, charge_cents)
    values ('bid', 'all', 'studiomira', 500, 0);
    raise exception 'FAIL zero charge accepted';
  exception when check_violation then null; end;
end $$;

select 'ALL CORE TESTS PASSED' as result;
rollback;
