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

Then visit `http://localhost:8765/`. (On Windows the command is usually
`py -m http.server 8765`. Any static file server works.)

## Features

- **Floor switching** — toggle between 1st/2nd floor via the sidebar buttons
  (on phones, buttons directly on the map).
- **Pan/zoom** — mouse drag + scroll wheel, or touch drag + pinch. Double-tap
  (or the reset button) fits the map back to the screen.
- **Side legend** — icon key and room directory on the left, color-coded to
  match the hall colors on the map. Swaps automatically when you change
  floors.
- **Search** — the box at the top of the sidebar searches rooms, offices and
  places on both floors. A classroom number that isn't listed on its own (e.g.
  "S153") points to the hall whose room range contains it.
- **Campus Places** — the big labeled places (Book Store, Public Library,
  Fitness Center, etc.) are listed with a star, since they have no number on
  the map. Tapping a place's name on the map works too.
- **Click-to-locate** — clicking a legend entry pans/zooms the map to that
  room and drops a brief marker on it. Switches floors first if needed.
  Works in reverse too: tapping a numbered room directly on the map scrolls
  to and briefly flashes the matching legend entry (on phones, it names the
  room in a card at the bottom of the map).
- **Click a hall name to see the whole hall** — clicking a colored section
  header (e.g. "SOUTH HALL") zooms to fit that entire hall on screen,
  instead of one room.
- **Auto-cycle** — toggle (bottom-right of the map) to auto-switch floors
  every 15s, for unattended passive displays.
- **Idle reset** — if left untouched for 90s, the map snaps back to the
  default fit-to-screen zoom/pan, so a kiosk left zoomed in by one person
  resets itself for the next. Doesn't change which floor is showing. Off in
  the phone layout, where it would lose a student's place mid-walk.
- **Collapsible sidebar** — the ☰ button hides the legend to maximize map
  space on smaller screens.
- **"You Are Here" marker** — a persistent pin saved in the browser's
  `localStorage`, which is per-device/per-browser, so each physical kiosk
  screen keeps its own independent location — setting it on the library
  display never affects the one in the Commons. The control that sets it is
  hidden by default; see "Setting up a new kiosk display" below.
- **Mobile-friendly** — on a phone/narrow screen the sidebar becomes a
  slide-in drawer (the **Rooms** button) instead of squeezing the map, and
  starts closed so the map is what you see first. Picking a room closes the
  drawer, zooms to the room, and names it in a card. Auto-cycle and the QR
  code are hidden, since they only make sense on a kiosk.
- **Live location (phones only)** — the target button above **+** shows the
  phone's own GPS position as a blue dot, with a circle for how far off it
  could be. The map stays centered on the dot as you walk, even while you zoom.
  Dragging the map or picking a room stops that; tap **Follow me** to catch up
  again, or the **×** to turn location off. If the dot is wrong, tap **I'm
  actually here** and then your real spot. Right after scanning a sign, the dot
  starts from that sign. Indoors it's a "which part of campus"
  guide, not room-level, and it can't tell which floor you're on. The position
  stays on the phone: the site never stores or sends it.
- **QR code** — a "scan to open on your phone" code in the bottom-right of
  the map (kiosk/desktop view only) encodes the page's own URL, so a student
  standing at the display can pull up the same live map on their phone. If
  that display has a "You Are Here" pin, the code includes it, so the phone
  opens on the right floor showing where the student is standing. See
  "Hosting it so the QR code actually works" below.

## Installing it on a phone

Students can add the map to their home screen and open it like an app:

- **Android (Chrome):** menu (three dots) > **Add to Home screen** > **Install**.
- **iPhone (Safari):** Share button > **Add to Home Screen**.

Installing only works from the hosted site, not from a file opened on a computer. The
installed app still needs an internet connection.

## Folder structure

