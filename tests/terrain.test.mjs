import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';

const read=name=>readFile(new URL('../london/terrain/'+name,import.meta.url));
const sha=buf=>createHash('sha256').update(buf).digest('hex');
const index=await read('index.json');
const meta=JSON.parse(index);

test('verified terrain pages reproduce the source grid and agree on all borders', async()=>{
  const source=await readFile(new URL('../london/relief.js',import.meta.url),'utf8');
  assert.ok(source.includes(sha(index)));
  assert.equal(Object.keys(meta.tiles).length,1735);
  assert.equal(Object.keys(JSON.parse(await read('sources.json'))).length,93);
  assert.equal(meta.filled,0);
  assert.equal(meta.partial,false);
  const grid=new Int16Array(6001*4601);
  const seen=new Uint8Array(grid.length);
  for(const [key,page] of Object.entries(meta.pages)){
    const bytes=gunzipSync(await read(key+'.gz'));
    assert.equal(bytes.length,page.width*page.height*2);
    assert.equal(sha(bytes),page.sha);
    if(key==='overview')continue;
    const [x,y]=key.split('_').map(Number);
    for(let j=0;j<page.height;j++)for(let i=0;i<page.width;i++){
      const k=(y*500+j)*6001+x*500+i;
      const z=bytes.readInt16LE(2*(j*page.width+i));
      if(seen[k])assert.equal(grid[k],z);
      grid[k]=z;
      seen[k]=1;
    }
  }
  assert.equal(sha(Buffer.from(grid.buffer)),meta.sha256);
  const overview=gunzipSync(await read('overview.gz'));
  for(let y=0;y<=4600;y+=5)for(let x=0;x<=6000;x+=5){
    assert.equal(overview.readInt16LE(2*(y/5*1201+x/5)),grid[y*6001+x]);
  }
  for(const [id,[,,centre]] of Object.entries(meta.tiles)){
    const [,x,y]=id.split('_').map(Number);
    const k=(24-y)*100*6001+(x+18)*100;
    assert.ok(Math.abs(grid[k+50*6002]/50-centre)<.011,id);
    for(let j=0;j<=100;j++)assert.ok(!seen.subarray(k+j*6001,k+j*6001+101).includes(0),id);
  }
});

test('district grid requests are lazy, verified and retryable',async t=>{
  const calls=[];
  let fail=true;
  t.mock.method(globalThis,'fetch',async path=>{
    const name=path.split('?')[0].split('/').at(-1);
    calls.push(name);
    if(fail && /^\d/.test(name))return new Response('bad data');
    return new Response(await read(name));
  });
  const old=globalThis.document;
  globalThis.document={getElementById(){return {}}};
  t.after(()=>{globalThis.document=old});
  const {initialize,prepare,height}=await import('../london/relief.js');
  await initialize();
  assert.deepEqual(calls,['index.json','overview.gz']);
  const cells=[{x:5,y:9}];
  await assert.rejects(prepare(cells),/Invalid terrain/);
  fail=false;
  await prepare(cells);
  assert.equal(prepare(cells),undefined);
  assert.ok(Math.abs(height(1500,5500)-meta.tiles.b_5_9[2])<.011);
});
