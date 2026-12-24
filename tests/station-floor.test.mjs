import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {config,height,initialize,prepare,terrain} from '../london/relief.js';
import {flats,flatten} from '../london/flat.js';

// The page loads three.js from another repository. These are the few parts of
// it that the ground uses, with the same vertex order as PlaneGeometry.
class Vector2{constructor(x,y){this.x=x;this.y=y}}
class BufferAttribute{
  constructor(array,itemSize){this.array=array;this.itemSize=itemSize;this.count=array.length/itemSize}
  getX(i){return this.array[i*this.itemSize]}
  getY(i){return this.array[i*this.itemSize+1]}
  getZ(i){return this.array[i*this.itemSize+2]}
  setXY(i,x,y){this.array[i*this.itemSize]=x;this.array[i*this.itemSize+1]=y}
  setZ(i,z){this.array[i*this.itemSize+2]=z}
}
class PlaneGeometry{
  constructor(w,h,nx,ny){
    const position=[],uv=[],index=[],row=nx+1;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){position.push(i*w/nx-w/2,h/2-j*h/ny,0);uv.push(i/nx,1-j/ny)}
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const a=j*row+i,b=a+row;
      index.push(a,b,a+1,b,b+1,a+1);
    }
    this.attributes={position:new BufferAttribute(new Float32Array(position),3),uv:new BufferAttribute(new Float32Array(uv),2)};
    this.index={array:index};
  }
  setAttribute(name,value){this.attributes[name]=value}
  setIndex(array){this.index={array}}
  computeBoundingBox(){
    const min={x:Infinity,y:Infinity},max={x:-Infinity,y:-Infinity},p=this.attributes.position;
    for(let i=0;i<p.count;i++){
      min.x=Math.min(min.x,p.getX(i));max.x=Math.max(max.x,p.getX(i));
      min.y=Math.min(min.y,p.getY(i));max.y=Math.max(max.y,p.getY(i));
    }
    this.boundingBox={min,max};
  }
}
class Mesh{constructor(geometry,material){this.geometry=geometry;this.material=material;this.userData={};this.position={set(){}}}}
class Color{
  constructor(hex=0){this.v=[hex>>16&255,hex>>8&255,hex&255].map(n=>n/255)}
  copy(c){this.v=[...c.v];return this}
  lerp(c,t){this.v=this.v.map((n,i)=>n+(c.v[i]-n)*t);return this}
  toArray(a,i){this.v.forEach((n,k)=>{a[i+k]=n})}
}
const turn=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
// Ear clipping for one simple ring. No ground cell surrounds a listed outline.
// Faces are returned clockwise, so the ground code has to turn them itself.
const ShapeUtils={triangulateShape(contour,holes){
  assert.equal(holes.length,0);
  const area=contour.reduce((s,p,i)=>{const q=contour[(i+1)%contour.length];return s+p.x*q.y-p.y*q.x},0);
  const left=contour.map((_,i)=>i),faces=[];
  if(area<0)left.reverse();
  while(left.length>3){
    let best=-1,most=0;
    for(let i=0;i<left.length;i++){
      const ids=[left.at(i-1),left[i],left[(i+1)%left.length]],[a,b,c]=ids.map(k=>contour[k]);
      const size=turn(a,b,c);
      if(size<=most)continue;
      if(left.some(k=>!ids.includes(k)&&turn(a,b,contour[k])>=0&&turn(b,c,contour[k])>=0&&turn(c,a,contour[k])>=0))continue;
      best=i;most=size;
    }
    if(best<0)break; // only collinear points remain
    faces.push([left.at(best-1),left[best],left[(best+1)%left.length]]);
    left.splice(best,1);
  }
  if(left.length===3)faces.push(left);
  return faces.map(([a,b,c])=>[a,c,b]);
}};
const T={Vector2,BufferAttribute,PlaneGeometry,Mesh,Color,ShapeUtils};

