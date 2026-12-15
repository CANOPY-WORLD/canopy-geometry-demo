import {verified, moduleURL, loadModule} from './source.js';

import {buildingJob} from './buildings.js';

async function init() {
  const [engine, assembly] = await Promise.all([verified('viewer/engine.js'), verified('assemble.js')]);
  const url = moduleURL(engine);
  try {
    // Resolve the assembler's one relative import from its verified blob.
    const {assemble} = await loadModule(assembly.replace("'./viewer/engine.js'", JSON.stringify(url)));
    const {massing} = await import(url);
    return {assemble, massing};
  } finally { URL.revokeObjectURL(url); }
}

// Existing overview modules provide inexpensive silhouettes for West London
// landmarks. Retain each silhouette until the corresponding full mesh arrives.
async function silhouettes(job, massing) {
  const bundle = await import('./atlas/' + (job.x & ~1) + '_' + (job.y & ~1) + '.js');
  const [, blocks] = bundle.default[job.x + '_' + job.y];
  const {landmarks} = massing(blocks);
  return {offset:[0,0,0], parts:Array.from(landmarks, ([replacement, mesh]) => {
    const a = mesh.geometry.attributes;
    return {replacement, type:'mass', position:a.position.array, color:a.color.array, index:mesh.geometry.index.array};
  })};
}

const ready = init();
async function run({data:original}, useDetail = true) {
  try {
    const job = useDetail ? await buildingJob(original) : original;
    const {assemble, massing} = await ready;
    const result = job.proxy ? await silhouettes(job, massing) :
      assemble((await loadModule(await verified(job.file, job.sha))).default, job);
    const buffers = new Set();
    for (const part of result.parts)
      for (const value of Object.values(part)) if (ArrayBuffer.isView(value)) buffers.add(value.buffer);
    self.postMessage(result, [...buffers]);
  } catch (error) {
    if (useDetail && original.status==='base' && original.kind==='buildings') {
      console.warn('Using Atlas buildings for '+original.id,error);
      return run({data:original},false);
    }
    self.postMessage({error:String(error)});
  }
}
// The dependency also exports a standalone worker entry; use only its assembler.
self.onmessage = run;
ready.then(() => { self.onmessage = run; }, () => {});
