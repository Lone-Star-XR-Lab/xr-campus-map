(function () {
  const viewport = document.getElementById('viewport');
  const stage = document.getElementById('stage');
  const img = document.getElementById('map-img');
  const hint = document.getElementById('hint');
  const legendScroll = document.getElementById('legend-scroll');
  const sidebarFooter = document.getElementById('sidebar-footer');
  const yahMarker = document.getElementById('you-are-here-marker');

  let currentFloor = 1;
  let scale = 1, minScale = 1, maxScale = 2.5;
  let panX = 0, panY = 0;
  let viewW = 0, viewH = 0;   // stage size the current pan/zoom was computed for
  let mapReady = false;       // false while a floor image is loading or failed to load

  const isMobileLayout = () => window.matchMedia('(max-width: 860px), (max-height: 500px)').matches;

  // Buttons and cards float inside #stage, so their events bubble to the map's
  // own handlers. Those handlers use this to ignore anything not aimed at the map.
  const isMapChrome = (target) => !!target.closest('button, #qr-widget, #room-card, #locate-status');

  function updateScaleLimits() {
    minScale = Math.min(stage.clientWidth / img.naturalWidth, stage.clientHeight / img.naturalHeight);
    maxScale = Math.max(2.5, minScale * 4);
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function fitToStage() {
    const sw = stage.clientWidth, sh = stage.clientHeight;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return;
    updateScaleLimits();
    scale = minScale;
    panX = (sw - iw * scale) / 2;
    panY = (sh - ih * scale) / 2;
    applyTransform();
  }

  function applyTransform() {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const w = iw * scale, h = ih * scale;
    const sw = stage.clientWidth, sh = stage.clientHeight;
    viewW = sw; viewH = sh;
    // Overscroll by half the stage size so a point near the image's edge can
    // still be scrolled all the way to screen center (e.g. legend click-to-locate)
    // instead of getting stuck against the image boundary.
    const overscrollX = sw / 2, overscrollY = sh / 2;
    if (w <= sw) { panX = (sw - w) / 2; } else { panX = clamp(panX, sw - w - overscrollX, overscrollX); }
    if (h <= sh) { panY = (sh - h) / 2; } else { panY = clamp(panY, sh - h - overscrollY, overscrollY); }
    viewport.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
    updateYouAreHereMarker();
    updateLocationDot();
    positionPing();
  }

  function setZoom(newScale, cx, cy) {
    newScale = clamp(newScale, minScale, maxScale);
    if (followingDot && dot) { scale = newScale; zoomToDot = false; centerOnDot(); return; }
    const ratio = newScale / scale;
    panX = cx - (cx - panX) * ratio;
    panY = cy - (cy - panY) * ratio;
    scale = newScale;
    applyTransform();
  }

  // --- Legend rendering ---
  // Center and size of the box around all of a hall's rooms, as map fractions.
  function sectionBounds(section) {
    const xs = section.items.map((i) => i[2]);
    const ys = section.items.map((i) => i[3]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, sx: Math.max(x1 - x0, 0.02), sy: Math.max(y1 - y0, 0.02) };
  }

  // Legend rows and search results carry these so a click can be traced back to
  // its FLOORS entry. No data-item means the entry is the whole hall.
  function entryAttrs(floor, sectionIndex, itemIndex) {
    return `role="button" tabindex="0" data-floor="${floor}" data-section="${sectionIndex}"` +
      (itemIndex === undefined ? '' : ` data-item="${itemIndex}"`);
  }

  function renderLegend(floor) {
    const data = FLOORS[floor];
    let html = '<div class="legend-icons">';
    data.icons.forEach(([glyph, label]) => {
      html += `<div class="legend-icon-row"><span class="legend-icon-glyph">${glyph}</span><span>${label}</span></div>`;
    });
    html += '</div>';

    data.sections.forEach((section, si) => {
      html += `<div class="legend-section">
        <div class="legend-section-title${section.darkText ? ' dark-text' : ''}" ${entryAttrs(floor, si)} style="background:${section.color}">${section.title}</div>
        <div class="legend-section-items">`;
      if (section.rooms) {
        html += `<div class="legend-rooms">${section.rooms}</div>`;
      }
      section.items.forEach(([num, label], ii) => {
        html += `<div class="legend-item" ${entryAttrs(floor, si, ii)}><span class="num${section.darkText ? ' dark-text' : ''}" style="background:${section.color}">${num}</span><span class="label">${label}</span></div>`;
      });
      html += `</div></div>`;
    });

    // Credit required by OpenStreetMap's license for the points in geo-data.js.
    html += '<div class="map-credit">Location data © OpenStreetMap contributors</div>';

    legendScroll.innerHTML = html;
  }

  // --- Floor switching, preserving zoom/pan ---
  let hasLoadedOnce = false;

  // Uses the stage size from the last applyTransform() rather than the live
  // one, so it still describes the right spot after a resize or rotation.
  function captureViewState() {
    const sw = viewW, sh = viewH;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return null;
    return {
      scaleRatio: scale / minScale,
      fracX: (sw / 2 - panX) / scale / iw,
      fracY: (sh / 2 - panY) / scale / ih
    };
  }

  function restoreViewState(state) {
    const sw = stage.clientWidth, sh = stage.clientHeight;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    updateScaleLimits();
    scale = clamp(state.scaleRatio * minScale, minScale, maxScale);
    panX = sw / 2 - state.fracX * iw * scale;
    panY = sh / 2 - state.fracY * ih * scale;
    applyTransform();
  }

  // Re-fit after the stage changes size, keeping the user's place if they're
  // zoomed in (rotating a phone shouldn't lose the room they were looking at).
  function refitStage() {
    const state = scale > minScale * 1.01 ? captureViewState() : null;
    if (state) { restoreViewState(state); } else { fitToStage(); }
  }

  const mapError = document.getElementById('map-error');

  function loadFloor(n, afterLoad) {
    const prevState = (hasLoadedOnce && !afterLoad) ? captureViewState() : null;
    currentFloor = n;
    mapReady = false;
    stage.classList.add('loading');
    mapError.classList.add('hidden');
    clearPing();
    hideRoomCard();
    yahMarker.classList.add('hidden');
    updateLocationDot(); // hides it until the new floor's image is ready
    document.querySelectorAll('.floor-btn').forEach((btn) => {
      const active = parseInt(btn.dataset.floor, 10) === n;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active);
    });
    renderLegend(n);
    img.onerror = () => { mapError.classList.remove('hidden'); };
    img.onload = () => {
      mapReady = true;
      stage.classList.remove('loading');
      // Fetch the other floor in the background so switching is instant, even
      // on a weak phone signal.
      if (!hasLoadedOnce) { new Image().src = FLOORS[n === 1 ? 2 : 1].image; }
      hasLoadedOnce = true;
      if (afterLoad) { afterLoad(); }
      else if (prevState) { restoreViewState(prevState); }
      else { fitToStage(); }
      if (followingDot && dot) { centerOnDot(); }
    };
    img.src = FLOORS[n].image;
  }

  document.querySelectorAll('.floor-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const n = parseInt(btn.dataset.floor, 10);
      clearSearch();
      if (n !== currentFloor || !mapReady) { loadFloor(n); }
    });
  });
  window.addEventListener('resize', refitStage);

  // --- Legend item click: pan/zoom map to that marker ---
  // The ping is tied to a map position (not a screen position) so it stays on
  // its room if the user pans or zooms while it's showing.
  let ping = null;   // { el, fx, fy, timer } or null

  function pingAt(fx, fy) {
    clearPing();
    const el = document.createElement('div');
    el.className = 'map-ping';
    stage.appendChild(el);
    ping = { el, fx, fy, timer: setTimeout(clearPing, 3200) };
    positionPing();
  }

  function positionPing() {
    if (!ping) return;
    ping.el.style.left = (panX + ping.fx * img.naturalWidth * scale) + 'px';
    ping.el.style.top = (panY + ping.fy * img.naturalHeight * scale) + 'px';
  }

  function clearPing() {
    if (!ping) return;
    clearTimeout(ping.timer);
    ping.el.remove();
    ping = null;
  }

  // --- Room card (phone layout only) ---
  // On a phone the legend is a drawer that covers the map, so the selected
  // room or hall is named in a small card over the map instead.
  const roomCard = document.getElementById('room-card');
  const roomCardNum = document.getElementById('room-card-num');

  function showRoomCard(num, label, detail, section) {
    if (!isMobileLayout()) return;
    roomCardNum.textContent = num;
    roomCardNum.style.background = section.color;
    roomCardNum.classList.toggle('dark-text', !!section.darkText);
    document.getElementById('room-card-label').textContent = label;
    document.getElementById('room-card-hall').textContent = detail;
    roomCard.classList.remove('hidden');
    hint.classList.add('hidden');
  }

  function showRoomCardForItem(floor, section, item) {
    showRoomCard(item[0], item[1], `${section.title} · ${FLOORS[floor].label}`, section);
  }

  function hideRoomCard() { roomCard.classList.add('hidden'); }
  document.getElementById('room-card-close').addEventListener('click', hideRoomCard);

  // Switches floor first (if needed) then runs `doFocus` once the new
  // image has loaded; runs immediately if already on the right floor.
  function runOnFloor(floor, doFocus) {
    stopFollowing();
    if (floor !== currentFloor || !mapReady) {
      loadFloor(floor, doFocus);
    } else {
      doFocus();
    }
  }

  // On a small screen 3.2x the fit scale still leaves the map's numbers too
  // small to read, so never focus a room at less than this absolute scale.
  const MIN_FOCUS_SCALE = 0.7;

  function focusPoint(floor, fracX, fracY, afterFocus) {
    runOnFloor(floor, () => {
      const sw = stage.clientWidth, sh = stage.clientHeight;
      const iw = img.naturalWidth, ih = img.naturalHeight;
      updateScaleLimits();
      scale = clamp(Math.max(minScale * 3.2, MIN_FOCUS_SCALE), minScale, maxScale);
      panX = sw / 2 - fracX * iw * scale;
      panY = sh / 2 - fracY * ih * scale;
      applyTransform();
      pingAt(fracX, fracY);
      afterFocus();
    });
  }

  // Zooms to fit a whole hall (its rooms' bounding box) rather than a single
  // room -- used by clicking a legend section title.
  function focusRegion(floor, centerX, centerY, spanX, spanY, afterFocus) {
    runOnFloor(floor, () => {
      const sw = stage.clientWidth, sh = stage.clientHeight;
      const iw = img.naturalWidth, ih = img.naturalHeight;
      updateScaleLimits();
      const REGION_PADDING = 1.6; // breathing room around the hall's bounding box
      const fitScaleX = sw / (spanX * iw * REGION_PADDING);
      const fitScaleY = sh / (spanY * ih * REGION_PADDING);
      scale = clamp(Math.min(fitScaleX, fitScaleY), minScale, maxScale);
      panX = sw / 2 - centerX * iw * scale;
      panY = sh / 2 - centerY * ih * scale;
      applyTransform();
      pingAt(centerX, centerY);
      afterFocus();
    });
  }

  // Shared by the legend and the search results.
  function activateEntry(target) {
    const el = target.closest('[data-section]');
    if (!el) return;
    const floor = parseInt(el.dataset.floor, 10);
    const section = FLOORS[floor].sections[el.dataset.section];
    const item = section.items[el.dataset.item];
    // The drawer covers the map on phones, so get it out of the way first.
    if (isMobileLayout()) { setSidebarCollapsed(true); }
    if (item) {
      focusPoint(floor, item[2], item[3], () => showRoomCardForItem(floor, section, item));
    } else {
      const b = sectionBounds(section);
      const detail = (section.rooms ? section.rooms + ' · ' : '') + FLOORS[floor].label;
      focusRegion(floor, b.cx, b.cy, b.sx, b.sy, () => showRoomCard('', section.title, detail, section));
    }
  }

  function addEntryHandlers(container) {
    container.addEventListener('click', (e) => activateEntry(e.target));
    container.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      activateEntry(e.target);
    });
  }
  addEntryHandlers(legendScroll);

  // --- Search (both floors at once) ---
  const searchInput = document.getElementById('search-input');
  const searchClear = document.getElementById('search-clear');
  const searchResults = document.getElementById('search-results');
  const searchStatus = document.getElementById('search-status');
  const searchList = document.getElementById('search-list');

  // "President's Office, C222" -> ['presidents', 'office', 'c222']
  function searchWords(text) {
    return text.toLowerCase().replace(/['\u2019]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
  }

  // Every typed word has to start a word in the text. Comparing with the
  // spaces removed as well lets "bookstore" find "Book Store" and "e 105"
  // find "E105".
  function matchesSearch(text, queryWords) {
    const words = searchWords(text);
    const joined = queryWords.join('');
    if (joined.length >= 3 && words.some((w, i) => words.slice(i).join('').startsWith(joined))) return true;
    return queryWords.every((q) => words.some((w) =>
      w.startsWith(q) || (Object.hasOwn(SEARCH_ALIASES, q) && w.startsWith(SEARCH_ALIASES[q]))));
  }

  // Most classrooms aren't listed individually, but each hall lists its range
  // ("Rooms S102 - S175"), so a room number can still be matched to its hall.
  function hallHasRoom(section, letter, number) {
    const range = /([A-Z])(\d+) - [A-Z](\d+)/.exec(section.rooms || '');
    return !!range && range[1] === letter && number >= +range[2] && number <= +range[3];
  }

  function findSearchResults(queryWords) {
    const items = [], halls = [], roomHalls = [];
    const room = /^([a-z])(\d{3})[a-z]?$/.exec(queryWords.join(''));
    Object.keys(FLOORS).forEach((floor) => {
      FLOORS[floor].sections.forEach((section, si) => {
        section.items.forEach((item, ii) => {
          if (matchesSearch(item[1], queryWords)) { items.push({ floor, section, si, item, ii }); }
        });
        if (matchesSearch(section.title, queryWords)) { halls.push({ floor, section, si }); }
        if (room && hallHasRoom(section, room[1].toUpperCase(), +room[2])) { roomHalls.push({ floor, section, si }); }
      });
    });
    const first = (r) => (searchWords(r.item[1]).join('').startsWith(queryWords.join('')) ? 0 : 1);
    items.sort((a, b) => first(a) - first(b));
    return { results: items.concat(halls), roomHalls };
  }

  function renderSearch() {
    const query = searchInput.value.trim();
    const queryWords = searchWords(query);
    const searching = queryWords.length > 0;
    searchClear.classList.toggle('hidden', searchInput.value === '');
    searchResults.classList.toggle('hidden', !searching);
    legendScroll.classList.toggle('hidden', searching);
    if (!searching) return;

    let { results, roomHalls } = findSearchResults(queryWords);
    // Things the map only shows as symbols (restrooms, ATM...) have no
    // position in the data, so say they're on the map rather than "no match".
    const symbols = [...new Set(Object.values(FLOORS).flatMap((f) => f.icons.map((icon) => icon[1])))]
      .filter((label) => matchesSearch(label, queryWords));

    const status = [];
    if (results.length) {
      status.push(`${results.length} result${results.length === 1 ? '' : 's'}.`);
    } else if (roomHalls.length) {
      results = roomHalls;
      status.push(`${query.toUpperCase()} isn't listed on its own. Rooms with that number are in:`);
    }
    if (symbols.length) { status.push(`Shown as a symbol on the map: ${symbols.join(', ')}.`); }
    if (!status.length) { status.push(`Nothing found for "${query}". Try an office name or a room number like E105.`); }
    searchStatus.textContent = status.join(' ');

    searchList.innerHTML = results.map(({ floor, section, si, item, ii }) => {
      const where = item ? `${section.title} · ${FLOORS[floor].label}`
        : (section.rooms ? section.rooms + ' · ' : '') + FLOORS[floor].label;
      return `<div class="legend-item search-result" ${entryAttrs(floor, si, ii)}>` +
        `<span class="num${section.darkText ? ' dark-text' : ''}" style="background:${section.color}">${item ? item[0] : ''}</span>` +
        `<span class="label">${item ? item[1] : section.title}<span class="sub">${where}</span></span></div>`;
    }).join('');
    searchResults.scrollTop = 0;
  }

  function clearSearch() {
    if (searchInput.value === '') return;
    searchInput.value = '';
    renderSearch();
  }

  addEntryHandlers(searchList);
  searchInput.addEventListener('input', renderSearch);
  searchClear.addEventListener('click', () => { clearSearch(); searchInput.focus(); });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      searchInput.blur(); // puts the phone's keyboard away
      if (searchList.firstElementChild) { activateEntry(searchList.firstElementChild); }
    } else if (e.key === 'Escape' && searchInput.value !== '') {
      e.preventDefault();
      e.stopPropagation(); // clear first; a second Escape closes the drawer
      clearSearch();
    }
  });
  // Scrolling the results puts the on-screen keyboard away so more of them show.
  searchResults.addEventListener('touchmove', () => searchInput.blur(), { passive: true });

  setTimeout(() => hint.classList.add('hidden'), 5000);

  // --- "You Are Here" marker ---
  // Stored in localStorage, which is scoped per browser/device -- so each
  // physical kiosk screen remembers its own location independently, with no
  // server or accounts needed. Setting it on one display never affects another.
  const YAH_KEY = 'xrCampusMap.youAreHere';
  let youAreHere = null;   // { floor, fx, fy } or null
  let placingMode = false;

  // The "Set You Are Here" control is meant for whoever sets up the kiosk,
  // not for students browsing the map -- it's hidden by default and only
  // revealed by tapping the sidebar title 5 times in a row (like an "unlock
  // developer options" gesture). This is obscurity, not security: there's no
  // password, it just keeps the button out of casual view. Resets to hidden
  // on every page load.
  let adminMode = false;
  let adminTapTimestamps = [];
  const ADMIN_TAP_COUNT = 5;
  const ADMIN_TAP_WINDOW_MS = 3000;

  function setAdminMode(on) {
    adminMode = on;
    if (!on && placingMode) { setPlacingMode(false); }
    renderSidebarFooter();
  }

  document.getElementById('sidebar-title').addEventListener('click', () => {
    const now = Date.now();
    adminTapTimestamps.push(now);
    adminTapTimestamps = adminTapTimestamps.filter((t) => now - t <= ADMIN_TAP_WINDOW_MS);
    if (adminTapTimestamps.length >= ADMIN_TAP_COUNT) {
      adminTapTimestamps = [];
      setAdminMode(!adminMode);
    }
  });

  // A kiosk's QR code carries its pin in the link, e.g. "?here=1_0.444_0.349"
  // (floor_fracX_fracY), so a phone that scans it shows where that kiosk is.
  const HERE_PARAM = 'here';

  function pinFromLink() {
    const value = new URLSearchParams(window.location.search).get(HERE_PARAM);
    const match = /^(\d+)_([\d.]+)_([\d.]+)$/.exec(value || '');
    if (!match) return null;
    const floor = Number(match[1]), fx = Number(match[2]), fy = Number(match[3]);
    const valid = Object.hasOwn(FLOORS, floor) && fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1;
    return valid ? { floor, fx, fy } : null;
  }

  function linkWithPin(pin) {
    const url = new URL(window.location.href);
    url.searchParams.delete(HERE_PARAM);
    if (pin) { url.searchParams.set(HERE_PARAM, `${pin.floor}_${pin.fx.toFixed(3)}_${pin.fy.toFixed(3)}`); }
    return url.href;
  }

  // Once this device's pin is set or cleared by hand, a pin left over in the
  // address bar would override that choice on the next reload, so drop it.
  function forgetLinkPin() {
    try { history.replaceState(null, '', linkWithPin(null)); } catch (e) {}
  }

  function loadYouAreHere() {
    // Deliberately not saved: scanning a different kiosk's code later, or
    // opening the plain link, should never show an old location.
    youAreHere = pinFromLink();
    if (youAreHere) return;
    try {
      const raw = localStorage.getItem(YAH_KEY);
      youAreHere = raw ? JSON.parse(raw) : null;
    } catch (e) {
      youAreHere = null;
    }
  }

  function saveYouAreHere(floor, fx, fy) {
    youAreHere = { floor, fx, fy };
    try { localStorage.setItem(YAH_KEY, JSON.stringify(youAreHere)); } catch (e) {}
    forgetLinkPin();
    renderQrCode();
    updateYouAreHereMarker();
    renderSidebarFooter();
  }

  function clearYouAreHere() {
    youAreHere = null;
    try { localStorage.removeItem(YAH_KEY); } catch (e) {}
    forgetLinkPin();
    renderQrCode();
    updateYouAreHereMarker();
    renderSidebarFooter();
  }

  function updateYouAreHereMarker() {
    if (!youAreHere || youAreHere.floor !== currentFloor || !mapReady) {
      yahMarker.classList.add('hidden');
      return;
    }
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return;
    // Positioned in screen space (not inside the scaled #viewport) so the
    // marker's own size never goes through a CSS scale transform -- that's
    // what was making the label blurry when zoomed in. Only its position
    // needs recomputing as the map pans/zooms.
    // Next to the live dot, a scanned kiosk's pin is only where they started.
    document.getElementById('yah-label').textContent = locateWatchId !== null && pinFromLink() ? 'You scanned here' : 'You Are Here';
    yahMarker.style.left = (panX + youAreHere.fx * iw * scale) + 'px';
    yahMarker.style.top = (panY + youAreHere.fy * ih * scale) + 'px';
    yahMarker.classList.remove('hidden');
  }

  function setPlacingMode(on) {
    placingMode = on;
    stage.classList.toggle('placing', on);
    renderSidebarFooter();
  }

  function renderSidebarFooter() {
    if (!adminMode) {
      sidebarFooter.innerHTML = '';
      sidebarFooter.style.display = 'none';
      return;
    }
    sidebarFooter.style.display = '';
    if (placingMode) {
      sidebarFooter.innerHTML = `<button class="yah-btn placing" id="yah-toggle-btn">Tap the map to set this display's location&hellip;</button>`;
    } else if (youAreHere) {
      sidebarFooter.innerHTML = `
        <div class="yah-status-row"><span class="dot"></span><span>You Are Here: ${FLOORS[youAreHere.floor].label}</span></div>
        <div class="yah-actions">
          <button class="yah-btn" id="yah-toggle-btn">Change</button>
          <button class="yah-btn clear" id="yah-clear-btn">Clear</button>
        </div>`;
    } else {
      sidebarFooter.innerHTML = `<button class="yah-btn" id="yah-toggle-btn">Set "You Are Here"</button>`;
    }
    if (!placingMode) {
      sidebarFooter.insertAdjacentHTML('beforeend', isLocalCopy()
        ? '<div class="yah-note">To download a QR code, open the live website. A code made here would only work on this computer.</div>'
        : '<button class="yah-btn" id="sign-btn">Make a printable sign</button>' +
          '<button class="yah-btn" id="qr-download-btn">Download QR code</button>');
      const signBtn = document.getElementById('sign-btn');
      if (signBtn) signBtn.addEventListener('click', openSign);
      const downloadBtn = document.getElementById('qr-download-btn');
      if (downloadBtn) downloadBtn.addEventListener('click', downloadQrCode);
    }
    document.getElementById('yah-toggle-btn').addEventListener('click', () => setPlacingMode(!placingMode));
    const clearBtn = document.getElementById('yah-clear-btn');
    if (clearBtn) clearBtn.addEventListener('click', clearYouAreHere);
  }

  // --- Live location (phone layout only) ---
  // Shows the phone's own GPS position as a blue dot. Indoors GPS is often off
  // by 20-50 m and can't tell floors apart, so the dot always comes with a
  // circle for the phone's own accuracy estimate, and the same spot is shown on
  // whichever floor is open. The position is never stored or sent anywhere.
  const locateBtn = document.getElementById('locate-btn');
  const locateStatus = document.getElementById('locate-status');
  const locateFix = document.getElementById('locate-fix');
  const locateStatusText = document.getElementById('locate-status-text');
  const locationDot = document.getElementById('location-dot');
  const locationAccuracy = document.getElementById('location-accuracy');

  const METERS_PER_DEGREE = 111195;
  const GEO_BLEND_M = 5;            // smooths the map between matching points
  const CAMPUS_MARGIN_M = 100;      // farther than this from every point = off campus
  const MAX_ACCURACY_M = 150;       // vaguer than this covers most of campus, so don't show a dot
  const ROUGH_ACCURACY_M = 25;      // vaguer than this gets a "rough" warning
  // Phones report a radius that's right only about 2 times in 3, and on campus
  // it has left out people standing in a hall. Show a wider one, plus a few
  // meters for the map matching itself.
  const ACCURACY_MARGIN = 2;
  const MAP_ERROR_M = 5;
  const FIX_STALE_MS = 20000;
  const BAD_READING_GRACE_MS = 4000; // keep the dot this long through unusable readings
  const WALK_SPREAD_M = 3;          // higher = the dot reacts faster but jitters more
  const GLIDE_MS = 250;
  const ANCHOR_RX = 0.02;           // small circle for a known spot, as a fraction of map width (about 7 m)
  const ANCHOR_SETTLE_MS = 6000;
  const ANCHOR_MAX_MS = 5 * 60 * 1000;
  const DRIFT_FADE_MS = 30000;
  const SIGN_FRESH_MS = 3 * 60 * 1000;
  const SIGN_MAX_GAP_M = 60;
  const LOCATE_ZOOM = 2.5;

  let locateWatchId = null;
  let fix = null;                   // blended GPS estimate: { e, n, variance, accuracy, time }, in meters
  let anchor = null;                // known spot the dot is holding on to (see setAnchor)
  let drift = null;                 // fading correction after leaving a known spot
  let dotTarget = null, dot = null; // { fx, fy, rx }: where the dot should be, and where it's drawn now
  let glideFrame = 0, glideTime = 0;
  let problem = null;               // why there's no fix: 'vague', 'away', 'none' or null
  let loseTimer = null;
  let correcting = false;           // waiting for a tap on the map to say "I'm actually here"
  let signPending = false;          // page was opened from a sign's code that hasn't been used yet
  // While following, the map stays centered on the dot as it moves, including
  // while zooming. Dragging the map or picking a room ends that; tapping the
  // button resumes it.
  let followingDot = false;
  let zoomToDot = false;            // zoom in too, the next time the map centers on the dot

  // GEO_POINTS as meters east/north of the first point.
  const geoOrigin = { lat: GEO_POINTS[0][0], lon: GEO_POINTS[0][1] };
  const metersPerLonDegree = METERS_PER_DEGREE * Math.cos(geoOrigin.lat * Math.PI / 180);
  const toMeters = (lat, lon) => ({
    e: (lon - geoOrigin.lon) * metersPerLonDegree,
    n: (lat - geoOrigin.lat) * METERS_PER_DEGREE
  });
  const geoPoints = GEO_POINTS.map(([lat, lon, fx, fy]) => ({ ...toMeters(lat, lon), fx, fy }));

  // Meters -> map fractions. The artwork isn't to scale, so one stretch and
  // rotation can't fit all of it. Instead this fits one (least squares) for
  // each position asked about, with nearby matching points counting the most.
  function projectToMap(e, n) {
    let w = 0, me = 0, mn = 0, mx = 0, my = 0;
    const pts = geoPoints.map((p) => {
      const k = 1 / ((p.e - e) ** 2 + (p.n - n) ** 2 + GEO_BLEND_M ** 2);
      w += k; me += k * p.e; mn += k * p.n; mx += k * p.fx; my += k * p.fy;
      return { k, p };
    });
    me /= w; mn /= w; mx /= w; my /= w;
    let ee = 0, en = 0, nn = 0, xe = 0, xn = 0, ye = 0, yn = 0;
    pts.forEach(({ k, p }) => {
      const de = p.e - me, dn = p.n - mn, dx = p.fx - mx, dy = p.fy - my;
      ee += k * de * de; en += k * de * dn; nn += k * dn * dn;
      xe += k * dx * de; xn += k * dx * dn; ye += k * dy * de; yn += k * dy * dn;
    });
    const det = ee * nn - en * en, de = e - me, dn = n - mn;
    return {
      fx: mx + ((xe * nn - xn * en) * de + (xn * ee - xe * en) * dn) / det,
      fy: my + ((ye * nn - yn * en) * de + (yn * ee - ye * en) * dn) / det
    };
  }

  // Returns the spot on the map plus the accuracy circle's radius as a fraction
  // of the map's width, or null when the position isn't on campus. Takes meters
  // from toMeters().
  function locateOnMap(e, n, radius) {
    const nearest = Math.min(...geoPoints.map((p) => Math.hypot(p.e - e, p.n - n)));
    const { fx, fy } = projectToMap(e, n);
    if (nearest > CAMPUS_MARGIN_M || fx < 0 || fx > 1 || fy < 0 || fy > 1) return null;
    // The map's scale varies, so measure it over the circle itself.
    const reach = [[radius, 0], [-radius, 0], [0, radius], [0, -radius]].map(([de, dn]) => {
      const q = projectToMap(e + de, n + dn);
      return Math.hypot(q.fx - fx, (q.fy - fy) * mapAspect());
    });
    return { fx, fy, rx: reach.reduce((a, b) => a + b, 0) / reach.length };
  }

  const mapAspect = () => img.naturalHeight / img.naturalWidth || 3300 / 2550;
  const shownRadius = () => fix.accuracy * ACCURACY_MARGIN + MAP_ERROR_M;

  // Each reading pulls the estimate toward it by an amount that depends on how
  // precise it is and how long ago the last one was (a simple Kalman filter).
  // A vague reading nudges the dot; a precise one, or one after a gap, moves it
  // most of the way.
  function blendReading(e, n, accuracy, now) {
    const noise = Math.max(accuracy, 3) ** 2;
    if (!fix) { fix = { e, n, variance: noise, accuracy, time: now }; return; }
    const seconds = (now - fix.time) / 1000;
    const variance = fix.variance + seconds * WALK_SPREAD_M ** 2;
    const pull = variance / (variance + noise);
    fix = {
      e: fix.e + pull * (e - fix.e),
      n: fix.n + pull * (n - fix.n),
      variance: (1 - pull) * variance,
      // The circle follows what the phone reports. GPS errors persist from one
      // reading to the next, so averaging them doesn't earn a smaller circle.
      accuracy: fix.accuracy + (accuracy - fix.accuracy) * (1 - Math.exp(-seconds / 3)),
      time: now
    };
  }

  // --- Known spots ---
  // A scanned sign, or the student tapping where they really are, beats GPS. The
  // dot stays on that spot until GPS has moved far enough to mean walking, then
  // carries on from there. "drift" is the gap between the known spot and GPS at
  // that moment; it fades out so the dot eases back to plain GPS, not jumps.
  function setAnchor(fx, fy, source) {
    anchor = { fx, fy, source, setAt: Date.now(), ref: fix && { e: fix.e, n: fix.n }, settledAt: Date.now() + ANCHOR_SETTLE_MS };
    drift = null;
  }

  function checkAnchor(now) {
    // GPS often shifts for the first few seconds without anyone moving, so keep
    // updating the starting point until it settles.
    if (!anchor.ref || now < anchor.settledAt) {
      if (!anchor.ref) { anchor.settledAt = now + ANCHOR_SETTLE_MS; }
      anchor.ref = { e: fix.e, n: fix.n };
      return;
    }
    const walked = Math.hypot(fix.e - anchor.ref.e, fix.n - anchor.ref.n);
    if (walked < clamp(fix.accuracy * 0.75, 10, 25) && now - anchor.setAt < ANCHOR_MAX_MS) return;
    const from = projectToMap(anchor.ref.e, anchor.ref.n);
    drift = { dx: anchor.fx - from.fx, dy: anchor.fy - from.fy, time: now };
    anchor = null;
  }

  // The sign's link may be from earlier, so only trust it soon after the page
  // opened, and only if GPS roughly agrees.
  function useScannedSign() {
    const pin = signPending && pinFromLink();
    signPending = false;
    const spot = pin && locateOnMap(fix.e, fix.n, shownRadius());
    if (!spot) return;
    const apart = Math.hypot(pin.fx - spot.fx, (pin.fy - spot.fy) * mapAspect()) * shownRadius() / spot.rx;
    if (apart <= Math.max(SIGN_MAX_GAP_M, shownRadius())) { setAnchor(pin.fx, pin.fy, 'sign'); }
  }

  function whereToShow() {
    if (anchor) return { fx: anchor.fx, fy: anchor.fy, rx: ANCHOR_RX };
    const spot = fix && locateOnMap(fix.e, fix.n, shownRadius());
    if (spot && drift) {
      const left = Math.exp(-(Date.now() - drift.time) / DRIFT_FADE_MS);
      spot.fx = clamp(spot.fx + drift.dx * left, 0, 1);
      spot.fy = clamp(spot.fy + drift.dy * left, 0, 1);
      if (left < 0.02) { drift = null; }
    }
    return spot;
  }

  // --- Drawing the dot ---
  // Readings arrive about once a second, so the dot glides to each new one.
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function moveDot() {
    dotTarget = whereToShow();
    if (!dotTarget || !dot || !mapReady || reducedMotion.matches) {
      dot = dotTarget && { ...dotTarget };
      drawDot();
    } else if (!glideFrame) {
      glideTime = performance.now();
      glideFrame = requestAnimationFrame(glide);
    }
  }

  function glide(now) {
    glideFrame = 0;
    if (!dot || !dotTarget) return;
    const k = 1 - Math.exp(-Math.max(now - glideTime, 0) / GLIDE_MS);
    glideTime = now;
    const px = img.naturalWidth * scale;
    ['fx', 'fy', 'rx'].forEach((key) => { dot[key] += (dotTarget[key] - dot[key]) * k; });
    const left = Math.max(...['fx', 'fy', 'rx'].map((key) => Math.abs(dotTarget[key] - dot[key]))) * px;
    if (left < 0.3) { dot = { ...dotTarget }; } else { glideFrame = requestAnimationFrame(glide); }
    drawDot();
  }

  function drawDot() {
    if (followingDot && dot) { centerOnDot(); } else { updateLocationDot(); }
  }

  function updateLocationDot() {
    const show = !!dot && mapReady;
    locationDot.classList.toggle('hidden', !show);
    locationAccuracy.classList.toggle('hidden', !show);
    if (!show) return;
    const x = (panX + dot.fx * img.naturalWidth * scale) + 'px';
    const y = (panY + dot.fy * img.naturalHeight * scale) + 'px';
    locationDot.style.left = x;
    locationDot.style.top = y;
    locationAccuracy.style.left = x;
    locationAccuracy.style.top = y;
    locationAccuracy.style.width = locationAccuracy.style.height = (2 * dot.rx * img.naturalWidth * scale) + 'px';
  }

  // --- Following ---
  function centerOnDot() {
    if (!mapReady) return; // loadFloor() does it once the image is in
    updateScaleLimits();
    if (zoomToDot) { scale = clamp(Math.max(scale, minScale * LOCATE_ZOOM), minScale, maxScale); }
    zoomToDot = false;
    panX = stage.clientWidth / 2 - dot.fx * img.naturalWidth * scale;
    panY = stage.clientHeight / 2 - dot.fy * img.naturalHeight * scale;
    applyTransform();
  }

  function setFollowing(on) {
    if (followingDot === on) return;
    followingDot = on;
    renderLocateButton();
  }

  function followDot() {
    setFollowing(true);
    zoomToDot = true;
    if (dot) { centerOnDot(); }
  }

  function stopFollowing() { setFollowing(false); }

  function renderLocateButton() {
    const on = locateWatchId !== null;
    locateBtn.classList.toggle('on', on);
    locateBtn.classList.toggle('following', on && followingDot);
    locateBtn.setAttribute('aria-pressed', on && followingDot);
    locateBtn.setAttribute('aria-label', on ? 'Follow my location' : 'Show my location');
  }

  // --- Status message ---
  function setLocateStatus(text, canCorrect) {
    // Only on a real change, so screen readers don't repeat it on every fix.
    if (locateStatusText.textContent !== text) { locateStatusText.textContent = text; }
    locateStatus.classList.toggle('hidden', !text);
    locateFix.classList.toggle('hidden', !canCorrect);
    locateFix.textContent = correcting ? 'Cancel' : "I'm actually here";
  }

  function showLocateStatus() {
    if (locateWatchId === null) return;
    if (correcting) {
      setLocateStatus('Tap the map where you really are. Choose your floor first.', true);
    } else if (anchor) {
      setLocateStatus(anchor.source === 'sign'
        ? 'Starting from the sign you scanned. The dot moves as you walk away.'
        : 'Set to the spot you tapped. The dot moves as you walk away.', true);
    } else if (fix) {
      const feet = Math.max(10, Math.round(shownRadius() * 3.281 / 10) * 10);
      setLocateStatus(fix.accuracy > ROUGH_ACCURACY_M
        ? `Rough location, could be ${feet} ft off. Choose your floor above.`
        : `Could be ${feet} ft off, or more indoors. Choose your floor above.`, true);
    } else if (problem === 'away') {
      setLocateStatus("You don't seem to be on campus, so your location isn't on this map.", false);
    } else if (problem === 'vague') {
      setLocateStatus('Your phone only has a vague location. Try near a window or outside, and check that precise location is on.', true);
    } else if (problem === 'none') {
      setLocateStatus("Can't find your location yet. Still trying. It works best near a window or outside.", true);
    } else {
      setLocateStatus('Finding your location…', false);
    }
  }

  // --- "I'm actually here" ---
  function setCorrecting(on) {
    correcting = on;
    if (on) { stopFollowing(); }
    showLocateStatus();
  }

  function correctLocation(fx, fy) {
    setAnchor(fx, fy, 'tap');
    hideRoomCard();
    signPending = false;
    setCorrecting(false);
    setFollowing(true);
    moveDot();
  }

  locateFix.addEventListener('click', () => setCorrecting(!correcting));

  // --- Readings from the phone ---
  function loseFix(reason) {
    clearTimeout(loseTimer);
    loseTimer = null;
    problem = reason;
    fix = null;
    drift = null;
    if (reason === 'away') { anchor = null; signPending = false; correcting = false; }
    moveDot();
    showLocateStatus();
  }

  function onLocationFix({ coords }) {
    if (locateWatchId === null) return; // a late fix after stopping
    const { e, n } = toMeters(coords.latitude, coords.longitude);
    const accuracy = coords.accuracy, now = Date.now();
    const reason = accuracy > MAX_ACCURACY_M ? 'vague' : (locateOnMap(e, n, accuracy) ? null : 'away');
    if (reason) {
      // One bad reading shouldn't wipe out a good dot, but don't hold on for long.
      if (!fix) { loseFix(reason); }
      else if (!loseTimer) { loseTimer = setTimeout(() => loseFix(reason), BAD_READING_GRACE_MS); }
      return;
    }
    clearTimeout(loseTimer);
    loseTimer = null;
    problem = null;
    blendReading(e, n, accuracy, now);
    if (signPending) { useScannedSign(); }
    if (anchor) { checkAnchor(now); }
    moveDot();
    showLocateStatus();
  }

  function onLocationError(err) {
    if (locateWatchId === null) return;
    if (err.code === err.PERMISSION_DENIED) {
      stopLocating();
      setLocateStatus("Location is turned off for this site. Allow it in your browser's settings, then try again.", false);
      return;
    }
    // The watch keeps trying by itself; just don't leave an old dot up.
    if (fix && Date.now() - fix.time < FIX_STALE_MS) return;
    loseFix('none');
  }

  function startLocating() {
    hint.classList.add('hidden');
    signPending = !!pinFromLink() && performance.now() < SIGN_FRESH_MS;
    locateWatchId = navigator.geolocation.watchPosition(onLocationFix, onLocationError,
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    followDot();
    renderLocateButton();
    showLocateStatus();
    updateYouAreHereMarker();
  }

  function stopLocating() {
    if (locateWatchId !== null) { navigator.geolocation.clearWatch(locateWatchId); }
    locateWatchId = null;
    clearTimeout(loseTimer);
    loseTimer = null;
    fix = anchor = drift = problem = null;
    correcting = signPending = zoomToDot = false;
    stopFollowing();
    moveDot();
    setLocateStatus('', false);
    renderLocateButton();
    updateYouAreHereMarker();
  }

  // First tap starts; later taps bring the map back to the dot and follow it.
  // The status message's X stops it.
  locateBtn.addEventListener('click', () => {
    if (locateWatchId === null) { startLocating(); return; }
    if (correcting) { setCorrecting(false); }
    followDot();
  });
  document.getElementById('locate-stop').addEventListener('click', stopLocating);

  // Browsers only give out locations on secure (https) pages.
  if (navigator.geolocation && window.isSecureContext) { locateBtn.classList.remove('hidden'); }

  // --- Tap a number on the map -> jump to and highlight it in the legend ---
  // The numbers are baked into the map image (not real DOM hotspots), so we
  // find the closest legend entry to the tap point using the same fracX/fracY
  // coordinates the legend-click-to-locate feature already relies on, and
  // only accept it if the tap landed within a reasonable screen distance of
  // that marker (so missing the map entirely, or tapping empty space between
  // buildings, doesn't highlight something arbitrary).
  const MAP_TAP_TOLERANCE_PX = 36;

  function findNearestLegendItem(fracX, fracY) {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    let best = null;
    FLOORS[currentFloor].sections.forEach((section, si) => {
      section.items.forEach((item, ii) => {
        const [, , ix, iy, box] = item;
        const onLabel = box && fracX >= box[0] && fracX <= box[2] && fracY >= box[1] && fracY <= box[3];
        const dist = onLabel ? 0 : Math.hypot((ix - fracX) * iw, (iy - fracY) * ih) * scale;
        if (!best || dist < best.dist) { best = { section, item, si, ii, dist }; }
      });
    });
    return best;
  }

  function highlightLegendItem(sectionIndex, itemIndex) {
    clearSearch(); // the legend is hidden while search results are showing
    const el = legendScroll.querySelector(`[data-section="${sectionIndex}"][data-item="${itemIndex}"]`);
    const wasCollapsed = sidebar.classList.contains('collapsed');
    if (wasCollapsed) { setSidebarCollapsed(false); }
    setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.remove('legend-item-flash');
      void el.offsetWidth; // restart the animation if it's already mid-flash
      el.classList.add('legend-item-flash');
      setTimeout(() => el.classList.remove('legend-item-flash'), 3800);
    }, wasCollapsed ? 300 : 0);
  }

  let mouseDownPos = null;
  let ignoreClicksUntil = 0;   // set by a double-tap so its second tap doesn't also pick a room

  stage.addEventListener('click', (e) => {
    if (isMapChrome(e.target) || !mapReady || Date.now() < ignoreClicksUntil) return;
    const rect = stage.getBoundingClientRect();
    const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return;
    const fracX = (cx - panX) / scale / iw;
    const fracY = (cy - panY) / scale / ih;

    if (placingMode) {
      if (fracX < 0 || fracX > 1 || fracY < 0 || fracY > 1) return; // missed the map; keep waiting
      saveYouAreHere(currentFloor, fracX, fracY);
      setPlacingMode(false);
      return;
    }

    // Ignore clicks that were actually the tail end of a mouse drag --
    // native 'click' still fires after a drag unless the pointer moved to a
    // different element, so we track the movement ourselves. Cleared after
    // every check so a stale mouse position can't leak into a later touch
    // tap's click event on hybrid touch+mouse devices.
    if (mouseDownPos) {
      const moved = Math.hypot(e.clientX - mouseDownPos.x, e.clientY - mouseDownPos.y);
      mouseDownPos = null;
      if (moved > 6) return;
    }
    if (fracX < 0 || fracX > 1 || fracY < 0 || fracY > 1) return;

    if (correcting) { correctLocation(fracX, fracY); return; }

    const match = findNearestLegendItem(fracX, fracY);
    if (match && match.dist <= MAP_TAP_TOLERANCE_PX) {
      pingAt(match.item[2], match.item[3]);
      if (isMobileLayout()) { showRoomCardForItem(currentFloor, match.section, match.item); }
      else { highlightLegendItem(match.si, match.ii); }
    }
  });

  loadYouAreHere();
  renderSidebarFooter();

  // --- Mouse drag ---
  let dragging = false, lastX = 0, lastY = 0;
  stage.addEventListener('mousedown', (e) => {
    if (isMapChrome(e.target)) return;
    mouseDownPos = { x: e.clientX, y: e.clientY };
    if (placingMode) return;
    dragging = true; lastX = e.clientX; lastY = e.clientY;
  });
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    stopFollowing();
    panX += e.clientX - lastX; panY += e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    applyTransform();
  });
  window.addEventListener('mouseup', () => dragging = false);

  // --- Wheel zoom ---
  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = stage.getBoundingClientRect();
    const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
    const delta = -e.deltaY * 0.0015;
    setZoom(scale * (1 + delta), cx, cy);
  }, { passive: false });

  // --- Touch: pan + pinch ---
  let touchState = null;
  let tapStart = null;   // { x, y, time } while a touch could still turn out to be a tap
  let lastTap = null;    // previous completed tap, for double-tap detection
  const TAP_MAX_MOVE_PX = 10;
  const TAP_MAX_MS = 300;
  const FOLLOW_SLIP_PX = 24;
  const DOUBLE_TAP_MS = 300;
  const DOUBLE_TAP_MAX_DIST_PX = 40;

  function dist(t0, t1) { return Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY); }
  function mid(t0, t1) {
    const rect = stage.getBoundingClientRect();
    return { x: (t0.clientX + t1.clientX) / 2 - rect.left, y: (t0.clientY + t1.clientY) / 2 - rect.top };
  }

  // Called whenever a finger goes down or lifts, so a pinch hands over to a
  // one-finger pan (and back) without the map jumping or going dead.
  function beginTouchGesture(touches) {
    if (touches.length === 1) {
      touchState = { mode: 'pan', x: touches[0].clientX, y: touches[0].clientY };
    } else if (touches.length === 2) {
      touchState = {
        mode: 'pinch',
        startDist: Math.max(dist(touches[0], touches[1]), 1),
        startScale: scale,
        mid: mid(touches[0], touches[1])
      };
    } else {
      touchState = null;
    }
  }

  stage.addEventListener('touchstart', (e) => {
    if (placingMode || isMapChrome(e.target)) return;
    const t = e.touches[0];
    tapStart = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, time: Date.now() } : null;
    beginTouchGesture(e.touches);
  }, { passive: true });

  stage.addEventListener('touchmove', (e) => {
    if (!touchState) return;
    e.preventDefault();
    if (tapStart && Math.hypot(e.touches[0].clientX - tapStart.x, e.touches[0].clientY - tapStart.y) > TAP_MAX_MOVE_PX) {
      tapStart = null;
    }
    if (touchState.mode === 'pan' && e.touches.length === 1) {
      // While following, ignore small slips so a pinch (or lifting one finger
      // after it) doesn't end it; only a real drag does.
      if (followingDot) {
        if (Math.hypot(e.touches[0].clientX - touchState.x, e.touches[0].clientY - touchState.y) <= FOLLOW_SLIP_PX) return;
        stopFollowing();
      }
      const dx = e.touches[0].clientX - touchState.x;
      const dy = e.touches[0].clientY - touchState.y;
      panX += dx; panY += dy;
      touchState.x = e.touches[0].clientX; touchState.y = e.touches[0].clientY;
      applyTransform();
    } else if (touchState.mode === 'pinch' && e.touches.length === 2) {
      // Follow the fingers' midpoint as well as their spread, so you can pan
      // and zoom in one gesture.
      const m = mid(e.touches[0], e.touches[1]);
      panX += m.x - touchState.mid.x; panY += m.y - touchState.mid.y;
      touchState.mid = m;
      setZoom(touchState.startScale * (dist(e.touches[0], e.touches[1]) / touchState.startDist), m.x, m.y);
    }
  }, { passive: false });

  stage.addEventListener('touchend', (e) => {
    if (!touchState) return;
    beginTouchGesture(e.touches);
    const now = Date.now();
    const tap = tapStart && now - tapStart.time <= TAP_MAX_MS ? { x: tapStart.x, y: tapStart.y, time: now } : null;
    tapStart = null;
    // Only two real taps in the same spot count as a double-tap -- not two
    // quick swipes, and not fast taps on the zoom buttons.
    if (tap && lastTap && now - lastTap.time <= DOUBLE_TAP_MS &&
        Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) <= DOUBLE_TAP_MAX_DIST_PX) {
      lastTap = null;
      ignoreClicksUntil = now + 400;
      hideRoomCard();
      clearPing();
      stopFollowing();
      fitToStage();
    } else {
      lastTap = tap;
    }
  }, { passive: true });

  stage.addEventListener('touchcancel', () => { touchState = null; tapStart = null; lastTap = null; }, { passive: true });

  // --- Zoom buttons ---
  document.getElementById('zoom-in').addEventListener('click', () => {
    setZoom(scale * 1.3, stage.clientWidth / 2, stage.clientHeight / 2);
  });
  document.getElementById('zoom-out').addEventListener('click', () => {
    setZoom(scale / 1.3, stage.clientWidth / 2, stage.clientHeight / 2);
  });
  document.getElementById('zoom-reset').addEventListener('click', () => { stopFollowing(); fitToStage(); });

  // --- Sidebar collapse ---
  const sidebar = document.getElementById('sidebar');
  const sidebarToggle = document.getElementById('sidebar-toggle');
  const sidebarBackdrop = document.getElementById('sidebar-backdrop');
  const sidebarToggleIcon = document.getElementById('sidebar-toggle-icon');

  function setSidebarCollapsed(collapsed) {
    sidebar.classList.toggle('collapsed', collapsed);
    document.body.classList.toggle('sidebar-collapsed', collapsed);
    sidebarBackdrop.classList.toggle('visible', !collapsed && isMobileLayout());
    sidebarToggle.setAttribute('aria-expanded', !collapsed);
    sidebarToggleIcon.textContent = !collapsed && isMobileLayout() ? '\u2715' : '\u2630';
    // On mobile the sidebar is an overlay (position:fixed) that doesn't
    // affect the stage's size at all, so re-fitting the map here would just
    // reset whatever zoom/pan the user was on every time they open or close
    // the legend. Only desktop's flex-based collapse actually resizes the
    // stage and needs a re-fit.
    if (!isMobileLayout()) { setTimeout(refitStage, 260); }
  }

  sidebarToggle.addEventListener('click', () => {
    setSidebarCollapsed(!sidebar.classList.contains('collapsed'));
  });
  sidebarBackdrop.addEventListener('click', () => setSidebarCollapsed(true));

  // On phones, start with the legend hidden so the map is what you see first.
  if (isMobileLayout()) { setSidebarCollapsed(true); }

  // Crossing between the phone and kiosk layouts (e.g. rotating a tablet)
  // returns to that layout's default: drawer closed, or sidebar open.
  let wasMobileLayout = isMobileLayout();
  window.addEventListener('resize', () => {
    if (isMobileLayout() === wasMobileLayout) return;
    wasMobileLayout = !wasMobileLayout;
    setSidebarCollapsed(wasMobileLayout);
    if (wasMobileLayout) { setAutocycle(false); } else { hideRoomCard(); stopLocating(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isMobileLayout()) { setSidebarCollapsed(true); }
  });

  // --- Auto-cycle (for passive displays) ---
  const autocycleBtn = document.getElementById('autocycle-toggle');
  const autocycleLabel = document.getElementById('autocycle-label');
  let autocycleOn = false;
  let autocycleInterval = null;
  const CYCLE_SECONDS = 15;

  function setAutocycle(on) {
    autocycleOn = on;
    autocycleBtn.classList.toggle('on', on);
    autocycleBtn.setAttribute('aria-pressed', on);
    autocycleLabel.textContent = on ? `Auto-cycling every ${CYCLE_SECONDS}s` : 'Auto-cycle floors';
    if (autocycleInterval) clearInterval(autocycleInterval);
    if (on) {
      autocycleInterval = setInterval(() => { loadFloor(currentFloor === 1 ? 2 : 1); }, CYCLE_SECONDS * 1000);
    }
  }
  autocycleBtn.addEventListener('click', () => setAutocycle(!autocycleOn));

  // --- QR code: scan to open this same page on your phone ---
  // Encodes the page's current URL plus this display's "You Are Here" pin, so this only works once the site is
  // hosted somewhere reachable from a phone (GitHub Pages, a campus web
  // server, etc.) -- a local file:// path or a dev-only localhost URL will
  // render a QR code, but scanning it won't do anything useful.
  function makeQr(errorCorrection) {
    const qr = qrcode(0, errorCorrection);
    qr.addData(linkWithPin(youAreHere));
    qr.make();
    return qr;
  }

  function renderQrCode() {
    const el = document.getElementById('qr-code-img');
    if (!el || typeof qrcode !== 'function') return;
    try {
      // 'M' error correction keeps the squares large enough to scan from a
      // few feet away now that the link is longer.
      const qr = makeQr('M');
      el.innerHTML = qr.createSvgTag({
        cellSize: 4,
        margin: 4,
        scalable: true,
        alt: 'QR code that opens this campus map on your phone'
      });
    } catch (e) {
      console.warn('QR code generation failed:', e);
    }
  }
  renderQrCode();

  // --- Download the QR code as a large image, for printed signs ---
  // A code for one of these addresses can't be opened from anyone's phone.
  function isLocalCopy() {
    return window.location.protocol === 'file:' ||
      ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  }

  // e.g. "campus-map-qr-1st-floor-near-cashier-c120.png", so a folder of codes
  // for different signs can be told apart.
  function qrFileName() {
    if (!youAreHere) return 'campus-map-qr.png';
    const { floor, fx, fy } = youAreHere;
    const distance = (item) => Math.hypot((item[2] - fx) * img.naturalWidth, (item[3] - fy) * img.naturalHeight);
    const nearest = FLOORS[floor].sections.flatMap((s) => s.items)
      .reduce((a, b) => (distance(b) < distance(a) ? b : a));
    return `campus-map-qr-${searchWords(`${FLOORS[floor].label} near ${nearest[1]}`).join('-')}.png`;
  }

  // sign.html reads the pin from the same link parameter the QR codes use.
  function openSign() {
    window.open(new URL('sign.html' + new URL(linkWithPin(youAreHere)).search, window.location.href), '_blank');
  }

  function downloadQrCode() {
    // 'Q' survives more scuffs and glare than the on-screen code needs to.
    const qr = makeQr('Q');
    const count = qr.getModuleCount();
    const QUIET_ZONE = 4; // blank border scanners need, in squares
    const cell = Math.ceil(1600 / (count + QUIET_ZONE * 2)); // whole pixels keep edges sharp
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = cell * (count + QUIET_ZONE * 2);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(row, col)) { ctx.fillRect((col + QUIET_ZONE) * cell, (row + QUIET_ZONE) * cell, cell, cell); }
      }
    }
    canvas.toBlob((blob) => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = qrFileName();
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    }, 'image/png');
  }

  // --- Idle reset: snap back to the default fit-to-screen view after a
  // period of no interaction, so a kiosk left zoomed/panned by one person
  // resets itself for the next. Doesn't touch which floor is showing (that's
  // a separate, more disruptive change) or the sidebar's open/closed state.
  // Skipped in the phone layout: that's one person's own device, and they may
  // well glance back at the room they zoomed to after a few minutes' walk.
  const IDLE_RESET_MS = 90 * 1000;
  let idleTimer = null;

  function scheduleIdleReset() {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (placingMode) { setPlacingMode(false); }
      if (!isMobileLayout()) {
        searchInput.blur();
        clearSearch();
        fitToStage();
      }
    }, IDLE_RESET_MS);
  }

  ['mousedown', 'mousemove', 'wheel', 'touchstart', 'touchmove', 'click', 'keydown', 'input'].forEach((evt) => {
    document.addEventListener(evt, scheduleIdleReset, { passive: true });
  });
  scheduleIdleReset();

  // Someone who just scanned a kiosk's code: start on that floor, zoomed in
  // enough to recognize what's around them.
  const LINK_PIN_ZOOM = 2.5;

  function showLinkPin(pin) {
    fitToStage();
    if (!isMobileLayout()) return;
    scale = clamp(minScale * LINK_PIN_ZOOM, minScale, maxScale);
    panX = stage.clientWidth / 2 - pin.fx * img.naturalWidth * scale;
    panY = stage.clientHeight / 2 - pin.fy * img.naturalHeight * scale;
    applyTransform();
  }

  // --- init ---
  const linkPin = pinFromLink();
  if (linkPin) { loadFloor(linkPin.floor, () => showLinkPin(linkPin)); }
  else { loadFloor(1); }
})();
