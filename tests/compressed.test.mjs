import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync, gunzipSync} from 'node:zlib';
import {verified} from '../london/source.js';
import {buildingJob} from '../london/buildings.js';
import {readLocal, registerCatalogue} from '../london/landmarks.js';

const read = file => readFile(new URL('../london/'+file,import.meta.url));
const index = JSON.parse(await read('buildings.json'));
const id = 'b_14_4';
const tile = index[id];
const original = {id,status:'base',kind:'buildings',sha:tile.atlasSha,split:[['example','id']]};
const path = 'buildings/'+id+'/scene.js.gz';

test('only matching outer building tiles opt in, retaining visibility claims',async t=>{
  let count=0;
  t.mock.method(globalThis,'fetch',async url=>{
    count++;
    assert.match(url,/\/buildings.json$/);
    return new Response(await read('buildings.json'));
  });
  for (const job of [{...original,status:'core'},{...original,kind:'land'}, {proxy:true}])
    assert.equal(await buildingJob(job),job);
  assert.equal(count,0);
  const stale = {...original,sha:'different'};
  assert.equal(await buildingJob(stale),stale);
  const updated = await buildingJob(original);
  assert.equal(count,1);
  assert.equal(updated.split,original.split);
  assert.equal(updated.sha,tile.sha);
  assert.deepEqual(updated.file,{path,gzip:true,bytes:tile.bytes});
});

test('validate original bytes after either browser or worker decompression',async t=>{
  const compressed=await read(path);
  const source=gunzipSync(compressed);
  const file={path,gzip:true,bytes:tile.bytes};
  let body=compressed;
  t.mock.method(globalThis,'fetch',async()=>new Response(body));
  assert.equal(await verified(file,tile.sha),source.toString());
  await assert.rejects(verified({...file,bytes:1},tile.sha),/exceeds/);
  await assert.rejects(verified({...file,bytes:tile.bytes+1},tile.sha),/Incomplete/);
  body=source;
  assert.equal(await verified(file,tile.sha),source.toString());
  body=compressed.subarray(0,compressed.length-4);
  await assert.rejects(verified(file,tile.sha));
  const corrupt=Buffer.from(source);
  corrupt[10]^=1;
  body=gzipSync(corrupt);
  await assert.rejects(verified(file,tile.sha),/Checksum/);
});

test('catalogue and every local landmark match pinned hashes',async t=>{
  t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
  const file=await read('landmarks.json');
  const sha=createHash('sha256').update(file).digest('hex');
  assert.ok((await read('landmarks.js')).toString().includes(sha));
  const {landmarks}=JSON.parse(file);
  assert.equal(landmarks.length,1722);
  for(const m of landmarks)
    await readLocal('landmarks/'+m.key+'/scene.js',m.sha,m.bytes);
});

test('review-only entries leave the original buildings and map unchanged',async ()=>{
  const catalogue = JSON.parse(await read('landmarks.json'));
  const {retainOriginal,landmarks,tiles} = catalogue;
  const meta = {cells:Object.entries(tiles).map(([id,sha])=>({id,sha})),landmarks:[]};
  const claims = new Map();
  const loaded = registerCatalogue(meta,claims,catalogue);
  assert.ok(retainOriginal.length);
  for (const id of retainOriginal) {
    const entry = landmarks.find(m=>m.key===id);
    assert.ok(entry.condition);
    assert.ok(!loaded.has(id));
    assert.ok(!meta.landmarks.some(mark=>mark.id===id));
    for (const {tile,group} of entry.hide)
      assert.ok(!claims.get(tile)?.some(([g])=>g===group));
  }
  assert.ok(loaded.has('zizzi_67'));
});
