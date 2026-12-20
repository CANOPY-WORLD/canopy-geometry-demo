// The map and search share catalogue metadata. Scene files load only in district views.
const catalogueSha = 'ab0de65ba2945f6457f6bf0ca1c0dcedc8a135ad27ef820d42c62f9247249f72';

export async function readLocal(file, sha, size) {
  const url = new URL(file, import.meta.url);
  const response = await fetch(url,{mode:'same-origin',signal:AbortSignal.timeout(20000)});
  if (!response.ok) throw Error(file+' HTTP '+response.status);
  const bytes = await response.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256',bytes);
  const hex = Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  if (hex!==sha || (size!=null && bytes.byteLength!==size)) throw Error('Checksum mismatch for '+file);
  return new TextDecoder().decode(bytes);
}

// Each tile hash covers every group expression. Check the entire footprint
// before adding any claims, including the far side of a boundary crossing.
export function registerCatalogue(meta, claims, catalogue) {
  const cells = new Map(meta.cells.map(c=>[c.id,c.sha]));
  const marks = new Map(meta.landmarks.map(m=>[m.id,m]));
  const local = new Set();
  // Survey exceptions stay in the catalogue for review only. Registering
  // either a marker or a claim would place a model over the original.
  const retained = new Set(catalogue.retainOriginal);
  for (const m of catalogue.landmarks) {
    if (retained.has(m.key)) continue;
    const {key:id, name, tile, geometryTiles, worldPose:[x,y], sha, bytes, hide} = m;
    if (!geometryTiles.every(t=>cells.has(t) && cells.get(t)===catalogue.tiles[t])) continue;
    const previous = marks.get(id);
    if (m.upgradeOf) {
      // Reuse the Atlas job and its existing visibility claims. A failed
      // upgrade compiles the previous scene under the same ID.
      if (previous?.sha!==m.upgradeOf) continue;
    } else {
      if (previous || hide.some(h=>claims.get(h.tile)?.some(([g])=>g===h.group))) continue;
      for (const h of hide) {
        if (!claims.has(h.tile)) claims.set(h.tile,[]);
        claims.get(h.tile).push([h.group,id]);
      }
      local.add(id);
    }
    const mark = {id,name,tile,geometryTiles,x,y,sha,bytes,local:true,file:'landmarks/'+id+'/scene.js'};
    if (previous) {
      mark.fallback = {file:previous.file,sha:previous.sha};
      Object.assign(previous,mark,{name:previous.name});
    } else {
      marks.set(id,mark);
      meta.landmarks.push(mark);
    }
  }
  return local;
}

export async function loadCatalogue(meta,claims) {
  const text = await readLocal('landmarks.json',catalogueSha);
  return registerCatalogue(meta,claims,JSON.parse(text));
}
