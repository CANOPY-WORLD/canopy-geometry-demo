// A short vertical profile is a rendering model, never a routing connection.
// All grade decisions use the original way ID, including the two sections
// of the A100 tagged as passages through the bridge towers.
let systems=[],decks={},ends=[[],[]];
export function useGrades(data){
  systems=data.profiles.map(([x,y,degrees,knots])=>{
    const a=degrees*Math.PI/180;
    return {x,y,c:Math.cos(a),s:Math.sin(a),knots};
  });
  decks=data.decks;
  ends=[[],[]];
  for(const [id,points] of Object.entries(data.entries))ends[decks[id]-5].push(...points);
}
export const level=link=>decks[link.way.id]||0;
export const label=g=>g===5?'Tunnel':g===6?'Bridge':g===4?'Flyover':g?'Bridge & approach':'Surface';
export function plane(x,y,sample){
  const ox=Math.floor(x/10)*10,oy=Math.floor(y/10)*10;
  const a=(x-ox)*.1,b=(y-oy)*.1;
  const sw=sample(ox,oy),ne=sample(ox+10,oy+10);
  return a>=b ? sw*(1-a)+sample(ox+10,oy)*(a-b)+ne*b
              : sw*(1-b)+sample(ox,oy+10)*(b-a)+ne*a;
}
function ramp(g,x,y){
  let d2=400;
  for(const [ex,ey] of ends[g-5]){
    const dx=x-ex,dy=y-ey;
    d2=Math.min(d2,dx*dx+dy*dy);
  }
  return g===5 ? -4.7*Math.sqrt(d2)/20 : 1.35*Math.sqrt(d2)/20;
}
// Nearby bridge approaches meet their local terrain. The three rigid landmark
// decks translate with the same foundation sample as their respective models.
export function altitude(g,x,y,ground,scale,sample){
  const z=ground*scale;
  if(!g)return z;
  if(g>=5)return z+ramp(g,x,y);
  const {x:cx,y:cy,c,s,knots}=systems[g-1];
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
      position.setZ(i,z+.056+(g ? .064 : 0)+(band===3 ? .036 : 0));
    }
    position.needsUpdate=true;
    geometry.boundingSphere=null;
  };
  mesh.userData.release=()=>{geometry.dispose();material.dispose();};
  return mesh;
}
