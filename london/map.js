// Keep the original 8 x 8 viewer and its editor in charge of the west district.
const $ = id => document.getElementById(id);
const atlas = 'https://srst-by722.github.io/london-geometry-atlas/';
const dialog = $('region'), grid = $('cityGrid'), viewport = $('scrollMap');
const cells = new Map();
let cols, rows, size, loading, selected, cursor, west, north;
const idFor = (x, y) => 'b_' + x + '_' + y;

function focusTile(cell) {
  if (!cell) return;
  if (cursor) cursor.button.tabIndex = -1;
  cursor = cell;
  cursor.button.tabIndex = 0;
  cursor.button.focus({preventScroll:true});
  cursor.button.scrollIntoView({block:'nearest', inline:'nearest'});
  $('mapStatus').textContent = cursor.button.getAttribute('aria-label');
}

grid.onkeydown = e => {
  const delta = {ArrowRight:[1,0], ArrowLeft:[-1,0], ArrowUp:[0,1], ArrowDown:[0,-1]}[e.key];
  const here = cells.get(e.target.dataset.id);
  if (!here || !delta) return;
  e.preventDefault();
  for (let n = 1; n <= Math.max(cols, rows); n++) {
    const cell = cells.get(idFor(here.x + n*delta[0], here.y + n*delta[1]));
    if (cell) return focusTile(cell);
  }
};

function resize(next = 0) {
  if (!cells.size || !viewport.clientWidth) return;
  const x = size ? (viewport.scrollLeft + viewport.clientWidth / 2) / size : cols / 2;
  const y = size ? (viewport.scrollTop + viewport.clientHeight / 2) / size : rows / 2;
  const fit = Math.min(viewport.clientWidth / cols, viewport.clientHeight / rows);
  size = Math.min(64, Math.max(fit, next));
  grid.style.width = cols * size + 'px';
  grid.style.height = rows * size + 'px';
  viewport.scrollTo(x * size - viewport.clientWidth / 2, y * size - viewport.clientHeight / 2);
}

function draw({cells: records, rivers, landmarks}) {
  const xs = records.map(c => c.x), ys = records.map(c => c.y);
  west = Math.min(...xs);
  north = Math.max(...ys) + 1;
  cols = Math.max(...xs) - west + 1;
  rows = north - Math.min(...ys);
  grid.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)';
  grid.style.gridTemplateRows = 'repeat(' + rows + ',1fr)';
  const nodes = document.createDocumentFragment();
  for (const c of records) {
    if (!Number.isInteger(c.x) || !Number.isInteger(c.y) || c.id !== idFor(c.x, c.y)) continue;
    const button = document.createElement('button');
    button.className = 'square';
    button.dataset.id = c.id;
    button.style.gridArea = (north - c.y) + ' / ' + (c.x - west + 1);
    const local = c.x >= 0 && c.x < 8 && c.y >= 0 && c.y < 8;
    button.style.setProperty('--tone', local ? '#185846' : c.groups ? '#88bd9e' : '#d1dad7');
    const label = c.id + ' · ' + (c.groups ? c.groups.toLocaleString('en-GB') + ' building groups' : 'Ground only');
    button.setAttribute('aria-label', label);
    button.tabIndex = -1;
    button.onfocus = button.onpointerenter = () => { $('mapStatus').textContent = label; };
    button.onclick = () => choose(c.id);
    cells.set(c.id, {button, local, x:c.x, y:c.y, groups:c.groups});
    nodes.append(button);
  }
  const ns = 'http://www.w3.org/2000/svg';
  const river = document.createElementNS(ns, 'svg');
  river.setAttribute('viewBox', [0,0,cols*1000,rows*1000].join(' '));
  river.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', rivers.map(poly => 'M' + poly.map(([e,n]) =>
    [e + (4-west)*1000, (north-4)*1000 - n].join(' ')).join('L') + 'Z').join(''));
  river.append(path);
  nodes.append(river);
  // Callouts point to the indexed pivot. Pointer events stay on the cells.
  const places = [
    ['royal_albert_hall', 'Kensington', 'west'],
    ['westminster_palace', 'Westminster', 'south'],
    ['st_pauls', 'St Paul’s', 'north'],
    ['tower_bridge', 'Tower Bridge', 'east'],
  ];
  for (const [id, name, side] of places) {
    const loc = landmarks.find(item => item.id === id);
    if (!loc) continue;
    const pin = document.createElement('span');
    pin.className = 'mapPin ' + side;
    pin.style.left = (loc.x/1000 + 4 - west) / cols * 100 + '%';
    pin.style.top = (north - 4 - loc.y/1000) / rows * 100 + '%';
    const label = document.createElement('span');
    label.textContent = name;
    pin.append(label);
    nodes.append(pin);
  }
  cursor = cells.get('b_8_3') || cells.values().next().value;
  cursor.button.tabIndex = 0;
  grid.replaceChildren(nodes);
  $('mapStatus').textContent = 'Select a square to explore in 3D';
}

function setRoute(value) {
  const url = new URL(location.href);
  url.hash = value;
  history.replaceState(history.state, '', url);
}

