// London district materials. One canvas per finish, drawn and cached on first use.
// The design grid runs left to right and upwards from street level, as do the wall UVs.
(() => {
  const walls = {
    london_stock: ['#b8a17b', '#a89373', '#bda57c', '#9e8a6c'],
    red_brick: ['#8e4b37', '#995540', '#814334', '#a06048'],
    stucco: ['#efeae0', '#f3efe6', '#e9e1cf', '#efe7de', '#f0e4d4'],
    portland_stone: ['#dcd5c4', '#d6cdb9', '#e3dccb', '#dcd5c4'],
    modern_clad: ['#c9c4bb', '#a7a39d', '#d8d2c5', '#8f8b86', '#b9a58b'],
    metal_clad: ['#8d969c', '#a2a8a6', '#6f7f86', '#b9b3a5'],
    concrete: ['#b1ada5', '#a39f97', '#bdb8ae'],
    glass: ['#4e6272', '#425565', '#596c7c', '#485f57'],
    ragstone: ['#8b8573', '#847c6b', '#978f7b'],
    timber: ['#8a6a4a', '#6f5a45'],
  };
  const roofs = {
    flat: ['#8b8a86', '#7c7b78', '#96938c'],
    slate: ['#4c5259', '#565c62', '#44494f'],
    clay: ['#8b4833', '#98573e', '#793e2e'],
    lead: ['#798185'],
  };
  const solids = {
    london_stock: '#b29c76', '#9a9a95': '#9a9a95', black: '#222426', white: '#f7f7f5',
    dark_glass: '#3f5363', dark_steel: '#3d4347', blue: '#2f5d8c', red: '#b4372f', timber: '#8a6a4a',
  };
  const signs = ['#1d3b2f', '#7a1f24', '#1f2f4a', '#2b2b2b', '#c7b28b', '#5a2d4f'];
  // Each character is a bay. Read four bays per level, starting at the lower left.
  // B indicates a roller blind, C a pair of curtains and . clear glass.
  const shades = {
    london_stock: ['...C..B.', 'BB..BCCC', '...BCC..', '..C..C.C'],
    red_brick: ['..CCB..C', 'BC..C...', '.BBB....', '......B.'],
    stucco: ['...B....', 'C.....B.', '.CCB..C.', 'B...B...', '..C....B'],
    portland_stone: ['BB.C....', 'C.CB....', '.C......', 'B.C.B..B'],
    modern_clad: ['.CB..B..', '...B.BB.', '....BBCB', 'CC..CB..', '...C...B'],
    concrete: ['B.C...C.', '.B..B..B', '..CCCC..'],
    glass: ['BC..BC..', '..C.C...', 'CBB....B', '.......C'],
    timber: ['........', '.C..B..B'],
    shop: ['..C.', '.C..', '..B.', '....', '....', '..BC'],
  };

  function paint(kind, style, variant, base) {
    const solid = kind === 'solid', roof = kind === 'roof', shop = kind === 'shop';
    const width = solid ? 1 : roof ? 256 : 512;
    const height = solid ? 1 : shop ? 128 : 256;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.translate(0, height);
    ctx.scale(1, -1);
    function rect(x, y, w, h, colour) {
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, w, h);
    }
    rect(0, 0, width, height, base);
    if (solid) return canvas.toDataURL();

    let seed = 1021 + variant * 997;
    function random() {
      seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
      return seed / 4294967296;
    }
    function tone(colour, scale) {
      const rgb = Number.parseInt(colour.slice(1), 16);
      const channel = shift => Math.round(((rgb >> shift) & 255) * scale);
      return 'rgb(' + [channel(16), channel(8), channel(0)].join(',') + ')';
    }
    function runningBond(w, h, offset, joint, variation, brightness) {
      for (let y = offset, row = 0; y < height; y += h, row++) {
        for (let x = -((row + (roof ? 0 : 1)) % 2) * w / 2; x < width; x += w) {
          rect(x + joint, y + 1, w - 2 * joint, h - 2,
            tone(base, brightness + variation * (2 * random() - 1)));
        }
      }
    }
    if (roof) {
      if (style === 'flat') {
        for (let i = 0; i < 1800; i++)
          rect(Math.floor(random() * width), Math.floor(random() * height), 3, 3,
            random() < .5 ? '#00000009' : '#ffffff09');
        for (let i = 0; i < 7; i++) rect(random() * width, random() * height, 18, 2, '#00000010');
      } else {
        rect(0, 0, width, height, tone(base, .91));
        runningBond(16, style === 'clay' ? 10 : 8, style === 'clay' ? -4 : 0, .5, .065, 1.035);
      }
      return canvas.toDataURL();
    }
    if (style === 'red_brick' || style === 'london_stock') {
      const mortar = style === 'red_brick'
        ? ['#a9806e', '#af8672', '#a37c6c', '#b28b76']
        : ['#c4b497', '#bcad93', '#c6b697', '#b7a88f'];
      rect(0, 0, width, height, mortar[variant]);
      runningBond(10, 4, 0, 1, .045, 1);
      if (style === 'red_brick') rect(0, 129, width, 3, '#ece4d6');
    } else if (style === 'metal_clad') {
      for (let x = 0; x < width; x += 12) {
        rect(x, 0, 3, height, tone(base, 1.04));
        rect(x + 6, 0, 3, height, tone(base, .95));
      }
      rect(0, 220, width, 21, '#3e4b59ba');
    } else if (style === 'ragstone') {
      for (let y = -2; y < height; y += 7) {
        for (let x = -8; x < width;) {
          const w = 8 + Math.floor(random() * 18);
          rect(x, y, w - 3, 5, tone(base, 1.02 + random() * .22));
          x += w;
        }
      }
    } else if (style === 'timber') {
      for (let y = 0; y < height; y += 5) rect(0, y, width, 1, y % 10 ? '#00000012' : '#00000006');
    } else if (style === 'stucco') {
      for (let y = 1; y < 124; y += 10) rect(0, y, width, 1, '#0000000d');
      for (let y = 123; y < height; y += 128) rect(0, y, width, 3, '#00000016');
    } else if (style === 'portland_stone') {
      for (let y = 3; y < height; y += 12) rect(0, y, width, 1, '#0000000d');
    } else if (style === 'modern_clad') {
      for (let x = 0; x < width; x += 64) rect(x, 0, 1, height, '#0000000b');
      for (let y = 26; y < height; y += 128) rect(0, y, width, 3, '#0000001c');
    } else if (style === 'concrete') {
      for (let y = 0; y < height; y += 128) rect(0, y, width, 8, '#00000010');
    }
    if (kind === 'plain' || style === 'metal_clad') return canvas.toDataURL();

    function arch(x, y, r, h, fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x + r, y);
      ctx.arc(x, y + h, r, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
    }
    if (style === 'ragstone') {
      for (const x of [128, 384]) {
        arch(x, 61, 34, 126, '#dcd5c4');
        arch(x, 64, 31, 123, '#3b4650');
      }
      return canvas.toDataURL();
    }

    function pane(x, y, w, h, shade, low, high) {
      const pane = ctx.createLinearGradient(x + w * .75, y, x + w * .25, y + h);
      pane.addColorStop(0, low);
      pane.addColorStop(1, high);
      rect(x, y, w, h, pane);
      if (shade === 'B') rect(x + 1, y + .15*h, w - 2, .7*h, '#dacba899');
      if (shade === 'C') {
        rect(x, y, .28*w, h, '#d8d3c599');
        rect(x + .72*w, y, .28*w, h, '#d8d3c599');
      }
    }
    const sash = {
      london_stock: [20.25, 60.4, 81.5, 4.1, 4.8, '#f4f1ea'],
      red_brick: [23.4, 68, 81.2, 4.2, 4.4, '#f2eee6'],
      stucco: [21, 63, 83.5, 4.2, 4, '#fbfaf6'],
    }[style];
    const layout = shades[style][variant];
    for (let i = 0; i < layout.length; i++) {
      const x = (i % 4) * 128, y = Math.floor(i/4) * 128;
      const shade = layout[i];
      if (sash) {
        const [bottom, w, h, dx, dy, frame] = sash;
        const left = x + 64 - w / 2, sill = y + bottom;
        if (style === 'london_stock') rect(left - .5, sill + h, w + 1, 3.6, '#8d4a33');
        if (style === 'red_brick') {
          rect(left - 1, sill - 1.4, w + 2, 3, '#ece4d6');
          rect(left - 1, sill + h - 1.6, w + 2, 3, '#ece4d6');
        }
        if (style === 'stucco') rect(left - 1, sill + h, w + 2, 4, '#00000010');
        rect(left, sill, w, h, frame);
        pane(left + dx, sill + dy, w - 2*dx, h - 2*dy, shade, '#32414f', '#485d6f');
        rect(x + 62.8, sill, 2.4, h, frame);
        rect(left, sill + h/2 - 1.2, w, 2.4, frame);
      } else if (style === 'portland_stone') {
        rect(x + 28, y + 19, 72, 89, tone(base, .915));
        pane(x + 31, y + 23, 66, 82, shade, '#2b3741', '#3d4e5b');
        rect(x + 63, y + 23, 2, 82, tone(base, .86));
      } else if (style === 'modern_clad') {
        pane(x + 4, y + 28.2, 120, 64, shade, '#2b3741', '#394955');
      } else if (style === 'concrete') {
        pane(x + 15.4, y + 33.2, 97.2, 71.8, shade, '#303b47', '#424f5c');
      } else if (style === 'timber') {
        pane(x + 32, y + 29.5, 64, 70.3, shade, '#32414f', '#485d6f');
      } else if (style === 'glass') {
        pane(x, y, 128, 128, shade, base, tone(base, 1.37));
        rect(x, y + 3, 128, 7, '#101b2a55');
        for (const bar of [0, 64, 128]) rect(x + bar - 1, y, 2, 128, '#c9cfd3');
        for (const edge of [0, 125]) rect(x, y + edge, 128, 3, '#c9cfd3');
      } else if (shop) {
        pane(x + 8, y + 6, 112, 88, shade, '#2b3741', '#374651');
        rect(x + 8, y + 6, 112, 62, '#e4d5ad60');
        rect(x + 3, y + 100, 122, 22, signs[(variant + (i%2) * 3) % 6]);
        rect(x + 20, y + 109, 88, 5, '#ffffffb3');
      }
    }
    return canvas.toDataURL();
  }
  const finishes = globalThis.canopyFinishes ??= {};
  function register(key, kind, style, variant, base) {
    Object.defineProperty(finishes, key, {configurable: true, get() {
      const value = paint(kind, style, variant, base);
      Object.defineProperty(finishes, key, {value, configurable: true});
      return value;
    }});
  }
  for (const [style, variants] of Object.entries(walls)) {
    variants.forEach((base, i) => register('facade:' + style + ':' + i, 'facade', style, i, base));
    if (['london_stock','red_brick','stucco'].includes(style))
      variants.forEach((base, i) => register('bare:' + style + ':' + i, 'plain', style, i, base));
    register('plain:' + style, 'plain', style, 0, variants[0]);
  }
  for (const [style, variants] of Object.entries(roofs))
    variants.forEach((base, i) => register('roof:' + style + ':' + i, 'roof', style, i, base));
  signs.forEach((_, i) => register('shop:' + i, 'shop', 'shop', i, '#d8d0c0'));
  register('trim:stack', 'plain', 'london_stock', 0, walls.london_stock[0]);
  register('plain:shop', 'plain', 'shop', 0, '#d8d0c0');
  for (const [style, colour] of Object.entries(solids))
    register('solid:' + style, 'solid', style, 0, colour);
})();
