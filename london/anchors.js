// Keep one foundation datum per authored group, not one roof height per
// vertex. The assembly API returns non-indexed finish batches in input order.
function pivot(group){
  let x=0,y=0,n=0;
  for(const house of group.children){
    for(const [e,north] of house.params[0][0]){x+=e;y+=north;n++}
  }
  return [x/n,y/n];
}
function join(parts,key){
  const first=parts[0].part[key];
  if(!first)return;
  const a=new first.constructor(parts.reduce((v,row)=>v+row.part[key].length,0));
  let j=0;
  for(const {part} of parts){a.set(part[key],j);j+=part[key].length}
  return a;
}
function finishes(root,job,groups,assemble){
  const buckets=new Map();
  for(const group of groups){
    const model=assemble(()=>({...root,children:[group]}),{...job,hide:[],groups:1,profiles:group.children.length});
    const centre=pivot(group);
    for(const part of model.parts){
      if(part.index || part.type!=='finish')throw Error('Unexpected detailed mesh');
      if(!buckets.has(part.style))buckets.set(part.style,[]);
      buckets.get(part.style).push({part,centre});
    }
  }
  const result=[];
  for(const [style,parts] of buckets){
    const mesh={type:'finish',style};
    for(const key of ['position','normal','color','uv'])mesh[key]=join(parts,key);
    const spans=[];let end=0;
    for(const {part,centre} of parts){
      end+=part.position.length;spans.push(end,...centre);
    }
    mesh.foundations=new Float32Array(spans);result.push(mesh);
  }
  return result;
}
export function anchored(scene,job,assemble,commands){
  if(!job.id?.startsWith('b_')||job.surface||job.icon||job.street)return assemble(scene,job);
  const root=scene(commands);
  const claims=new Map(job.hide);
  const collections=new Map();
  for(const g of root.children){
    const id=claims.get(g.id);
    if(!collections.has(id))collections.set(id,[]);
    collections.get(id).push(g);
  }
  if(root.id!==job.id||root.children.length!==job.groups||
    root.children.reduce((n,g)=>n+g.children.length,0)!==job.profiles||
    job.hide.some(([id])=>!root.children.some(g=>g.id===id)))throw Error('Building catalogue mismatch');
  const split=new Set(job.split?.map(([,id])=>id));
  const parts=[];
  for(const [id,groups] of collections){
    if(job.detail&&(!id||split.has(id))){
      for(const part of finishes(root,job,groups,assemble))parts.push({...part,replacement:id});
      continue;
    }
    const model=assemble(()=>({...root,children:groups}),{...job,detail:false,hide:[],
      groups:groups.length,profiles:groups.reduce((n,g)=>n+g.children.length,0)});
    const spans=[];let end=0;
    for(const g of groups){
      for(const house of g.children)for(const ring of house.params[0]){
        const [x,y]=ring[0], [u,v]=ring.at(-1);
        end+=9*(ring.length-Number(x===u && y===v));
      }
      spans.push(end,...pivot(g));
    }
    const part=model.parts[0];
    if(end!==part.position.length)throw Error('Unexpected mass vertex layout');
    parts.push({...part,replacement:id,foundations:new Float32Array(spans)});
  }
  return {offset:root.pose.slice(0,3),parts,fitBase:job.detail && job.fitBase};
}
