(function () {
  const viewport = document.getElementById('viewport');
  const stage = document.getElementById('stage');
  const img = document.getElementById('map-img');
  const hint = document.getElementById('hint');
  const legendScroll = document.getElementById('legend-scroll');
  const sidebarFooter = document.getElementById('sidebar-footer');
  const yahMarker = document.getElementById('you-are-here-marker');

  let currentFloor = 1;
  let scale = 1, minScale = 1, maxScale = 6;
  let panX = 0, panY = 0;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function fitToStage() {
    const sw = stage.clientWidth, sh = stage.clientHeight;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return;
    minScale = Math.min(sw / iw, sh / ih);
    scale = minScale;
    panX = (sw - iw * scale) / 2;
    panY = (sh - ih * scale) / 2;
    applyTransform();
  }

  function applyTransform() {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const w = iw * scale, h = ih * scale;
    const sw = stage.clientWidth, sh = stage.clientHeight;
    // Overscroll by half the stage size so a point near the image's edge can
    // still be scrolled all the way to screen center (e.g. legend click-to-locate)
    // instead of getting stuck against the image boundary.
    const overscrollX = sw / 2, overscrollY = sh / 2;
    if (w <= sw) { panX = (sw - w) / 2; } else { panX = clamp(panX, sw - w - overscrollX, overscrollX); }
    if (h <= sh) { panY = (sh - h) / 2; } else { panY = clamp(panY, sh - h - overscrollY, overscrollY); }
    viewport.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
    updateYouAreHereMarker();
  }

  function setZoom(newScale, cx, cy) {
    newScale = clamp(newScale, minScale, maxScale);
    const ratio = newScale / scale;
    panX = cx - (cx - panX) * ratio;
    panY = cy - (cy - panY) * ratio;
    scale = newScale;
    applyTransform();
  }

  // --- Legend rendering ---
  function renderLegend(floor) {
    const data = FLOORS[floor];
    let html = '<div class="legend-icons">';
    data.icons.forEach(([glyph, label]) => {
      html += `<div class="legend-icon-row"><span class="legend-icon-glyph">${glyph}</span><span>${label}</span></div>`;
    });
    html += '</div>';

    data.sections.forEach(section => {
      const xs = section.items.map((i) => i[2]);
      const ys = section.items.map((i) => i[3]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const sx = Math.max(Math.max(...xs) - Math.min(...xs), 0.02);
      const sy = Math.max(Math.max(...ys) - Math.min(...ys), 0.02);
      html += `<div class="legend-section">
        <div class="legend-section-title" style="background:${section.color}" data-floor="${floor}" data-cx="${cx}" data-cy="${cy}" data-sx="${sx}" data-sy="${sy}">${section.title}</div>
        <div class="legend-section-items">`;
      if (section.rooms) {
        html += `<div class="legend-rooms">${section.rooms}</div>`;
      }
      section.items.forEach(([num, label, fx, fy]) => {
        html += `<div class="legend-item" data-floor="${floor}" data-x="${fx}" data-y="${fy}"><span class="num" style="background:${section.color}">${num}</span><span class="label">${label}</span></div>`;
      });
      html += `</div></div>`;
    });

    legendScroll.innerHTML = html;
  }

  // --- Floor switching, preserving zoom/pan ---
  let hasLoadedOnce = false;

  function captureViewState() {
    const sw = stage.clientWidth, sh = stage.clientHeight;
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
    minScale = Math.min(sw / iw, sh / ih);
    scale = clamp(state.scaleRatio * minScale, minScale, maxScale);
    panX = sw / 2 - state.fracX * iw * scale;
    panY = sh / 2 - state.fracY * ih * scale;
    applyTransform();
  }

  function loadFloor(n, afterLoad) {
    const prevState = (hasLoadedOnce && !afterLoad) ? captureViewState() : null;
    currentFloor = n;
    img.src = FLOORS[n].image;
    document.getElementById('btn-floor1').classList.toggle('active', n === 1);
    document.getElementById('btn-floor2').classList.toggle('active', n === 2);
    renderLegend(n);
    img.onload = () => {
      hasLoadedOnce = true;
      if (afterLoad) { afterLoad(); }
      else if (prevState) { restoreViewState(prevState); }
      else { fitToStage(); }
    };
  }

  document.getElementById('btn-floor1').addEventListener('click', () => loadFloor(1));
  document.getElementById('btn-floor2').addEventListener('click', () => loadFloor(2));
  window.addEventListener('resize', fitToStage);

  // --- Legend item click: pan/zoom map to that marker ---
  function pingAt(x, y) {
    const el = document.createElement('div');
    el.className = 'map-ping';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    stage.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  // Switches floor first (if needed) then runs `doFocus` once the new
  // image has loaded; runs immediately if already on the right floor.
  function runOnFloor(floor, doFocus) {
    if (floor !== currentFloor) {
      loadFloor(floor, doFocus);
    } else {
      doFocus();
    }
  }

  function focusPoint(floor, fracX, fracY) {
    runOnFloor(floor, () => {
      const sw = stage.clientWidth, sh = stage.clientHeight;
      const iw = img.naturalWidth, ih = img.naturalHeight;
      minScale = Math.min(sw / iw, sh / ih);
      scale = clamp(minScale * 3.2, minScale, maxScale);
      panX = sw / 2 - fracX * iw * scale;
      panY = sh / 2 - fracY * ih * scale;
      applyTransform();
      pingAt(sw / 2, sh / 2);
    });
  }

  // Zooms to fit a whole hall (its rooms' bounding box) rather than a single
  // room -- used by clicking a legend section title.
  function focusRegion(floor, centerX, centerY, spanX, spanY) {
    runOnFloor(floor, () => {
      const sw = stage.clientWidth, sh = stage.clientHeight;
      const iw = img.naturalWidth, ih = img.naturalHeight;
      minScale = Math.min(sw / iw, sh / ih);
      const REGION_PADDING = 1.6; // breathing room around the hall's bounding box
      const fitScaleX = sw / (spanX * iw * REGION_PADDING);
      const fitScaleY = sh / (spanY * ih * REGION_PADDING);
      scale = clamp(Math.min(fitScaleX, fitScaleY), minScale, maxScale);
      panX = sw / 2 - centerX * iw * scale;
      panY = sh / 2 - centerY * ih * scale;
      applyTransform();
      pingAt(sw / 2, sh / 2);
    });
  }

  legendScroll.addEventListener('click', (e) => {
    const sectionTitle = e.target.closest('.legend-section-title');
    if (sectionTitle) {
      focusRegion(
        parseInt(sectionTitle.dataset.floor, 10),
        parseFloat(sectionTitle.dataset.cx),
        parseFloat(sectionTitle.dataset.cy),
        parseFloat(sectionTitle.dataset.sx),
        parseFloat(sectionTitle.dataset.sy)
      );
      return;
    }
    const item = e.target.closest('.legend-item');
    if (!item) return;
    focusPoint(parseInt(item.dataset.floor, 10), parseFloat(item.dataset.x), parseFloat(item.dataset.y));
  });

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

  function loadYouAreHere() {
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
    updateYouAreHereMarker();
    renderSidebarFooter();
  }

  function clearYouAreHere() {
    youAreHere = null;
    try { localStorage.removeItem(YAH_KEY); } catch (e) {}
    updateYouAreHereMarker();
    renderSidebarFooter();
  }

  function updateYouAreHereMarker() {
    if (!youAreHere || youAreHere.floor !== currentFloor) {
      yahMarker.classList.add('hidden');
      return;
    }
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return;
    // Positioned in screen space (not inside the scaled #viewport) so the
    // marker's own size never goes through a CSS scale transform -- that's
    // what was making the label blurry when zoomed in. Only its position
    // needs recomputing as the map pans/zooms.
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
    document.getElementById('yah-toggle-btn').addEventListener('click', () => setPlacingMode(!placingMode));
    const clearBtn = document.getElementById('yah-clear-btn');
    if (clearBtn) clearBtn.addEventListener('click', clearYouAreHere);
  }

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
    let best = null, bestDist = Infinity;
    legendScroll.querySelectorAll('.legend-item').forEach((el) => {
      const ix = parseFloat(el.dataset.x), iy = parseFloat(el.dataset.y);
      const dx = (ix - fracX) * iw, dy = (iy - fracY) * ih;
      const screenDist = Math.hypot(dx, dy) * scale;
      if (screenDist < bestDist) { bestDist = screenDist; best = el; }
    });
    return best ? { el: best, dist: bestDist } : null;
  }

  function highlightLegendItem(el) {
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

  stage.addEventListener('click', (e) => {
    const rect = stage.getBoundingClientRect();
    const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return;
    const fracX = (cx - panX) / scale / iw;
    const fracY = (cy - panY) / scale / ih;

    if (placingMode) {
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

    const match = findNearestLegendItem(fracX, fracY);
    if (match && match.dist <= MAP_TAP_TOLERANCE_PX) {
      pingAt(cx, cy);
      highlightLegendItem(match.el);
    }
  });

  loadYouAreHere();
  renderSidebarFooter();

  // --- Mouse drag ---
  let dragging = false, lastX = 0, lastY = 0;
  stage.addEventListener('mousedown', (e) => {
    mouseDownPos = { x: e.clientX, y: e.clientY };
    if (placingMode) return;
    dragging = true; lastX = e.clientX; lastY = e.clientY;
  });
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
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
  function dist(t0, t1) { return Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY); }
  function mid(t0, t1, rect) {
    return { x: (t0.clientX + t1.clientX) / 2 - rect.left, y: (t0.clientY + t1.clientY) / 2 - rect.top };
  }
  let lastTapTime = 0;

  stage.addEventListener('touchstart', (e) => {
    if (placingMode) return;
    const rect = stage.getBoundingClientRect();
    if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapTime < 300) { fitToStage(); }
      lastTapTime = now;
      touchState = { mode: 'pan', x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else if (e.touches.length === 2) {
      touchState = {
        mode: 'pinch',
        startDist: dist(e.touches[0], e.touches[1]),
        startScale: scale,
        mid: mid(e.touches[0], e.touches[1], rect)
      };
    }
  }, { passive: true });

  stage.addEventListener('touchmove', (e) => {
    if (!touchState) return;
    e.preventDefault();
    if (touchState.mode === 'pan' && e.touches.length === 1) {
      const dx = e.touches[0].clientX - touchState.x;
      const dy = e.touches[0].clientY - touchState.y;
      panX += dx; panY += dy;
      touchState.x = e.touches[0].clientX; touchState.y = e.touches[0].clientY;
      applyTransform();
    } else if (touchState.mode === 'pinch' && e.touches.length === 2) {
      const d = dist(e.touches[0], e.touches[1]);
      const newScale = touchState.startScale * (d / touchState.startDist);
      setZoom(newScale, touchState.mid.x, touchState.mid.y);
    }
  }, { passive: false });

  stage.addEventListener('touchend', () => { touchState = null; }, { passive: true });

  // --- Zoom buttons ---
  document.getElementById('zoom-in').addEventListener('click', () => {
    setZoom(scale * 1.3, stage.clientWidth / 2, stage.clientHeight / 2);
  });
  document.getElementById('zoom-out').addEventListener('click', () => {
    setZoom(scale / 1.3, stage.clientWidth / 2, stage.clientHeight / 2);
  });
  document.getElementById('zoom-reset').addEventListener('click', fitToStage);

  // --- Sidebar collapse ---
  const sidebar = document.getElementById('sidebar');
  const sidebarToggle = document.getElementById('sidebar-toggle');
  const sidebarBackdrop = document.getElementById('sidebar-backdrop');
  const isMobileLayout = () => window.matchMedia('(max-width: 860px), (max-height: 500px)').matches;

  function setSidebarCollapsed(collapsed) {
    sidebar.classList.toggle('collapsed', collapsed);
    document.body.classList.toggle('sidebar-collapsed', collapsed);
    sidebarBackdrop.classList.toggle('visible', !collapsed && isMobileLayout());
    // On mobile the sidebar is an overlay (position:fixed) that doesn't
    // affect the stage's size at all, so re-fitting the map here would just
    // reset whatever zoom/pan the user was on every time they open or close
    // the legend. Only desktop's flex-based collapse actually resizes the
    // stage and needs a re-fit.
    if (!isMobileLayout()) { setTimeout(fitToStage, 260); }
  }

  sidebarToggle.addEventListener('click', () => {
    setSidebarCollapsed(!sidebar.classList.contains('collapsed'));
  });
  sidebarBackdrop.addEventListener('click', () => setSidebarCollapsed(true));

  // On phones, start with the legend hidden so the map is what you see first.
  if (isMobileLayout()) { setSidebarCollapsed(true); }

  // --- Auto-cycle (for passive displays) ---
  const autocycleBtn = document.getElementById('autocycle-toggle');
  const autocycleLabel = document.getElementById('autocycle-label');
  let autocycleOn = false;
  let autocycleInterval = null;
  const CYCLE_SECONDS = 15;

  function setAutocycle(on) {
    autocycleOn = on;
    autocycleBtn.classList.toggle('on', on);
    autocycleLabel.textContent = on ? `Auto-cycling every ${CYCLE_SECONDS}s` : 'Auto-cycle floors';
    if (autocycleInterval) clearInterval(autocycleInterval);
    if (on) {
      autocycleInterval = setInterval(() => { loadFloor(currentFloor === 1 ? 2 : 1); }, CYCLE_SECONDS * 1000);
    }
  }
  autocycleBtn.addEventListener('click', () => setAutocycle(!autocycleOn));

  // --- QR code: scan to open this same page on your phone ---
  // Encodes the page's current URL, so this only works once the site is
  // hosted somewhere reachable from a phone (GitHub Pages, a campus web
  // server, etc.) -- a local file:// path or a dev-only localhost URL will
  // render a QR code, but scanning it won't do anything useful.
  function renderQrCode() {
    const el = document.getElementById('qr-code-img');
    if (!el || typeof qrcode !== 'function') return;
    try {
      const qr = qrcode(0, 'H');
      qr.addData(window.location.href);
      qr.make();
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

  // --- Idle reset: snap back to the default fit-to-screen view after a
  // period of no interaction, so a kiosk left zoomed/panned by one person
  // resets itself for the next. Doesn't touch which floor is showing (that's
  // a separate, more disruptive change) or the sidebar's open/closed state.
  const IDLE_RESET_MS = 90 * 1000;
  let idleTimer = null;

  function scheduleIdleReset() {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (placingMode) { setPlacingMode(false); }
      fitToStage();
    }, IDLE_RESET_MS);
  }

  ['mousedown', 'mousemove', 'wheel', 'touchstart', 'touchmove', 'click', 'keydown'].forEach((evt) => {
    document.addEventListener(evt, scheduleIdleReset, { passive: true });
  });
  scheduleIdleReset();

  // --- init ---
  loadFloor(1);
})();
