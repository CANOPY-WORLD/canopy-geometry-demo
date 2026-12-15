// Use the reviewed release of BoHan Ye's London Geometry Atlas, including
// the Three.js engine derived from the original CANOPY district viewer.
const revision = '02f66f964a0a897f13719cf4c1454fad32a659db';
const hosts = [
  'https://srst-by722.github.io/london-geometry-atlas/',
  'https://raw.githubusercontent.com/SRST-by722/london-geometry-atlas/' + revision + '/'
];
const hashes = {
  'viewer/engine.js':'7357d8617c693b08a56b5ab67d03ae5f90b2d4254b907039c764c5d34ea818e0',
  'viewer/finishes.js':'d423a2c5ca02a13a54600e9446db93a8bb05948c71d64454fd254378e2de535b',
  'assemble.js':'355015bb3aa473a5ce6dd04cb1461979e8202b112ca6b4f722c667f46b91da75',
  'status.json':'ae6409c815c3ea3f6fbac184045c541a9618134b4e4686e6682730a50d17c96e',
  'visibility.json':'5833e3064c73b474134422d94c60d40830b190ded152e1f1c2f6d93dddae0ffe'
};

// Pages serves static gzip files. Some proxies already decode Content-Encoding.
// In either case verify the original length and SHA before importing the module.
async function unpack(bytes, size) {
  const header = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
  if (header[0] !== 0x1f || header[1] !== 0x8b) return bytes;
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const output = new Uint8Array(size);
  let used = 0;
  const reader = stream.getReader();
  while (true) {
    const {done, value:chunk} = await reader.read();
    if (done) break;
    if (used + chunk.length > size) {
      await reader.cancel();
      throw Error('Inflated tile exceeds declared length');
    }
    output.set(chunk, used);
    used += chunk.length;
  }
  if (used !== size) throw Error('Incomplete building tile');
  return output.buffer;
}

export async function verified(path, expected = hashes[path]) {
  // A same-origin descriptor includes a byte count. Atlas paths stay strings.
  const local = typeof path !== 'string';
  const name = local ? path.path : path;
  let reason;
  for (const host of local ? [new URL('./',import.meta.url).href] : hosts) {
    try {
      const response = await fetch(host + name, {mode:local?'same-origin':'cors', credentials:'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(20000)});
      if (!response.ok) throw Error(name + ' HTTP ' + response.status);
      let bytes = await response.arrayBuffer();
      if (local && path.gzip) bytes = await unpack(bytes, path.bytes);
      if (local && bytes.byteLength !== path.bytes) throw Error('Length mismatch for ' + name);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      if (hex !== expected) throw Error('Checksum mismatch for ' + name);
      return new TextDecoder().decode(bytes);
    } catch (error) { reason = error; }
  }
  throw reason;
}

export function moduleURL(code) {
  return URL.createObjectURL(new Blob([code], {type:'text/javascript'}));
}

export async function loadModule(code) {
  const url = moduleURL(code);
  try { return await import(url); }
  finally { URL.revokeObjectURL(url); }
}
