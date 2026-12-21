// Run with Node 22+ to verify the published snapshot. This standalone test
// fetches eight cells and the routing files. The browser never imports it.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openCatalog} from './catalog.mjs';
import {readData} from './files.mjs';
import {examples} from './examples.mjs';
import {buildNetwork,distance,locate,project} from './network.mjs';
import {buildRouter,snap} from './route.mjs';
import {resolveEvent,activeClosures,bridgeExample} from './events.mjs';
import {attributes} from './panel.mjs';
import {useSerpentine,displayX,sourcePoint,fitBanks} from './serpentine.mjs';

const catalog=await openCatalog();
const keys=['11_3','12_3','11_4','12_4','-14_-1','30_11'];
const [bytes,turns,...tiles]=await Promise.all(
  [catalog.network,catalog.turns,...keys.map(k=>catalog.tiles[k])].map(readData)
);
const g=buildNetwork(tiles,catalog.reference);
const samples=buildNetwork(catalog.samples,catalog.reference);
const router=buildRouter(bytes,turns);
const hit=([x,y])=>snap(g,{x,y});
const pin=p=>({id:p.link.id,index:p.link.index,f:p.f});
const closed=activeClosures([resolveEvent(samples,bridgeExample)],g.reference);

test('Greater London manifest, graph and six indexed road cells agree',()=>{
  assert.equal(Object.keys(catalog.tiles).length,1735);
  assert.equal(new Set(Object.values(catalog.tiles).map(t=>t.path)).size,1735);
  const stats=[router.n,router.count,router.directions,turns.rules.length];
  assert.deepEqual(stats,[497634,436415,705929,4843]);
  assert.deepEqual(stats,[catalog.links,catalog.vertices,catalog.directions,catalog.rules]);
  assert.equal(g.reference,turns.reference);
  for(const [k,[i,j,,,shapes]]of tiles.entries()){
    assert.equal(i+'_'+j,keys[k]);
    assert(shapes.length);
    for(const [grade,band,outer] of shapes){
      assert(Number.isInteger(grade)&&grade>=0&&grade<catalog.levels.length);
      assert(Number.isInteger(band)&&band>=0&&band<=3);
      assert(outer.length>=6&&outer.length%2===0);
    }
  }
});
test('stable IDs, direction, tags and clipped geometry agree across cells',()=>{
  assert.equal(g.byID.size,g.links.length-1);
  assert.equal(new Set([...g.arcs.values()].map(a=>a.id)).size,g.arcs.size);
  for(const link of g.byID.values()){
    assert.equal(link.id,'w'+link.way.id+'.'+link.start.id+'.'+link.end.id);
    assert.equal(router.rowOf(link.id),link.index);
    const full=router.linkAt(link.index);
    assert.equal(full.grade,link.grade);
    assert.equal(full.length,link.length);
    assert(Math.abs(full.span-link.span)<.001);
    for(const dir of [-1,1])assert.equal(router.open(dir*link.index),g.arcs.has(dir*link.index));
    const point=locate(full,.58);
    assert(distance(point,project(link,point))<.001);
  }
  for(const ex of examples)for(const xy of [ex.from,ex.to]){
    const p=hit(xy);
    const cached=samples.byID.get(p.link.id);
    assert(cached&&cached.index===p.link.index);
    assert(Math.abs(project(cached,{x:xy[0],y:xy[1]}).f-p.f)<.00001);
  }
});
test('known, missing and inferred street fields remain distinguishable',()=>{
  const [a,b,c]=examples.map(e=>attributes(hit(e.from).link));
  assert.equal(a.name,'Tower Bridge Road');
  assert.equal(a.speed,'20 mph');
  assert.equal(a.lanes,'2');
  assert.match(a.direction,/inferred/);
  assert.match(b.direction,/One way/);
  assert.equal(b.lanes,'Not mapped');
  assert.equal(c.speed,'Not mapped');
  const restricted=g.links.find(l=>l&&!l.arcs.length);
  assert.match(attributes(restricted).access,/Restricted/);
});
test('only and prohibited turns retain their via-way context',()=>{
  const t=router.turnsAt;
  for(const [id,allowed]of [[83363,false],[27693,true]]){
    const [a,b,c]=turns.rules.find(row=>row[0]===id)[3][0];
    const first=t.states.get(t.next(null,a));
    const both=t.states.get(t.next(first,b));
    assert.equal(t.allowed(first,b),true);
    assert.equal(t.allowed(both,c),allowed);
    assert.equal(t.incoming(both.id),b);
    if(allowed){
      assert(!t.allowed(first,-a));
      assert(!t.allowed(both,-b));
    }else assert(t.allowed(t.states.get(t.next(null,b)),c));
  }
});
function trip(index,expected,{reverse=false,closures=new Set()}={}){
  const e=examples[index];
  const a=hit(reverse?e.to:e.from),b=hit(reverse?e.from:e.to);
  const r=router.route(pin(a),pin(b),{closed:closures});
  assert(!r.error&&r.path.length);
  assert(Math.abs(r.metres-expected)<.01);
  assert(distance(a,r.path[0])<.001&&distance(b,r.path.at(-1))<.001);
  const t=router.turnsAt;
  let state,prev,total=0;
  for(const p of r.parts){
    const code=p.arc.code;
    assert(router.open(code)&&!closures.has(p.arc.id));
    assert((p.b-p.a)*p.arc.dir>=0);
    if(prev){
      assert.equal(router.target(prev),router.source(code));
      assert(router.osm[router.source(code)]>0);
      assert(t.allowed(state,code));
    }
    state=t.states.get(t.next(state,code));
    total+=p.length;
    prev=code;
  }
  assert(Math.abs(total-r.metres)<.0001);
  const plain=router.route(pin(a),pin(b),{closed:closures,heuristic:false});
  assert(Math.abs(plain.metres-r.metres)<.0001);
  return r;
}
test('the simulated bridge closure respects direction, dates and status',()=>{
  const link=g.wayLinks.get(97440715)[0];
  const source={...bridgeExample,matches:[{linkID:link.id,direction:'forward'}]};
  const single=resolveEvent(g,source);
  assert.deepEqual([...single.arcs],[link.id+'+']);
  assert.equal(activeClosures([single],source.start).size,1);
  assert.equal(activeClosures([single],source.end).size,0);
  assert.equal(activeClosures([{...single,status:'open'}],g.reference).size,0);
  assert.throws(()=>resolveEvent(g,{...source,matches:[{osmWay:0,direction:'both'}]}));
  assert.equal(closed.size,4);
  assert.deepEqual(closed,activeClosures([resolveEvent(g,bridgeExample)],g.reference));
});
test('Tower Bridge crosses a tile boundary and closure diverts to London Bridge',()=>{
  const direct=trip(0,602.318),via=trip(0,3758.742,{closures:closed});
  assert(direct.path[0].y<0&&direct.path.at(-1).y>0);
  assert(direct.parts.some(p=>closed.has(p.arc.id)));
  assert(via.parts.some(p=>g.byID.get(p.arc.link.id)?.t.name==='London Bridge'));
});
test('Boss Street cannot be traversed backwards even within one link',()=>{
  const back=trip(1,229.417),forward=trip(1,52.443,{reverse:true});
  assert.equal(forward.parts.length,1);
  assert(back.metres>4*forward.metres);
  assert(back.parts.some(p=>g.byID.get(p.arc.link.id)?.t.name==='Tooley Street'));
});
test('Tooley Street passes below two carriageways of the A3 without a junction',()=>{
  const r=trip(2,38.154);
  assert.equal(r.parts.length,1);
  const {link}=r.parts[0].arc;
  assert.equal(link.grade,0);
  assert.equal(link.way.id,488502428);
  assert.equal(catalog.covers[link.index].length,2);
  for(const way of [109067719,849624793]){
    const upper=g.wayLinks.get(way);
    assert(upper.length);
    for(const road of upper){
      assert(!road.path.some(p=>p.id===link.start.id||p.id===link.end.id));
    }
  }
});
test('Heathrow to Romford and return traverse the full graph',()=>{
  trip(3,50134.357);
  trip(3,50041.152,{reverse:true});
});
test('differentiate missing, closed and unreachable points',()=>{
  const to=pin(hit(examples[0].to));
  assert.equal(snap(g,{x:0,y:0}),null);
  assert.equal(router.route(null,to).error,'snap');
  const bridge={id:'w153173958.3715555306.8994515127',f:.415};
  assert.equal(router.route(bridge,to,{closed}).error,'closed');
  const road=g.byID.get(bridge.id);
  assert.notEqual(snap(g,locate(road,bridge.f),{closed})?.link,road);
  const isolated={id:'w39348232.11748615982.471421536',f:.5};
  assert.equal(router.route(isolated,to).error,'unreachable');
  assert.throws(()=>router.route({...to,index:1},to));
  assert.throws(()=>router.route({...to,f:2},to));
});