const station=flats.find(row=>row.id==='victoria_station'),outline=station.outline;
const inside=(x,y,ring=outline)=>{
  let r=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,ay]=ring[i],[bx,by]=ring[j];
    if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)r=!r;
  }
  return r;
};
const fromWall=(x,y)=>Math.min(...outline.map(([ax,ay],i)=>{
  const [bx,by]=outline[(i+1)%outline.length],dx=bx-ax,dy=by-ay;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
  return Math.hypot(x-ax-t*dx,y-ay-t*dy);
}));
// The two ground meshes that show the station: the 1 km tile and the 4 km sheet.
const grounds=[['1 km tile',1000,3500,-1500,10],['4 km sheet',4000,2000,-2000,40]];
const scales=[0,1,3];
const build=([,size,cx,cy,step])=>terrain(T,size,size,cx,cy,step,{},0);
const corners=(mesh,f)=>[0,1,2].map(k=>{
  const p=mesh.geometry.attributes.position,i=mesh.geometry.index.array[f+k];
  return {x:p.getX(i),y:p.getY(i),z:p.getZ(i)};
});
const show=(mesh,scale)=>{config.scale=scale;mesh.userData.refresh()};
// Height of the drawn ground at a point, from the triangle that covers it.
function surface(mesh,cx,cy){
  const cells=new Map(),index=mesh.geometry.index.array;
  for(let f=0;f<index.length;f+=3){
    const p=corners(mesh,f),X=p.map(q=>q.x+cx),Y=p.map(q=>q.y+cy);
    for(let i=Math.floor(Math.min(...X)/10);i<=Math.floor(Math.max(...X)/10);i++)
      for(let j=Math.floor(Math.min(...Y)/10);j<=Math.floor(Math.max(...Y)/10);j++){
        const key=i+'_'+j;
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(f);
      }
  }
  return (x,y)=>{
    const at={x:x-cx,y:y-cy},found=[];
    for(const f of cells.get(Math.floor(x/10)+'_'+Math.floor(y/10))||[]){
      const [a,b,c]=corners(mesh,f),d=turn(a,b,c),u=turn(b,c,at)/d,v=turn(c,a,at)/d,w=1-u-v;
      if(Math.min(u,v,w)>=-1e-6)found.push(a.z*u+b.z*v+c.z*w);
    }
    assert.ok(found.length,`no ground at ${x}, ${y}`);
    return Math.max(...found);
  };
}

test.before(async()=>{
  const page={},{fetch,document}=globalThis;
  globalThis.document={getElementById:id=>page[id]??={}};
  globalThis.fetch=async url=>new Response(await readFile(new URL('../london/'+url.split('?')[0],import.meta.url)));
  try{
    await initialize();
    await prepare([{x:7,y:2}]);
  }finally{globalThis.fetch=fetch;globalThis.document=document}
  assert.equal(config.scale,1,'terrain pages must load');
});

test('Victoria Station outline is a simple ring around its own ground sample',()=>{
  assert.equal(flats.filter(row=>row.id==='victoria_station').length,1);
  const at=([x,y])=>({x,y}),n=outline.length;
  assert.ok(inside(station.x,station.y));
  assert.ok(outline.reduce((s,[x,y],i)=>{const [u,v]=outline[(i+1)%n];return s+x*v-u*y},0)>0,'counter-clockwise');
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    const [a,b,c,d]=[outline[i],outline[(i+1)%n],outline[j],outline[(j+1)%n]].map(at);
    assert.ok(Math.hypot(a.x-c.x,a.y-c.y)>.1,'corners are distinct');
    if(j===i+1||(j+1)%n===i)continue;
    assert.ok(turn(a,b,c)*turn(a,b,d)>0||turn(c,d,a)*turn(c,d,b)>0,`edges ${i} and ${j} cross`);
  }
});

test('Victoria Station outline lies on the building it levels',async()=>{
  // The simplified station in the distant map, in metres from its tile centre.
  const atlas=await readFile(new URL('../london/atlas/6_2.js',import.meta.url),'utf8');
  const row=atlas.split('\n').find(line=>line.startsWith('mass("victoria_station",'));
  const parts=JSON.parse('['+row.slice(row.indexOf('(')+1,row.lastIndexOf(')'))+']').slice(1);
  const rings=parts.map(([, , ,xy])=>xy.flatMap((x,i)=>i%2?[]:[[x+3500,xy[i+1]-1500]]));
  let all=0,off=0;
  for(let x=3800.5;x<4000;x++)for(let y=-1379.5;y<-1170;y++)if(inside(x,y)){
    all++;
    if(!rings.some(ring=>inside(x,y,ring)))off++;
  }
  assert.ok(all>20000&&all<21300,`the level floor covers ${all} square metres`);
  assert.ok(off<all*.005,`${off} square metres lie outside the station`);
});

