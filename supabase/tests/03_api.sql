-- Tests for the Worker-facing functions (migration 2). Rolled back at the end.
begin;
set local role anon;
do $$ begin
  begin perform public.create_order('bid','all',null,null,null,'x',500,500); raise exception 'FAIL anon can create orders';
  exception when insufficient_privilege then null; end;
  begin perform public.record_visit(repeat('a',64)); raise exception 'FAIL anon can record visits';
  exception when insufficient_privilege then null; end;
  begin perform * from public.site_stats(); raise exception 'FAIL anon can read stats';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
do $$
declare o uuid; s record; st record; a record;
begin
  -- visits: one per hash per day
  perform public.record_visit(repeat('a',64)); perform public.record_visit(repeat('a',64)); perform public.record_visit(repeat('b',64));
  select * into s from public.site_stats();
  assert s.visitors_today = 2 and s.visitors_total = 2, 'visits deduped: ' || row(s)::text;
  begin perform public.record_visit('not-a-hash'); raise exception 'FAIL bad hash accepted';
  exception when check_violation then null; end;

  -- order lifecycle
  o := public.create_order('claim','today','@newbie','Instagram','Tech',null,700,700);
  perform public.set_order_checkout(o, 'cks_1');
  assert public.find_order_by_session('cks_1') = o, 'find by session';
  select * into st from public.get_order(o);
  assert st.status = 'pending' and st.charge_cents = 700, 'pending order';
  perform public.apply_paid_order(o, 'pay_1', 700);
  perform public.mark_order(o, 'failed');                  -- must not override a paid order
  select * into st from public.get_order(o);
  assert st.status = 'paid' and st.credited_listing_id = 'newbie', 'paid order kept: ' || row(st)::text;

  -- listing state by handle (any case) and by id
  select * into st from public.listing_state(null, '@NEWBIE', 'Instagram');
  assert st.id = 'newbie' and st.today_cents = 700 and not st.hidden, 'state by handle';
  select * into st from public.listing_state('newbie');
  assert st.all_time_cents = 700, 'state by id';
  select * into st from public.listing_state(null, '@nobody', 'YouTube');
  assert st.id is null, 'unknown handle';

  -- webhooks: redelivery detected
  assert public.record_webhook('wh_1', 'payment.succeeded', '{}'::jsonb), 'first delivery';
  assert not public.record_webhook('wh_1', 'payment.succeeded', '{}'::jsonb), 'redelivery';

  -- activity
  select * into a from public.recent_activity(5) limit 1;
  assert a.id = 'newbie' and a.kind = 'claimed-top' and a.rank = 1, 'activity: ' || row(a)::text;

  select * into s from public.site_stats();
  assert s.total_claimed_cents = 700 and s.listings_count = 1, 'stats totals';
end $$;
select 'ALL API TESTS PASSED' as result;
rollback;
