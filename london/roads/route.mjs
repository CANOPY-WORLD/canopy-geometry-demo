// Global car routing runs off the render thread. Distances use the
// snapshot's ellipsoid lengths. Direction never depends on screen space.
import {geometry,distance,slice} from './network.mjs';
import {compileTurns} from './turns.mjs';

const none=new Set();
const startOf=code=>code>0?0:1;
const endOf=code=>1-startOf(code);
class Queue {
  values=[];
  push(node){
    const a=this.values;
    let i=a.length;
    while(i){
      const parent=(i-1)>>1;
      if(a[parent].rank<=node.rank)break;
      a[i]=a[parent];i=parent;
    }
    a[i]=node;
  }
  pop(){
    const a=this.values;
    const top=a[0],last=a.pop();
    if(a.length){
      let j=0;
      while(j*2+1<a.length){
        let k=j*2+1;
        if(k+1<a.length&&a[k+1].rank<a[k].rank)k++;
        if(a[k].rank>=last.rank)break;
        a[j]=a[k];j=k;
      }
      a[j]=last;
    }
    return top;
  }
}
export function snap(graph,point,{closed=none,radius=38,score,filter}={}){
  return graph.nearest(point,{radius,score,filter:l=>(!filter||filter(l))&&l.arcs.some(a=>!closed.has(a.id))});
}

