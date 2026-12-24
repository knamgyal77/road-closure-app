# Road closure app (Bhutan)

Admin page for entering road closing and opening times so travellers can plan their journeys.

- Add, edit and remove closures: road, block site, location on the map, one-off or daily closed hours, reason, notes.
- Map: [Leaflet](https://leafletjs.com) with OpenStreetMap tiles (free, no API key). Place search uses [Photon](https://photon.komoot.io).
- All times are Bhutan time (UTC+6).
- Storage is test mode for now: closures are saved in the browser (localStorage) only.

Opened straight from a file (file://), OpenStreetMap blocks its tiles, so the page uses Esri street tiles for local testing.
