import {pavement} from './roads/grade.mjs';
import {flatten} from './flat.js';
// Local east / north in metres. Page rows run from north to south.
const $=id=>document.getElementById(id);
const indexSha='aee29fcc62e54600caba19835973bddeb770f7c2fcb9d0a8e250c26344eb1368';
const pages=new Map(),pending=new Map();
let manifest,coverage={},overview;
async function verifiedBytes(name,sha,size){
  const r=await fetch('./terrain/'+name+'?v='+sha.slice(0,12),{signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error(name+' HTTP '+r.status);
  let bytes=await r.arrayBuffer();
  const tag=new Uint8Array(bytes,0,2);
  if(tag[0]===31&&tag[1]===139){
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes=await new Response(stream).arrayBuffer();
  }
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  if((size&&bytes.byteLength!==size)||Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==sha)
    throw Error('Invalid terrain data for '+name);
  return bytes;
}
async function load(name){
  const {sha,width,height}=manifest.pages[name];
  const bytes=await verifiedBytes(name+'.gz',sha,width*height*2);
  return {width,values:new Int16Array(bytes)};
}
export async function initialize(){
  try{
    manifest=JSON.parse(new TextDecoder().decode(await verifiedBytes('index.json',indexSha)));
    overview=await load('overview');
    coverage=manifest.tiles;
    $('survey').textContent='EA LiDAR · 50 m';
  }catch(error){
    console.warn('Showing flat London',error);
    $('terrainPanel').textContent='Flat map · Terrain unavailable';
    config.scale=0;
    manifest=null;
  }
}
// Resolve pages before assembling any district meshes. Requests are shared
// across rapid pans. Missing pages stay retryable.
export function prepare(cells){
  if(!overview)return;
  const keys=new Set();
  for(const {x,y} of cells){
    const col=x+18,row=24-y;
    for(const i of [col-.2,col+1.2])for(const j of [row-.2,row+1.2]){
      const key=Math.floor(i/5)+'_'+Math.floor(j/5);
      if(manifest.pages[key]&&!pages.has(key))keys.add(key);
    }
  }
  if(!keys.size)return;
  return Promise.allSettled([...keys].map(key=>{
    if(!pending.has(key)){
      pending.set(key,load(key).then(page=>pages.set(key,page)).finally(()=>pending.delete(key)));
    }
    return pending.get(key);
  })).then(results=>{
    const failure=results.find(r=>r.status==="rejected");
    if(failure)throw failure.reason;
  });
}
function sample(page,u,v){
  const {width:w,values:a}=page;
  const i=u|0,j=v|0,k=j*w+i,s=u-i,t=v-j;
  return ((a[k]*(1-s)+a[k+1]*s)*(1-t)+(a[k+w]*(1-s)+a[k+w+1]*s)*t)*.02;
}
export function height(x,y,coarse=false){
  if(!overview)return 0;
  const u=Math.min(5999.999,Math.max(0,(x+22000)*.1));
  const v=Math.min(4599.999,Math.max(0,(21000-y)*.1));
  const col=Math.floor(u/500),row=Math.floor(v/500);
  const page=!coarse&&pages.get(col+'_'+row);
  return page?sample(page,u-col*500,v-row*500):sample(overview,u/5,v/5);
}
export const config={scale:1,tint:false};
export function probe(x,y){
  if(!overview)return;
  const id='b_'+(Math.floor(x/1000)+4)+'_'+(Math.floor(y/1000)+4);
  const range=coverage[id];
  const key=Math.floor((x+22000)/5000)+'_'+Math.floor((21000-y)/5000);
  $('survey').textContent='EA LiDAR · '+(pages.has(key)?'10':'50')+' m';
  $('measure').textContent=range?height(x,y).toFixed(1)+' m ODN':'Outside coverage';
  $('sample').textContent=range?id+'  ·  '+range[0].toFixed(0)+'–'+range[1].toFixed(0)+' m':'Move over London';
}
const ramp=[[0,0x297578],[15,0x69aba1],[35,0xa3c58e],[65,0xe0d693],[110,0xd3a169],[165,0xa46549],[245,0x724543],[280,0xfff8eb]];
const tint={value:0},shade={value:1};
// Append the cut vertices. Their texture coordinates and shading are weighted
// from the triangle they lie in.
function extend(T,geometry,flat){
  for(const [name,old] of Object.entries(geometry.attributes)){
    const k=old.itemSize,a=new Float32Array((flat.base+flat.xy.length)*k);
    a.set(old.array);
    flat.from.forEach(([p,q,r,u,v,w],i)=>{
      for(let j=0;j<k;j++)a[(flat.base+i)*k+j]=old.array[p*k+j]*u+old.array[q*k+j]*v+old.array[r*k+j]*w;
    });
    geometry.setAttribute(name,new T.BufferAttribute(a,k));
  }
  flat.xy.forEach(([x,y],i)=>geometry.attributes.position.setXY(flat.base+i,x,y));
  geometry.setIndex(flat.index);
}
export function terrain(T,w,h,cx,cy,step,mat,z){
  const geometry=new T.PlaneGeometry(w,h,Math.round(w/step),Math.round(h/step));
  const mesh=new T.Mesh(geometry,mat);
  mesh.position.set(cx,cy,z);
  const pos=geometry.attributes.position;
  const colors=new Float32Array(pos.count*4);
  const palette=ramp.map(([v,c])=>[v,new T.Color(c)]);
  const rgb=new T.Color();
  const field=new Float32Array(pos.count);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)+cx,y=pos.getY(i)+cy;
    const t=height(x,y,step>10);
    field[i]=t;
    const d=Math.max(20,step);
    const slope=(height(x+d,y,step>10)-height(x-d,y,step>10)+height(x,y-d,step>10)-height(x,y+d,step>10))/(2*d);
    const v=Math.min(1.36,Math.max(.56,1+2.9*slope));
    let n=1;
    while(n<palette.length-1 && palette[n][0]<t)n++;
    const [lo,a]=palette[n-1],[hi,b]=palette[n];
    rgb.copy(a).lerp(b,Math.max(0,Math.min(1,(t-lo)/(hi-lo))));
    rgb.toArray(colors,4*i);colors[4*i+3]=v;
  }
  geometry.setAttribute('reliefData',new T.BufferAttribute(colors,4));
  // Level the floor inside listed landmarks. Other meshes stay untouched.
  const flat=flatten(T,geometry,cx,cy,height);
  if(flat)extend(T,geometry,flat);
  mat.onBeforeCompile=s=>{
    s.uniforms.tint=tint;s.uniforms.shade=shade;
    s.vertexShader='attribute vec4 reliefData; varying vec4 relief;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrelief=reliefData;');
    s.fragmentShader='uniform float tint; uniform float shade; varying vec4 relief;\n'+s.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,relief.rgb,tint)*mix(1.0,relief.a,shade);');
  };
  mesh.userData.refresh=()=>{
    const pos=geometry.attributes.position;
    for(let i=0;i<field.length;i++)pos.setZ(i,field[i]*config.scale);
    if(flat)for(let i=0;i<flat.xy.length;i++){
      const [a,b,c,p,q,r]=flat.from[i],g=flat.anchor[i];
      pos.setZ(flat.base+i,(Number.isNaN(g)?field[a]*p+field[b]*q+field[c]*r:g)*config.scale+flat.level[i]);
    }
    pos.needsUpdate=true; geometry.boundingSphere=null;
    tint.value=config.tint ? .81 : 0;
    shade.value=config.scale?1:0;
  };
  mesh.userData.refresh();
  return mesh;
}
// Use the original texture for distant tiles. For detailed roads, redraw the
// non-road background into the same target and switch its geometry atomically.
export function surface(T,renderer,job,original,part,vector){
  const x=job.x*1000-3500,y=job.y*1000-3500;
  const size=job.textureSize;
  const rt=new T.WebGLRenderTarget(size,size,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  rt.texture.colorSpace=T.SRGBColorSpace;
  const cam=new T.OrthographicCamera(-500,500,500,-500,.1,10);
  cam.position.set(x,y,5);
  const scene=new T.Scene();
  const flat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const layer=new T.Mesh(original,flat);
  scene.add(layer);
  function bake(geometry){
    layer.geometry=geometry;
    const previous=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(rt);
      renderer.render(scene,cam);
    }finally{renderer.setRenderTarget(previous)}
  }
  const mat=new T.MeshLambertMaterial({map:rt.texture});
  const mesh=terrain(T,1000,1000,x,y,10,mat,0);
  if(!part?.roadIndex){
    bake(original);
    original.dispose();flat.dispose();
    mesh.userData.release=()=>{rt.dispose();mat.dispose()};
    return mesh;
  }
  const backdrop=new T.BufferGeometry();
  for(const name of ['position','color'])backdrop.setAttribute(name,original.getAttribute(name));
  backdrop.setIndex(new T.BufferAttribute(part.groundIndex,1));
  const road=pavement(T,part,x,y,height);
  mesh.add(road);
  road.userData.refresh=()=>road.userData.redrape(config.scale);
  road.userData.refresh();
  let state;
  mesh.userData.road=road;
  mesh.userData.roadInfo=part.roadInfo;
  mesh.userData.showVectors=enabled=>{
    if(state===enabled)return;
    bake(enabled?backdrop:original);
    road.visible=enabled;
    state=enabled;
  };
  mesh.userData.showVectors(vector);
  mesh.userData.release=()=>{
    road.userData.release();
    original.dispose();backdrop.dispose();flat.dispose();
    rt.dispose();mat.dispose();
  };
  return mesh;
}
export function place(mesh,node,icon,foundations){
  const {x,y,z}=node.position;
  if(icon){
    const dz=height(x,y);
    node.userData.refresh=()=>{node.position.z=z+dz*config.scale};
    return;
  }
  // Keep upper floors rigid and extend the bottom of each wall to the hillside.
  const attribute=mesh.isInstancedMesh?mesh.instanceMatrix:mesh.geometry.attributes.position;
  const a=attribute.array,step=mesh.isInstancedMesh?16:3,start=mesh.isInstancedMesh?12:0;
  let last=0;
  if(foundations){
    let start=0;
    const offsets=new Float32Array(a.length/3);
    for(let k=0;k<foundations.length;k+=3){
      const end=foundations[k];
      const dz=height(x+foundations[k+1],y+foundations[k+2]);
      for(let i=start;i<end;i+=3){
        offsets[i/3]=a[i+2]<.04 ? Math.min(dz,height(x+a[i],y+a[i+1])-.08) : dz;
      }
      start=end;
    }
    mesh.userData.refresh=()=>{
      if(last===config.scale)return;
      for(let i=0;i<offsets.length;i++)a[3*i+2]+=offsets[i]*(config.scale-last);
      attribute.needsUpdate=true;mesh.geometry.boundingSphere=null;
      last=config.scale;
    };
    mesh.userData.refresh();
    return;
  }
  mesh.userData.refresh=()=>{
    const delta=config.scale-last;
    if(!delta)return;
    for(let j=start;j<a.length;j+=step)a[j+2]+=delta*height(x+a[j],y+a[j+1]);
    attribute.needsUpdate=true;mesh.geometry.boundingSphere=null;
    if(mesh.isInstancedMesh)mesh.boundingSphere=null;
    last=config.scale;
  };
  mesh.userData.refresh();
}

