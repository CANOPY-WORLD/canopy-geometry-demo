// Landmarks whose floor replaces the survey ground. One row per landmark.
// outline: counter-clockwise east/north vertices just inside the outer walls.
// inset: width of the step between the original ground and the level floor.
// level: metres above the landmark's own ground sample at (x, y).
export const flats=[
  {id:'victoria_station',x:3905.576,y:-1262.9835,level:-0.15,inset:0.4,outline:[[3842.94,-1206.74],[3845.96,-1208.09],[3842.32,-1216.26],[3839.77,-1215.12],[3827.68,-1242.27],[3828.50,-1242.63],[3826.15,-1247.91],[3825.59,-1247.67],[3814.87,-1271.75],[3876.21,-1299.06],[3865.05,-1324.14],[3938.25,-1356.78],[3933.28,-1367.95],[3948.03,-1370.95],[3959.04,-1346.23],[3959.41,-1346.39],[3971.93,-1320.44],[3971.71,-1320.34],[3988.06,-1283.63],[3986.96,-1283.14],[3995.45,-1264.08],[3994.09,-1263.48],[3992.67,-1258.78],[3993.02,-1258.65],[3973.63,-1206.59],[3927.16,-1185.90],[3919.25,-1203.01],[3911.30,-1199.47],[3911.02,-1200.11],[3902.52,-1196.34],[3895.85,-1193.36],[3896.14,-1192.72],[3883.26,-1186.99],[3882.97,-1187.62],[3867.72,-1180.83],[3868.00,-1180.19],[3860.63,-1176.91],[3858.33,-1179.88],[3855.92,-1178.81],[3853.80,-1183.56],[3854.79,-1184.00],[3853.59,-1191.56],[3850.34,-1190.12]]}
];
const cross=(ax,ay,bx,by)=>ax*by-ay*bx;
function ring(points,inset){
  // Offset every edge inwards and intersect neighbours. Vertices correspond.
  const n=points.length,lines=points.map(([x,y],i)=>{
    const [u,v]=points[(i+1)%n],l=Math.hypot(u-x,v-y),dx=(u-x)/l,dy=(v-y)/l;
    return [x-dy*inset,y+dx*inset,dx,dy];
  });
  return lines.map(([x,y,dx,dy],i)=>{
    const [u,v,ex,ey]=lines[(i+n-1)%n],d=cross(dx,dy,ex,ey);
    if(Math.abs(d)<1e-6)return [x,y];
    const t=cross(u-x,v-y,ex,ey)/d;
    return [x+dx*t,y+dy*t];
  });
}
// Replace the part of a regular ground mesh that lies inside each outline.
// Every triangle that does not touch an outline is copied unchanged. Cut
// triangles share their new vertices with their neighbours, so no T-junctions
// appear. Returns null when no row touches this mesh.
export function flatten(T,geometry,cx,cy,height,rows=flats){
  const pos=geometry.attributes.position,index=geometry.index.array;
  geometry.computeBoundingBox();
  const box=geometry.boundingBox;
  const hit=rows.filter(({outline})=>outline.every(([x,y])=>x-cx>box.min.x&&x-cx<box.max.x&&y-cy>box.min.y&&y-cy<box.max.y));
  if(!hit.length)return null;
  // Each new vertex keeps a source triangle and weights for its attributes.
  const xy=[],from=[],level=[],anchor=[],faces=[],skip=new Set(),made=new Map();
  const base=pos.count;
  function vertex(x,y,tri,low){
    const key=x+','+y+(low?'f':'');
    if(made.has(key))return made.get(key);
    const [a,b,c]=tri,ax=pos.getX(a),ay=pos.getY(a),bx=pos.getX(b)-ax,by=pos.getY(b)-ay,ex=pos.getX(c)-ax,ey=pos.getY(c)-ay;
    const d=cross(bx,by,ex,ey),v=cross(x-ax,y-ay,ex,ey)/d,w=cross(bx,by,x-ax,y-ay)/d;
    const id=base+xy.length;
    xy.push([x,y]);from.push([a,b,c,1-v-w,v,w]);
    level.push(low?low.level:0);anchor.push(low?low.ground:NaN);
    made.set(key,id);return id;
  }
  const point=id=>id<base?new T.Vector2(pos.getX(id),pos.getY(id)):new T.Vector2(...xy[id-base]);
  const area=l=>{let s=0;for(let i=0;i<l.length;i++){const p=point(l[i]),q=point(l[(i+1)%l.length]);s+=cross(p.x,p.y,q.x,q.y)}return s/2};
  function fill(outer,holes=[]){
    const list=[...outer,...holes.flat()];
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(outer.map(point),holes.map(h=>h.map(point)))){
      const t=[list[a],list[b],list[c]];
      if(Math.abs(area(t))>1e-9)faces.push(...(area(t)>0?t:[t[0],t[2],t[1]]));
    }
  }
  for(const row of hit){
    const O=row.outline.map(([x,y])=>[x-cx,y-cy]),I=ring(O,row.inset),n=O.length;
    const inside=(x,y)=>{
      let r=false;
      for(let i=0,j=n-1;i<n;j=i++)if((O[i][1]>y)!==(O[j][1]>y)&&x<(O[j][0]-O[i][0])*(y-O[i][1])/(O[j][1]-O[i][1])+O[i][0])r=!r;
      return r;
    };
    const x0=Math.min(...O.map(p=>p[0])),x1=Math.max(...O.map(p=>p[0])),y0=Math.min(...O.map(p=>p[1])),y1=Math.max(...O.map(p=>p[1]));
    const wall=O.map(()=>[]);            // [t, vertex, source triangle] along each outline edge
    const crossings=new Map();           // one result per mesh edge and outline edge
    const triangles=[];
    function cuts(a,b){
      const p=Math.min(a,b),q=Math.max(a,b),key=p+'_'+q;
      if(crossings.has(key))return crossings.get(key);
      const px=pos.getX(p),py=pos.getY(p),dx=pos.getX(q)-px,dy=pos.getY(q)-py,out=[];
      for(let i=0;i<n;i++){
        const [ux,uy]=O[i],[vx,vy]=O[(i+1)%n],ex=vx-ux,ey=vy-uy,d=cross(dx,dy,ex,ey);
        if(d===0)continue;
        const s=cross(ux-px,uy-py,ex,ey)/d,t=cross(ux-px,uy-py,dx,dy)/d;
        if(s>0&&s<1&&t>0&&t<1)out.push({s,t,i,x:px+dx*s,y:py+dy*s});
      }
      out.sort((k,l)=>k.s-l.s);crossings.set(key,out);return out;
    }
    for(let f=0;f<index.length;f+=3){
      const tri=[index[f],index[f+1],index[f+2]];
      const X=tri.map(k=>pos.getX(k)),Y=tri.map(k=>pos.getY(k));
      if(Math.max(...X)<x0||Math.min(...X)>x1||Math.max(...Y)<y0||Math.min(...Y)>y1)continue;
      const next=new Map(),inTri=(x,y)=>[0,1,2].every(k=>cross(X[(k+1)%3]-X[k],Y[(k+1)%3]-Y[k],x-X[k],y-Y[k])>0);
      let touched=false;
      // Parts of the triangle's own edges outside the outline.
      for(let k=0;k<3;k++){
        const a=tri[k],b=tri[(k+1)%3],c=cuts(a,b),order=a<b?c:[...c].reverse();
        const chain=[a,...order.map(q=>{const id=vertex(q.x,q.y,tri);q.id=id;return id}),b];
        let out=!inside(pos.getX(a),pos.getY(a));
        if(!out||c.length)touched=true;
        for(let i=0;i+1<chain.length;i++,out=!out)if(out)next.set(chain[i],chain[i+1]);
      }
      // Parts of the outline inside the triangle, reversed.
      const marks=new Map();
      for(let k=0;k<3;k++)for(const q of cuts(tri[k],tri[(k+1)%3])){
        if(!marks.has(q.i))marks.set(q.i,[]);
        marks.get(q.i).push([q.t,q.id]);
      }
      for(let i=0;i<n;i++){
        const j=(i+1)%n,l=(marks.get(i)||[]).slice();
        if(inTri(...O[i]))l.push([0,vertex(...O[i],tri)]);
        if(inTri(...O[j]))l.push([1,vertex(...O[j],tri)]);
        if(!l.length)continue;
        touched=true;l.sort((p,q)=>p[0]-q[0]);
        for(const [t,id] of l)wall[i].push([t,id,tri]);
        for(let k=0;k+1<l.length;k+=2)next.set(l[k+1][1],l[k][1]);
      }
      if(!touched)continue;
      skip.add(f);triangles.push([tri,X,Y]);
      const loops=[],left=new Map(next);
      while(left.size){
        const start=left.keys().next().value,loop=[];
        let at=start;
        do{loop.push(at);const to=left.get(at);left.delete(at);at=to}while(at!==start&&left.has(at));
        if(at!==start)throw Error('Open ground cut at '+row.id);
        loops.push(loop);
      }
      const outer=loops.filter(l=>area(l)>0),holes=loops.filter(l=>area(l)<0);
      if(holes.length&&outer.length!==1)throw Error('Ambiguous ground cut at '+row.id);
      for(const l of outer)fill(l,holes);
    }
    // The level floor uses only the inset corners. Along each wall the step
    // fans from those corners to every cut vertex, so all edges are shared.
    const low={level:row.level,ground:height(row.x,row.y)};
    const source=(x,y)=>triangles.find(([,X,Y])=>[0,1,2].every(k=>cross(X[(k+1)%3]-X[k],Y[(k+1)%3]-Y[k],x-X[k],y-Y[k])>=-1e-6))[0];
    const floor=I.map(([x,y])=>vertex(x,y,source(x,y),low));
    for(let i=0;i<n;i++){
      const rim=[],j=(i+1)%n;
      for(const [,id] of wall[i].sort((p,q)=>p[0]-q[0]))if(rim.at(-1)!==id&&!rim.includes(id))rim.push(id);
      for(let k=0;k+1<rim.length;k++)faces.push(rim[k],rim[k+1],floor[i]);
      faces.push(rim.at(-1),floor[j],floor[i]);
    }
    fill(floor);
  }
  const keep=[];
  for(let f=0;f<index.length;f+=3)if(!skip.has(f))keep.push(index[f],index[f+1],index[f+2]);
  return {base,xy,from,level,anchor,index:[...keep,...faces],cut:skip.size};
}