for(const ground of grounds){
  const [name,size,cx,cy,step]=ground;
  test(`${name}: triangles are sound and leave no gaps`,()=>{
    const mesh=build(ground),index=mesh.geometry.index.array,edges=new Set();
    const plain=new T.PlaneGeometry(size,size,size/step,size/step).index.array;
    assert.ok(index.length>plain.length,'the station is cut into this mesh');
    for(const scale of scales){
      show(mesh,scale);
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
      let total=0;
      for(let f=0;f<index.length;f+=3){
        const [a,b,c]=corners(mesh,f),up=turn(a,b,c)/2;
        assert.ok(up>1e-6,`triangle ${f/3} has area ${up} in plan`);
        total+=up;
      }
      assert.ok(Math.abs(total-size*size)<.5,`ground covers ${total} square metres`);
    }
    for(let f=0;f<index.length;f+=3)for(let k=0;k<3;k++){
      const key=index[f+k]+'>'+index[f+(k+1)%3];
      assert.ok(!edges.has(key),'an edge is used twice in one direction');
      edges.add(key);
    }
    const p=mesh.geometry.attributes.position,rim=v=>Math.abs(Math.abs(v)-size/2)<1e-3;
    for(const key of edges){
      const [i,j]=key.split('>').map(Number);
      if(edges.has(j+'>'+i))continue;
      assert.ok(rim(p.getX(i))&&p.getX(i)===p.getX(j)||rim(p.getY(i))&&p.getY(i)===p.getY(j),'open edge inside the mesh');
    }
  });

  test(`${name}: level floor inside, original ground outside, at 0, 1 and 3 times relief`,()=>{
    const mesh=build(ground),rows=flats.splice(0);
    let original;
    try{original=build(ground)}finally{flats.push(...rows)}
    const cut=surface(mesh,cx,cy),old=surface(original,cx,cy);
    const count=original.geometry.attributes.position.count;
    for(const scale of scales){
      show(mesh,scale);show(original,scale);
      // Every vertex of the regular grid keeps its place and surveyed height.
      const p=original.geometry.attributes.position;
      for(let i=0;i<count;i++){
        const z=height(p.getX(i)+cx,p.getY(i)+cy,step>10)*scale;
        assert.ok(Math.abs(p.getZ(i)-z)<1e-4,`grid vertex ${i} is ${p.getZ(i)-z} m off`);
      }
      assert.deepEqual(mesh.geometry.attributes.position.array.subarray(0,count*3),original.geometry.attributes.position.array);
      const floor=height(station.x,station.y)*scale+station.level;
      let level=0,outside=0;
      for(let x=3785.13;x<4000;x+=2)for(let y=-1395.21;y<-1145;y+=2){
        const z=cut(x,y),wall=fromWall(x,y);
        if(!inside(x,y)){
          outside++;
          if(wall>.001)assert.ok(Math.abs(z-old(x,y))<1e-3,`ground moved at ${x}, ${y}, scale ${scale}`);
        }else if(wall>station.inset+.001){
          level++;
          assert.ok(Math.abs(z-floor)<1e-3,`floor is ${z-floor} m off at ${x}, ${y}, scale ${scale}`);
        }
      }
      assert.ok(level>4000&&outside>7000);
    }
  });

  test(`${name}: switching relief always returns to the same heights`,()=>{
    const mesh=build(ground),first=new Map();
    for(const scale of [0,1,3,1,0,3,3,0,1]){
      show(mesh,scale);
      const now=mesh.geometry.attributes.position.array.slice();
      if(first.has(scale))assert.deepEqual(now,first.get(scale));
      else first.set(scale,now);
    }
    assert.notDeepEqual(first.get(1),first.get(3));
  });
}

test('ground without a listed outline is not cut',()=>{
  const geometry=new T.PlaneGeometry(1000,1000,100,100);
  assert.equal(flatten(T,geometry,2500,-1500,height),null);
  assert.equal(flatten(T,geometry,3500,-1500,height,[]),null);
});
