import {verified, loadModule} from './source.js';
import {overview} from './overview.js';
import {visibleCells} from './viewport.js';

const $ = id => document.getElementById(id);
const clamp = (v,min,max) => Math.max(min,Math.min(v,max));

export async function openCity(meta, onView, choose) {
  const [engine, finishes, exclusions] = await Promise.all([
    verified('viewer/engine.js'), verified('viewer/finishes.js'), verified('visibility.json')
  ]);
  await loadModule(finishes);
  const {THREE:T, OrbitControls, finish, locations} = await loadModule(engine);
  const canvas = $('cityCanvas');
  const renderer = new T.WebGLRenderer({canvas,antialias:true});
  renderer.setClearColor(0xeaece2);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,1,-1,1,36000);
  camera.up.set(0,0,1);
  const controls = new OrbitControls(camera,canvas);
  controls.screenSpacePanning = false;
  controls.minPolarAngle = 0.01;
  controls.maxPolarAngle = 1.07;
  controls.mouseButtons.LEFT = T.MOUSE.PAN;
  controls.mouseButtons.RIGHT = T.MOUSE.ROTATE;
  controls.touches.ONE = T.TOUCH.PAN;
  controls.touches.TWO = T.TOUCH.DOLLY_ROTATE;
  const target = controls.target;
  const sun = new T.DirectionalLight(0xfff6e7,2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536,1536);
  sun.shadow.bias = -0.0002;
  const sky = new T.HemisphereLight(0xfffcfa,0xc9d9e9,1.95);
  sky.position.set(0,0,1);
  scene.add(sun,sun.target,sky);
  const materials = {
    mass:new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide}),
    surface:new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide}),
    prop:new T.MeshStandardMaterial({roughness:.92}),
    foliage:new T.MeshStandardMaterial({flatShading:true}),
    single:new T.MeshLambertMaterial({vertexColors:true}),
    repeat:new T.MeshLambertMaterial()
  };
  let width, height, drawID, timer, focus, landmark, view, initialized = false;
  const cells = new Map(meta.cells.map(c => [c.id,c]));
  const claims = new Map();
  for (const [name, mapping] of Object.entries(JSON.parse(exclusions))) {
    for (const [id, ids] of Object.entries(mapping)) {
      if (!claims.has(id)) claims.set(id,[]);
      for (const group of ids) claims.get(id).push([group,name]);
    }
  }

  let wanted = new Map();
  const loaded = new Map(), pending = new Set(), failed = new Set();
  const workers = [{}, {}, {}];
  function remove(id) {
    const old = loaded.get(id);
    if (!old) return;
    scene.remove(old);
    for (const mesh of old.children) {
      mesh.geometry.dispose();
      if (mesh.isInstancedMesh) mesh.dispose();
    }
    loaded.delete(id);
  }
  function install(job, payload) {
    const node = new T.Group();
    node.position.fromArray(payload.offset);
    node.userData.mode = job.mode;
    for (const part of payload.parts) {
      const geometry = new T.BufferGeometry();
      for (const key of ['position','normal','color','uv']) {
        const values = part[key];
        if (values) geometry.setAttribute(key,new T.BufferAttribute(values,key==='uv'?2:3,values.BYTES_PER_ELEMENT===1));
      }
      if (part.index) geometry.setIndex(new T.BufferAttribute(part.index,1));
      const material = part.type==='finish' ? finish(part.style) : materials[part.type];
      let mesh;
      if (part.matrix) {
        mesh = new T.InstancedMesh(geometry,material,part.matrix.length/16);
        mesh.instanceMatrix.array.set(part.matrix);
        mesh.instanceColor = new T.InstancedBufferAttribute(part.tints,3);
      } else mesh = new T.Mesh(geometry,material);
      mesh.userData.replacement = part.replacement;
      mesh.receiveShadow = true;
      mesh.castShadow = !job.surface && (!job.street || part.type==='foliage');
      node.add(mesh);
    }
    remove(job.key);
    loaded.set(job.key,node);
    scene.add(node);
  }
  function complete(slot, data) {
    const job = slot.job;
    slot.job = null;
    pending.delete(job.key);
    if (wanted.get(job.key)?.mode === job.mode) {
      try {
        if (data.error) throw Error(data.error);
        install(job,data);
      } catch (error) {
        failed.add(job.key);
        console.warn(job.key,error);
      }
    }
    dispatch();
    draw();
  }
  function dispatch() {
    for (const slot of workers) {
      if (slot.job) continue;
      const job = [...wanted.values()].find(j => !pending.has(j.key) && !failed.has(j.key)
        && loaded.get(j.key)?.userData.mode !== j.mode);
      if (!job) break;
      // Reclaim the module cache as the user travels across London.
      if (!slot.worker || slot.runs >= 48) {
        slot.worker?.terminate();
        slot.worker = new Worker(new URL('./tiles.js',import.meta.url),{type:'module'});
        slot.runs = 0;
        slot.worker.onmessage = e => complete(slot,e.data);
        slot.worker.onerror = e => {
          slot.worker.terminate();
          slot.worker = null;
          if (slot.job) complete(slot,{error:e.message});
        };
      }
      slot.job = job;
      pending.add(job.key);
      slot.runs++;
      slot.worker.postMessage(job);
    }
  }

  let city, opening, fitting = false;
  function loadCity() {
    if (city || opening) return;
    opening = overview(T, width < 700 || renderer.capabilities.maxTextureSize < 6000)
      .then(group => {
        scene.add(group);
        city = group;
        city.visible = view.regional;
      }).catch(error => {
        console.warn(error);
        if (view.regional) failed.add('overview');
      }).finally(() => { opening = null; draw(); });
  }

  function plan() {
    const queue = [];
    const visible = visibleCells(meta.cells,view.corners);
    if (city) city.visible = view.regional;
    if (view.regional) {
      wanted.clear();
      for (const id of loaded.keys()) remove(id);
      failed.clear();
      canvas.dataset.cells = visible.length;
      loadCity();
      draw();
      return;
    }
    const ids = new Set(visible.map(c => c.id));
    const distance = (x,y) => Math.hypot(target.x-x,target.y-y);
    const close = view.span < 1750;
    for (const c of visible) {
      const d = distance(c.x*1000-3500,c.y*1000-3500);
      const detail = close && d < 860;
      const add = (key,mode,priority,options) =>
        queue.push({key,mode,priority,x:c.x,y:c.y,...options});
      add('land:'+c.id,'land',d,{surface:true,file:c.realm,sha:c.realmSha});
      if (c.status !== 'empty') {
        add(c.id,detail?'detail':'base',d+180,{...c,detail,hide:claims.get(c.id)||[]});
      }
      if (c.status==='core') add('proxy:'+c.id,'proxy',d+340,{proxy:true});
      if (close || (view.span < 4200 && d < 1200)) {
        add('street:'+c.id,'street',d+550,{street:true,file:c.details,sha:c.detailsSha});
      }
    }
    for (const mark of meta.landmarks) {
      const d = distance(mark.x,mark.y);
      const b = locations[mark.id]?.bounds;
      const intersects = mark.core ? ids.has(mark.tile) : mark.geometryTiles.some(t => ids.has(t));
      const near = d < (close ? 1500 : 800);
      if (!intersects && !(mark.core && near && b)) continue;
      if (mark.core && !near && view.span > 2100) continue;
      queue.push({...mark, key:mark.id, mode:'icon', icon:true, priority:d+450});
    }
    wanted = new Map(queue.sort((a,b)=>a.priority-b.priority).map(j=>[j.key,j]));
    for (const id of loaded.keys()) if (!wanted.has(id)) remove(id);
    for (const id of failed) if (!wanted.has(id)) failed.delete(id);
    canvas.dataset.cells = visible.length;
    dispatch();
    draw();
  }

  function draw() {
    if (drawID) return;
    drawID = requestAnimationFrame(() => {
      drawID = 0;
      for (const node of loaded.values())
        for (const m of node.children) if (m.userData.replacement) m.visible = !loaded.has(m.userData.replacement);
      const shadows = view.span < 3800;
      sun.castShadow = shadows;
      if (shadows) {
        sun.target.position.copy(target);
        sun.position.copy(target).add(new T.Vector3(-1000,-1400,2350));
        const r = Math.max(240,view.span*.72);
        Object.assign(sun.shadow.camera,{left:-r,right:r,bottom:-r,top:r,near:1,far:6000});
        sun.shadow.camera.updateProjectionMatrix();
        renderer.shadowMap.needsUpdate = true;
      }
      renderer.render(scene,camera);
      const complete = [...wanted.values()].filter(j => loaded.get(j.key)?.userData.mode===j.mode).length;
      const ready = !timer && (view.regional ? !!city : complete===wanted.size);
      canvas.dataset.state = failed.size?'error':ready?'ready':'loading';
      $('progress').textContent = failed.size ? failed.size+' unavailable' :
        view.regional ? (city ? canvas.dataset.cells+' tiles · Overview' : 'Opening overview…') :
        ready ? canvas.dataset.cells+' tiles in view' : 'Loading '+complete+' / '+wanted.size;
      $('retry').hidden = !failed.size;
    });
  }

  const ray = new T.Raycaster(), ground = new T.Plane(new T.Vector3(0,0,1),0);
  function point(x,y) {
    ray.setFromCamera({x,y},camera);
    return ray.ray.intersectPlane(ground,new T.Vector3());
  }
  function changed(immediate = false) {
    if (!initialized) return;
    if (!fitting && camera.zoom <= controls.minZoom && view?.regional &&
        Number(canvas.dataset.cells) < meta.cells.length) return fitCity();
    const shift = new T.Vector3(clamp(target.x,-22000,38000),clamp(target.y,-25000,21000),0).sub(target);
    target.add(shift);
    camera.position.add(shift);
    controls.minZoom = Math.min(width/76000,height/60000);
    controls.maxZoom = height/46;
    camera.zoom = clamp(camera.zoom,controls.minZoom,controls.maxZoom);
    const w = width/camera.zoom, h = height/camera.zoom/Math.cos(controls.getPolarAngle());
    const regional = Math.max(w,h) > (width < 700 ? 4800 : 6500);
    // A tilted city can extend behind a district-scale camera.
    const distance = regional ? Math.max(14000, h*.55+2000) : 14000;
    camera.position.sub(target).setLength(distance).add(target);
    camera.far = distance*2+8000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const corners = [[-1,1],[1,1],[1,-1],[-1,-1]].map(([x,y]) => point(x,y).toArray().slice(0,2));
    const switched = view?.regional !== regional;
    view = {corners,span:Math.max(w,h),regional};
    canvas.dataset.mode = regional ? 'overview' : 'district';
    $('whole').setAttribute('aria-pressed',String(fitting));
    onView(corners,w,h);
    $('extent').textContent = (w/1000).toFixed(2)+' × '+(h/1000).toFixed(2)+' km';
    $('wider').disabled = camera.zoom <= controls.minZoom;
    $('closer').disabled = camera.zoom >= controls.maxZoom;
    if (immediate || switched) {
      clearTimeout(timer);
      timer = 0;
      plan();
    } else if (!timer) timer = setTimeout(() => { timer = 0; plan(); },120);
    draw();
  }
  function resize() {
    const scale = height ? height/camera.zoom : 0;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    renderer.setSize(width,height,false);
    Object.assign(camera,{left:-width/2,right:width/2,top:height/2,bottom:-height/2});
    if (fitting || (view?.regional && Number(canvas.dataset.cells) === meta.cells.length)) return fitCity();
    if (scale) camera.zoom = height/scale;
    changed(true);
  }
  function select(id, mark, reset = false) {
    if (id === 'whole') return fitCity();
    fitting = false;
    const c = cells.get(id);
    if (!c) return;
    focus = id;
    landmark = mark;
    const delta = new T.Vector3(mark?.x ?? c.x*1000-3500,mark?.y ?? c.y*1000-3500,0).sub(target);
    target.add(delta);
    const districtZoom = Math.max(Math.min(height/2200,width/2250),
      Math.max(width,height/Math.cos(.55))/(width < 700 ? 4600 : 6300));
    if (reset || mark || !initialized || view?.regional) {
      camera.position.set(0,-Math.sin(.55),Math.cos(.55)).multiplyScalar(14000).add(target);
      if (mark) {
        const b = locations[mark.id]?.bounds;
        const scale = b ? Math.max(b[3]-b[0],b[4]-b[1],b[5]-b[2]) : 260;
        camera.zoom = Math.min(width,height)/Math.max(180,scale*1.9);
      } else camera.zoom = districtZoom;
    } else {
      camera.position.add(delta);
      camera.zoom = Math.min(camera.zoom,districtZoom);
    }
    controls.update();
    initialized = true;
    changed(true);
  }
  function fitCity() {
    initialized = false;
    fitting = true;
    focus = 'whole';
    landmark = null;
    target.set(8000,-2000,0);
    camera.position.set(0,-Math.sin(.55),Math.cos(.55)).multiplyScalar(40000).add(target);
    controls.minZoom = Math.min(width/76000,height/60000);
    camera.zoom = Math.min(width/70000,height/53000);
    controls.update();
    initialized = true;
    changed(true);
  }
  function zoom(factor) {
    fitting = false;
    camera.zoom *= factor;
    changed(true);
  }
  controls.addEventListener('change',() => {
    if (initialized) fitting = false;
    changed();
  });
  controls.addEventListener('end',() => changed(true));
  window.addEventListener('surface-ready',draw);
  let down;
  canvas.addEventListener('pointerdown',e => {
    down = e.isPrimary && e.button===0 && view?.regional ? [e.clientX,e.clientY] : null;
  });
  canvas.addEventListener('pointerup',e => {
    if (!down || !view.regional || Math.hypot(e.clientX-down[0],e.clientY-down[1])>5) return;
    down = null;
    const box = canvas.getBoundingClientRect();
    const hit = point(2*(e.clientX-box.left)/width-1,1-2*(e.clientY-box.top)/height);
    const id = 'b_'+(Math.floor(hit.x/1000)+4)+'_'+(Math.floor(hit.y/1000)+4);
    if (cells.has(id)) choose(id);
  });
  canvas.addEventListener('dblclick', e => {
    const box = canvas.getBoundingClientRect();
    const hit = point(2*(e.clientX-box.left)/width-1,1-2*(e.clientY-box.top)/height);
    camera.position.add(hit.clone().sub(target));
    target.copy(hit);
    zoom(1.75);
  });
  $('closer').onclick = () => zoom(1.4);
  $('wider').onclick = () => zoom(1/1.4);
  $('resetView').onclick = () => select(focus,landmark,true);
  $('retry').onclick = () => { failed.clear(); plan(); };
  $('north').onclick = () => {
    const angle = controls.getPolarAngle();
    camera.position.set(0,-Math.sin(angle),Math.cos(angle)).multiplyScalar(14000).add(target);
    controls.update();
    changed(true);
  };
  window.addEventListener('keydown', e => {
    if (!initialized || $('atlasFrame').inert || e.target.matches('input,button,a') || e.ctrlKey || e.metaKey || e.altKey) return;
    const dir = {arrowup:[0,1],w:[0,1],arrowdown:[0,-1],s:[0,-1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]}[e.key.toLowerCase()];
    if (!dir) return;
    e.preventDefault();
    const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
    const delta = new T.Vector3(-right.y,right.x,0).multiplyScalar(dir[1]).addScaledVector(right,dir[0]);
    delta.multiplyScalar(height/camera.zoom*.065);
    camera.position.add(delta);
    target.add(delta);
    controls.update();
  });
  resize();
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('pagehide', e => {
    if (!e.persisted) for (const slot of workers) slot.worker?.terminate();
  });
  return select;
}
