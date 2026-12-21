import {includesCell,openCatalog,tileFile} from './catalog.mjs';
import {readData} from './files.mjs';
import {buildNetwork} from './network.mjs';
import {route,snap} from './route.mjs';
import {level} from './grade.mjs';
import {activeClosures,resolveEvent,bridgeExample} from './events.mjs';
import {examples} from './examples.mjs';
import {overlay} from './ink.mjs';
import {makePanel} from './panel.mjs';

const $=id=>document.getElementById(id);
const compact=()=>matchMedia('(max-width:760px), (max-height:600px)').matches;
const near=v=>!v.regional&&v.span<=3200;
const covers=(c,view)=>near(view)&&includesCell(c);
const home={x:8668,y:-96,w:544,h:740,tilt:.60};
const point=([x,y])=>({x,y});
const regions={
  snap:'No drivable road within 38 m. Choose a point closer to a road.',
  closed:'A selected point is on the simulated closure. Move it or reopen the bridge.',
  unreachable:'No drivable connection in this district. Pick a different point or reverse the trip.'
};
export function roadExplorer(ctx){
  const {T,canvas,camera,scene,draw,choose,focus,loaded,pickGround}=ctx;
  const ui=makePanel(),{panel,toggle}=ui;
  const paint=overlay(ctx),ray=new T.Raycaster();
  const s={g:null,mode:'vector',drive:false,selected:null,other:null,from:null,to:null,picking:null,
    closed:new Set(),notice:'',demo:-1,scenario:'',result:null,baseline:null};
  let view,opening,error,down,covered=false;
  const opened=()=>!panel.hidden;
  function change(){
    ui.render(s);
    canvas.classList.toggle('selectRoad',opened()&&s.mode!=='original'&&!!s.picking);
    draw();
  }
  async function load(){
    if(s.g||opening)return opening;
    error='';
    opening=openCatalog().then(({graph})=>readData(graph)).then(data=>{
      s.g=buildNetwork(data);
      if(!s.drive&&!s.selected)s.selected=s.g.nearest({x:8676,y:-85},{radius:8});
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
  $('roadRetry').onclick=()=>{ctx.retry();load();change();};
  for(const el of panel.querySelectorAll('[data-road-mode]'))el.onclick=()=>{
    s.mode=el.dataset.roadMode;
    change();
  };
  function clearPins(){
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
  function compute(){
    s.baseline=null;s.notice='';s.result=null;
    if(s.from&&s.to){
      s.result=route(s.g,s.from,s.to,{closed:s.closed});
      if(s.result.error)s.notice=regions[s.result.error];
      if(s.closed.size)s.baseline=route(s.g,s.from,s.to);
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
    const ex=examples[i];
    drive();
    s.from=snap(s.g,point(ex.from),{closed:s.closed});
    s.to=snap(s.g,point(ex.to),{closed:s.closed});
    s.picking=null;s.demo=i;s.scenario=ex.label;
    compute();frame();
  }
  for(const el of panel.querySelectorAll('[data-trip]'))el.onclick=()=>example(+el.dataset.trip);
  $('tripFrame').onclick=frame;
  $('tripClear').onclick=()=>{clearPins();change();};
  $('tripSwap').onclick=()=>{
    [s.from,s.to]=[s.to,s.from];
    s.demo=-1;s.scenario='';s.picking=null;
    compute();
  };
  for(const [id,k] of [['tripFrom','from'],['tripTo','to']])$(id).onclick=()=>{
    s.picking=k;s.notice='';
    if(compact())ui.fold(true);
    change();
  };
  $('roadClosure').onclick=()=>{
    s.closed=s.closed.size?new Set():activeClosures([resolveEvent(s.g,bridgeExample)],s.g.reference);
    if(s.closed.size&&(!s.from||!s.to||s.demo>0))example(0);
    else {compute();frame();}
  };
  $('otherRoad').onclick=()=>{[s.selected,s.other]=[s.other,s.selected];change();};
  function locations(x,y){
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
      if(candidates.has(grade)||grade===5&&s.mode!=='network')continue;
      const p=hit.point;
      const found=s.g.nearest(p,{radius:12,filter:l=>level(l)===grade&&l.t.highway!=='pedestrian'});
      if(found)candidates.set(grade,{p,found});
    }
    return {ground,options:[...candidates.values()]};
  }
  function selectHit(x,y){
    const {ground,options}=locations(x,y);
    const [first,second]=options,p=first?.p||ground;
    const inside=p&&s.g.inside(p.x,p.y);
    if(!inside){
      s.notice='Outside the 3 × 3 km district. Recenter on Tower Bridge.';
      change();return;
    }
    const grade=first?level(first.found.link):0;
    if(!s.drive){
      s.selected=first?.found||s.g.nearest(p,{radius:Math.min(12,Math.max(5,7/camera.zoom)),
        filter:l=>s.mode==='network'||(level(l)!==5&&l.t.highway!=='pedestrian')});
      s.other=second?.found;
      s.notice=s.selected?'':'No road here. Try a carriageway or switch to Network.';
      if(s.selected&&compact())ui.fold(false);
      change();return;
    }
    const hit=snap(s.g,p,{closed:s.closed,filter:l=>level(l)!==5||s.mode==='network',
      score:a=>a.offset+(first&&level(a.link)!==grade?14:0)});
    if(!hit){s.notice=regions.snap;change();return;}
    if(!s.picking)clearPins();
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
      s.mode='vector';s.drive=false;s.picking=null;
      setOpen(true);
    }
    if(s.mode==='original'||!s.g)return;
    selectHit(x,y);
  });
  function update(v){
    view=v;
    let count=0,unavailable=false;
    for(const node of loaded.values())if(node.userData.roadError)unavailable=true;
    else for(const m of node.children)if(m.userData.showVectors){
      count++;
      m.userData.showVectors(!opened()||s.mode!=='original');
    }
    covered=count>0&&near(v);
    if(covered&&!s.g&&!error)load();
    if(!opened()){
      $('roadOverlay').hidden=true;
      return;
    }
    if(error)ui.status(error,true);
    else if(unavailable)ui.status('Some road surfaces are unavailable. Showing the original layer there.',true);
    else if(!near(v))ui.status('Zoom in or recenter for detailed roads.');
    else if(!s.g)ui.status('Opening the road network…');
    else if(!covered)ui.status(canvas.dataset.state==='ready'?'Recenter to return to Tower Bridge.':'Loading road surfaces…');
    else if(s.mode==='original')ui.status('Original basemap. Choose Vector to inspect roads or drive.');
    else ui.status('');
    if(covered)paint(v,s);else $('roadOverlay').hidden=true;
  }
  return {launch,update,covers,tileFile,get vector(){return !opened()||s.mode!=='original';}};
}