export function buildRouter(bytes,turns){
  if(turns.schema!==4||turns.reference!=='2026-12-12T14:00:00Z')throw Error('Wrong road snapshot');
  const data=bytes.buffer,b=bytes.byteOffset;
  const [magic,version,n,count,p,unit]=new Uint32Array(data,b,8);
  const expected=32+16*count+24*(n+1)+4+8*p;
  if(magic!==0x34524e4c||version!==4||unit!==100||bytes.byteLength!==expected)
    throw Error('Unsupported road graph');
  let offset=b+32;
  function column(Type,size=n+1){
    const a=new Type(data,offset,size);
    offset+=a.byteLength;
    return a;
  }
  // Negative OSM IDs mark non-through vertices (barriers and outer limits).
  const osm=column(Float64Array,count),xy=column(Int32Array,2*count);
  const u=column(Uint32Array),v=column(Uint32Array),way=column(Uint32Array);
  const cm=column(Uint32Array),flags=column(Uint32Array);
  const knots=column(Uint32Array,n+2),steps=column(Int32Array,2*p);
  const head=new Int32Array(count),next=new Int32Array(2*n+1);
  const source=c=>c>0?u[c]:v[-c],target=c=>c>0?v[c]:u[-c];
  const id=i=>'w'+way[i]+'.'+Math.abs(osm[u[i]])+'.'+Math.abs(osm[v[i]]);
  let directions=0;
  function add(c){
    const vertex=source(c);
    next[c+n]=head[vertex];
    head[vertex]=c;
    directions++;
  }
  // Prove the heuristic's lower bound against every traversable chord.
  // Use the closest end of the target segment so its partial shape cannot
  // cause an overestimate, even when it makes a sharp turn.
  const lower=.97;
  for(let i=n;i>0;i--){
    if(!(flags[i]&3))continue;
    const x=xy[2*u[i]]-xy[2*v[i]],y=xy[2*u[i]+1]-xy[2*v[i]+1];
    if(cm[i]**2<(x*x+y*y)*lower**2)throw Error('Invalid length bound');
    if(flags[i]&1)add(i);
    if(flags[i]&2)add(-i);
  }
  const turnsAt=compileTurns(turns.rules,n,source,target);
  const cost=new Float64Array(turnsAt.size),prev=new Int32Array(turnsAt.size);
  const open=c=>!!(flags[Math.abs(c)]&(c>0?1:2));
  function rowOf(key){
    const match=/^w(\d+)\.(\d+)\.(\d+)$/.exec(key);
    if(!match)throw Error('Invalid road identifier');
    const w=+match[1];
    let i=1,j=n+1;
    while(i<j){
      const mid=(i+j)>>1;
      if(way[mid]<w)i=mid+1;
      else j=mid;
    }
    while(i<=n&&way[i]===w){
      if(id(i)===key)return i;
      i++;
    }
    throw Error('Road outside this snapshot');
  }
  function decodeIndex(hit){
    if(!Number.isFinite(hit.f)||hit.f<0||hit.f>1)throw Error('Invalid snap fraction');
    const i=hit.index??rowOf(hit.id);
    if(!(i>0&&i<=n)||id(i)!==hit.id)throw Error('Mismatched road segment');
    return i;
  }
  function point(i){
    return {id:Math.abs(osm[i]),through:osm[i]>0,x:xy[2*i]/100,y:xy[2*i+1]/100};
  }
  function linkAt(i){
    const a=u[i],path=[point(a)];
    let x=xy[2*a],y=xy[2*a+1];
    for(let k=knots[i];k<knots[i+1];k++){
      x+=steps[2*k];y+=steps[2*k+1];path.push({x:x/100,y:y/100});
    }
    path.push(point(v[i]));
    return geometry(i,id(i),{id:way[i]},flags[i]>>6,cm[i],path);
  }
  const endpoint=(i,f)=>f<1e-8?u[i]:f>1-1e-8?v[i]:-1;
  function route(from,to,{closed=none,heuristic=true}={}){
    if(!from||!to)return {error:'snap'};
    const start=decodeIndex(from),end=decodeIndex(to);
    const block=new Set();
    for(const key of closed){
      const sign=key.at(-1);
      if(sign!=='+'&&sign!=='-')throw Error('Missing event direction');
      block.add((sign==='+'?1:-1)*rowOf(key.slice(0,-1)));
    }
    const active=c=>open(c)&&!block.has(c);
    if((!active(start)&&!active(-start))||(!active(end)&&!active(-end)))return {error:'closed'};
    const begin=endpoint(start,from.f),finish=endpoint(end,to.f);
    const heap=new Queue();
    const ux=xy[2*u[end]],uy=xy[2*u[end]+1],vx=xy[2*v[end]],vy=xy[2*v[end]+1];
    let best=Infinity,last=-1,tail=null,settled=0;
    cost.fill(Infinity);
    function win(state,piece){
      const total=(state<0?0:cost[state])+(piece?Math.abs(piece.b-piece.a)*cm[Math.abs(piece.c)]:0);
      if(total<best){best=total;last=state;tail=piece;}
    }
    function visit(parent,key,j,d){
      if(d>=cost[key]||d>=best)return;
      let rank=d;
      if(heuristic){
        const x=xy[2*j],y=xy[2*j+1];
        rank+=lower*Math.sqrt(Math.min((x-ux)**2+(y-uy)**2,(x-vx)**2+(y-vy)**2));
      }
      if(rank>=best)return;
      cost[key]=d;prev[key]=parent;
      heap.push({key,j,d,rank});
    }
    if(start===end){
      for(const c of [start,-start]){
        if(active(c)&&Math.sign(c)*(to.f-from.f)>=-1e-9)win(-1,{c,a:from.f,b:to.f});
      }
    }
    if(begin>=0&&osm[begin]>0)visit(-1,n,begin,0);
    else for(const c of [start,-start]){
      const fraction=Math.abs(endOf(c)-from.f);
      if(active(c)&&fraction>1e-9)visit(-1,c+n,target(c),fraction*cm[start]);
    }
    while(heap.values.length){
      const {key,j,d,rank}=heap.pop();
      if(rank>=best)break;
      if(cost[key]!==d)continue;
      settled++;
      const incoming=turnsAt.incoming(key);
      if(j===finish&&(osm[j]>0||Math.abs(incoming)===end)){win(key);continue;}
      if(osm[j]<0)continue;
      const rules=turnsAt.states.get(key);
      let reverse=0,other=false;
      function travel(c){
        if(Math.abs(c)===end)win(key,{c,a:startOf(c),b:to.f});
        const state=rules?turnsAt.next(rules,c):n+c;
        visit(key,state,target(c),d+cm[Math.abs(c)]);
      }
      for(let c=head[j];c;c=next[c+n]){
        if(block.has(c)||(rules&&!turnsAt.allowed(rules,c)))continue;
        if(c===-incoming){reverse=c;continue;}
        other=true;travel(c);
      }
      if(reverse&&!other)travel(reverse);
    }
    if(!Number.isFinite(best))return {error:'unreachable',settled};
    const seq=tail?[tail]:[];
    for(let k=last;k>=0&&k!==n;k=prev[k]){
      const c=turnsAt.incoming(k);
      seq.push({c,a:prev[k]<0?from.f:startOf(c),b:endOf(c)});
    }
    const parts=[],path=[];
    for(const {c,a,b}of seq.reverse()){
      const link=linkAt(Math.abs(c)),dir=Math.sign(c);
      const arc={code:c,dir,link,id:link.id+(dir>0?'+':'-')};
      parts.push({arc,a,b,length:Math.abs(b-a)*link.length});
      for(const q of slice(link,a,b)){
        if(!path.length||distance(q,path.at(-1))>1e-5)path.push(q);
      }
    }
    return {parts,path,settled,metres:best/100};
  }
  return {route,linkAt,rowOf,turnsAt,source,target,open,way,flags,cm,osm,n,count,directions};
}
