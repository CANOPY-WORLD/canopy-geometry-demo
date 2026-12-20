import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildingJob} from '../london/buildings.js';
import {verified} from '../london/source.js';

test('the pilot cell keeps all group IDs and uses the editable scene in both modes',async t=>{
  t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(new URL(url))));
  const base = {id:'b_1_2',groups:907,profiles:920,status:'core',kind:'buildings',
    sha:'32d3f9b21b687d4c7292a77f0f1175660c9f22c3593ea76090b43b484796f0d7'};
  for (const detail of [true,false]) {
    const job = await buildingJob({...base,detail});
    assert.equal(job.detail,detail);
    assert.equal(job.file.path,'../scenes/b_1_2/scene.js');
    assert.ok(job.file.bytes<=3*1024*1024);
    const text = await verified(job.file,job.sha);
    const groups = [...text.matchAll(/^group\("building_(\d+)"/gm)].map(m=>Number(m[1]));
    assert.deepEqual(groups,Array.from({length:907},(_,i)=>i+1));
    assert.equal((text.match(/house\(/g)||[]).length,job.profiles);
  }
  for (const patch of [{id:'b_1_6'},{groups:906},{sha:'stale'},{kind:'land'}]) {
    const other = {...base,...patch};
    assert.equal(await buildingJob(other),other);
  }
});
