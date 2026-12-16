# AGENTS.md

Guidance for AI coding agents working in this repo.

## What this is

A static HTML/CSS/JS campus map viewer (`index.html` + `css/styles.css` +
`js/app.js` + `js/floors-data.js` + `js/geo-data.js`). No build step, no package.json, no
framework, no npm dependencies. The one exception is `js/vendor/qrcode.js`,
a vendored (copy-pasted, not npm-installed) third-party library — see
"Vendored third-party code" below. Keep the no-build-step property intact
unless the user explicitly asks for a build system — the whole point is that
it can be opened directly in a browser or dropped on a kiosk with zero setup.

## Layout

```
index.html          Markup only. Don't add inline <style> or <script> blocks here.
sign.html            Printable letter-size sign, with css/sign.css and js/sign.js. Opened from the admin controls.
css/styles.css       All CSS lives here.
js/floors-data.js    The FLOORS data object (rooms, icons, marker coordinates). Loaded before app.js.
js/geo-data.js       GEO_POINTS: lat/long <-> map image matching points for live location. Loaded before app.js.
js/app.js            All viewer logic: pan/zoom math, floor switching, legend rendering, touch/mouse handling, QR code.
js/vendor/qrcode.js  Vendored third-party QR generator. Don't hand-edit -- see "Vendored third-party code".
assets/              Web-sized images the page actually loads (floor1.jpg, floor2.jpg). Keep these small (~1-2MB each).
source-maps/         Original full-resolution scans, kept for reference. Never referenced by index.html directly.
```

`js/floors-data.js` defines a global `const FLOORS`; `js/app.js` is an IIFE
that reads it. Keep that separation — data changes (adding a room, fixing a
label) shouldn't require touching viewer logic, and vice versa.

## The `FLOORS` data shape

```js
const FLOORS = {
  1: {
    label: '1st Floor',
    image: 'assets/floor1.jpg',
    icons: [ ['C', 'Classrooms'], ... ],       // [glyph, label] pairs shown at top of sidebar
    sections: [
      { title: 'North Hall', color: '#c0392b', rooms: 'Rooms N100 - N110', items: [
        [1, 'Rock Climbing Wall', 0.4447, 0.3541],  // [number, label, fracX, fracY]
        ...
      ]},
      ...
    ]
  },
  2: { ... }
};
```

- An item can have a fifth value, `[left, top, right, bottom]` (0-1 fractions):
  the area of its name label on the map, which also counts as a tap on it.
  "Campus Places" uses this, with `★` in place of a number.
- `section.rooms` is displayed *and* parsed by search (`hallHasRoom()`) to
  match unlisted classroom numbers to a hall. Keep the `Rooms X100 - X199` form.
- `SEARCH_ALIASES`, next to `FLOORS`, maps words people type to words in the data.
- `fracX`/`fracY` are the room marker's position as a fraction (0-1) of the
  map image's pixel width/height. Clicking a legend item pans/zooms the map
  to `(fracX * imageWidth, fracY * imageHeight)`.
- `darkText: true` on a section switches its header and badges to dark text.
  Set it when `color` is too light for white text to be readable (South Hall).
- `section.color` drives both the section header background and the number
  badge color in the sidebar — keep it matched to the hall's color on the
  physical map if you're adding a new hall/section.

## Measuring marker coordinates

