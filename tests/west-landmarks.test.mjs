import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {westLandmarkJob, westScenes} from '../london/west-landmarks.js';
import {readLocal} from '../london/landmarks.js';

test('West London landmarks use verified editor sources and keep the pinned fallback',async t=>{
  t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
  assert.equal(Object.keys(westScenes).length,41);
  assert.ok(!westScenes.queens_tower);
  for (const [id,{atlasSha:sha}] of Object.entries(westScenes)) {
    const file = 'landmarks/'+id+'/scene.js';
    const original = {id,file,icon:true,core:true,sha};
    const job = westLandmarkJob(original);
    assert.deepEqual(job.fallback,{file,sha});
    assert.equal(job.id,id);
    assert.equal(job.file,id==='royal_albert_hall'?'../scene.js':'../scenes/'+id+'/scene.js');
    await readLocal(job.file,job.sha,job.bytes);
    for (const patch of [{sha:'stale'},{local:true},{icon:false},{core:false}]) {
      const other = {...original,...patch};
      assert.equal(westLandmarkJob(other),other);
    }
  }
});
