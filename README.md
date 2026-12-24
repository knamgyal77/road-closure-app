# Road closure app (Bhutan)

Shows travellers when roads close and reopen so they can plan their journeys.

- `index.html`: admin page for entering closures.
- `public.html`: view-only page for the public. Add `?demo` to the address to see it with example data.

## Admin page

- Add, edit and remove closures: road, block site, location on the map, one-off or daily closed hours, reason, notes.
- Map: [Leaflet](https://leafletjs.com) with OpenStreetMap tiles (free, no API key). Place search uses [Photon](https://photon.komoot.io).

## Public page

- Shows what is closed now, closing later today and coming up, on a map and in a list.
- Search by road or place, and pick a day of travel to see the closed hours on that day.
- Until shared storage is chosen, it only shows closures saved by the admin page in the same browser. `load()` is the one function to change.

## Both pages

- All times are Bhutan time (UTC+6).
- Storage is test mode for now: closures are saved in the browser (localStorage) only.

Opened straight from a file (file://), OpenStreetMap blocks its tiles, so the page uses Esri street tiles for local testing.