// A cross-section along the ground line through the camera target.
// Skip uncovered squares and always label the unexaggerated survey heights.
export function profile(start,end){
  if(!overview)return;
  const points=[],valid=[];
  for(let i=0;i<=228;i++){
    const x=start.x+(end.x-start.x)*i/228,y=start.y+(end.y-start.y)*i/228;
    const id='b_'+(Math.floor(x/1000)+4)+'_'+(Math.floor(y/1000)+4);
    const z=coverage[id]?height(x,y):null;
    points.push(z);
    if(z!==null)valid.push(z);
  }
  const lo=Math.floor(Math.min(...valid)),hi=Math.ceil(Math.max(...valid));
  const ctx=$('transect').getContext('2d');
  ctx.setTransform(2,0,0,2,0,0);
  ctx.clearRect(0,0,232,48);
  $('range').textContent=valid.length?lo+' to '+hi+' m':'Outside map';
  if(!valid.length)return;
  const path=new Path2D();
  let pen=false;
  for(let i=0;i<points.length;i++){
    if(points[i]===null){pen=false;continue}
    const x=i+2,y=44-40*(points[i]-lo)/Math.max(1,hi-lo);
    if(!pen)path.moveTo(x,y);
    else path.lineTo(x,y);
    pen=true;
    ctx.fillStyle='#c6dfcf';ctx.fillRect(x,y,1,46-y);
  }
  ctx.lineWidth=1.4;ctx.strokeStyle='#126154';ctx.stroke(path);
  ctx.strokeStyle='#20443980';ctx.lineWidth=1;ctx.setLineDash([2,2]);
  ctx.beginPath();ctx.moveTo(116,0);ctx.lineTo(116,47);ctx.stroke();ctx.setLineDash([]);
}

