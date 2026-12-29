-- Road closure tables. The project is shared with the project tracker,
-- so nothing here touches or depends on the tracker's own tables.

create table public.road_closure_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
comment on table public.road_closure_admins is 'Logins allowed to edit road closures. Being a tracker user does not count.';

-- Dates and times are Bhutan local time (UTC+6).
create table public.road_closures (
  id text primary key,
  road text not null check (road <> ''),
  site text not null default '',
  lat double precision check (lat between 26 and 29),
  lng double precision check (lng between 88 and 93),
  reason text not null default '',
  notes text not null default '',
  kind text not null check (kind in ('once', 'daily')),
  close_date date,
  close_time time,
  open_date date,
  open_time time,
  from_date date,
  to_date date,
  windows jsonb,
  updated_at timestamptz not null default now(),
  -- "is true" matters: a check that comes out null would otherwise pass
  constraint road_closures_times check ((
    (kind = 'once' and open_date + open_time > close_date + close_time)
    or (kind = 'daily' and to_date >= from_date
        and jsonb_typeof(windows) = 'array' and windows <> '[]'::jsonb)
  ) is true)
);

create function public.road_closures_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.road_closures_touch() from public, anon, authenticated;
create trigger road_closures_touch before insert or update on public.road_closures
  for each row execute function public.road_closures_touch();

alter table public.road_closure_admins enable row level security;
alter table public.road_closures enable row level security;

revoke all on public.road_closure_admins, public.road_closures from anon, authenticated;
grant select on public.road_closures to anon, authenticated;
grant insert, update, delete on public.road_closures to authenticated;
grant select on public.road_closure_admins to authenticated;

-- Admins are added only by the database owner, never from the app.
create policy "See own admin entry" on public.road_closure_admins
  for select to authenticated using (user_id = (select auth.uid()));

create policy "Anyone can read closures" on public.road_closures
  for select to anon, authenticated using (true);
create policy "Closure admins can add" on public.road_closures
  for insert to authenticated
  with check (exists (select 1 from public.road_closure_admins a where a.user_id = (select auth.uid())));
create policy "Closure admins can change" on public.road_closures
  for update to authenticated
  using (exists (select 1 from public.road_closure_admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.road_closure_admins a where a.user_id = (select auth.uid())));
create policy "Closure admins can remove" on public.road_closures
  for delete to authenticated
  using (exists (select 1 from public.road_closure_admins a where a.user_id = (select auth.uid())));
