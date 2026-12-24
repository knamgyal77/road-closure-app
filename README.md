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

## Both pages

- All times are Bhutan time (UTC+6).
- Storage is Firebase (Firestore), through `store.js`. While `firebase-config.js` is null, both pages run in test mode: closures are saved in one browser (localStorage) only.

## Firebase setup

1. Create a project, register a web app and put its settings in `firebase-config.js`.
2. Create a Firestore database and publish `firestore.rules` in its Rules tab.
3. In Authentication, enable Email/Password and add a user for each admin.
4. In Firestore, add a document to the `admins` collection for each admin. Its ID is the user's User UID; its content does not matter.

Opened straight from a file (file://), OpenStreetMap blocks its tiles, so the page uses Esri street tiles for local testing.