If the map images get replaced (see README's "Updating the map images"),
the `fracX`/`fracY` values may need re-measuring. The process used to build
the current set:

1. Crop a region of the source image around a cluster of markers with `ffmpeg`:
   ```bash
   ffmpeg -y -i assets/floor1.jpg -vf "crop=<w>:<h>:<x>:<y>" -q:v 2 /tmp/check.jpg
   ```
2. Read the crop back (image tool / vision) and note each marker's pixel
   position **within the crop**.
3. Convert to full-image coordinates: `orig_x = crop_x_offset + local_x`,
   same for y.
4. Convert to fractions: `fracX = orig_x / full_image_width`, `fracY = orig_y / full_image_height`
   (get the full image's pixel dimensions from the image tool's metadata,
   or `ffprobe`).
5. Cross-check a couple of values from two different overlapping crops
   before trusting them — it catches offset arithmetic mistakes.

Precision doesn't need to be pixel-perfect: `focusPoint()` in `js/app.js`
zooms to ~3.2x the fit-to-screen scale (or `MIN_FOCUS_SCALE`, whichever is
larger, so numbers stay readable on phones) and centers on the point, so being
off by 1-2% of the image dimension is still visually fine.

The same `fracX`/`fracY` values also power the reverse direction: tapping a
number on the map (`findNearestLegendItem()` in `js/app.js`) finds the
closest legend entry and only accepts it within `MAP_TAP_TOLERANCE_PX`
(36 screen px, zoom-independent since it's compared after converting the
fraction distance to screen space via the current `scale`). If markers ever
feel hard to tap accurately after a coordinate re-measure, that constant is
the first thing to tune -- not a sign the coordinates themselves are wrong.

## Per-device state ("You Are Here")

The "You Are Here" pin (`js/app.js`, search `YAH_KEY`) is stored in
`localStorage` under key `xrCampusMap.youAreHere` as `{ floor, fx, fy }`.
This is intentional: `localStorage` is scoped per-browser/per-device, which
is exactly what makes it work correctly as a kiosk feature — each physical
screen sets and keeps its own location independently, with no server, no
accounts, and no risk of one display's pin leaking into another's. If you
ever need this to sync across devices (e.g. a central admin view of all
kiosk locations), that's a real architecture change (needs a backend) —
don't try to fake it with `localStorage` tricks.

A kiosk's QR code hands its pin to a phone through the link:
`?here=<floor>_<fracX>_<fracY>` (`linkWithPin()` / `pinFromLink()`). A pin from
a link wins over a saved one and is never written to `localStorage`, so each
scan shows only the kiosk that was scanned. Printed codes depend on this
format and on the map's crop: changing either breaks or shifts them.

`sign.html` takes the same `here` parameter, and `js/sign.js` builds its QR link
in the same format, so keep the two in step. It is sized in inches for US Letter;
check changes by saving a PDF (it must stay one page), not just on screen.

Same pattern (per-device `localStorage`, no backend) is the right default
for any future per-display settings (e.g. a saved default floor, display
brightness/theme preference) unless the user asks for centralized control.

The controls that *set* the pin (not the pin itself) are gated behind an
`adminMode` flag (`js/app.js`, search `adminMode`), revealed by tapping
`#sidebar-title` 5 times within 3 seconds. This is obscurity, not
authentication — there's no password, `adminMode` lives only in a JS
variable that resets to `false` on every page load, and nothing prevents a
curious user from reading the source and finding the gesture. It exists
only to keep the button out of casual view for students browsing the map,
not to secure it. Don't upgrade this to real auth unless the user asks —
that's a different, heavier feature (needs a real login and probably a
backend, since anything client-side-only is inherently bypassable).

## Live location (GPS)

Phone layout only (search `projectToMap` in `js/app.js`). `GEO_POINTS` rows are
`[lat, lon, fracX, fracY, name]`. The artwork isn't to scale: a single affine fit
is ~10 m off at best and ~95 m off at Vet Tech, so `projectToMap()` fits a
separate distance-weighted affine for every position. Don't simplify it to one
transform.

- Matching points land within ~5 m. Between them expect ~5 m in and around the
  buildings and more out by the ring road, where the art is most distorted.
- To re-measure after a map change: get the building corners from OpenStreetMap
  (`https://api.openstreetmap.org/api/0.6/map.json?bbox=-95.6485,30.1050,-95.6395,30.1195`),
  match them to the new image, then draw the OSM outlines through
  `projectToMap()` over the image to check. The map's "up" is about 16 degrees
  off true north, despite its compass.
- Keep the "OpenStreetMap contributors" credit in the legend; its license
  requires it.
- Never store or send the position, and keep the accuracy circle: indoor GPS is
  often 20-50 m off and has no usable floor information.
- The circle is deliberately wider than the phone's reported accuracy
  (`ACCURACY_MARGIN`): in an on-campus test the raw circle sat in the courtyard
  while the person was inside a hall. The matching was checked against USGS
  aerial photos there (Commons and fountain within ~3 m), so don't "fix" reports
  like that by moving `GEO_POINTS`.
- Readings go through `blendReading()` (a small Kalman filter) and the dot then
  glides to the result. `WALK_SPREAD_M` trades quick reactions for jitter.
- `setAnchor()` holds the dot on a known spot: a tap on "I'm actually here", or
  the sign that was just scanned. `checkAnchor()` lets go once GPS has moved far
  enough to mean walking. Anchors live in memory only, never `localStorage`.
- While following, `setZoom()` always zooms around the dot, so every zoom path
  (buttons, pinch, wheel) keeps it centered.
- Anything new that moves the map on the user's behalf must call
  `stopFollowing()`, or the next GPS fix will pull the map back to the dot.
- Testing needs https or `localhost`; browser dev tools can fake a position.

## Installing on a phone

`manifest.webmanifest` plus `assets/icons/` make the site installable. Its paths are
relative, so it works under the GitHub Pages subfolder. `start_url` has no `here`
parameter on purpose: an app installed after scanning a sign must not open with that
sign's pin forever. There is no service worker, so the app needs a connection; adding
one means handling stale copies of the map. Keep the icon's pin inside the middle 80%,
since Android crops it to a circle.

## Search

`renderSearch()` in `js/app.js` shows results in `#search-results` and hides
`#legend-scroll` while there's a query. Legend rows and results share
`entryAttrs()` / `activateEntry()`, so both behave the same when picked.
Anything that needs a legend row visible must call `clearSearch()` first, as
`highlightLegendItem()` does. Keep `#search-input` at 16px or larger and
selectable: iOS Safari zooms the page on smaller inputs, and the body's
`user-select: none` would otherwise block typing there.

