# Road closure app (Bhutan)

Shows travellers when roads close and reopen so they can plan their journeys.

- `index.html`: the front page, view-only for the public. Add `?demo` to the address to see it with example data.
- `trip-planner.html`: the public Trip Planner (`/trip-planner` on Vercel).
- `admin.html`: admin page for entering closures, with sign-in. On Vercel its address is `/admin`.
- `users.html`: where admins add and remove the people who can enter closures.

The site is plain files with no build step. `vercel.json` holds the Vercel settings, and it also works on GitHub Pages.

## Admin page

- Add, edit and remove closures: road, block site, location on the map, one-off or daily closed hours, reason, notes.
- A closure is one place or a stretch between two points. For a stretch, the page looks up the road between the points once and saves it with the closure.
- A daily closure can apply on chosen days of the week, and can leave out government holidays. Admins keep the holiday list at the bottom of the page, and need to add each new year.
- Map: [Leaflet](https://leafletjs.com) with OpenStreetMap tiles (free, no API key). Every map can switch to satellite pictures (Esri World Imagery) or terrain (OpenTopoMap), also without a key. Place search uses Nominatim.

## Public page

- Shows closures on a map, coloured by status. Tap a pin or a closed stretch for every closing and opening time, the status and details. Closures without a location are listed under the map.
- Search by road or place, and pick a day of travel to see the closed hours on that day.

## Trip Planner

- Finds the driving route between two places in Bhutan and lists the closures on it, in the order the traveller reaches them, with the expected arrival time at each and any waiting.
- A closure counts as on the route when its location is within 1 km of it. Those within 3 km, or with no location, are listed under "Also check these".
- `route.js` holds the place list, the route request and the matching. Routes come from the free Valhalla server run by FOSSGIS (at most one request a second, credit required). Places outside the built-in list are looked up with Nominatim, only when the traveller asks for a search.
- Routes stay inside Bhutan when a road exists. A quicker one through India is offered as a second choice.

## All pages

- `closures.js` (times, status, table, map) and `site.css` are shared by the home page and the Trip Planner.

- All times are Bhutan time (UTC+6).
- Storage is Supabase, through `store.js`. If `supabase-config.js` is set to null, both pages run in test mode: closures are saved in one browser (localStorage) only.

Opened straight from a file (file://), OpenStreetMap blocks its tiles, so the page uses Esri street tiles for local testing.

## Storage and admins

- The tables and access rules are in `supabase/`. Run `road_closures.sql`, then `road_closures_2_stretches_and_users.sql` and `road_closures_3_days_and_holidays.sql`. They sit beside the project tracker's tables in the same Supabase project and share its logins.
- Anyone can read closures. Only logins listed in `road_closure_admins` can change them: editors change closures, admins also manage users.
- `supabase/functions/road-closure-users` is the Edge Function behind the Users page. It checks that the caller is an admin, and holds the secret key so the website never sees it.
- A login made there also gets a tracker profile that is waiting for approval, which gives no access to tracker data. Removing someone takes away their access to closures but keeps the login.
- The first admin has to be added in the Supabase SQL editor:

  ```sql
  insert into public.road_closure_admins (user_id, role)
  select id, 'admin' from auth.users where email = 'person@example.com';
  ```

- Supabase pauses a free project after about a week of low use. Resume it from the Supabase dashboard.
