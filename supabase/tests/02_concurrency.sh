#!/usr/bin/env bash
# Concurrency tests: parallel sessions applying payments. Usage: DATABASE_URL=... ./02_concurrency.sh
# Leaves test rows behind; run against a throwaway database only.
set -euo pipefail
Q() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -qtA -c "set role service_role; $1"; }
N=20

# A. The same order delivered N times at once -> credited exactly once.
O=$(Q "insert into orders (kind,mode,handle,platform,category,requested_cents,charge_cents) values ('claim','all','@racer','Instagram','Tech',700,700) returning id" | tail -1)
for i in $(seq $N); do Q "select already_applied from apply_paid_order('$O','pay_race',700)" >/dev/null & done; wait
[ "$(Q "select count(*) from credits where order_id='$O'" | tail -1)" = 1 ] || { echo "FAIL A: duplicate credit"; exit 1; }
[ "$(Q "select all_time_cents from listings where handle_key='@racer'" | tail -1)" = 700 ] || { echo "FAIL A: total"; exit 1; }
echo "PASS A: same order x$N -> one credit"

# B. N different paid claims for the same NEW handle at once -> one listing, every payment counted.
IDS=()
for i in $(seq $N); do IDS+=("$(Q "insert into orders (kind,mode,handle,platform,category,requested_cents,charge_cents) values ('claim','all','@newcomer','YouTube','Music',500,500) returning id" | tail -1)"); done
for o in "${IDS[@]}"; do Q "select 1 from apply_paid_order('$o','pay_$o',500)" >/dev/null & done; wait
[ "$(Q "select count(*) from listings where handle_key='@newcomer'" | tail -1)" = 1 ] || { echo "FAIL B: duplicate listing"; exit 1; }
[ "$(Q "select all_time_cents from listings where handle_key='@newcomer'" | tail -1)" = $((N*500)) ] || { echo "FAIL B: lost payment"; exit 1; }
echo "PASS B: $N simultaneous claims of one new handle -> one listing, all \$$((N*5)) credited"

# C. N simultaneous bids on one listing -> no lost updates.
IDS=()
for i in $(seq $N); do IDS+=("$(Q "insert into orders (kind,mode,target_listing_id,requested_cents,charge_cents) values ('bid','all','racer',1000,300) returning id" | tail -1)"); done
for o in "${IDS[@]}"; do Q "select 1 from apply_paid_order('$o','pay_$o',300)" >/dev/null & done; wait
[ "$(Q "select all_time_cents from listings where id='racer'" | tail -1)" = $((700+N*300)) ] || { echo "FAIL C: lost update"; exit 1; }
[ "$(Q "select cents from daily_totals where listing_id='racer' and period_date=utc_today()" | tail -1)" = $((700+N*300)) ] || { echo "FAIL C: daily total"; exit 1; }
echo "PASS C: $N simultaneous bids -> totals exact"
