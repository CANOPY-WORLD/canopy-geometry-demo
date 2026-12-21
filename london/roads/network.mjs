// Keep only the loaded neighbourhood in the viewer. The route worker uses
// the same global indices but does not retain display tags or cell meshes.
const keyOf=(i,j)=>i+'_'+j;
const pointKey=(x,y)=>keyOf(Math.floor(x/1000)+4,Math.floor(y/1000)+4);
const step = 64;
const cell = (x,y) => Math.floor(x/step)*10000+Math.floor(y/step);
export const distance = (a,b) => Math.hypot(b.x-a.x,b.y-a.y);
export const between = (a,b,t) => ({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});

export function geometry(index,id,way,grade,cm,path){
  const start=path[0],end=path.at(-1),cum=[0];
  let x=start.x,y=start.y,X=x,Y=y;
  for(let i=1;i<path.length;i++){
    const p=path[i];
    cum.push(cum[i-1]+distance(path[i-1],p));
    x=Math.min(x,p.x);y=Math.min(y,p.y);X=Math.max(X,p.x);Y=Math.max(Y,p.y);
  }
  const span=cum.at(-1);
  if(!span)throw Error('Empty road shape');
  return {index,id,way,grade,t:way.t,start,end,path,cum,span,length:cm/100,bounds:[x,y,X,Y],arcs:[]};
}
export function vehiclePolicy(t,mask){
  const fields=['motorcar','motor_vehicle','vehicle','access'];
  const access=fields.map(k=>t[k]).find(Boolean);
  const schedule=Object.keys(t).some(k=>k.endsWith(':conditional')&&fields.includes(k.split(':')[0]));
  const primary=(mask>>2)&3;
  const marked=primary===1?'yes':primary===2?'-1':primary===3?'no':'unknown';
  return {forward:!!(mask&1),backward:!!(mask&2),direction:primary,inferred:!!(mask&16),
    oneway:mask&16?null:marked,implied:!!(mask&16)&&primary===1,
    access:mask&32?null:schedule?'time dependent':access||'directional'};
}
export function buildNetwork(tiles,reference){
  const points=new Map(),links=[null],arcs=new Map(),byID=new Map(),bins=new Map(),wayLinks=new Map();
  const loaded=new Set(),seen=new Set(),ways=new Map(),tags=new Map();
  for(const [i,j]of tiles)loaded.add(keyOf(i,j));
  const inside=(x,y)=>loaded.has(pointKey(x,y));
  for(const [,,,meta]of tiles)for(const [k,v]of meta)tags.set(k,v);
  function node(id,d,x,y){
    if(!points.has(id))points.set(id,{id,x,y,tags:tags.get(id),degree:Math.abs(d),through:d>0,out:[]});
    return points.get(id);
  }
  function add(link,dir){
    const code=dir*link.index,id=link.id+(dir>0?'+':'-');
    const start=dir>0?link.start:link.end,end=dir>0?link.end:link.start;
    const arc={id,code,link,dir,start,end};
    start.out.push(arc);link.arcs.push(arc);arcs.set(code,arc);
  }
  for(const [col,row,entries] of tiles){
    const cx=col*100000-350000,cy=row*100000-350000;
    for(const [wid,mask,g,t,group]of entries){
      if(!ways.has(wid))ways.set(wid,{id:wid,t,policy:vehiclePolicy(t,mask)});
      const way=ways.get(wid);
      for(const v of group){
        const [index,cm,u,w,du,dw]=v;
        if(seen.has(index))continue;
        seen.add(index);
        const path=[];
        for(let i=6;i<v.length;i+=2){
          const x=(cx+v[i])/100,y=(cy+v[i+1])/100;
          path.push(i===6?node(u,du,x,y):i===v.length-2?node(w,dw,x,y):{x,y});
        }
        const id='w'+wid+'.'+u+'.'+w;
        const link=geometry(index,id,way,g,cm,path);
        if(way.policy.forward)add(link,1);
        if(way.policy.backward)add(link,-1);
        if(!wayLinks.has(wid))wayLinks.set(wid,[]);
        wayLinks.get(wid).push(link);
        byID.set(id,link);links.push(link);
        const [x,y,X,Y]=link.bounds;
        for(let a=Math.floor(x/step);a<=Math.floor(X/step);a++){
          for(let b=Math.floor(y/step);b<=Math.floor(Y/step);b++){
            const k=a*10000+b;
            if(!bins.has(k))bins.set(k,[]);
            bins.get(k).push(link);
          }
        }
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
      if(value<weight||(value===weight&&link.index<best?.link.index)){best=hit;weight=value;}
    }
    return best;
  }
  return {points,links,arcs,byID,wayLinks,nearby,nearest,inside,reference};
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
