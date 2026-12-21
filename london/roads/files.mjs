// Only this dataset follows Atlas release-003. Each publication has its own
// directory. The city and building loaders keep their original revision.
const revision='234558e42f000a359576d7961e8c84b7bb95bd9a';
const directory='roads/tower-bridge/003/';
const hosts=[
  'https://srst-by722.github.io/london-geometry-atlas/',
  'https://raw.githubusercontent.com/SRST-by722/london-geometry-atlas/'+revision+'/'
];
async function hash(bytes){
  const id=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(id),n=>n.toString(16).padStart(2,'0')).join('');
}
async function sized(stream,size){
  const bytes=new Uint8Array(size),reader=stream.getReader();
  let n=0;
  try{
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      if(n+value.length>size)throw Error('Road data too large');
      bytes.set(value,n);
      n+=value.length;
    }
    if(n!==size)throw Error('Incomplete road data');
    return bytes;
  }finally{await reader.cancel().catch(()=>{});}
}
async function decoded(response,meta){
  // A static host may return either a gzip file or an already decoded body.
  let bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes[0]===31&&bytes[1]===139){
    if(bytes.length!==meta.bytes||await hash(bytes)!==meta.gzipSha256)
      throw Error('Road archive checksum mismatch');
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes=await sized(stream,meta.raw);
  }
  if(bytes.length!==meta.raw||await hash(bytes)!==meta.sha256)
    throw Error('Road data checksum mismatch');
  return JSON.parse(new TextDecoder().decode(bytes));
}
export async function readData(meta){
  if(!meta||!/^[a-z0-9_]+\.json(?:\.gz)?$/.test(meta.path))throw Error('Missing road data');
  let failure;
  for(const host of hosts){
    try{
      const response=await fetch(host+directory+meta.path,{
        mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)
      });
      if(!response.ok)throw Error('Road data HTTP '+response.status);
      return await decoded(response,meta);
    }catch(error){failure=error;}
  }
  throw failure;
}