function choose(id) {
  const c = cells.get(id);
  if (!c) {
    $('mapStatus').textContent = 'Tile unavailable. Try b_8_3.';
    return;
  }
  if (!$('chooser').hidden) focusTile(c);
  selected?.classList.remove('selected');
  selected = c.button;
  selected.classList.add('selected');
  $('tileID').value = id;
  if (c.local) {
    closeMap();
    $('tiles').children[(7-c.y)*8+c.x].click();
    return;
  }
  setRoute(id);
  $('mapTitle').textContent = id;
  $('direct').href = atlas + '#' + id;
  $('chooser').hidden = true;
  $('direct').hidden = $('backMap').hidden = $('outerView').hidden = false;
  const frame = $('atlasFrame').firstElementChild || document.createElement('iframe');
  frame.title = 'London Geometry Atlas · ' + id;
  if (!frame.isConnected) {
    frame.referrerPolicy = 'no-referrer';
    frame.sandbox = 'allow-scripts allow-same-origin allow-popups';
  }
  frame.src = $('direct').href;
  if (!frame.isConnected) $('atlasFrame').append(frame);
  drawInset(c);
}

// The remote viewer owns its camera. Centre this grid on the requested tile.
function drawInset(center) {
  const panel = $('localGrid');
  const restoreFocus = panel.contains(document.activeElement);
  const nodes = document.createDocumentFragment();
  const radius = 3;
  const describe = cell => {
    $('localID').textContent = 'Tile ' + cell.x + ' · ' + cell.y;
    $('localCount').textContent = cell === center ? '1 km per cell' :
      cell.groups ? cell.groups.toLocaleString('en-GB') + ' groups' : 'Ground only';
  };
  for (let dy = radius; dy >= -radius; dy--) {
    for (let dx = -radius; dx <= radius; dx++) {
      const id = idFor(center.x + dx, center.y + dy);
      const cell = cells.get(id);
      if (!cell) continue;
      const tile = document.createElement('button');
      tile.dataset.tile = id;
      tile.style.gridArea = (radius + 1 - dy) + ' / ' + (radius + 1 + dx);
      tile.style.setProperty('--tone', cell.local ? '#5d9b80' : cell.groups ? '#c3d9cc' : '#e4e9e5');
      tile.title = cell.button.getAttribute('aria-label');
      tile.setAttribute('aria-label', tile.title);
      tile.tabIndex = cell === center ? 0 : -1;
      if (cell === center) tile.setAttribute('aria-current', 'location');
      tile.onpointerenter = tile.onfocus = () => describe(cell);
      tile.onclick = () => choose(id);
      nodes.append(tile);
    }
  }
  const water = grid.querySelector('svg').cloneNode(true);
  water.setAttribute('viewBox', [
    (center.x - west - radius) * 1000, (north - center.y - radius - 1) * 1000,
    7000, 7000
  ].join(' '));
  nodes.append(water);
  panel.replaceChildren(nodes);
  panel.onpointerleave = panel.onfocusout = () => describe(center);
  describe(center);
  if (restoreFocus) panel.querySelector('[aria-current]').focus({preventScroll:true});
}

$('localGrid').onkeydown = e => {
  const delta = {ArrowRight:[1,0], ArrowLeft:[-1,0], ArrowUp:[0,1], ArrowDown:[0,-1]}[e.key];
  const cell = cells.get(e.target.dataset.tile);
  if (!delta || !cell) return;
  e.preventDefault();
  const id = idFor(cell.x + delta[0], cell.y + delta[1]);
  $('localGrid').querySelector('[data-tile="' + id + '"]')?.focus();
};
$('expandMap').onclick = () => showMap();
$('foldMap').onclick = () => {
  const folded = $('localGrid').hidden = !$('localGrid').hidden;
  $('foldMap').setAttribute('aria-expanded', String(!folded));
  $('foldIcon').textContent = folded ? '+' : '−';
};

async function showMap(id) {
  if (!dialog.open) dialog.showModal();
  $('atlasFrame').replaceChildren();
  $('direct').hidden = $('backMap').hidden = $('outerView').hidden = true;
  $('chooser').hidden = false;
  $('mapTitle').textContent = 'Greater London';
  setRoute(id || 'map');
  if (!loading) {
    $('mapStatus').textContent = 'Loading coverage…';
    loading = fetch(atlas + 'status.json', {credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)})
      .then(r => { if (!r.ok) throw Error('Catalogue unavailable'); return r.json(); })
      .then(draw);
  }
  try { await loading; }
  catch {
    loading = null;
    $('mapStatus').textContent = 'Could not load coverage. Reopen the map to retry.';
    return;
  }
  if (!dialog.open || location.hash !== '#' + (id || 'map')) return;
  resize(size);
  if (id) choose(id);
  else if (selected) {
    focusTile(cells.get(selected.dataset.id));
    $('mapStatus').textContent = selected.getAttribute('aria-label');
  }
}

$('allLondon').onclick = () => showMap();
function closeMap() {
  $('atlasFrame').replaceChildren();
  setRoute('');
  dialog.close();
}
$('exitMap').onclick = closeMap;
dialog.oncancel = e => {
  e.preventDefault();
  closeMap();
};
$('backMap').onclick = () => showMap();
$('mapIn').onclick = () => resize(size * 1.7);
$('mapOut').onclick = () => resize(size / 1.7);
$('mapFit').onclick = () => resize();
$('goTile').onclick = () => choose($('tileID').value.trim().toLowerCase().replace(/^(?!b_)/, 'b_'));
$('tileID').onkeydown = e => { if (e.key === 'Enter') $('goTile').click(); };
for (const button of dialog.querySelectorAll('[data-cell]')) button.onclick = () => choose(button.dataset.cell);
window.addEventListener('resize', () => { if (dialog.open && !$('chooser').hidden) resize(); });
function route() {
  const id = location.hash.slice(1);
  if (id === 'map') showMap();
  else if (/^b_-?\d+_-?\d+$/.test(id)) showMap(id);
  else if (dialog.open) {
    $('atlasFrame').replaceChildren();
    dialog.close();
  }
}
window.addEventListener('hashchange', route);
route();
