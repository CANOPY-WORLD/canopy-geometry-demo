import {openCatalog,tileFile} from './catalog.mjs';
import {planner} from './planner.mjs';
import {buildNetwork,project} from './network.mjs';
import {snap} from './route.mjs';
import {level,buried} from './grade.mjs';
import {activeClosures,resolveEvent,bridgeExample} from './events.mjs';
import {examples} from './examples.mjs';
import {overlay} from './ink.mjs';
import {makePanel} from './panel.mjs';
import {sourcePoint} from './serpentine.mjs';

const $=id=>document.getElementById(id);
const compact=()=>matchMedia('(max-width:760px), (max-height:600px)').matches;
const near=v=>!v.regional&&v.span<=3200;
const covers=(_,view)=>near(view);
const home={x:8668,y:-96,w:544,h:740,tilt:.60};
const point=([x,y])=>({x,y});
const regions={
  snap:'No drivable road within 38 m. Choose a point closer to a road.',
  closed:'A selected point is on the simulated closure. Move it or reopen the bridge.',
  unreachable:'No drivable connection with these access rules. Pick a different point or reverse the trip.'
};
export function roadExplorer(ctx){
  const {T,canvas,camera,scene,draw,choose,focus,loaded,pickGround}=ctx;
  const ui=makePanel(),{panel,toggle}=ui;
  const paint=overlay(ctx),ray=new T.Raycaster();
  const s={g:null,mode:'vector',drive:false,selected:null,other:null,from:null,to:null,picking:null,
    closed:new Set(),notice:'',demo:-1,scenario:'',result:null,baseline:null};
  const trips=planner();
  let view,opening,error,down,catalog,covered=false,tiles=[],built=[],retryRoute=false;
  function neighbourhood(){
    if(!catalog)return;
    if(tiles.length===built.length&&tiles.every((tile,i)=>built[i]===tile))return;
    s.g=buildNetwork(tiles,catalog.reference);
    built=tiles;
  }
  function inView(p){
    if(!covered||!p)return false;
    const xs=view.corners.map(c=>c[0]),ys=view.corners.map(c=>c[1]);
    return p.x>=Math.min(...xs)&&p.x<=Math.max(...xs)&&p.y>=Math.min(...ys)&&p.y<=Math.max(...ys);
  }
  const tower={x:8676,y:-85};
  function sample(coords){
    const p=point(coords);
    let best;
    for(const link of s.samples.links){
      if(!link?.arcs.some(a=>!s.closed.has(a.id)))continue;
      const hit=project(link,p);
      if(hit.offset<=38&&(!best||hit.offset<best.offset))best=hit;
    }
    return best;
  }
  const opened=()=>!panel.hidden;
  function change(){
    ui.render(s);
    canvas.classList.toggle('selectRoad',opened()&&s.mode!=='original'&&!!s.picking);
    draw();
  }
  async function load(){
    if(s.g||opening)return opening;
    error='';
    opening=openCatalog().then(data=>{
      catalog=data;
      s.samples=buildNetwork(data.samples,data.reference);
      s.g=buildNetwork([],data.reference);
    }).catch(()=>{
      error='The road network could not load. The district is still available.';
    }).finally(()=>{opening=null;change();});
    return opening;
  }
  const extra=document.createElement('button');
  extra.id='roadLayers';
  extra.setAttribute('aria-expanded','false');
  extra.setAttribute('aria-controls','terrainPanel');
  extra.textContent='Terrain';
  extra.onclick=()=>extra.setAttribute('aria-expanded',String(extra.getAttribute('aria-expanded')!=='true'));
  toggle.before(extra);
  function setOpen(flag){
    if(flag&&!$('designPanel').hidden)$('designToggle').click();
    panel.hidden=!flag;
    extra.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-expanded',String(flag));
    if(flag){
      ui.fold(compact());
      if(!$('chooser').classList.contains('folded'))$('foldMap').click();
      load();
    }
    change();
  }
  function launch(){
    choose('b_12_3');
    focus(home);
    setOpen(true);
  }
  toggle.onclick=()=>{
    if(opened())setOpen(false);
    else if(!covered)launch();
    else setOpen(true);
  };
  $('roadClose').onclick=()=>setOpen(false);
  matchMedia('(max-width:760px), (max-height:600px)').addEventListener('change',()=>{
    if(opened())ui.fold(compact());
  });
  $('roadHome').onclick=launch;
  $('roadFold').onclick=()=>ui.fold(!panel.classList.contains('small'));
  $('roadSummary').onclick=()=>ui.fold(false);
  $('designToggle').addEventListener('click',()=>{if(!$('designPanel').hidden)setOpen(false);});
  $('roadRetry').onclick=()=>{
    if(retryRoute){compute(true);return;}
    ctx.retry();load();change();
  };
  for(const el of panel.querySelectorAll('[data-road-mode]'))el.onclick=()=>{
    s.mode=el.dataset.roadMode;
    change();
  };
  function clearPins(){
    trips.cancel();retryRoute=false;s.busy=false;s.alternate=null;
    Object.assign(s,{from:null,to:null,result:null,baseline:null,demo:-1,scenario:'',picking:'from',notice:''});
  }
  function drive(){
    s.selected=s.other=null;s.drive=true;
    if(!s.from)s.picking='from';
    s.notice='';
  }
  $('roadInspect').onclick=()=>{
    clearPins();s.picking=null;s.drive=false;
    change();
  };
  $('roadDrive').onclick=()=>{drive();if(compact())ui.fold(true);change();};
  async function compute(fit=false){
    trips.cancel();retryRoute=false;
    s.baseline=null;s.notice='';s.result=null;s.busy=false;
    if(!s.from||!s.to){change();return;}
    s.busy=true;
    change();
    try{
      const data=await trips.calculate(catalog,s.from,s.to,s.closed);
      if(!data)return;
      s.result=data.result;s.baseline=data.baseline;s.busy=false;
      if(s.result.error)s.notice=regions[s.result.error];
      else if(opened()&&s.mode!=='original'&&(fit||Math.hypot(s.from.x-s.to.x,s.from.y-s.to.y)>2000))frame();
    }catch{
      retryRoute=true;s.busy=false;
    }
    change();
  }
  function frame(){
    if(!s.result?.parts)return;
    const points=[s.from,s.to,...s.result.path],xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    const a=Math.min(...xs),b=Math.max(...xs),u=Math.min(...ys),v=Math.max(...ys);
    const tilted=s.demo===0&&!s.closed.size;
    focus({x:(a+b)/2,y:(u+v)/2,w:Math.max(b-a+104,135),h:Math.max(v-u+158,133),tilt:tilted ? .50 : .105});
    if(compact()){extra.setAttribute('aria-expanded','false');ui.fold(true);}
  }
  function example(i){
    const ex=examples[i];s.alternate=null;
    drive();
    s.from=sample(ex.from);
    s.to=sample(ex.to);
    s.picking=null;s.demo=i;s.scenario=ex.label;
    compute(true);
  }
  for(const el of panel.querySelectorAll('[data-trip]'))el.onclick=()=>example(+el.dataset.trip);
  $('tripFrame').onclick=frame;
  $('tripClear').onclick=()=>{clearPins();change();};
  $('tripSwap').onclick=()=>{
    [s.from,s.to]=[s.to,s.from];s.alternate=null;
    s.demo=-1;s.scenario='';s.picking=null;
    compute();
  };
  for(const [id,k] of [['tripFrom','from'],['tripTo','to']])$(id).onclick=()=>{
    s.picking=k;s.notice='';s.alternate=null;
    if(compact())ui.fold(true);
    change();
  };
  $('roadClosure').onclick=()=>{
    s.alternate=null;
    s.closed=s.closed.size?new Set():activeClosures([resolveEvent(s.samples,bridgeExample)],s.g.reference);
    if(s.closed.size&&(!s.from||!s.to||s.demo>0))example(0);
    else {compute(true);}
  };
  $('otherRoad').onclick=()=>{[s.selected,s.other]=[s.other,s.selected];change();};
  $('tripLevel').onclick=()=>{
    if(!s.alternate)return;
    const {key,hit}=s.alternate;
    s.alternate={key,hit:s[key]};
    s[key]=hit;
    compute();
  };
  function locations(x,y){
    neighbourhood();
    camera.updateMatrixWorld();scene.updateMatrixWorld(true);
    ray.setFromCamera({x,y},camera);
    const surfaces=[];
    for(const node of loaded.values())for(const m of node.children){
      const road=m.userData.road;
      if(road?.visible)surfaces.push(road);
    }
    const hits=ray.intersectObjects(surfaces,false);
    const ground=pickGround(x,y);
    const candidates=new Map();
    for(const hit of hits){
      const grade=hit.object.userData.gradeAt(hit.faceIndex);
      if(candidates.has(grade)||buried(grade)&&s.mode!=='network')continue;
      const p=sourcePoint(hit.point);
      const found=s.g.nearest(p,{radius:12,filter:l=>level(l)===grade&&l.t.highway!=='pedestrian'});
      if(found)candidates.set(grade,{p,found});
    }
    return {ground:sourcePoint(ground),options:[...candidates.values()]};
  }
  function selectHit(x,y){
    const {ground,options}=locations(x,y);
    const [first,second]=options,p=first?.p||ground;
    const inside=p&&s.g.inside(p.x,p.y);
    if(!inside){
      s.notice='Zoom in on a loaded road in Greater London.';
      change();return;
    }
    const grade=first?level(first.found.link):0;
    if(!s.drive){
      s.selected=first?.found||s.g.nearest(p,{radius:Math.min(12,Math.max(5,7/camera.zoom)),
        filter:l=>s.mode==='network'||(!buried(level(l))&&l.t.highway!=='pedestrian')});
      s.other=second?.found;
      s.notice=s.selected?'':'No road here. Try a carriageway or switch to Network.';
      if(s.selected&&compact())ui.fold(false);
      change();return;
    }
    const hit=snap(s.g,p,{closed:s.closed,filter:l=>!buried(level(l))||s.mode==='network',
      score:a=>a.offset+(first&&level(a.link)!==grade?14:0)});
    if(!hit){s.notice=regions.snap;change();return;}
    if(!s.picking)clearPins();
    // A bridge and the street below can both be valid snap candidates.
    // Keep only a second drivable level at the same screen position.
    const alternative=options.map(o=>o.found).find(other=>
      level(other.link)!==level(hit.link)&&other.link.arcs.some(a=>!s.closed.has(a.id)));
    s.alternate=alternative?{key:s.picking,hit:alternative}:null;
    s[s.picking]=hit;
    s.demo=-1;s.scenario='';
    s.picking=!s.from?'from':!s.to?'to':null;
    compute();
  }
  canvas.addEventListener('pointerdown',e=>{
    down=e.isPrimary&&e.button===0&&!view?.regional?[e.clientX,e.clientY]:null;
  },true);
  canvas.addEventListener('pointercancel',()=>down=null);
  canvas.addEventListener('pointermove',e=>{
    if(down&&Math.hypot(down[0]-e.clientX,down[1]-e.clientY)>5)down=null;
  });
  canvas.addEventListener('click',e=>{
    if(!down||!covered||!$('designPanel').hidden||view?.regional||e.detail>1)return;
    down=null;
    const b=canvas.getBoundingClientRect();
    const x=(e.clientX-b.left)*2/b.width-1,y=1-(e.clientY-b.top)*2/b.height;
    if(!opened()){
      // The closed panel always shows pavement. A click on it should inspect
      // that road even if the previous visit ended in the basemap or Drive.
      if(!s.g||!locations(x,y).options.length)return;
      clearPins();
      s.mode='vector';s.drive=false;s.picking=null;
      setOpen(true);
    }
    if(s.mode==='original'||!s.g)return;
    selectHit(x,y);
  });
  function update(v){
    view=v;
    const next=[];
    let unavailable=false;
    for(const node of loaded.values())if(node.userData.roadError)unavailable=true;
    else for(const m of node.children)if(m.userData.showVectors){
      next.push(m.userData.roadInfo);
      m.userData.showVectors(!opened()||s.mode!=='original');
    }
    tiles=next;
    covered=tiles.length>0&&near(v);
    if(!covered&&built.length){
      built=[];
      s.g=buildNetwork([],catalog.reference);
    }
    if(covered&&!s.g&&!error)load();
    if(!opened()){
      $('roadOverlay').hidden=true;
      return;
    }
    if(s.selected&&!inView(s.selected)){
      s.selected=s.other=null;
      ui.render(s);
    }
    const suggest=!s.drive&&!s.selected&&!s.notice&&inView(tower);
    if(covered&&s.g&&(s.mode==='network'||suggest)){
      neighbourhood();
      if(suggest){
        s.selected=s.g.nearest(tower,{radius:8});
        if(s.selected)ui.render(s);
      }
    }
    if(retryRoute)ui.status('Routing data unavailable. Your points are saved.',true);
    else if(error)ui.status(error,true);
    else if(unavailable)ui.status('Some road surfaces are unavailable. Showing the original layer there.',true);
    else if(s.busy)ui.status('Finding the shortest drive…');
    else if(!near(v))ui.status(s.result?.parts?'Zoom in to inspect streets.':'Zoom in to choose a street.');
    else if(!s.g)ui.status('Opening the road network…');
    else if(!covered)ui.status(canvas.dataset.state==='ready'?'Zoom in to load nearby streets.':'Loading road surfaces…');
    else if(s.mode==='original')ui.status('Original basemap. Choose Vector to inspect roads or drive.');
    else ui.status('');
    if(s.g)paint(v,s);else $('roadOverlay').hidden=true;
  }
  return {launch,update,covers,tileFile,get vector(){return !opened()||s.mode!=='original';}};
}
