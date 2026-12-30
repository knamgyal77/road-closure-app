-- Run after road_closures_2_stretches_and_users.sql.

-- Which days a daily closure applies. days uses 1 for Monday to 7 for Sunday, and null means every day.
alter table public.road_closures
  add column days smallint[],
  add column skip_holidays boolean,
  add constraint road_closures_days check (
    days is null or (cardinality(days) between 1 and 7 and days <@ '{1,2,3,4,5,6,7}'::smallint[] and array_position(days, null) is null)
  );

create table public.road_closure_holidays (
  day date primary key,
  name text not null check (length(name) between 1 and 100)
);
comment on table public.road_closure_holidays is 'Bhutan government holidays. Closures with skip_holidays do not apply on these days.';
alter table public.road_closure_holidays enable row level security;
revoke all on public.road_closure_holidays from anon, authenticated;
grant select on public.road_closure_holidays to anon, authenticated;
grant insert, update, delete on public.road_closure_holidays to authenticated;
create policy "Anyone can read holidays" on public.road_closure_holidays
  for select to anon, authenticated using (true);
create policy "Admins can manage holidays" on public.road_closure_holidays
  for all to authenticated
  using (exists (select 1 from public.road_closure_admins a where a.user_id = (select auth.uid()) and a.role = 'admin'))
  with check (exists (select 1 from public.road_closure_admins a where a.user_id = (select auth.uid()) and a.role = 'admin'));

-- National Day 2026 and all of 2027, nationwide holidays only. The home ministry's calendar is a scan, so the dates come from
-- the python-holidays project, which transcribed it, cross-checked with qppstudio.net.
insert into public.road_closure_holidays (day, name) values
  ('2026-12-17', 'National Day'),
  ('2027-01-02', 'Winter Solstice'),
  ('2027-01-08', 'Traditional Day of Offering'),
  ('2027-02-07', 'Losar'),
  ('2027-02-08', 'Losar'),
  ('2027-02-21', 'Birth Anniversary of His Majesty the King'),
  ('2027-02-22', 'Birth Anniversary of His Majesty the King'),
  ('2027-02-23', 'Birth Anniversary of His Majesty the King'),
  ('2027-04-16', 'Zhabdrung Kuchoe'),
  ('2027-05-02', 'Birth Anniversary of the Third Druk Gyalpo'),
  ('2027-05-20', 'Lord Buddha''s Parinirvana'),
  ('2027-07-13', 'Birth Anniversary of Guru Rinpoche'),
  ('2027-08-06', 'First Sermon of Lord Buddha'),
  ('2027-09-24', 'Blessed Rainy Day'),
  ('2027-10-10', 'Dassain'),
  ('2027-11-01', 'Coronation of His Majesty the King'),
  ('2027-11-11', 'Birth Anniversary of the Fourth Druk Gyalpo and Constitution Day'),
  ('2027-11-20', 'Descending Day of Lord Buddha'),
  ('2027-12-17', 'National Day');
