# XR Campus Map

A single-page campus map viewer for LSC-Tomball. Built to run on a touchscreen
kiosk or a passive display (TV/monitor with no interaction) — plain HTML/CSS/JS,
no build step, no package manager. The one exception is a small vendored QR
code library (`js/vendor/qrcode.js`), included directly as a plain file rather
than an npm dependency.

## Running it

Open `index.html` directly in a browser, or serve the folder over HTTP (needed
if the browser blocks local `file://` requests for the images/scripts):

```bash
python3 -m http.server 8765
```

Then visit `http://localhost:8765/`.

## Features

- **Floor switching** — toggle between 1st/2nd floor via the sidebar buttons.
- **Pan/zoom** — mouse drag + scroll wheel, or touch drag + pinch. Double-tap
  (or the reset button) fits the map back to the screen.
- **Side legend** — icon key and room directory on the left, color-coded to
  match the hall colors on the map. Swaps automatically when you change
  floors.
- **Click-to-locate** — clicking a legend entry pans/zooms the map to that
  room and drops a brief marker on it. Switches floors first if needed.
  Works in reverse too: tapping a numbered room directly on the map scrolls
  to and briefly flashes the matching legend entry.
- **Click a hall name to see the whole hall** — clicking a colored section
  header (e.g. "SOUTH HALL") zooms to fit that entire hall on screen,
  instead of one room.
- **Auto-cycle** — toggle (bottom-right of the map) to auto-switch floors
  every 15s, for unattended passive displays.
- **Idle reset** — if left untouched for 90s, the map snaps back to the
  default fit-to-screen zoom/pan, so a kiosk left zoomed in by one person
  resets itself for the next. Doesn't change which floor is showing.
- **Collapsible sidebar** — the ☰ button hides the legend to maximize map
  space on smaller screens.
- **"You Are Here" marker** — a persistent pin saved in the browser's
  `localStorage`, which is per-device/per-browser, so each physical kiosk
  screen keeps its own independent location — setting it on the library
  display never affects the one in the Commons. The control that sets it is
  hidden by default; see "Setting up a new kiosk display" below.
- **Mobile-friendly** — on a phone/narrow screen the sidebar becomes a
  slide-in drawer (from the left) instead of squeezing the map, and starts
  closed so the map is what you see first.
- **QR code** — a "scan to open on your phone" code in the bottom-right of
  the map (kiosk/desktop view only) encodes the page's own URL, so a student
  standing at the display can pull up the same live map on their phone. See
  "Hosting it so the QR code actually works" below.

## Folder structure

```
index.html          Page markup only
css/styles.css       All styling
js/floors-data.js    Room directory + legend data + marker coordinates (edit this to change room listings)
js/app.js            Map viewer logic (pan/zoom/floor-switching/legend rendering/QR code)
js/vendor/qrcode.js  Vendored third-party QR code generator (MIT licensed, unmodified). Not our code -- don't hand-edit it.
assets/              Web-sized map images actually used by the page (floor1.jpg, floor2.jpg)
source-maps/         Original full-resolution source scans (not used directly by the page)
```

## Updating the map images

The page always loads `assets/floor1.jpg` and `assets/floor2.jpg`. To swap in
a new/better map:

1. Drop the new image in as `assets/floor1.jpg` or `assets/floor2.jpg`
   (same filename, overwrite the old one). Keep it web-sized (a few MB, not
   a 90MB scan) — resize first if needed, e.g.:
   ```bash
   ffmpeg -i "new-floor1-scan.jpg" -vf "scale=2200:-1" -q:v 4 assets/floor1.jpg
   ```
2. Reload the page. No code changes are required for the image swap itself.
3. **Check the legend click-to-locate positions.** The `fracX`/`fracY`
   values in `js/floors-data.js` were measured by hand against the current
   images. If the new map has a different crop or layout, those marker dots
   will drift off target and need re-measuring. See `AGENTS.md` for the
   measuring process.

## Editing the room directory

Everything shown in the sidebar legend — icons, hall colors, and the room
list — lives in `js/floors-data.js`. Add/remove/rename an entry there and
the sidebar updates automatically; no HTML/CSS changes needed.

## Setting up a new kiosk display

Each display's "You Are Here" pin is stored locally in that browser and
won't show up on any other screen. The control that sets it is hidden from
regular students by default — there's no password, it's just tucked away so
it isn't something people idly tap. On a fresh kiosk:

1. Open the page fullscreen (kiosk mode).
2. Tap the "LSC-Tomball Campus Map" title at the top of the sidebar **5
   times** within a few seconds. This reveals the "You Are Here" controls
   in the sidebar footer. (Tap it 5 times again to hide it once you're done.)
3. Click **Set "You Are Here"**, then tap the exact spot on the map where
   that screen is physically located.

That's it — the pin is now saved to that device only, and stays visible on
the map for regular use even after the admin controls are hidden again. If
the browser's storage is cleared (e.g. private/incognito mode, or wiping
site data), the pin will need to be set again. The admin controls
themselves reset to hidden on every page reload, so you'll need the 5-tap
gesture again if you reload the kiosk page to make a change.

## Hosting it so the QR code actually works

The QR code in the bottom-right of the map encodes whatever URL is
currently loaded in the browser (`window.location.href`) — it doesn't know
anything about deployment, it just points at itself. That means:

- Running it locally via `python3 -m http.server` or opening `index.html`
  as a `file://` path will render a QR code, but it'll point at
  `localhost`/a local file path that a student's phone can't reach —
  scanning it won't do anything useful.
- For the QR code to work for students, the kiosk needs to load the page
  from somewhere reachable off that device — e.g. hosted on GitHub Pages,
  a campus web server, or any HTTPS URL the campus Wi-Fi/cellular network
  can resolve. Once it's loaded from that real URL, the QR code
  automatically encodes the right thing — no config needed.