// The district surface is a 10 m grid split along the SW-to-NE diagonal.
// Each wall edge is linear between grid and diagonal crossings. Its two
// endpoints alone may miss a hollow halfway along the wall.
function wallFloor(x,y,u,v){
  const dx=u-x,dy=v-y;
  let floor=Math.min(height(x,y),height(u,v));
  function sample(t){
    const e=x+t*dx,n=y+t*dy;
    const a=Math.floor(e/10)*10,b=Math.floor(n/10)*10;
    const s=(e-a)/10,r=(n-b)/10;
    const z=height(a,b)*(1-Math.max(s,r))+height(a+10,b+10)*Math.min(s,r)
      +(s>r?height(a+10,b)*(s-r):height(a,b+10)*(r-s));
    floor=Math.min(floor,z);
  }
  function crossings(p,q){
    for(let d=Math.floor(Math.min(p,q)/10)*10+10;d<Math.max(p,q);d+=10)
      sample((d-p)/(q-p));
  }
  sample(0);sample(1);
  crossings(x,u);crossings(y,v);crossings(x-y,u-v);
  return floor;
}

// The landmark compiler emits unindexed triangles and separate instanced
// details. Leave spans with below-datum geometry on their original support.
export function placeIcon(node){
  place(null,node,true);
  const {x,y,z}=node.position,anchor=height(x,y);
  const edits=[];
  for(const mesh of node.children){
    if(mesh.isInstancedMesh)continue;
    const geometry=mesh.geometry,position=geometry.attributes.position;
    if(!position||geometry.index)continue;
    const a=position.array,base=new Map();
    const key=i=>a[i]+','+a[i+1];
    for(let i=0;i<a.length;i+=9){
      let p=-1,q=-1,n=0;
      for(let k=i;k<i+9;k+=3){
        const h=z+a[k+2];
        if(h<-.0002)return;
        if(Math.abs(h)<.0002){p=q;q=k;n++}
      }
      if(n!==2)continue;
      const floor=wallFloor(x+a[p],y+a[p+1],x+a[q],y+a[q+1])-anchor-z-.08;
      for(const k of [key(p),key(q)])base.set(k,Math.min(base.get(k)??Infinity,floor));
    }
    // All copies of a shared foot must move together, including the bottom cap.
    const changes=[];
    for(let i=0;i<a.length;i+=3){
      if(Math.abs(z+a[i+2])>=.0002)continue;
      const floor=base.get(key(i));
      if(floor<a[i+2])changes.push(i+2,a[i+2],floor);
    }
    if(changes.length)edits.push({geometry,position,changes});
  }
  const refresh=node.userData.refresh;
  let extended=false;
  node.userData.refresh=()=>{
    refresh();
    const active=config.scale===1;
    if(extended===active)return;
    for(const {geometry,position,changes} of edits){
      for(let i=0;i<changes.length;i+=3)
        position.array[changes[i]]=changes[i+(active?2:1)];
      position.needsUpdate=true;
      geometry.boundingSphere=null;
    }
    extended=active;
  };
}
