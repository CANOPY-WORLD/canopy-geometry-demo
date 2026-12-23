// The ordinary search state is the incoming directed edge. Extra states
// distinguish only the longer via-way prefixes actually present in OSM.
// Failure links retain shorter restrictions ending at the same junction.
export function compileTurns(rules,n,source,target){
  const states=new Map(),long=[],first=2*n+1;
  const row=(id,code)=>{
    const item={id,code,only:new Set(),ban:new Set(),branches:new Map(),suffix:null};
    states.set(id,item);
    return item;
  };
  for(const [rid,kind,,chains] of rules){
    const only=kind.startsWith('only_');
    for(const codes of chains){
      if(codes.length<2)throw Error('Empty turn '+rid);
      const root=codes[0]+n;
      let at=states.get(root)||row(root,codes[0]);
      for(let j=1;j<codes.length;j++){
        const code=codes[j];
        if(!code||Math.abs(code)>n||target(at.code)!==source(code))throw Error('Broken turn '+rid);
        if(only)at.only.add(code);
        else if(j===codes.length-1)at.ban.add(code);
        if(j===codes.length-1)break;
        if(!at.branches.has(code)){
          const child=row(first+long.length,code);
          long.push(code);
          at.branches.set(code,child);
        }
        at=at.branches.get(code);
      }
    }
  }
  function next(at,code){
    for(let q=at;q;q=q.suffix){
      const child=q.branches.get(code);
      if(child)return child.id;
    }
    return n+code;
  }
  const queue=Array.from(states.values()).filter(a=>a.id<first);
  for(let i=0;i<queue.length;i++){
    const q=queue[i];
    for(const [code,child] of q.branches){
      child.suffix=states.get(next(q.suffix,code))||null;
      queue.push(child);
    }
  }
  function allowed(at,code){
    let required=false,match=false;
    for(let q=at;q;q=q.suffix){
      if(q.ban.has(code))return false;
      if(q.only.size){required=true;if(q.only.has(code))match=true;}
    }
    return !required||match;
  }
  const incoming=id=>id<first?id-n:long[id-first];
  return {states,next,allowed,incoming,size:first+long.length};
}
