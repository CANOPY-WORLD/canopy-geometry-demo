// Shortest distance on the directed graph. The state remembers the suffix
// needed by via-way restrictions. A route may start and end within a link.
import {distance,slice} from './network.mjs';
const none=new Set();
const endpoint=hit=>hit.f<1e-8 ? hit.link.start : hit.f>1-1e-8 ? hit.link.end : null;
const startOf=arc=>arc.dir===1?0:1;
const endOf=arc=>1-startOf(arc);
const part=(arc,a,b)=>({arc,a,b,length:Math.abs(b-a)*arc.link.length});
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
export function route(graph,from,to,{closed=none,heuristic=true}={}){
  if(!from||!to)return {error:'snap'};
  const active=a=>!closed.has(a.id);
  if(!from.link.arcs.some(active)||!to.link.arcs.some(active))return {error:'closed'};
  const heap=new Queue(),costs=new Map(),rules=graph.rules;
  let best=Infinity,last=null,extra,settled=0;
  const begin=endpoint(from),finish=endpoint(to);
  function win(parent,tail){
    const length=(parent?.cost||0)+(tail?.length||0);
    if(length<best){best=length;last=parent;extra=tail;}
  }
  function visit(parent,piece,point){
    const history=piece?[...(parent?.history||[]),piece.arc.code].slice(-rules.maxDepth):[];
    const key=history.join(','),cost=(parent?.cost||0)+(piece?.length||0);
    if(cost>=(costs.get(key)??Infinity)-1e-8)return;
    const rank=cost+(heuristic ? .99*distance(point,to) : 0);
    if(rank>=best)return;
    costs.set(key,cost);heap.push({key,point,cost,history,parent,piece,rank});
  }
  if(from.link===to.link){
    for(const arc of from.link.arcs){
      if(active(arc)&&arc.dir*(to.f-from.f)>=-1e-9)win(null,part(arc,from.f,to.f));
    }
  }
  if(begin&&begin.through)visit(null,null,begin);
  else for(const arc of from.link.arcs){
    if(active(arc) && Math.abs(endOf(arc)-from.f)>1e-9)
      visit(null,part(arc,from.f,endOf(arc)),arc.end);
  }
  while(heap.values.length){
    const state=heap.pop();
    if(state.rank>=best)break;
    if(costs.get(state.key)!==state.cost)continue;
    settled++;
    const {point,history}=state;
    if(finish===point && (point.through||state.piece?.arc.link===to.link)){win(state);continue;}
    if(!point.through)continue;
    const options=point.out.filter(a=>active(a)&&rules.allowed(history,a.code));
    for(const arc of options){
      // Allow turning back at a dead end only. The signed code distinguishes
      // opposite directions even on an undivided carriageway.
      if(options.length>1 && arc.code===-history.at(-1))continue;
      if(arc.link===to.link)win(state,part(arc,startOf(arc),to.f));
      visit(state,part(arc,startOf(arc),endOf(arc)),arc.end);
    }
  }
  if(!Number.isFinite(best))return {error:'unreachable',settled};
  const parts=extra?[extra]:[];
  for(let p=last;p?.piece;p=p.parent)parts.push(p.piece);
  parts.reverse();
  const path=[];
  for(const p of parts){
    const line=slice(p.arc.link,p.a,p.b);
    for(const q of line)if(!path.length||distance(q,path.at(-1))>1e-5)path.push(q);
  }
  return {from,to,parts,path,metres:best,settled};
}
