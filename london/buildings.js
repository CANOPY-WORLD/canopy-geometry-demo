import {verified} from './source.js?v=tiles1';

// The remote atlas remains the fallback. A row binds one complete local tile
// to the precise atlas tile whose group IDs and order it preserves.
const index = {path:'buildings.json',bytes:331056};
const digest = '778cf087f7e13524a6e2679c9a3ba6896918a4b73fab9aa1f25c5618ffb08d2f';
let catalogue;

export async function buildingJob(original) {
  if (original.status!=='base' || original.kind!=='buildings') return original;
  if (!catalogue) catalogue = verified(index,digest).then(JSON.parse).catch(error => {
    catalogue = null;
    throw error;
  });
  const tile = (await catalogue)[original.id];
  if (!tile || tile.atlasSha!==original.sha) return original;
  // Keep the viewer's visibility claims. Only the source hash and number
  // of building profiles change between these two versions of the tile.
  const file = {path:'buildings/'+original.id+'/scene.js.gz',gzip:true,bytes:tile.bytes};
  return {...original,file,sha:tile.sha,profiles:tile.profiles};
}