## Phone layout vs. kiosk layout

`isMobileLayout()` in `js/app.js` and the main media query in
`css/styles.css` use the same condition -- change them together. Behavior
that intentionally differs in the phone layout:

- The legend is a drawer that covers the map, so picking an entry closes it
  and `showRoomCard()` names the room over the map. Tapping a number on the
  map also shows the card rather than opening the drawer.
- `#stage-floor-switch` duplicates the sidebar's floor buttons on the map.
  Both sets share the `.floor-btn` class; `loadFloor()` keeps them in sync.
- Auto-cycle, the QR widget and the idle reset are kiosk-only. Live location is
  phone-only, and stops if the layout changes to kiosk.

Anything interactive placed inside `#stage` bubbles its events to the map's
own handlers. Those call `isMapChrome()` to ignore it, so new floating UI must
be a `<button>` or be added to that selector -- otherwise tapping it also
pans, picks rooms, or drops the "You Are Here" pin.

## Vendored third-party code

`js/vendor/qrcode.js` is the unmodified `qrcode-generator` library by
Kazuhiko Arase (MIT licensed), pulled in as a plain file rather than an npm
package, consistent with the no-build-step constraint. It powers the "scan
to open on your phone" QR widget (`renderQrCode()` in `js/app.js`), which
encodes `window.location.href` (plus the `here` pin, if set) as an SVG via `qr.createSvgTag(...)`.

- Don't hand-edit `js/vendor/qrcode.js`. If it needs to change, re-fetch the
  upstream file and replace it wholesale, or fork it under a new filename
  with a comment explaining the deviation.
- Don't add more vendored libraries casually -- this repo's value is that a
  single non-technical person can open `index.html` and understand the
  whole stack. Only vendor something if writing it from scratch is
  genuinely impractical (as with QR encoding); prefer plain CSS/JS otherwise.
- The QR code intentionally encodes the *current page URL*, not a
  hardcoded one -- it's correct automatically no matter where the site
  ends up hosted. Don't hardcode a URL here.

## Conventions

- The interface colors are variables at the top of `css/styles.css`, sampled from
  the XR Lab logo (`css/sign.css` uses the same two). Text on gold must be
  `--on-accent`, not white. Hall colors are separate, in `js/floors-data.js`, and
  the live location dot stays blue so it can't be mistaken for the gold pin.
- No inline styles in the JS-generated legend HTML except the two
  intentional ones (`section.color` backgrounds) — everything else should be
  a CSS class in `css/styles.css`.
- Keep `assets/*.jpg` web-sized. If you regenerate them from `source-maps/`,
  use `ffmpeg -vf "scale=2550:-1" -q:v 4` (or similar) rather than shipping
  full-resolution scans — the older originals are tens of MB each. The current
  images come from the `LSC-T Campus Map 2026` PNGs; both floors should have
  the same pixel dimensions so switching floors keeps the view lined up.
- Don't crop/mask content out of the map images automatically unless the
  user explicitly asks for it — a previous attempt at cropping the
  legend/title text baked into the placeholder scans was reverted per user
  request; they'd rather live with the placeholder's baked-in legend
  temporarily than risk clipping real map content.
- This is a kiosk/passive-display tool first. Test any interaction change
  against both touch (pan/pinch) and mouse (drag/wheel) input paths in
  `js/app.js` — they're handled by separate event listeners that must stay
  in sync (e.g. both call `applyTransform()`/`setZoom()`).
- The map's floating chrome (`#hint`, `#controls`, `#autocycle-toggle`,
  `#qr-widget`, `#you-are-here-marker`, `#location-dot`, `#location-accuracy`,
  `#locate-status`, `#stage-floor-switch`, `#room-card`,
  `#map-error`) are `position: absolute` children
  of `#stage`, not `position: fixed` children of `<body>`. That's
  deliberate: being inside `#stage` means they're automatically confined to
  the actual map area and never need left/right math to account for which
  side the sidebar is on or whether it's open — the browser's normal layout
  does that for free. Only `#sidebar`, `#sidebar-backdrop`, and
  `#sidebar-toggle` are `position: fixed` (they need to sit above/outside
  the stage). Don't move things back to `position: fixed` on `<body>`
  without a real reason — it reintroduces exactly the kind of viewport-wide
  positioning math this structure was built to avoid.
- `#sidebar` is the first child of `#app` (left side) with `#stage` after
  it. If it ever needs to move back to the right, flip: `border-right` →
  `border-left` on `#sidebar`, `margin-left` → `margin-right` on
  `#sidebar.collapsed`, and the mobile media query's `left/right` values on
  `#sidebar`, its `translateX` direction, and the `#controls` mobile override
  (flipped to the right *only* on mobile, where the hint and room card take
  the bottom-left).
