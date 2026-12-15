import {verified, moduleURL, loadModule} from './source.js';
import {tileSha} from './landmarks.js';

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

async function localScene(job) {
  const url = new URL(job.file, import.meta.url);
  const res = await fetch(url, {mode:'same-origin', signal:AbortSignal.timeout(20000)});
  if (!res.ok) throw Error(job.file+' HTTP '+res.status);
  const bytes = await res.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256',bytes);
  const sha = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
  if (bytes.byteLength !== job.bytes || sha !== job.sha) throw Error('Checksum mismatch for '+job.file);
  return new TextDecoder().decode(bytes);
}

async function build(job, assemble) {
  const code = job.local ? await localScene(job) : await verified(job.file,job.sha);
  const scene = (await loadModule(code)).default;
  if (!job.detail || job.sha !== tileSha || !job.hide.length) return assemble(scene,job);

  // The atlas normally uses massing for claimed buildings. Keep their original
  // roof and facade geometry at close range, even if a replacement fails.
  let root;
  const result = assemble(api => (root = scene(api)),job);
  result.parts = result.parts.filter(part => !part.replacement);
  for (const [group, replacement] of job.hide) {
    const original = root.children.find(g => g.id === group);
    const one = assemble(() => ({...root,children:[original]}),
      {...job,groups:1,profiles:original.children.length,hide:[]});
    for (const part of one.parts) result.parts.push({...part,replacement});
  }
  return result;
}

const ready = init();
async function run({data:job}) {
  try {
    const {assemble, massing} = await ready;
    const result = job.proxy ? await silhouettes(job, massing) : await build(job,assemble);
    const buffers = new Set();
    for (const part of result.parts)
      for (const value of Object.values(part)) if (ArrayBuffer.isView(value)) buffers.add(value.buffer);
    self.postMessage(result, [...buffers]);
  } catch (error) { self.postMessage({error:String(error)}); }
}
// The dependency also exports a standalone worker entry; use only its assembler.
self.onmessage = run;
ready.then(() => { self.onmessage = run; }, () => {});
