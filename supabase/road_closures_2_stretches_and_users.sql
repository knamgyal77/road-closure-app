-- Run after road_closures.sql.

-- A closure is one place (lat, lng) or a stretch from there to (end_lat, end_lng).
-- path is the road between the two as [[lat, lng], ...], so pages can draw it without asking a route service.
alter table public.road_closures
  add column end_lat double precision check (end_lat between 26 and 29),
  add column end_lng double precision check (end_lng between 88 and 93),
  add column path jsonb,
  add constraint road_closures_stretch check (
    (end_lat is null) = (end_lng is null)
    and (end_lat is null or (lat is not null and lng is not null))
    and (path is null or (end_lat is not null and jsonb_typeof(path) = 'array' and length(path::text) < 60000))
  );

-- Editors add and change closures. Admins also manage users.
-- Only the road-closure-users function writes here, so signed-in people still can't change their own role.
alter table public.road_closure_admins
  add column role text not null default 'editor' check (role in ('admin', 'editor')),
  add column name text not null default '' check (length(name) <= 100);
update public.road_closure_admins set role = 'admin'; -- everyone so far was an admin
comment on table public.road_closure_admins is 'Logins allowed to edit road closures. Role admin also manages this list. Being a tracker user does not count.';
