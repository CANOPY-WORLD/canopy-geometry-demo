import {westLandmarkJob} from './west-landmarks.js';
import {anchored} from './anchors.js';
import {verified, moduleURL, loadModule} from './source.js?v=tiles1';
import {buildingJob} from './buildings.js?v=tiles1';
import {readLocal} from './landmarks.js';

async function init() {
  const [engine, assembly] = await Promise.all([verified('viewer/engine.js'), verified('assemble.js')]);
  const url = moduleURL(engine);
  try {
    // Resolve the assembler's one relative import from its verified blob.
    const {assemble} = await loadModule(assembly.replace("'./viewer/engine.js'", JSON.stringify(url)));
    const {massing,commands,THREE} = await import(url);
    return {assemble:(scene,job)=>anchored(scene,job,assemble,commands), massing, THREE};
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

async function build(original, assemble, THREE) {
  let job = westLandmarkJob(original);
  if (job.local) {
    try {
      const code = await readLocal(job.file,job.sha,job.bytes);
      const model = assemble((await loadModule(code)).default,job);
      if (!model.parts.length || !model.instances) throw Error('Empty landmark '+job.id);
      if(job.id==='serpentine_bridge')model.bridgeSha=job.sha;
      return model;
    } catch (error) {
      if (!job.fallback) throw error;
      console.warn('Using Atlas scene for '+job.id,error);
      job = {...job,...job.fallback};
    }
  }
  const scene = (await loadModule(await verified(job.file,job.sha))).default;
  if(!job.roads)return assemble(scene,job);
  let root;
  const payload=assemble(cmd=>root=scene(cmd),job);
  try {
    const {prepareRoads}=await import('./roads/cut.mjs');
    const part=payload.parts[0];
    Object.assign(part,await prepareRoads(THREE,job,part,root));
  } catch(error) {
    // The verified district remains usable if a road layer is unavailable.
    payload.roadError=String(error);
  }
  return payload;

}

const ready = init();
async function run(event) {
  // The assembler also installs a standalone onmessage during import.
  // Own the first request even if it arrives before init() has resolved.
  event.stopImmediatePropagation();
  const original = event.data;
  try {
    const {assemble, massing, THREE} = await ready;
    let result;
    if (original.proxy) result = await silhouettes(original, massing);
    else {
      let job;
      try {
        job = await buildingJob(original);
        result = await build(job, assemble, THREE);
      } catch (error) {
        // A failed upgrade must not invalidate neighbouring tiles or their claims.
        if (job === original) throw error;
        console.warn('Using Atlas buildings for '+original.id, error);
        result = await build(original, assemble, THREE);
      }
    }
    const buffers = new Set();
    for (const part of result.parts)
      for (const value of Object.values(part)) if (ArrayBuffer.isView(value)) buffers.add(value.buffer);
    self.postMessage(result, [...buffers]);
  } catch (error) { self.postMessage({error:String(error)}); }
}
self.addEventListener('message', run, {capture:true});
