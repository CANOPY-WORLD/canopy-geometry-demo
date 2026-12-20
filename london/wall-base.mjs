// A straight wall base can span a hollow even when both ends meet the ground.
// Sample every change of slope on the rendered 10 m SW–NE triangle grid.
function crossings(x,y,u,v) {
  const cuts = [0,1];
  for (const [a,b] of [[x,u],[y,v],[x-y,u-v]]) {
    for (let k = Math.floor(Math.min(a,b)/10)*10+10; k<Math.max(a,b); k+=10)
      cuts.push((k-a)/(b-a));
  }
  return cuts.sort((a,b)=>a-b);
}

function surface(x,y,height) {
  const a = Math.floor(x/10)*10, b = Math.floor(y/10)*10;
  const s = (x-a)/10, t = (y-b)/10;
  return Math.fround(height(a,b))*(1-Math.max(s,t))
    + Math.fround(height(a+10,b+10))*Math.min(s,t)
    + (s>t ? Math.fround(height(a+10,b))*(s-t) : Math.fround(height(a,b+10))*(t-s));
}

// Keep the authored triangles, colours, UVs and anchors in their original order.
// Only append the exposed strip below the foot. Sample the bottom texel row
// so a slope cannot stretch a shopfront or add a row of windows.
export function fitWallBases(part,origin,height) {
  const {position:p,foundations:spans} = part;
  if (part.type!=='finish' || part.index || !spans || origin.z!==0) return part;
  const extra = [], vertices = [];
  const base = i=>Math.abs(p[i+2])<.0002;
  function edge(i,j,anchor) {
    const x = origin.x+p[i], y = origin.y+p[i+1];
    const u = origin.x+p[j], v = origin.y+p[j+1];
    if (x===u && y===v) return;
    // Match the two Float32 roundings in the ordinary building placement.
    const foot = (n,e,h)=>Math.fround(p[n+2]+Math.fround(Math.min(anchor,height(e,h)-.08)));
    const lo = foot(i,x,y), hi = foot(j,u,v);
    const top = t=>lo+(hi-lo)*t;
    const depth = t=>top(t)-surface(x+(u-x)*t,y+(v-y)*t,height);
    const emit = (t,drop)=>{
      extra.push(p[i]+(u-x)*t,p[i+1]+(v-y)*t,top(t)-drop);
      vertices.push([i/3,j/3,t]);
    };
    // Screen whole edges. A small positive depth at the next grid line can
    // still leave the end of an otherwise large exposed section uncovered.
    const stops = crossings(x,y,u,v);
    const depths = stops.map(depth);
    if (!depths.some(gap=>gap>.0001)) return;
    const f32 = Math.fround;
    for (let k=1; k<stops.length; k++) {
      const a = stops[k-1], b = stops[k];
      const da = depths[k-1], db = depths[k];
      if (a===b) continue;
      if (Math.max(da,db)>0) {
        // Clip each span where it enters the ground, with 15 mm overlap.
        const d = da+.015, e = db+.015;
        const left = d>=0 ? a : a+(b-a)*d/(d-e);
        const right = e>=0 ? b : a+(b-a)*d/(d-e);
        // Grid and diagonal crossings may coincide in the actual vertex buffer.
        if (f32(p[i]+(u-x)*left)===f32(p[i]+(u-x)*right)
          && f32(p[i+1]+(v-y)*left)===f32(p[i+1]+(v-y)*right)) continue;
        if (d>0 && f32(top(left))!==f32(top(left)-d)) {
          emit(left,0); emit(left,d); emit(right,Math.max(0,e));
        }
        if (e>0 && f32(top(right))!==f32(top(right)-e)) {
          emit(left,0); emit(right,e); emit(right,0);
        }
      }
    }
  }
  let start = 0;
  for (let k=0; k<spans.length; k+=3) {
    const end = spans[k], anchor = height(origin.x+spans[k+1],origin.y+spans[k+2]);
    for (let i=start; i<end; i+=9) {
      if (base(i) && base(i+3) && p[i+8]>.04) edge(i,i+3,anchor);
      else if (base(i+3) && base(i+6) && p[i+2]>.04) edge(i+3,i+6,anchor);
      else if (base(i+6) && base(i) && p[i+5]>.04) edge(i+6,i,anchor);
    }
    start = end;
  }
  if (!extra.length) return part;
  const position = new Float32Array(p.length+extra.length);
  position.set(p); position.set(extra,p.length);
  const result = {...part,position,originalCount:p.length/3};
  for (const key of ['normal','color','uv']) {
    const src = part[key];
    if (!src) continue;
    const size = key==='uv' ? 2 : 3;
    const dst = new src.constructor(src.length+size*vertices.length);
    dst.set(src);
    let cursor = src.length;
    for (const [a,b,t] of vertices) {
      for (let q=0; q<size; q++) {
        const v = src[a*size+q]*(1-t)+src[b*size+q]*t;
        dst[cursor++] = src.BYTES_PER_ELEMENT===1 ? Math.round(v) : v;
      }
    }
    result[key] = dst;
  }
  return result;
}

// The appended positions already have their True 1× elevations. The original
// anchor spans end before them. Flat and exaggerated views keep their old range.
export function showFootings(mesh,count,config) {
  const refresh = mesh.userData.refresh;
  mesh.userData.refresh = ()=>{
    refresh();
    mesh.geometry.setDrawRange(0,config.scale===1 ? mesh.geometry.attributes.position.count : count);
  };
  mesh.userData.refresh();
}
