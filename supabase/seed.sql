-- LOCAL DEVELOPMENT ONLY. Demo creators with made-up figures, mirroring src/api/mock/seed.ts.
-- `supabase db reset` loads this file locally; `supabase db push` does not send it to the hosted project.
-- Never load it into production.

insert into public.listings (id, handle, platform, category, description, audience, all_time_cents, last_credit_at) values ('wanderwithneha', '@wanderwithneha', 'YouTube', 'Lifestyle', 'Travel vlogs from every corner of India', 1240000, 81200, now() - interval '2 hours');
insert into public.daily_totals (listing_id, period_date, cents) values ('wanderwithneha', public.utc_today(), 3000);
insert into public.listings (id, handle, platform, category, description, audience, all_time_cents, last_credit_at) values ('studiomira', '@studio.mira', 'Instagram', 'Beauty', 'Everyday makeup looks, no filter needed', 480000, 70500, now() - interval '5 hours');
insert into public.daily_totals (listing_id, period_date, cents) values ('studiomira', public.utc_today(), 2500);
insert into public.listings (id, handle, platform, category, description, audience, all_time_cents, last_credit_at) values ('currymadeeasy', '@currymadeeasy', 'YouTube', 'Lifestyle', 'Home-style recipes in under 20 minutes', 98000, 41000, now() - interval '9 hours');
insert into public.listings (id, handle, platform, category, description, audience, all_time_cents, last_credit_at) values ('runwithkabir', '@runwithkabir', 'Instagram', 'Fitness', 'Marathon training logs and form tips', 76000, 30000, now() - interval '12 hours');
insert into public.listings (id, handle, platform, category, description, audience, all_time_cents, last_credit_at) values ('pixelpatch', '@pixelpatch', 'YouTube', 'Gaming', 'Indie game reviews and speedrun breakdowns', 51000, 25500, now() - interval '2 hours');
insert into public.daily_totals (listing_id, period_date, cents) values ('pixelpatch', public.utc_today(), 1700);
insert into public.listings (id, handle, platform, category, description, audience, all_time_cents, last_credit_at) values ('moneywithmaya', '@moneywithmaya', 'Instagram', 'Finance', 'Personal finance explained simply', 132000, 19000, now() - interval '16 hours');
insert into public.listings (id, handle, platform, category, description, audience, all_time_cents, last_credit_at) values ('lategamelaughs', '@lategamelaughs', 'YouTube', 'Comedy', 'Sketch comedy and gaming parody clips', 214000, 14000, now() - interval '24 hours');
insert into public.listings (id, handle, platform, category, description, audience, all_time_cents, last_credit_at) values ('thriftedbyzo', '@thriftedbyzo', 'Instagram', 'Lifestyle', 'Thrift flips and budget outfit ideas', 22000, 9500, now() - interval '5 hours');
insert into public.daily_totals (listing_id, period_date, cents) values ('thriftedbyzo', public.utc_today(), 1000);
insert into public.listings (id, handle, platform, category, description, audience, all_time_cents, last_credit_at) values ('loopstationbeats', '@loopstation.beats', 'YouTube', 'Music', 'Beat-making sessions and gear reviews', 18500, 6000, now() - interval '48 hours');
insert into public.listings (id, handle, platform, category, description, audience, all_time_cents, last_credit_at) values ('devdiaryraj', '@devdiary.raj', 'Instagram', 'Tech', 'Building in public, one commit at a time', 9400, 3500, now() - interval '72 hours');
