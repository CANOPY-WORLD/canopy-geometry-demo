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
  ['b_0_1',490,493,'1664db67d2cd53787260a982b426e9db15284dc1bbd2c4d4f14776a52a955099'],
  ['b_2_5',734,755,'e5c8fb0f6e4d5ac1a74772f7dc1b5efc3b8d0affe456092c1f11760ea8eff787'],
  ['b_0_5',641,642,'f751fede2fa12f4c96d84039df8d5db802823c6b77c8cc7e9fee5543d6a9a0a5'],
  ['b_2_2',764,791,'4f1e221bc41da276d6529511bf00f2b936fe985ed4a508d6d71694365d72f0e2'],
  ['b_0_7',1412,1442,'6307962a6553a6c04ad5e336273212d64e878eb3900d64c647a69a774246d4a8'],
  ['b_2_3',1298,1406,'7a2c3da7db7b7bfdd049a1edeb8d416de6d2a2641af4cdbbd05cda5966fbcd37'],
  ['b_1_3',1401,1475,'d65df264c57ad1837f77900ef981130ea9a284ef4c5369278993816f111536ea'],
  ['b_6_0',1143,1143,'22be853162e700e86538c679857d30147d424ade7ab80b86e8acc83400d6e0c6'],
  ['b_1_5',154,155,'484b86833bc3557c31ba077e5f8d88a4b43701905c997ce5ddb40a24a2fc9fa9'],
  ['b_3_3',859,864,'5aa32c362f3e53537efe02fa38df6ccd7e31ddc7f155dde701783971bb4f52c7'],
  ['b_7_0',586,615,'ffbb95fdeecb504b079672e0870a7c21aa990a212dfd2bbb7d312cda3e899dac'],
  ['b_2_0',463,463,'4a1f7cf740a22f274903bba7b0cea7cafb37129a8db4b4136b6281b8e62b4b6d'],
  ['b_0_6',467,479,'e928f444aaf15dc861eb1d6550fbb87cc1bc323b8c894a4d082252d969b7c0a7'],
  ['b_4_0',1946,1948,'62c933f6b59690506d0cfaefb48b990658a39777382bce8128c50970186f5991'],
  ['b_2_7',2611,3387,'57e2d7a3f3142f39b2410872ee108ef250c2937e08a0a4ff3eb756b75272a4b8'],
  ['b_1_7',1779,2117,'9d1f5d826b85c5e83a3e3a07a72e52a4cd7121b25d621e9c1dc622576777f3dd'],
  ['b_2_1',1207,1211,'c1b3578d6824af1cb1edfb8abdf3f6735017321450a648c845c7427183d19338'],
  ['b_3_6',3832,5449,'37a72783b03985c286c527ab490fe615a5c6d47ee330744a2a95f039bbcfc95d'],
  ['b_2_4',388,418,'3af231f8202b1a64fe66b79249ce7366937f1993db8db13e0582136bf2ababc0'],
  ['b_4_2',1313,1327,'d4a6c7244e868368abdc8d73b4faf7b8177718a8a530ffc55c0bbd37c333125f'],
  ['b_4_3',1236,1300,'23b260cbbc4792297ff4af2aea94fa5dbc267dbfa555462141b32ddc35e89f9e'],
  ['b_4_4',1889,2006,'e3daf19a9f298c62995f3e48928e9fa20dc42572e8bc3a2f4b423b524a511320'],
  ['b_5_2',1284,1316,'a7fc14337f2d5b0d1d9bdfade010c963e4ce6657e615d67a839aa92f67234332'],
  ['b_5_3',596,626,'135375e58ae739b3b1789d8f9ff60139d1ab0c8782a218301b539f47935373d5'],
  ['b_5_4',1184,1188,'c51bc0bafe245916c6d3b92e3bcd3df3c761c7267f3f8e48488a57fcb600c280'],
  ['b_5_5',1184,1201,'9a230541ac6eb36e7749812be01137b5588e73f34da732d5bcf358d0d69e48d3'],
  ['b_6_2',1723,1781,'86909ed2270c282fedaecfb69d729c66e1e875a79e0a298688941bd43e570e58'],
  ['b_6_3',1115,1253,'a29b33ce0a86bd77a090b80d21e077f9f8f866f28498c9876dcee12d96855351'],
  ['b_6_4',685,706,'6d1116a2ca022bb6c0d13c9f62d6d38fb161781419f004e9da9448cdf3674d1b'],
  ['b_6_5',2162,2302,'a6921c0413776ff551b22da3dc46cdfaf6ab53a0daa596f40c8aa5a8a5baa667'],
  ['b_7_1',143,176,'26f1968c32156f3d62647860eeb211a13c704da620bd90a713055de86b4c7a9c'],
  ['b_7_2',1385,1505,'9f99e4c7b02b842f4b64197335c0dfe6a9cba56fa8ab75f126fc3ca8f135d2c1'],
  ['b_7_3',755,800,'1b7e5a27e3bc77648646192d0ca05c20167847089343232021153082bf180359'],
  ['b_7_4',1592,1773,'d242d8518ecaf560c5dd2c6734a9d1b1e75d907f23a4307c06862a4d2f6038c6'],
  ['b_7_5',1958,2010,'4cafdfae84640fb3cd5c965465702a4779f1da41992d6a1a1d4f21cdd454e80a'],
  ['b_7_6',223,253,'7f9cd7bceedaafbb1056f9896a59a2d741ebf1f3ad514643806504bf3995ec64']
];

for (const [id,groups,profiles,sha] of cells) {
  test(id+' keeps every editable group in both London views',async t=>{
    t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(new URL(url))));
    const base = {id,groups,profiles,sha,status:'core',kind:'buildings',hide:[1]};
    for (const detail of [true,false]) {
      const job = await buildingJob({...base,detail});
      assert.equal(job.detail,detail);
      assert.equal(job.fitBase,id!=='b_1_2' && id!=='b_2_4');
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

test('a wall continues past a grid line where the gap is still positive',()=>{
  const part = wall();
  part.position[3] = part.position[6] = 30;
  const out = fitWallBases(part,origin,x=>x===10 ? 3.5 : x===20 ? 4.91992 : 5);
  const xs = [];
  for (let i=9; i<out.position.length; i+=3) xs.push(out.position[i]);
  assert.ok(Math.max(...xs)>20 && Math.max(...xs)<30);
});

test('a diagonal crossing at a rounded endpoint never emits a collapsed triangle',()=>{
  const part = wall();
  part.position.set([343.7,-153.4,0, 345.2,-154.8,0, 345.2,-154.8,6]);
  const out = fitWallBases(part,origin,(x,y)=>x%10===0 && y%10===0 && x!==0 ? 0 : 1);
  const p = out.position;
  assert.ok(p.length>9);
  for (let i=9; i<p.length; i+=9) {
    const dx = p[i+3]-p[i], dy = p[i+4]-p[i+1], dz = p[i+5]-p[i+2];
    const u = p[i+6]-p[i], v = p[i+7]-p[i+1], w = p[i+8]-p[i+2];
    assert.ok(Math.hypot(dy*w-dz*v, dz*u-dx*w, dx*v-dy*u)>0);
  }
});