test('Serpentine Bridge has a reversible display fit with shared bank and tile edges',async()=>{
  const cells=await Promise.all(['5_3','5_4'].map(k=>readData(catalog.tiles[k])));
  const raw=JSON.stringify(cells);
  assert(!useSerpentine({}));
  assert.equal(displayX(1925,-25),1925);
  const sha='36e1dab30745323899158d633626b716d0f297f0830c99aac0012d0d9492b947';
  assert(useSerpentine({serpentine_bridge:{sha}}));
  try{
    const seam=[];
    for(const [i,j,,,data]of cells){
      const shapes=fitBanks(i,j,data);
      const parts=shapes.filter(r=>r.fine).slice(-3);
      assert.equal(parts.length,3);
      const [a,b,c]=parts.map(r=>r[2]);
      const start=p=>p.slice(0,4);
      const end=p=>[p[6],p[7],p[4],p[5]];
      assert.deepEqual(end(a),start(b));
      assert.deepEqual(end(b),start(c));
      const edge=j===3?end(c):start(a);
      assert.equal(edge[1],j===3?50000:-50000);
      assert.equal(edge[3],edge[1]);
      seam.push([edge[0],edge[2]]);
    }
    assert.deepEqual(seam[0],seam[1]);
    const net=buildNetwork(cells,catalog.reference);
    const road=net.byID.get('w161783490.1737427457.1737427459');
    assert.equal(road.grade,1827);
    for(let i=0;i<=100;i++){
      const {x,y}=locate(road,i/100);
      const shown=displayX(x,y);
      const centre=1930.9+(y+25.05)/Math.tan(64.1888*Math.PI/180);
      assert(Math.abs(shown-centre)<.01);
      assert(Math.abs(sourcePoint({x:shown,y}).x-x)<1e-7);
    }
    assert.equal(JSON.stringify(cells),raw);
  }finally{useSerpentine({});}
});
