// Run with Node 22 or later to check the published Atlas snapshot and routing.
// This is a standalone check. The map never imports it.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openCatalog} from './catalog.mjs';
import {readData} from './files.mjs';
import {examples} from './examples.mjs';
import {buildNetwork,vehiclePolicy,condition,distance,locate,project} from './network.mjs';
import {route,snap} from './route.mjs';
import {resolveEvent,activeClosures,bridgeExample} from './events.mjs';
const catalog=await openCatalog();
const g=buildNetwork(await readData(catalog.graph));
const hit=([x,y])=>snap(g,{x,y});
const simulated=activeClosures([resolveEvent(g,bridgeExample)],g.reference);
test('nine verified road tiles agree with the named release', async()=>{
  const tiles=Object.values(catalog.tiles);
  assert.equal(tiles.length,9);
  for(const file of tiles){
    const records=await readData(file);
    assert.ok(records.length>0);
    for(const [grade,band,outer] of records){
      assert.ok(Number.isInteger(grade)&&grade>=0&&grade<=6);
      assert.ok(Number.isInteger(band)&&band>=0&&band<=3);
      assert.ok(outer.length>=6&&outer.length%2===0);
    }
  }
});
const go=(i,back=false,closed=new Set())=>{
 const x=examples[i],a=hit(x.from),b=hit(x.to);
 return route(g,back?b:a,back?a:b,{closed});
};
function verify(r,closed=new Set()){
 assert(!r.error&&r.path.length);
 assert(distance(r.from,r.path[0])<.01&&distance(r.to,r.path.at(-1))<.01);
 const hist=[];let total=0;
 for(const [j,p]of r.parts.entries()){
  assert(!closed.has(p.arc.id));
  assert((p.b-p.a)*p.arc.dir>=0);
  if(j){
   assert.strictEqual(r.parts[j-1].arc.end,p.arc.start);
   assert(p.arc.start.through);
   assert(g.rules.allowed(hist,p.arc.code));
  }
  hist.push(p.arc.code);total+=p.length;
 }
 assert(Math.abs(total-r.metres)<.0001);
}
test('stable OSM and direction keys, valid clipping and road lengths',()=>{
 assert.equal(g.links.length-1,7454);assert.equal(g.byID.size,7454);
 assert.equal(new Set([...g.arcs.values()].map(a=>a.id)).size,g.arcs.size);
 for(const link of g.byID.values()){
  assert(link.id==='w'+link.way.id+'.'+link.start.id+'.'+link.end.id);
  assert(link.length>0 && Math.abs(link.length-link.span)<.04+.005*link.span);
  assert(distance(locate(link,.58),project(link,locate(link,.58)))<.001);
 }
});
test('node and via-way turns honour no and only rules as sequences',()=>{
 assert.equal(g.turns.length,169);assert.equal(g.rules.counts.viaWay,26);
 // A second relation can also prohibit a suffix of a longer turn.
 function matches(history,next){
   const yes=new Set(),no=new Set();
   for(const [,name,,chains] of g.turns)for(const chain of chains){
     const only=name.startsWith('only_');
     for(let i=1;i<chain.length;i++){
       if(i>history.length||(!only&&i!==chain.length-1))continue;
       const start=history.length-i;
       if(chain.slice(0,i).every((k,j)=>history[start+j]===k))(only?yes:no).add(chain[i]);
     }
   }
   return !no.has(next)&&(!yes.size||yes.has(next));
 }
 for(const [id,kind,,chains]of g.turns){
  for(const chain of chains){
   const permitted=g.rules.allowed(chain.slice(0,-1),chain.at(-1));
   assert.equal(permitted,kind.startsWith('only_'),String(id));
   if(kind.startsWith('only_'))assert(!g.rules.allowed(chain.slice(0,-1),1e8));
   for(let a=0;a<chain.length-1;a++)for(let b=a+1;b<chain.length;b++){
     const hist=chain.slice(a,b);
     const link=g.links[Math.abs(hist.at(-1))];
     const node=hist.at(-1)>0?link.end:link.start;
     for(const code of [chain[b],...node.out.map(arc=>arc.code)])
       assert.equal(g.rules.allowed(hist,code),matches(hist,code),'relation '+id);
   }
  }
 }
});
test('Tower Bridge crosses y=0 and a simulated closure avoids both leaves',()=>{
 const direct=go(0),via=go(0,false,simulated);
 verify(direct);verify(via,simulated);
 assert(direct.from.y<0&&direct.to.y>0&&direct.metres>600&&direct.metres<605);
 assert.equal(simulated.size,4);assert(direct.parts.some(s=>simulated.has(s.arc.id)));
 assert(via.metres>3200&&via.metres<4100&&via.parts.some(s=>s.arc.link.t.name==='London Bridge'));
});
test('Boss Street must detour in reverse, including endpoints within one link',()=>{
 const back=go(1),forward=go(1,true);verify(back);verify(forward);
 assert.equal(back.to.link,back.from.link);assert.equal(forward.parts.length,1);
 assert(back.metres>4*forward.metres);
 assert(back.parts.some(p=>p.arc.link.t.name==='Tooley Street'));
});
test('Tooley Street passes below two distinct A3 carriageways without changing level',()=>{
 const r=go(2);verify(r);assert(r.metres>37&&r.metres<39);
 assert.equal(r.parts.length,1);assert.equal(r.parts[0].arc.link.way.id,488502428);
 for(const id of [109067719,849624793]){
  for(const link of g.wayLinks.get(id)){
   assert(!link.path.some(p=>r.from.link.path.includes(p)));
  }
 }
});
test('the events adapter respects direction, status, time interval and empty records',()=>{
 const matched=g.wayLinks.get(97440715)[0];
 const c=resolveEvent(g,{...bridgeExample,matches:[{linkID:matched.id,direction:'forward'}]});
 assert.deepEqual([...c.arcs],[matched.id+'+']);
 assert.equal(activeClosures([c],bridgeExample.start).size,1);
 assert(!activeClosures([c],bridgeExample.end).size);
 assert(!activeClosures([{...c,status:'open'}],g.reference).size);
 assert.throws(()=>resolveEvent(g,{...bridgeExample,matches:[{osmWay:0,direction:'both'}]}));
});
test('mode precedence, reversible direction, documented times and implied roundabout',()=>{
 const p=t=>vehiclePolicy(t,g.reference);
 assert(!p({oneway:'-1'}).forward&&p({oneway:'-1'}).backward);
 assert(p({access:'no',motor_vehicle:'yes'}).forward);
 assert(!p({vehicle:'yes',motorcar:'no'}).forward);
 assert(!p({access:'private'}).forward);
 assert(!p({junction:'roundabout'}).backward);
 assert(p({junction:'roundabout',oneway:'no'}).backward);
 const rule='no @ (Mo-Fr 07:00-19:00)';
 assert.equal(condition(rule,g.reference),null);
 assert.equal(condition(rule,'2026-12-11T14:00:00Z'),'no');
 assert.equal(condition('no @ (2026 Sep 4 19:00-2026 Sep 6 14:00)',g.reference),null);
});
test('snap only to open arcs and reject disconnected or out-of-bounds points',()=>{
 assert.equal(snap(g,{x:0,y:0}),null);
 assert.equal(route(g,null,null).error,'snap');
 const a=go(0).from,b=go(0).to;
 const closed=new Set(a.link.arcs.map(arc=>arc.id));assert.equal(route(g,a,b,{closed}).error,'closed');
 assert.notEqual(snap(g,a,{closed})?.link,a.link);
 const cut=new Set([...a.link.end.out,...a.link.start.out].filter(x=>x.link!==a.link).map(x=>x.id));
 assert.equal(route(g,a,b,{closed:cut}).error,'unreachable');
});
