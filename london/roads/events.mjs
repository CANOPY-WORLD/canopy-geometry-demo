// Local adapter boundary. No requests to any traffic service. A future
// importer resolves its road references to versioned edge IDs before use.
export function resolveEvent(network,source){
  if(!source.id || !['closed','open'].includes(source.status))throw Error('Missing road event status');
  const start=Date.parse(source.start),end=Date.parse(source.end);
  if(!(end>start))throw Error('Invalid event window');
  const arcs=new Set();
  for(const match of source.matches){
    if(!['forward','reverse','both'].includes(match.direction))throw Error('Missing event direction');
    const links=match.linkID?[network.byID.get(match.linkID)]:network.wayLinks.get(match.osmWay);
    if(!links?.length||links.some(l=>!l))throw Error('Road match outside this network');
    for(const link of links)for(const arc of link.arcs){
      if(match.direction==='both'||(arc.dir>0)===(match.direction==='forward'))arcs.add(arc.id);
    }
  }
  return {...source,start,end,arcs};
}
export function activeClosures(events,instant){
  const when=Date.parse(instant);
  if(!Number.isFinite(when))throw Error('Invalid event time');
  const closed=new Set();
  for(const event of events) {
    if(event.status==='closed'&&event.start<=when&&when<event.end)
      for(const id of event.arcs)closed.add(id);
  }
  return closed;
}
export const bridgeExample={
  id:'simulation-a100-bascule',label:'Simulated closure · Tower Bridge',source:'simulation',
  start:'2026-12-12T13:00:00Z',end:'2026-12-12T15:00:00Z',status:'closed',
  matches:[153173958,97440715].map(osmWay=>({osmWay,direction:'both'}))
};
