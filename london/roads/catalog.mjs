import {readData} from './files.mjs';
import {useGrades} from './grade.mjs';

const catalog={
  path:'catalog.json',raw:12567,
  sha256:'2a274cb232d9c6fd1625d2ed076733da56e82616240eef7cec6d37e56da01e5c'
};
export const includesCell=({x,y})=>x>=11&&x<=13&&y>=2&&y<=4;
export let covers={};
let current;
export function openCatalog(){
  if(!current)current=readData(catalog).then(data=>{
    if(data.schema!==1)throw Error('Unsupported road catalogue');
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