```
index.html          Page markup only
sign.html            Printable sign page (with css/sign.css and js/sign.js)
css/styles.css       All styling
js/floors-data.js    Room directory + legend data + marker coordinates (edit this to change room listings)
js/geo-data.js       Points that match GPS positions to the map image (data from OpenStreetMap)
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
   measuring process. The live location dot relies on similar points in
   `js/geo-data.js`, which would need the same treatment.

## Editing the room directory

Everything shown in the sidebar legend — icons, hall colors, and the room
list — lives in `js/floors-data.js`. Add/remove/rename an entry there and
the sidebar and search update automatically; no HTML/CSS changes needed.

Search finds a classroom's hall from that hall's `rooms` text, so keep it in
the form `Rooms S102 - S175`. If people search for a word that isn't in the
directory (like "gym"), add it to `SEARCH_ALIASES` in the same file.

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

The QR code on that screen updates right away to include the new location, so
each kiosk's code shows its own spot. If you move a kiosk, set its pin again.
If you print a code, reprint it whenever its location changes.

That's it — the pin is now saved to that device only, and stays visible on
the map for regular use even after the admin controls are hidden again. If
the browser's storage is cleared (e.g. private/incognito mode, or wiping
site data), the pin will need to be set again. The admin controls
themselves reset to hidden on every page reload, so you'll need the 5-tap
gesture again if you reload the kiosk page to make a change.

## Where it's hosted

The live site is on GitHub Pages:
<https://lone-star-xr-lab.github.io/xr-campus-map/>

Once a change is pushed, students can see it within a few minutes, so run
through the phone checklist at the end of this file. To take the site down,
go to the repo's **Settings → Pages** on GitHub and unpublish it.

## Making printed signs

You can put a sign anywhere (an entrance, an elevator) with a code that shows
students that exact spot. Use your own computer, **not a kiosk**, since this
changes the pin on whatever device you use:

1. Open the live site (the address above) and tap the "LSC-Tomball" title 5
   times quickly.
2. Pick the floor, click **Set "You Are Here"**, then click where the sign
   will hang.
3. Click **Make a printable sign**. A letter-size sign opens with the code, a
   map of that spot and the location name. Fix the name if needed, then click
   **Print or save as PDF**. With no pin set, you get a general sign that just
   opens the map.

   To use the code in your own design instead, click **Download QR code**. The
   file is named after the nearest room or
   place, e.g. `campus-map-qr-1st-floor-near-cashier-c120.png`.
4. For the next sign, click **Change** and repeat. Click **Clear** when done.

If you make your own sign, print codes at least 1.5 inches wide, black on white, keep the white border,
and scan each one before hanging it. Printed codes stop working if the site's
address changes, and will point to the wrong spot if a sign is moved or the
map images are replaced with a different crop.

## Hosting it so the QR code actually works

The QR code in the bottom-right of the map encodes whatever URL is
currently loaded in the browser (`window.location.href`) — it doesn't know
anything about deployment, it just points at itself. That means:

- Running it locally via `python3 -m http.server` or opening `index.html`
  as a `file://` path will render a QR code, but it'll point at
  `localhost`/a local file path that a student's phone can't reach —
  scanning it won't do anything useful.
- For the QR code to work for students, the kiosk needs to load the page
  from the GitHub Pages address above (or any other HTTPS URL a phone can
  reach), not from a local copy. Once it's loaded from that real URL, the QR code
  automatically encodes the right thing — no config needed.

## Checking a change before students see it

Automated browser checks can't fully stand in for real phones. After any
change to the layout, map images, or `js/app.js`, open the hosted page on at
least one iPhone (Safari) and one Android phone (Chrome) and confirm:

- [ ] The map appears first, with the floor buttons, **Rooms** button and zoom
      buttons all visible and not overlapping.
- [ ] Pinch, drag, and fast repeated taps on **+** / **−** all behave.
- [ ] **Rooms** → pick a room: the drawer closes and the red marker is on the
      right number. Try a couple of rooms on each floor.
- [ ] Tapping a number on the map names the right room.
- [ ] Search for "library" and a classroom number from a real schedule. The
      page shouldn't zoom in when the keyboard opens, and picking a result
      should put the keyboard away.
- [ ] Rotating the phone while zoomed in keeps your place.
- [ ] Scanning each kiosk's QR code shows "You Are Here" at that kiosk.
- [ ] On campus, the target button asks for permission and shows the blue dot.
      Walk between a few known spots, outside and inside, and check that the
      circle covers where you really are. Saying no shows a clear message.
- [ ] With location on, pinching keeps the dot centered, dragging shows **Follow
      me**, and **I'm actually here** moves the dot to where you tap.
- [ ] Scanning the kiosk's QR code opens the map on cellular data, not just
      campus Wi-Fi.

On the kiosk, also check that touching the search box brings up an on-screen
keyboard (a Windows setting, not something this page controls), mouse/touch
dragging, that the QR code is visible,
and that the "You Are Here" pin is still set.
