import {terrain,place} from './relief.js';
// A single ground texture and instanced high-rise envelopes replace the
// individual kilometre cells at regional scales. See tools/build_overview.py.
export async function overview(T, small) {
  const [map, towers] = await Promise.all([
    new T.TextureLoader().loadAsync(small ? './overview-small.webp?v=height1' : './overview.webp?v=height1'),
    fetch('./skyline.json?v=height1').then(r => r.json())
  ]);
  map.colorSpace = T.SRGBColorSpace;
  const city = new T.Group();
  const land=terrain(T,60000,46000,8000,-2000,small?100:50,new T.MeshBasicMaterial({map,alphaTest:.45,depthWrite:false}),-1);
  land.renderOrder=-20;
  land.name = 'ground';
  city.add(land);
  // Large irregular footprints such as arenas read better on the ground
  // map than as solid rectangular envelopes.
  const compact = towers.filter(([, , w,d]) => w*d <= 9000);
  const blocks = new T.InstancedMesh(new T.BoxGeometry(),
    new T.MeshLambertMaterial({color:0xb9aa97}), compact.length);
  const matrix = new T.Matrix4();
  compact.forEach(([x,y,w,d,h],i) => {
    matrix.makeScale(Math.max(1,w),Math.max(1,d),h).setPosition(x,y,h/2);
    blocks.setMatrixAt(i,matrix);
  });
  blocks.name = 'skyline';
  place(blocks,city,false);
  city.add(blocks);
  return city;
}
