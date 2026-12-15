import {verified, moduleURL, loadModule} from './source.js?v=tiles1';
import {buildingJob} from './buildings.js?v=tiles1';
import {readLocal} from './landmarks.js';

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

async function build(job, assemble) {
  if (job.local) {
    try {
      const code = await readLocal(job.file,job.sha,job.bytes);
      const model = assemble((await loadModule(code)).default,job);
      if (!model.parts.length || !model.instances) throw Error('Empty landmark '+job.id);
      return model;
    } catch (error) {
      if (!job.fallback) throw error;
      console.warn('Using Atlas scene for '+job.id,error);
      job = {...job,...job.fallback};
    }
  }
  const scene = (await loadModule(await verified(job.file,job.sha))).default;
  if (!job.split?.length) return assemble(scene,job);

  // The atlas normally uses massing for claimed buildings. Keep their original
  // roof and facade geometry at close range, even if a replacement fails.
  let root;
  const result = assemble(api => (root = scene(api)),job);
  const split = new Set(job.split.map(([,id])=>id));
  result.parts = result.parts.filter(part => !split.has(part.replacement));
  for (const [group, replacement] of job.split) {
    const original = root.children.find(g => g.id === group);
    const one = assemble(() => ({...root,children:[original]}),
      {...job,groups:1,profiles:original.children.length,hide:[]});
    for (const part of one.parts) result.parts.push({...part,replacement});
  }
  return result;
}

const ready = init();
async function run({data:original}) {
  try {
    const {assemble, massing} = await ready;
    let result;
    if (original.proxy) result = await silhouettes(original, massing);
    else {
      let job;
      try {
        job = await buildingJob(original);
        result = await build(job, assemble);
      } catch (error) {
        // A failed upgrade must not invalidate neighbouring tiles or their claims.
        if (job === original) throw error;
        console.warn('Using Atlas buildings for '+original.id, error);
        result = await build(original, assemble);
      }
    }
    const buffers = new Set();
    for (const part of result.parts)
      for (const value of Object.values(part)) if (ArrayBuffer.isView(value)) buffers.add(value.buffer);
    self.postMessage(result, [...buffers]);
  } catch (error) { self.postMessage({error:String(error)}); }
}
// The dependency also exports a standalone worker entry; use only its assembler.
self.onmessage = run;
ready.then(() => { self.onmessage = run; }, () => {});
