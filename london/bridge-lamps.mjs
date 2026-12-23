// These two street lamps use the terrain datum even though they stand on
// Serpentine Bridge. Only this verified deck has the following footway levels.
const deck='36e1dab30745323899158d633626b716d0f297f0830c99aac0012d0d9492b947';
const seats=new Map([
  ['street:b_5_3',{
    sha:'f09c4b9a5f35c81b75748bedab0b8fe6851965ab2608f4f2b08f8914bda676cd',
    from:[1916.20,-54.00],to:[1921.94968,-56.60066,5.30663]
  }],
  ['street:b_5_4',{
    sha:'45e2fd9ea9f6c2957a6bf7ff52aab6dc95ee3d5926db0fd00d5e514fb280712c',
    from:[1944.80,3.30],to:[1949.75913,.89726,5.30043]
  }]
]);

// Recognise the entire assembly by its four centres in the undraped tile.
// Leave it alone if any part is absent or ambiguous, regardless of batch order.
const centres=[[0,0,3.3],[-.4206,-.2097,6.572],[-.9218,-.4596,6.54],[-.9218,-.4596,6.455]];
function findLamp({from:[east,north]},payload,node){
  const parts=new Map();
  for(const [i,part] of payload.parts.entries()){
    if(part.type!=='prop'||!part.matrix)continue;
    const m=part.matrix,mesh=node.children[i];
    for(let j=12;j<m.length;j+=16){
      const x=m[j],y=m[j+1],z=m[j+2];
      if(Math.abs(x-east)>1||Math.abs(y-north)>1)continue;
      for(const centre of centres){
        const [dx,dy,dz]=centre;
        if(Math.hypot(x-east-dx,y-north-dy,z-dz)>.001)continue;
        if(parts.has(centre)||!mesh?.isInstancedMesh)return;
        parts.set(centre,{mesh,j,x,y,z});
      }
    }
  }
  if(parts.size===centres.length)return [...parts.values()];
}

export function bridgeLamps(config,height){
  const lamps=new Map();
  let mounted=false;
  function position(){
    // Use the bridge's single rigid terrain anchor. Start with the original
    // translations on every change of relief so round-off cannot accumulate.
    const anchor=mounted?height(1930.90,-25.05)*config.scale:0;
    for(const {seat,parts} of lamps.values()){
      const [east,north,level]=seat.to;
      for(const {mesh,j,x,y,z} of parts){
        const m=mesh.instanceMatrix.array;
        m[j]=mounted?east+x-seat.from[0]:x;
        m[j+1]=mounted?north+y-seat.from[1]:y;
        m[j+2]=z+(mounted?anchor+level:height(x,y)*config.scale);
        mesh.instanceMatrix.needsUpdate=true;
        mesh.boundingSphere=mesh.boundingBox=null;
      }
    }
  }
  function add(job,payload,node){
    if(job.key==='serpentine_bridge'){
      mounted=payload.bridgeSha===deck;
      if(mounted)position();
      return;
    }
    const seat=seats.get(job.key);
    if(!seat||!job.street||seat.sha!==job.sha)return;
    const parts=findLamp(seat,payload,node);
    if(!parts)return;
    lamps.set(job.key,{seat,parts});
    if(mounted)position();
  }
  function remove(key){
    lamps.delete(key);
    if(key==='serpentine_bridge'&&mounted){
      mounted=false;
      position();
    }
  }
  return {add,remove,refresh(){if(mounted)position();}};
}
