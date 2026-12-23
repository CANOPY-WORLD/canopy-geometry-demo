import {readData} from './files.mjs';
import {useGrades} from './grade.mjs';

const catalog={
  path:'catalog.json.gz',raw:661325,bytes:258019,
  sha256:'c9e4966fd76e4d42182ea1191f792140d6fffc1685754e1d466eae194acc68f4',
  gzipSha256:'8a93c8c0077ca380559974cb7d8f97aee5cccbd3ababfe26519e90cdc158c79e'
};
export let covers={};
let current;
export function openCatalog(){
  if(!current)current=readData(catalog).then(data=>{
    if(data.schema!==4||data.region!=='Greater London')throw Error('Unsupported road catalogue');
    useGrades(data);
    covers=data.covers;
    return data;
  }).catch(error=>{current=null;throw error;});
  return current;
}
export async function tileFile({x,y}){
  const data=await openCatalog();
  return data.tiles[x+'_'+y];
}
