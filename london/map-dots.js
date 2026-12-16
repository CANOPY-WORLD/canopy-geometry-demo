// Coordinates are in grid cells from the north-west corner. Keep each dot
// on a real pivot and regroup at the current screen scale, including on resize.
export function groupDots(marks, west, north, spacing) {
  const points = marks.map(mark => ({
    x: mark.x/1000 + 4 - west,
    y: north - 4 - mark.y/1000,
    marks: [mark]
  }));
  // Expanded maps retain even coincident landmarks as independent points.
  if (!spacing) return points;
  const groups = [];
  // Keep familiar shortcuts visible when a district collapses to a few pixels.
  const priority = ['tower_bridge','westminster_palace','st_pauls','royal_albert_hall','london_eye'];
  const rank = m => priority.includes(m.id) ? priority.indexOf(m.id) : priority.length;
  for (const point of points.sort((a,b)=>rank(a.marks[0])-rank(b.marks[0]))) {
    const {x,y} = point;
    let nearest, best = spacing*spacing;
    for (const group of groups) {
      const distance = (group.x-x)**2 + (group.y-y)**2;
      if (distance < best) {
        nearest = group;
        best = distance;
      }
    }
    if (nearest) nearest.marks.push(point.marks[0]);
    else groups.push(point);
  }
  return groups;
}

export function mapDots(grid, viewport, marks, bounds, visit, choose) {
  const layer = document.createElement('div');
  layer.className = 'mapDots';
  grid.append(layer);
  const popup = document.createElement('div');
  popup.id = 'dotPopup';
  popup.hidden = true;
  document.body.append(popup);
  let anchor, open = false, scale = 0, wasExpanded;
  function hide() {
    anchor?.classList.remove('pointed');
    anchor?.removeAttribute('aria-expanded');
    anchor = null;
    open = false;
    popup.hidden = true;
    popup.replaceChildren();
  }
  function position() {
    const r = anchor.getBoundingClientRect();
    const x = r.left + r.width/2 - popup.offsetWidth/2;
    popup.style.left = Math.max(6, Math.min(x, innerWidth-popup.offsetWidth-6))+'px';
    const top = r.top-popup.offsetHeight-7;
    popup.style.top = (top>=6 ? top : Math.min(innerHeight-popup.offsetHeight-6,r.bottom+7))+'px';
  }
  function preview(button) {
    if (open || anchor===button) return;
    anchor?.classList.remove('pointed');
    anchor = button;
    button.classList.add('pointed');
    popup.removeAttribute('aria-label');
    popup.setAttribute('role','tooltip');
    popup.className = 'dotHint';
    popup.textContent = button.getAttribute('aria-label');
    popup.hidden = false;
    position();
  }
  function select(mark) {
    hide();
    visit(mark);
  }
  function showList(button, group) {
    if (open && button===anchor) return hide();
    hide();
    anchor = button;
    open = true;
    button.setAttribute('aria-expanded','true');
    popup.className = 'dotList';
    popup.setAttribute('role','group');
    popup.setAttribute('aria-label','Nearby landmarks');
    const heading = document.createElement('strong');
    heading.textContent = group.length===1 ? 'Landmark' : group.length+' landmarks';
    const tile = document.createElement('button');
    tile.textContent = 'Open '+group[0].tile;
    tile.onclick = () => { hide(); choose(group[0].tile); };
    const header = document.createElement('div');
    header.append(heading,tile);
    popup.append(header);
    const options = document.createElement('section');
    if (group.length>8) {
      const input = document.createElement('input');
      input.type = 'search';
      input.placeholder = 'Filter nearby landmarks';
      input.setAttribute('aria-label',input.placeholder);
      input.oninput = () => {
        const text = input.value.trim().toLowerCase();
        for (const item of options.children) item.hidden = !item.textContent.toLowerCase().includes(text);
        heading.textContent = options.querySelectorAll('button:not([hidden])').length+' of '+group.length;
        options.scrollTop = 0;
        position();
      };
      input.onkeydown = e=>{
        if (e.key==='Enter') options.querySelector('button:not([hidden])')?.click();
      };
      popup.append(input);
    }
    popup.append(options);
    const sorted = group.slice(1).sort((a,b)=>a.name.localeCompare(b.name,'en'));
    for (const mark of [group[0],...sorted]) {
      const option = document.createElement('button');
      option.textContent = mark.name;
      option.onclick = () => select(mark);
      options.append(option);
    }
    popup.hidden = false;
    popup.scrollTop = 0;
    position();
    options.firstElementChild.focus({preventScroll:true});
  }
  document.addEventListener('pointerdown', e=>{
    if (!popup.contains(e.target) && !anchor?.contains(e.target)) hide();
  }, true);
  document.addEventListener('focusin', e=>{
    if (open && !popup.contains(e.target) && e.target!==anchor) hide();
  });
  document.addEventListener('keydown', e=>{
    if (e.key==='Escape' && open) {
      e.stopPropagation();
      const button = anchor;
      hide();
      button.focus({preventScroll:true});
    }
  });
  viewport.addEventListener('scroll',hide);
  return function render(size) {
    hide();
    const expanded = !!grid.closest('.expanded');
    if (size===scale && expanded===wasExpanded) return;
    wasExpanded = expanded;
    scale = size;
    const {west,north,cols,rows} = bounds;
    const groups = groupDots(marks,west,north,expanded ? 0 : 6/size);
    const targets = new Map();
    layer.style.setProperty('--dot-size', Math.min(6, Math.max(3, size/9))+'px');
    // DOM paint order need not match the nearest visible centre.
    function hitsAt(e) {
      const distance = el => {
        const r = el.getBoundingClientRect();
        return (r.left+r.width/2-e.clientX)**2 + (r.top+r.height/2-e.clientY)**2;
      };
      return document.elementsFromPoint(e.clientX,e.clientY)
        .filter(el=>targets.has(el)).sort((a,b)=>distance(a)-distance(b));
    }
    const fragment = document.createDocumentFragment();
    for (const {x,y,marks:group} of groups) {
      const button = document.createElement('button');
      button.className = 'landmarkDot';
      button.style.left = x/cols*100+'%';
      button.style.top = y/rows*100+'%';
      const extra = group.length-1;
      button.dataset.count = group.length;
      button.dataset.landmark = group[0].id;
      button.setAttribute('aria-label',group[0].name+(extra ? ' · +'+extra+' nearby' : ''));
      button.onpointerenter = button.onpointermove = e=>{
        if (!open && e.pointerType!=='touch') preview(expanded ? hitsAt(e)[0] || button : button);
      };
      button.onfocus = ()=>preview(button);
      button.onpointerleave = ()=>{ if (!open) hide(); };
      button.onblur = ()=>{ if (!open && anchor===button) hide(); };
      button.onclick = e=>{
        // Resolve overlaps only at the pointer. Keyboard activation targets
        // the focused landmark, even when two pivots coincide.
        const hits = expanded && e.detail
          ? hitsAt(e).map(el=>targets.get(el))
          : group;
        if (hits.length>1 || e.pointerType==='touch') showList(button,hits.length ? hits : group);
        else select(group[0]);
      };
      if (expanded) targets.set(button,group[0]);
      fragment.append(button);
    }
    layer.replaceChildren(fragment);
  };
}
