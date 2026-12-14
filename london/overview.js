// A single ground texture and instanced high-rise envelopes replace the
// individual kilometre cells at regional scales. See tools/build_overview.py.
export async function overview(T, small) {
  const [map, towers] = await Promise.all([
    new T.TextureLoader().loadAsync(small ? './overview-small.webp' : './overview.webp'),
    fetch('./skyline.json').then(r => r.json())
  ]);
  map.colorSpace = T.SRGBColorSpace;
  const city = new T.Group();
  const land = new T.Mesh(new T.PlaneGeometry(60000,46000),
    new T.MeshBasicMaterial({map,alphaTest:.45}));
  land.position.set(8000,-2000,-1);
  city.add(land);
  const blocks = new T.InstancedMesh(new T.BoxGeometry(),
    new T.MeshLambertMaterial({color:0xdac4a7}), towers.length);
  const matrix = new T.Matrix4();
  towers.forEach(([x,y,w,d,h],i) => {
    matrix.makeScale(Math.max(1,w),Math.max(1,d),h).setPosition(x,y,h/2);
    blocks.setMatrixAt(i,matrix);
  });
  city.add(blocks);
  return city;
}
