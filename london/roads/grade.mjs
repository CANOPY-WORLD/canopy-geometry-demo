// Physical surface models are separate from the graph. Only a source
// junction joins two streets, regardless of elevation or screen position.
import {deckHeight,fitted} from './serpentine.mjs';
let profiles=[],systems=[],levels=[];
export function useGrades(data){
  profiles=[];systems=[];levels=data.levels;
  for(const [key,[x,y,degrees,knots]] of Object.entries(data.profiles)){
    const a=degrees*Math.PI/180;
    profiles[key]={x,y,c:Math.cos(a),s:Math.sin(a),knots};
  }
  for(const [key,[height,ports]]of Object.entries(data.systems)){
    const groups=new Map();
    for(const [x,y,z,r]of ports){
      if(!groups.has(z))groups.set(z,[]);
      groups.get(z).push([x*.01,y*.01,1/r]);
    }
    systems[key]={height,approaches:[...groups]};
  }
}
export const level=link=>link.grade||0;
export const layer=g=>levels[g]||0;
export const buried=g=>layer(g)<0;
export const label=g=>!g?'Surface':buried(g)?'Tunnel / lower level':
  g===4?'Flyover':profiles[g]?'Bridge & approach':'Bridge / upper level';
export function plane(x,y,sample){
  const ox=Math.floor(x/10)*10,oy=Math.floor(y/10)*10;
  const a=(x-ox)*.1,b=(y-oy)*.1;
  const sw=sample(ox,oy),ne=sample(ox+10,oy+10);
  return a>=b ? sw*(1-a)+sample(ox+10,oy)*(a-b)+ne*b
              : sw*(1-b)+sample(ox,oy+10)*(b-a)+ne*a;
}
function ramp(g,x,y){
  const {height,approaches}=systems[g];
  // Equal-height portals share one envelope, so adding a nearby junction
  // does not change the height of an existing takeoff.
  let value=height,weight=1;
  for(const [base,ends] of approaches){
    let t=1;
    for(const [ex,ey,inv] of ends){
      const dx=x-ex,dy=y-ey;
      t=Math.min(t,Math.sqrt(dx*dx+dy*dy)*inv);
    }
    if(t<1e-6)return base;
    const w=1/t-1;
    value+=w*base;weight+=w;
  }
  return value/weight;
}
// Landmark profiles translate with their original foundation sample.
export function altitude(g,x,y,ground,scale,sample){
  const z=ground*scale;
  if(fitted&&(g===0||g===1827))return deckHeight(x,y,z,scale,sample);
  if(!g)return z;
  if(!profiles[g])return z+ramp(g,x,y);
  const {x:cx,y:cy,c,s,knots}=profiles[g];
  const d=(x-cx)*c+(y-cy)*s;
  if(d<=knots[0][0]||d>=knots.at(-1)[0])return z;
  let i=1;
  while(knots[i][0]<d)i++;
  const [u,h]=knots[i-1],[v,k]=knots[i],t=(d-u)/(v-u);
  const origin=g===4?z:sample(cx,cy)*scale;
  const a=h===null?z:origin+h,b=k===null?z:origin+k;
  // At 3× the survey exaggeration can lift the Thames Street junction into
  // the A3 approaches. Keep the two local clearances outside the rigid deck.
  let floor=z;
  if(g===2){
    const south=Math.max(0,Math.min(1,(d+197)/16,(-132-d)/22));
    const north=Math.max(0,Math.min(1,(d-153)/30,(236-d)/28));
    floor+=Math.max(south*4.25,north*3.95);
  }
  if(g===882||g===2045){
    const north=Math.max(0,Math.min(1,(d-110)/28,(knots.at(-1)[0]-d)/12));
    floor+=north*3.8;
  }
  return Math.max(floor,a+(b-a)*t);
}
export function pavement(T,part,cx,cy,sample){
  const {roadXY:xy,roadIndex:index,roadKind:kind}=part;
  const geometry=new T.BufferGeometry();
  const position=new T.BufferAttribute(new Float32Array(kind.length*3),3);
  const rgb=new Float32Array(kind.length*3);
  const palette=[0x98968f,0x777f83,0x565f65,0xefe4c5].map(c=>new T.Color(c));
  const depth=new Float32Array(kind.length);
  const grid=new Float32Array(101*101);
  for(let j=0;j<=100;j++)for(let i=0;i<=100;i++)
    grid[i+101*j]=sample(cx-500+i*10,cy-500+j*10);
  const lookup=(x,y)=>Math.abs(x)>500||Math.abs(y)>500?
    sample(cx+x,cy+y):grid[(x+500)/10+(y+500)/10*101];
  for(let i=0;i<kind.length;i++){
    const x=xy[i*2],y=xy[i*2+1];
    depth[i]=plane(x,y,lookup);
    palette[kind[i]%4].toArray(rgb,i*3);
    position.setXYZ(i,x,y,0);
  }
  geometry.setAttribute('position',position);
  geometry.setAttribute('color',new T.BufferAttribute(rgb,3));
  geometry.setIndex(new T.BufferAttribute(index,1));
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,
    flatShading:true,polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1});
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Carriageways';
  mesh.receiveShadow=true;
  mesh.userData.gradeAt=face=>kind[index[3*face]]>>2;
  let last;
  mesh.userData.redrape=scale=>{
    if(last===scale)return;
    last=scale;
    for(let i=0;i<kind.length;i++){
      const g=kind[i]>>2,band=kind[i]%4;
      const z=altitude(g,xy[2*i]+cx,xy[2*i+1]+cy,depth[i],scale,sample);
      const lift=Math.min(.064,Math.abs(z-depth[i]*scale)*.064);
      position.setZ(i,z+.056+lift+(band===3 ? .036 : 0));
    }
    position.needsUpdate=true;
    geometry.boundingSphere=null;
  };
  mesh.userData.release=()=>{geometry.dispose();material.dispose();};
  return mesh;
}
