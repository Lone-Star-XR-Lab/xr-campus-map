// Fills in the printable sign (sign.html). The location comes from the same
// "?here=floor_fracX_fracY" link that the QR codes use (see pinFromLink() in
// app.js); without one it makes a general sign with no "You are here".
(function () {
  const MAP_SHOWN = 0.56; // share of the map's width that fits across the sign
  const sign = document.getElementById('sign');
  const map = document.getElementById('map');
  const img = document.getElementById('map-img');
  const pinEl = document.getElementById('pin');
  const placeInput = document.getElementById('place-input');
  const placeName = document.getElementById('place-name');
  const printBtn = document.querySelector('#toolbar button');

  const match = /^(\d+)_([\d.]+)_([\d.]+)$/.exec(new URLSearchParams(window.location.search).get('here') || '');
  let pin = match && { floor: Number(match[1]), fx: Number(match[2]), fy: Number(match[3]) };
  if (!pin || !Object.hasOwn(FLOORS, pin.floor) || !(pin.fx <= 1) || !(pin.fy <= 1)) { pin = null; }

  // The map page sits next to this one, wherever the site is hosted.
  const mapUrl = new URL('./', window.location.href);
  mapUrl.search = '';
  mapUrl.hash = '';
  document.getElementById('address').textContent = (mapUrl.host + mapUrl.pathname).replace(/\/$/, '');
  if (pin) { mapUrl.searchParams.set('here', `${pin.floor}_${pin.fx.toFixed(3)}_${pin.fy.toFixed(3)}`); }

  // 'Q' still scans with some scuffs or glare.
  const qr = qrcode(0, 'Q');
  qr.addData(mapUrl.href);
  qr.make();
  document.getElementById('code-img').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true, alt: 'QR code for the campus map' });

  // Start with the hall or place the nearest room belongs to; it can be edited.
  function suggestedPlace() {
    const distance = (item) => Math.hypot(item[2] - pin.fx, (item[3] - pin.fy) * 3300 / 2550);
    const nearest = FLOORS[pin.floor].sections
      .flatMap((section) => section.items.map((item) => ({ section, item })))
      .reduce((a, b) => (distance(b.item) < distance(a.item) ? b : a));
    const name = nearest.item[0] === '★' ? nearest.item[1] : nearest.section.title;
    return `${name}, ${FLOORS[pin.floor].label}`;
  }

  function showPlace() {
    placeName.textContent = placeInput.value.trim();
    document.title = `Campus map sign - ${placeInput.value.trim() || 'general'}`; // becomes the PDF's file name
  }

  // Center the map on the pin, but never past the edge of the artwork.
  function drawMap() {
    const w = map.clientWidth / MAP_SHOWN, h = w * img.naturalHeight / img.naturalWidth;
    const { fx, fy } = pin || { fx: 0.55, fy: 0.55 };
    const left = Math.min(0, Math.max(map.clientWidth - w, map.clientWidth / 2 - fx * w));
    const top = Math.min(0, Math.max(map.clientHeight - h, map.clientHeight / 2 - fy * h));
    img.style.width = w + 'px';
    img.style.left = left + 'px';
    img.style.top = top + 'px';
    pinEl.style.left = (left + fx * w) + 'px';
    pinEl.style.top = (top + fy * h) + 'px';
  }

  if (pin) {
    placeInput.value = suggestedPlace();
  } else {
    sign.classList.add('no-pin');
    placeInput.disabled = true;
    placeInput.value = '';
    placeInput.placeholder = 'General sign, no location';
  }
  showPlace();
  placeInput.addEventListener('input', () => { showPlace(); drawMap(); });
  img.onload = drawMap;
  img.src = FLOORS[pin ? pin.floor : 1].image;

  // A code made from a copy on this computer wouldn't open on anyone's phone.
  if (window.location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) {
    const note = document.getElementById('toolbar-note');
    note.textContent = "Preview only. Make signs from the live website, because this code would only work on this computer.";
    note.classList.add('warning');
    printBtn.disabled = true;
  }
  document.getElementById('toolbar').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!printBtn.disabled) { window.print(); }
  });
})();
