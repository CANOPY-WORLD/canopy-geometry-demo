import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildingJob} from '../london/buildings.js';
import {fitWallBases,showFootings} from '../london/wall-base.mjs';
import {verified} from '../london/source.js';

// Original Atlas descriptors. A different revision or group list must fall back.
const cells = [
  ['b_1_2',907,920,'32d3f9b21b687d4c7292a77f0f1175660c9f22c3593ea76090b43b484796f0d7'],
  ['b_1_6',793,1103,'0a19fe6bf9f38d8bec91df7963783d458fc7888633f0c5a2b18812e1391a0684'],
  ['b_0_1',490,493,'1664db67d2cd53787260a982b426e9db15284dc1bbd2c4d4f14776a52a955099']
];

for (const [id,groups,profiles,sha] of cells) {
  test(id+' keeps every editable group in both London views',async t=>{
    t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(new URL(url))));
    const base = {id,groups,profiles,sha,status:'core',kind:'buildings',hide:[1]};
    for (const detail of [true,false]) {
      const job = await buildingJob({...base,detail});
      assert.equal(job.detail,detail);
      assert.equal(job.fitBase,id!=='b_1_2');
      assert.deepEqual(job.hide,[1]);
      assert.equal(job.file.path,'../scenes/'+id+'/scene.js');
      assert.ok(job.file.bytes<=3*1024*1024);
      const text = await verified(job.file,job.sha);
      assert.equal(Buffer.byteLength(text),job.file.bytes);
      const names = [...text.matchAll(/^group\("building_(\d+)"/gm)].map(m=>Number(m[1]));
      assert.deepEqual(names,Array.from({length:groups},(_,i)=>i+1));
      assert.equal((text.match(/house\(/g)||[]).length,job.profiles);
    }
    for (const patch of [{id:'other'},{groups:groups-1},{sha:'stale'},{kind:'land'}]) {
      const other = {...base,...patch};
      assert.equal(await buildingJob(other),other);
    }
  });
}

const wall = () => ({
  type:'finish',foundations:new Float32Array([9,0,0]),
  position:new Float32Array([0,0,0, 20,0,0, 20,0,6]),
  normal:new Float32Array([0,-1,0, 0,-1,0, 0,-1,0]),
  color:new Uint8Array([101,96,95, 101,96,95, 101,96,95]),
  uv:new Float32Array([0,0, 1,0, 1,2])
});
const origin = {x:0,y:0,z:0};

test('a hollow between two seated corners gets a continuous wall base without moving the facade',()=>{
  const part = wall(), saved = structuredClone(part);
  const out = fitWallBases(part,origin,x=>x===10?3:5);
  assert.deepEqual(part,saved);
  assert.equal(out.originalCount,3);
  assert.ok(out.position.length>9);
  assert.equal(out.position.length%9,0);
  assert.equal(out.normal.length,out.position.length);
  assert.equal(out.color.length,out.position.length);
  assert.equal(out.uv.length/2,out.position.length/3);
  for (const key of ['position','normal','uv','color'])
    assert.deepEqual(out[key].subarray(0,part[key].length),part[key]);
  const bottom = [];
  for (let i=9; i<out.position.length; i+=3) {
    assert.equal(out.uv[2*(i/3)+1],0);
    if (out.position[i]===10) bottom.push(out.position[i+2]);
  }
  assert.ok(Math.min(...bottom)<3);
  assert.ok(Math.max(...bottom)>4.9);
  assert.equal(fitWallBases(part,origin,()=>5),part);
  const mass = {...part,type:'mass'};
  assert.equal(fitWallBases(mass,origin,()=>5),mass);
});

test('a diagonal terrain seam and negative coordinates are sampled inside the same grid square',()=>{
  const part = wall();
  part.position.set([-10,0,0, 0,-10,0, 0,-10,6]);
  part.foundations.set([9,-10,0]);
  const out = fitWallBases(part,origin,(x,y)=>Math.abs(x-y)*.2);
  let crossed = false;
  for (let i=9; i<out.position.length; i+=3)
    if (out.position[i]===-5 && out.position[i+1]===-5 && out.position[i+2]<0) crossed = true;
  assert.ok(crossed);
});

test('flat and exaggerated views draw exactly the original range',()=>{
  const config = {scale:1}, ranges = [];
  const mesh = {
    userData:{refresh(){}},
    geometry:{attributes:{position:{count:9}},setDrawRange:(first,count)=>ranges.push([first,count])}
  };
  showFootings(mesh,3,config);
  for (const scale of [3,0,1]) {
    config.scale = scale;
    mesh.userData.refresh();
  }
  assert.deepEqual(ranges,[[0,9],[0,3],[0,3],[0,9]]);
});
