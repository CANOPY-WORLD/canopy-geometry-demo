import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {bridgeLamps} from '../london/bridge-lamps.mjs';
import {westScenes} from '../london/west-landmarks.js';

const bridge={key:'serpentine_bridge'};
const source={bridgeSha:westScenes.serpentine_bridge.sha};
const cases=[
  ['5_3',1916.2,-54,1921.94968,-56.60066,5.30663],
  ['5_4',1944.8,3.3,1949.75913,.89726,5.30043]
];
const height=(x,y)=>x/100+y/200;
const close=(a,b)=>assert.ok(Math.abs(a-b)<.0002,`${a} and ${b}`);

async function tile([cell,x,y]){
  const data=await readFile(new URL('../london/details/'+cell+'.js',import.meta.url));
  const job={street:true,key:'street:b_'+cell,sha:createHash('sha256').update(data).digest('hex')};
  const points=[[x,y,3.3],[x-.4206,y-.2097,6.572],[x-.9218,y-.4596,6.54],[x-.9218,y-.4596,6.455]];
  const part=rows=>({type:'prop',matrix:Float32Array.from(rows.flatMap(([a,b,c])=>
    [1,0,0,0,0,1,0,0,0,0,1,0,a,b,c,1]))});
  const parts=[part([[x+.2,y,3.3],points[0]]),part(points.slice(1).reverse())];
  const children=parts.map(p=>({isInstancedMesh:true,instanceMatrix:{array:p.matrix.slice()}}));
  return {job,payload:{parts},node:{children}};
}

test('Serpentine lamps follow the verified deck in either loading order',async()=>{
  for(const [index,entry] of cases.entries()){
    const [,x,y,east,north,level]=entry;
    const {job,payload,node}=await tile(entry);
    const config={scale:1},lamps=bridgeLamps(config,height);
    if(index===0)lamps.add(bridge,source);
    lamps.add(job,payload,node);
    if(index===1)lamps.add(bridge,source);
    for(const scale of [1,3,0,1]){
      config.scale=scale;
      lamps.refresh();
      for(const [i,mesh] of node.children.entries()){
        const a=mesh.instanceMatrix.array,m=payload.parts[i].matrix;
        for(let j=0;j<m.length;j+=16){
          if(i===0&&j===0){assert.deepEqual(a.slice(0,16),m.slice(0,16));continue;}
          assert.deepEqual(a.slice(j,j+12),m.slice(j,j+12));
          close(a[j+12],m[j+12]+east-x);
          close(a[j+13],m[j+13]+north-y);
          close(a[j+14],m[j+14]+level+scale*height(1930.9,-25.05));
        }
      }
    }
    lamps.remove(bridge.key);
    const a=node.children[0].instanceMatrix.array;
    close(a[28],x);close(a[29],y);close(a[30],3.3+height(x,y));
    lamps.remove(job.key);
    lamps.add(bridge,source);
    close(a[28],x);
  }
});

test('Atlas fallback, unfamiliar street files and incomplete or duplicate lamps keep their positions',async()=>{
  for(const change of ['fallback','hash','missing','duplicate','elsewhere']){
    const {job,payload,node}=await tile(cases[0]);
    const m=payload.parts[0].matrix;
    if(change==='hash')job.sha='different';
    if(change==='missing')m[28]+=1;
    if(change==='duplicate')m[12]=m[28];
    if(change==='elsewhere')job.key='street:b_6_3';
    const lamps=bridgeLamps({scale:1},height);
    const before=structuredClone(node);
    lamps.add(job,payload,node);
    lamps.add(bridge,change==='fallback'?{}:source);
    lamps.refresh();
    assert.deepEqual(node,before);
  }
});
