// A link has stable OSM identity and ordered geometry. Signed integers are local
// array offsets only. Intersections use source node IDs, never XY proximity.
const open = new Set(['yes','permissive','designated','official','public']);
const car = ['motorcar','motor_vehicle','vehicle','access'];
const positive = new Set(['yes','true','1']);
const forbiddenService = new Set(['driveway','parking_aisle','parking','drive-through','emergency_access','psv','garages']);
const restrictedClass = new Set(['pedestrian','busway','bus_guideway','track']);
const step = 64;
const cell = (x,y) => Math.floor(x/step)*10000+Math.floor(y/step);
export const distance = (a,b) => Math.hypot(b.x-a.x,b.y-a.y);
export const between = (a,b,t) => ({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});

// The pilot is evaluated at a fixed London civil time in winter. Its source
// schedules are retained for inspection. Unrecognised conditions fail closed.
const dayIndex = ['Su','Mo','Tu','We','Th','Fr','Sa'];
export function condition(s,clock){
  const m = s.match(/^([^@]+)@\s*(.*)$/);
  if(!m) return 'unknown';
  const time = new Date(clock),day = time.getUTCDay(),now=time.getUTCHours()*60+time.getUTCMinutes();
  const spec = m[2].replace(/^[ (]+|[ )]+$/g,'');
  const dates=spec.match(/^(\d{4} [A-Za-z]{3} \d+ [\d:]+)-(\d{4} [A-Za-z]{3} \d+ [\d:]+)$/);
  if(dates){
    const start=Date.parse(dates[1]+' GMT'),end=Date.parse(dates[2]+' GMT');
    if(!Number.isFinite(start+end))return 'unknown';
    return start<=time && time<end ? m[1].trim() : null;
  }
  let today=true,active=false;
  for(const part of spec.split(/[,;]\s*/)){
    const a=part.trim().match(/^(?:([A-Z][a-z])(?:-([A-Z][a-z]))? )?(\d\d):(\d\d)-(\d\d):(\d\d)$/);
    if(!a)return 'unknown';
    if(a[1]){
      const left=dayIndex.indexOf(a[1]),right=dayIndex.indexOf(a[2]||a[1]);
      if(Math.min(left,right)<0)return 'unknown';
      today=left<=right ? day>=left&&day<=right : day>=left||day<=right;
    }
    const start=+a[3]*60 + +a[4],end=+a[5]*60 + +a[6];
    if(today && (start<end ? start<=now && now<end : now>=start||now<end))active=true;
  }
  return active ? m[1].trim() : null;
}
function value(t,keys,clock){
  for(const k of keys){
    const c=t[k+':conditional'];
    if(c){
      const result=condition(c,clock);
      if(result!==null)return result;
    }
    if(t[k]!==undefined)return t[k];
  }
  return null;
}
function permitted(tags,dir,clock){
  const mode = value(tags,car.flatMap(k=>[k+':'+dir,k]),clock);
  if(mode!==null)return open.has(mode);
  return !restrictedClass.has(tags.highway) && !forbiddenService.has(tags.service);
}
function passNode(t,clock) {
  if(!t)return true;
  const mode=value(t,car,clock);
  if(mode!==null)return open.has(mode);
  return !t.barrier || ['entrance','kerb','no'].includes(t.barrier);
}
export function vehiclePolicy(t,clock){
  const oneway=value(t,['oneway:motorcar','oneway:motor_vehicle','oneway:vehicle','oneway'],clock);
  const implied=oneway===null && (t.junction==='roundabout'||t.highway==='motorway');
  let forward=permitted(t,'forward',clock),backward=permitted(t,'backward',clock);
  if(oneway==='-1'||oneway==='reverse')forward=false;
  else if(positive.has(oneway)||implied)backward=false;
  else if(oneway!==null && !['no','false','0'].includes(oneway))forward=backward=false;
  return {forward,backward,oneway,implied,access:value(t,car,clock)};
}
function compileRules(rules,links) {
  const endings=new Map(), counts={viaWay:0,implicit:0};
  let maxDepth=1;
  for(const [id,kind,members,chains,more,implicit] of rules){
    // In this extract the single hour_on/hour_off rule is active at 14:00.
    if(more.hour_on && !(more.hour_on<='1400'&&more.hour_off>'1400'))continue;
    if(members.some(([t,,r])=>r==='via'&&t==='w'))counts.viaWay++;
    if(implicit)counts.implicit++;
    for(const chain of chains){
      for(let pos=1;pos<chain.length;pos++){
        const prev=chain[pos-1],next=chain[pos];
        const a=links[Math.abs(prev)],b=links[Math.abs(next)];
        if((prev>0?a.end:a.start)!==(next>0?b.start:b.end))throw Error('Turn continuity '+id);
        if(pos<chain.length-1 && !kind.startsWith('only_'))continue;
        if(!endings.has(prev))endings.set(prev,[]);
        endings.get(prev).push({id,only:kind.startsWith('only_'),prefix:chain.slice(0,pos),next});
        maxDepth=Math.max(maxDepth,pos);
      }
    }
  }
  function allowed(history,to){
    const list=endings.get(history.at(-1));
    if(!list)return true;
    let must=false,match=false;
    for(const rule of list){
      const offset=history.length-rule.prefix.length;
      if(offset<0 || !rule.prefix.every((id,i)=>history[offset+i]===id))continue;
      if(rule.only){must=true;if(rule.next===to)match=true;}
      else if(rule.next===to)return false;
    }
    return !must||match;
  }
  return {allowed,endings,maxDepth,counts};
}
export function buildNetwork(data){
  if(data.schema!==1 || data.reference!=='2026-12-12T14:00:00Z')throw Error('Unsupported road snapshot');
  const [left,bottom,right,top]=data.bounds;
  const inside=(x,y)=>x>=left&&x<=right&&y>=bottom&&y<=top;
  const points=new Map(),links=[null],arcs=new Map(),byID=new Map(),bins=new Map(),wayLinks=new Map();
  for(const [id,e,n,tags]of data.points){
    const x=e/100,y=n/100;
    points.set(id,{id,x,y,tags,through:inside(x,y)&&passNode(tags,data.reference),out:[],degree:0});
  }
  const ways=data.ways.map(([id,t])=>({id,t,policy:vehiclePolicy(t,data.reference)}));
  function add(link,dir){
    const code=dir*link.index,id=link.id+(dir>0?'+':'-');
    const start=dir>0?link.start:link.end,end=dir>0?link.end:link.start;
    const arc={id,code,link,dir,start,end};
    start.out.push(arc);link.arcs.push(arc);arcs.set(code,arc);
  }
  for(const [wi,cm,...ids]of data.segments){
    const way=ways[wi],t=way.t,path=ids.map(n=>points.get(n));
    const start=path[0],end=path.at(-1);
    const id='w'+way.id+'.'+start.id+'.'+end.id;
    if(byID.has(id)||!cm||start===end)throw Error('Invalid link '+id);
    const cum=[0];
    for(let i=1;i<path.length;i++)cum.push(cum[i-1]+distance(path[i-1],path[i]));
    const link={index:links.length,id,way,t,start,end,path,cum,span:cum.at(-1),length:cm/100,arcs:[]};
    if(!link.span)throw Error('Zero road geometry');
    if(way.policy.forward)add(link,1);
    if(way.policy.backward)add(link,-1);
    start.degree++;end.degree++;
    if(!wayLinks.has(way.id))wayLinks.set(way.id,[]);
    wayLinks.get(way.id).push(link);
    byID.set(id,link);links.push(link);
    const xs=path.map(p=>p.x),ys=path.map(p=>p.y);
    link.bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
    for(let i=Math.floor(link.bounds[0]/step);i<=Math.floor(link.bounds[2]/step);i++){
      for(let j=Math.floor(link.bounds[1]/step);j<=Math.floor(link.bounds[3]/step);j++){
        const k=i*10000+j;
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k).push(link);
      }
    }
  }
  function nearby(x,y,radius){
    const set=new Set(),r=Math.ceil(radius/step),center=cell(x,y);
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)
      for(const link of bins.get(center+10000*i+j)||[])set.add(link);
    return set;
  }
  function nearest(point,{radius=38,filter=()=>true,score=p=>p.offset}={}){
    if(!inside(point.x,point.y))return null;
    let best=null,weight=Infinity;
    for(const link of nearby(point.x,point.y,radius)){
      if(!filter(link))continue;
      const hit=project(link,point);
      if(hit.offset>radius || !inside(hit.x,hit.y))continue;
      const value=score(hit);
      if(value<weight){best=hit;weight=value;}
    }
    return best;
  }
  const rules=compileRules(data.rules,links);
  return {points,links,arcs,byID,wayLinks,rules,inside,nearby,nearest,reference:data.reference,source:data.timestamp,bounds:data.bounds,turns:data.rules};
}
export function project(link,point) {
  let result;
  const {path,cum,span}=link;
  for(let j=1;j<path.length;j++) {
    const a=path[j-1],b=path[j],dx=b.x-a.x,dy=b.y-a.y;
    const u=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/(dx*dx+dy*dy||1)));
    const {x,y}=between(a,b,u),offset=Math.hypot(x-point.x,y-point.y);
    if(!result || result.offset>offset)result={link,x,y,offset,f:(cum[j-1]+(cum[j]-cum[j-1])*u)/span};
  }
  return result;
}
export function locate(link,f){
  const {path,cum,span}=link;
  const m=span*f;
  let j=1;
  while(j<cum.length-1&&cum[j]<m)j++;
  return between(path[j-1],path[j],Math.min(1,Math.max(0,(m-cum[j-1])/(cum[j]-cum[j-1]||1))));
}
export function slice(link,a,b){
  if(a>b)return slice(link,b,a).reverse();
  return [locate(link,a),...link.path.filter((_,j)=>link.cum[j]/link.span>a+1e-8&&link.cum[j]/link.span<b-1e-8),locate(link,b)];
}
