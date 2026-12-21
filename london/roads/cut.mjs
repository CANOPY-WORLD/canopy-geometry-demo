// Local outlines become triangles in the tile worker. Split at all three edges of
// the 10 m relief triangles, including the SW–NE diagonal used by PlaneGeometry.
// Adjacent tiles use the same metre grid. Intersections do not change graph IDs.
import {readData} from './files.mjs';

function clip(polygon,ax,ay,offset){
  const out=[];
  let a=polygon.at(-1);
  let da=ax*a.x+ay*a.y-offset;
  for(const b of polygon){
    const db=ax*b.x+ay*b.y-offset;
    if(da*db<0){
      const f=da/(da-db);
      out.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f});
    }
    if(db>=0)out.push(b);
    a=b;da=db;
  }
  return out;
}
function range(poly,key,step){
  let lo=Infinity,hi=-Infinity;
  for(const v of poly){lo=Math.min(lo,v[key]);hi=Math.max(hi,v[key]);}
  return [Math.floor(lo/step)*step,Math.ceil(hi/step)*step];
}
function bands(poly,axis,step,callback){
  const [lo,hi]=range(poly,axis,step),u=axis==='x'?1:0,v=1-u;
  for(let i=lo;i<hi;i+=step){
    const left=i===lo?poly:clip(poly,u,v,i);
    if(left.length<3)continue;
    const inside=i+step===hi?left:clip(left,-u,-v,-i-step);
    if(inside.length>=3)callback(inside,i);
  }
}
function split(tri,step,callback){
  bands(tri,'x',step,(p,x)=>{
    bands(p,'y',step,(q,y)=>{
      callback(clip(q,1,-1,x-y));
      callback(clip(q,-1,1,y-x));
    });
  });
}
export function tessellate(T,paths){
  const xy=[],index=[],kinds=[],lookup=new Map();
  const ring=coords=>{
    if(coords.length<6||coords.length%2)throw Error('Invalid ring');
    const a=[];
    for(let j=0;j<coords.length;j+=2){
      const x=coords[j],y=coords[j+1];
      if(!Number.isInteger(x)||!Number.isInteger(y)||Math.max(Math.abs(x),Math.abs(y))>50000)
        throw Error('Invalid outline');
      a.push(new T.Vector2(x*.01,y*.01));
    }
    return a;
  };
  for(const [grade,band,outer,...interior] of paths){
    const contour=ring(outer),holes=interior.map(ring);
    const faces=T.ShapeUtils.triangulateShape(contour,holes);
    const points=contour.concat(...holes);
    const kind=4*grade+band;
    function vertex(p){
      const x=Math.round(p.x*1e5),y=Math.round(p.y*1e5);
      const key=kind+'/'+x+'/'+y;
      let id=lookup.get(key);
      if(id===undefined){
        id=kinds.length;
        xy.push(Math.fround(x/1e5),Math.fround(y/1e5));
        kinds.push(kind);
        lookup.set(key,id);
      }
      return id;
    }
    function polygon(v){
      for(let j=2;j<v.length;j++){
        const a=v[0],b=v[j-1],c=v[j];
        const d=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
        if(Math.abs(d)<1e-7)continue;
        const i=vertex(a),k=vertex(b),l=vertex(c);
        const twice=(xy[2*k]-xy[2*i])*(xy[2*l+1]-xy[2*i+1])-
          (xy[2*k+1]-xy[2*i+1])*(xy[2*l]-xy[2*i]);
        if(Math.abs(twice)>1e-9)index.push(i,twice>0?k:l,twice>0?l:k);
      }
    }
    // A finer, aligned grid follows curved bridge decks. Every cell diagonal
    // still lies on an edge of the coarser relief mesh.
    const step=grade>0&&grade<4?2:10;
    for(const face of faces)split(face.map(i=>points[i]),step,polygon);
  }
  return {roadXY:new Float32Array(xy),roadKind:new Uint8Array(kinds),roadIndex:new Uint32Array(index)};
}

// Extract just the ground indices. The vector and original modes never draw
// the old painted road and new pavement together.
export function background(part,root){
  const drop=new Set(['lane','road','arterial','line']);
  const levels=new Set(),other=new Set([0]);
  for(const g of root.children)for(const item of g.children||[]){
    if(item.kind!=='extrude')continue;
    (drop.has(g.id)?levels:other).add(Math.round(item.params[1]*1000));
  }
  if(!levels.size||[...levels].some(v=>other.has(v)))throw Error('Unexpected road layers');
  const filtered=[];
  for(let j=0;j<part.index.length;j+=3){
    if(!levels.has(Math.round(part.position[part.index[j]*3+2]*1000)))
      filtered.push(part.index[j],part.index[j+1],part.index[j+2]);
  }
  if(!filtered.length||filtered.length===part.index.length)throw Error('Missing road geometry');
  return new part.index.constructor(filtered);
}
export async function prepareRoads(T,job,part,root){
  const records=await readData(job.roadFile);
  return {...tessellate(T,records),groundIndex:background(part,root)};
}
