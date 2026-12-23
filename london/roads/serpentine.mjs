// The landmark deck and the OSM line were registered independently.
// Fit the visible road to this model only. Keep the graph, distance
// fractions, source geometry and turn relations in their original frame.
const scene='36e1dab30745323899158d633626b716d0f297f0830c99aac0012d0d9492b947';
export let fitted=false;
export function useSerpentine(landmarks){
  fitted=landmarks.serpentine_bridge?.sha===scene;
  return fitted;
}

const centreX=1930.90,centreY=-25.05;
const angle=64.1888*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
const east=y=>centreX+(y-centreY)*c/s;
const grade=1827;
const south=-96,north=40;
// West Carriage Drive, the bridge and the first few metres at both ends.
// Coordinates are metres in the London frame, ordered by northing.
const axis=[
  [-96.85,1896.35],[-85.18,1898.16],[-76.30,1900.86],[-70.73,1902.63],
  [24.12,1949.90],[29.50,1953.11],[33.88,1956.64],[38.44,1961.04],[42.56,1966.47]
];
function offset(y){
  if(y<=south||y>=north)return 0;
  let j=1;
  while(axis[j][0]<y)j++;
  const [a,x]=axis[j-1],[b,X]=axis[j];
  const shift=east(y)-(x+(X-x)*(y-a)/(b-a));
  return shift*Math.min(1,(y-south)/6,(north-y)/5);
}
function local(x,y){
  return y>=south&&y<=north&&Math.abs(x-east(y))<12;
}
export function displayX(x,y){
  return fitted&&local(x,y)?x+offset(y):x;
}
export function sourcePoint(p){
  if(!p||!fitted||!local(p.x,p.y))return p;
  return {x:p.x-offset(p.y),y:p.y};
}
export function deckHeight(x,y,z,scale,sample){
  if(!fitted||x<1879||x>1982||y< -115||y>65)return z;
  const u=(x-centreX)*c+(y-centreY)*s,v=(y-centreY)*c-(x-centreX)*s;
  const weight=Math.min(1,(90-Math.abs(u))/20,(13-Math.abs(v))/6);
  if(weight<=0)return z;
  const t=Math.min(1,Math.max(-1,u/60));
  const arch=5.310046+t*(.015564-t*(.278412+.086733*t));
  const landing=u>0?4.54:4.856;
  const h=arch+(landing-arch)*Math.min(1,Math.max(0,(Math.abs(u)-60)/10));
  return z+weight*Math.max(0,sample(centreX,centreY)*scale+h-z);
}

// The signed data has a round cap beneath each end of the older bridge.
// Cut back those two caps and share exact integer-centimetre edge pairs
// between the new strip, both approaches and both sides of the y=0 seam.
export function fitBanks(col,row,records){
  if(col!==5||(row!==3&&row!==4))return records;
  const low=row===3,limit=low?south:north;
  const cx=1500,cy=low?-500:500;
  const [x0,y0]=low?[1902.63,-70.73]:[1949.90,24.12];
  const cm=(x,y)=>[Math.round((x-cx)*100),Math.round((y-cy)*100)];
  const at=y=>[cm(east(y)-3.80,y),cm(east(y)+3.80,y)];
  const edge=cm(0,limit)[1],tip=cm(x0,y0);
  const output=[],ends=[];
  let bridges=0;
  for(const record of records){
    const [g,band,ring]=record;
    if(g===grade){bridges++;continue;}
    const near=()=>ring.some((x,j)=>j%2===0&&Math.hypot(x-tip[0],ring[j+1]-tip[1])<400);
    if(g!==0||band!==1||!near()){output.push(record);continue;}
    if(record.length!==3)throw Error('Changed bridge approaches');
    const kept=[];
    // On the north bank the same outline also includes the return
    // bend east of x=1978 m. Preserve that arm at every northing.
    const outside=(x,y)=>low?y<=edge:y>=edge||x>47800;
    let u=ring.at(-2),v=ring.at(-1);
    for(let j=0;j<ring.length;j+=2){
      const x=ring[j],y=ring[j+1];
      if(outside(u,v)!==outside(x,y)){
        const cut=[Math.round(u+(x-u)*(edge-v)/(y-v)),edge];
        ends.push(cut);kept.push(...cut);
      }
      if(outside(x,y))kept.push(x,y);
      u=x;v=y;
    }
    const trimmed=[0,band,kept];
    trimmed.fine=true;
    output.push(trimmed);
  }
  if(bridges!==1||ends.length!==2)throw Error('Missing bridge contact');
  ends.sort((a,b)=>a[0]-b[0]);
  function strip(g,[p,q],[r,t]){
    const patch=[g,1,[...p,...q,...t,...r]];
    patch.fine=true;
    output.push(patch);
  }
  const bank=at(low?-90:35),entry=at(y0),seam=at(0);
  if(low){
    strip(0,ends,bank);strip(0,bank,entry);strip(grade,entry,seam);
  }else{
    strip(grade,seam,entry);strip(0,entry,bank);strip(0,bank,ends);
  }
  return output;
}
