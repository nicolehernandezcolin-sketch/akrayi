// Every pattern in the hotel is drawn here, knot by knot, on a small grid and then woven up.
// The vocabulary is Kurdish weaving: latch-hooked diamonds, stepped medallions, running hooks.
import * as THREE from 'three';

export const INK = {
  night: '#12040a', wine: '#2a0610', burgundy: '#4b0a18', madder: '#7a1220', ember: '#a81e24',
  gold: '#c8973f', brass: '#8d6428', ivory: '#e6d5b4', indigo: '#1a2240', rose: '#b4574f',
};

export function rand(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

class Loom {
  constructor(w, h, fill = 0) { this.w = w; this.h = h; this.d = new Uint8Array(w * h).fill(fill); }
  set(x, y, c) { x = ((x % this.w) + this.w) % this.w; y = ((y % this.h) + this.h) % this.h; this.d[y * this.w + x] = c; }
  get(x, y) { return this.d[y * this.w + x]; }
  // stepped, hooked medallion. bands: [[outerRadius, colour], ...] from the outside in
  medallion(cx, cy, bands, { hook = 0, hookLen = 5, pitch = 8, sx = 1, sy = 1, star = 0 } = {}) {
    const R = bands[0][0], M = Math.ceil((R + hookLen + 2) * Math.max(1 / sx, 1 / sy));
    for (let y = -M; y <= M; y++) for (let x = -M; x <= M; x++) {
      const ax = Math.floor(Math.abs(x) * sx), ay = Math.floor(Math.abs(y) * sy);
      const d = (ax >> 1 << 1) + (ay >> 1 << 1), e = Math.abs(ax - ay) + 2;
      if (d < R) { let c = bands[0][1]; for (const b of bands) if (d < b[0]) c = b[1]; if (c) this.set(cx + x, cy + y, c); }
      else if (hook && d < R + hookLen) {
        const m = e % pitch;
        if (m < 2 || (d >= R + hookLen - 2 && m < pitch - 3)) this.set(cx + x, cy + y, hook);
      }
      if (star && Math.max(ax, ay) < 7) {
        const a = Math.max(ax, ay), b = Math.min(ax, ay);
        if ((a < 6 && b < 1) || (a === b && a < 5) || (a > 3 && a < 6 && b < 2)) this.set(cx + x, cy + y, star);
      }
    }
  }
  rosette(cx, cy, a, b) {
    for (const [x, y] of [[0, -2], [0, 2], [-2, 0], [2, 0], [-1, -1], [1, 1], [-1, 1], [1, -1], [0, -3], [0, 3], [-3, 0], [3, 0]]) this.set(cx + x, cy + y, a);
    this.set(cx, cy, b); for (const [x, y] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) this.set(cx + x, cy + y, b);
  }
}

function weave(loom, palette, px, { grain = .1, seed = 3, pile = true, abrash = 0 } = {}) {
  const c = document.createElement('canvas'); c.width = loom.w * px; c.height = loom.h * px;
  const g = c.getContext('2d'), im = g.createImageData(c.width, c.height), r = rand(seed);
  const rgb = palette.map((p) => { const k = new THREE.Color(p); k.convertLinearToSRGB(); return [k.r * 255, k.g * 255, k.b * 255]; });
  let row = 0;
  for (let y = 0; y < loom.h; y++) {
    if (abrash && r() < .16) row = (r() - .5) * abrash;
    for (let x = 0; x < loom.w; x++) {
      const col = rgb[loom.get(x, y)], k = 1 + row + (r() - .5) * grain * 2;
      for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
        const v = pile ? k * (1 - .28 * Math.pow(Math.abs((i + .5) / px * 2 - 1), 3) - .22 * Math.pow(Math.abs((j + .5) / px * 2 - 1), 3)) : k;
        const o = ((y * px + j) * c.width + x * px + i) * 4;
        im.data[o] = col[0] * v; im.data[o + 1] = col[1] * v; im.data[o + 2] = col[2] * v; im.data[o + 3] = 255;
      }
    }
  }
  g.putImageData(im, 0, 0); return c;
}

export function tex(canvas, { srgb = true, repeat = null, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  if (repeat) t.repeat.set(...repeat);
  return t;
}

// ---- wallpaper: hooked diamonds in flock and gold leaf
function wallpaperLoom() {
  const L = new Loom(96, 128, 0);
  const gem = (x, y) => {
    L.medallion(x, y, [[32, 1], [30, 2], [28, 1], [21, 3], [19, 1], [13, 2], [11, 4], [5, 2]], { hook: 2, hookLen: 7, pitch: 9, star: 0, sy: .82 });
    L.rosette(x, y, 2, 3);
  };
  gem(48, 32); gem(0, 96);
  for (const [x, y] of [[0, 32], [48, 96]]) { L.medallion(x, y, [[13, 3], [11, 0], [8, 1], [4, 2]], { hook: 1, hookLen: 4, pitch: 7 }); }
  for (const [x, y] of [[24, 0], [72, 0], [24, 64], [72, 64]]) L.rosette(x, y, 1, 2);
  return L;
}
export function wallpaper() {
  const L = wallpaperLoom(), px = 8;
  const map = weave(L, ['#38060f', '#480a16', '#8f6630', '#570d1a', '#2b040d'], px, { grain: .05 });
  const mr = weave(L, ['#00e600', '#00ff00', '#0060ff', '#00f400', '#00ff00'], px, { grain: 0, pile: false });
  const bump = weave(L, ['#505050', '#b0b0b0', '#707070', '#c8c8c8', '#303030'], px, { grain: .25 });
  return { map, mr, bump, loom: L };
}
export function wallpaperCSS() { // same paper, small, for the page chrome
  return weave(wallpaperLoom(), ['#2a0510', '#370915', '#6b431f', '#430c18', '#1d030a'], 2, { grain: .04, pile: false });
}

// ---- rugs
function border(L, x0, w, ground, cols) {
  // one band of the frame, travelling round all four sides
  const { w: W, h: H } = L;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.min(x, y, W - 1 - x, H - 1 - y); if (d < x0 || d >= x0 + w) continue;
    const side = d === x || d === W - 1 - x, s = side ? y - H / 2 : x - W / 2, k = d - x0; let c = ground;
    if (w >= 12) {
      const P = 22, u = Math.abs(((s % P) + P) % P - P / 2), v = Math.abs(k - (w - 1) / 2), q = (u >> 1 << 1) + v;
      if (q < 9) c = cols[0]; if (q < 7) c = cols[1]; if (q < 4) c = cols[2]; if (q < 1.6) c = cols[0];
      if (q >= 9 && u > 7 && v < 4 && (v < 1 || u > 9.5)) c = cols[3];
    } else if (w >= 5) {
      const P = 8, u = ((s % P) + P) % P; if ((u < 5 && k === 1) || (u === 4 && k < 4) || (u > 1 && u < 5 && k === 3) || (u === 2 && k === 2)) c = cols[0];
    } else c = ((s >> 1) & 1) ? cols[0] : ground;
    L.set(x, y, c);
  }
}
const RUG = ['#5c0d1a', '#170407', '#8e1a22', '#c08a3a', '#dcc79e', '#1b2444', '#a14a3a', '#3a0711'];
export function rug(kind = 'grand') {
  let L, cfg;
  if (kind === 'grand') {
    L = new Loom(156, 228, 0);
    for (let y = 26; y < 202; y += 13) for (let x = 27; x < 130; x += 13) L.rosette(x + ((y / 13) & 1 ? 6 : 0), y, (x + y) % 3 ? 7 : 6, 3);
    for (const cy of [64, 114, 164]) L.medallion(78, cy, [[44, 1], [42, 3], [40, 5], [33, 4], [31, 2], [23, 3], [21, 7], [14, 4], [12, 5], [6, 3]], { hook: 3, hookLen: 7, pitch: 9, sx: .92, sy: 1.75, star: 4 });
    for (const [x, y] of [[34, 38], [122, 38], [34, 190], [122, 190], [34, 89], [122, 89], [34, 139], [122, 139]]) L.medallion(x, y, [[13, 4], [11, 5], [7, 2], [3, 3]], { hook: 6, hookLen: 4, pitch: 7, sy: 1.1 });
    border(L, 0, 2, 1, [1]); border(L, 2, 5, 7, [3]); border(L, 7, 13, 5, [3, 2, 4, 6]); border(L, 20, 5, 1, [6]);
    cfg = { abrash: .22, px: 8 };
  } else {
    L = new Loom(72, 96, 0);
    for (const cy of [24, 72]) L.medallion(36, cy, [[22, 1], [20, 3], [18, 2], [12, 4], [10, 7], [5, 3]], { hook: 3, hookLen: 5, pitch: 8, sy: .95, star: 4 });
    for (const [x, y] of [[36, 0], [36, 48], [18, 48], [54, 48], [18, 0], [54, 0]]) L.rosette(x, y, 6, 3);
    for (let y = 0; y < 96; y++) for (let k = 0; k < 11; k++) {
      let c = k < 1 ? 1 : k < 2 ? 3 : 7; const u = y % 12, v = k - 2;
      if (k >= 2 && k < 9) { const q = Math.abs(u - 6) + Math.abs(v - 3); c = q < 2 ? 4 : q < 4 ? 3 : 7; } if (k === 9) c = 3; if (k === 10) c = 1;
      L.set(k, y, c); L.set(71 - k, y, c);
    }
    cfg = { abrash: .12, px: 8 };
  }
  return { map: weave(L, RUG, cfg.px, { grain: .13, abrash: cfg.abrash, seed: 11 }), bump: weave(L, RUG.map(() => '#b0b0b0'), 4, { grain: .35 }) };
}

// ---- cloth
export function brocade() {
  const L = new Loom(48, 64, 0);
  for (const [x, y] of [[24, 16], [0, 48]]) { L.medallion(x, y, [[16, 1], [14, 2], [12, 1], [7, 3], [4, 1]], { hook: 1, hookLen: 4, pitch: 7, sy: .85 }); }
  for (const [x, y] of [[0, 16], [24, 48]]) L.rosette(x, y, 1, 3);
  return { map: weave(L, ['#8a6226', '#d9ab57', '#5b0d1a', '#7d1522'], 8, { grain: .16 }), mr: weave(L, ['#0070d8', '#0050ff', '#00d010', '#00d010'], 8, { grain: .1, pile: false }), bump: weave(L, ['#666666', '#e0e0e0', '#404040', '#808080'], 8, { grain: .3 }) };
}
export function hemBand() {
  const L = new Loom(44, 26, 0);
  for (let x = 0; x < 44; x++) { L.set(x, 0, 1); L.set(x, 1, 1); L.set(x, 24, 1); L.set(x, 23, ((x >> 1) & 1) ? 1 : 0); L.set(x, 3, ((x >> 1) & 1) ? 1 : 0); }
  L.medallion(11, 13, [[9, 1], [7, 0], [5, 2], [2, 1]], { hook: 0 }); L.medallion(33, 13, [[9, 1], [7, 0], [5, 2], [2, 1]], { hook: 0 });
  for (const x of [0, 22]) { for (let y = 6; y < 21; y++) L.set(x, y, 1); for (const s of [-1, 1]) { L.set(x + s, 6, 1); L.set(x + 2 * s, 6, 1); L.set(x + 2 * s, 7, 1); L.set(x + s, 20, 1); L.set(x + 2 * s, 20, 1); L.set(x + 2 * s, 19, 1); } }
  // alpha channel carries the gold
  const c = weave(L, ['#000000', '#e0b260', '#a3242a'], 8, { grain: .12 }), g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < im.data.length; i += 4) { const v = L.get((i / 4 % c.width) >> 3, (i / 4 / c.width) >> 3); im.data[i + 3] = v ? 255 : 0; }
  g.putImageData(im, 0, 0); return c;
}
export function noiseNormal(size = 256, kind = 'velvet', seed = 5) {
  const r = rand(seed), h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = r();
    if (kind === 'twill') v = v * .35 + .65 * (.5 + .5 * Math.sin((x + y) * Math.PI / 4));
    if (kind === 'silk') v = v * .5 + .25 * Math.sin(y * Math.PI / 2 + r() * .8);
    if (kind === 'plain') v = v * .4 + .3 * Math.sin(x * Math.PI / 2) + .3 * Math.sin(y * Math.PI / 2);
    h[y * size + x] = v;
  }
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size);
  const at = (x, y) => h[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = at(x - 1, y) - at(x + 1, y), dy = at(x, y - 1) - at(x, y + 1), l = Math.hypot(dx, dy, 1.4), o = (y * size + x) * 4;
    im.data[o] = (dx / l * .5 + .5) * 255; im.data[o + 1] = (dy / l * .5 + .5) * 255; im.data[o + 2] = (1.4 / l * .5 + .5) * 255; im.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
}

// ---- stone and wood
export function marble(base, vein, seed, size = 512) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), r = rand(seed);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 70; i++) { const x = r() * size, y = r() * size, s = 40 + r() * 160, q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, vein + '14'); q.addColorStop(1, vein + '00'); g.fillStyle = q; g.fillRect(0, 0, size, size); }
  for (let i = 0; i < 16; i++) {
    let x = r() * size, y = r() * size, a = .7 + r() * .7; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 60; k++) { a += (r() - .5) * .7; x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y); }
    g.strokeStyle = vein; g.globalAlpha = .08 + r() * .35; g.lineWidth = .5 + r() * r() * 3; g.stroke();
  }
  g.globalAlpha = 1; return c;
}
export function checker() { // 4 x 4 slabs so the veining never obviously repeats
  const S = 1024, n = 4, q = S / n, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const a = [1, 2, 3].map((s) => marble('#1c050a', '#74303a', s)), b = [4, 5, 6].map((s) => marble('#a8916f', '#5a3024', s)), r = rand(9);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const src = ((x + y) & 1 ? a : b)[(x * 2 + y) % 3]; g.save(); g.translate(x * q + q / 2, y * q + q / 2); g.rotate(Math.floor(r() * 4) * Math.PI / 2); g.drawImage(src, r() * 200, r() * 200, 300, 300, -q / 2, -q / 2, q, q); g.restore();
    g.strokeStyle = 'rgba(8,2,4,.75)'; g.lineWidth = 2; g.strokeRect(x * q, y * q, q, q);
  }
  return c;
}
export function wood(base = '#3a130d', dark = '#160503', seed = 4) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const g = c.getContext('2d'), r = rand(seed); g.fillStyle = base; g.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 260; i++) { const x = r() * 256, w = .4 + r() * 2.4, k = r() * 6; g.strokeStyle = dark; g.globalAlpha = .06 + r() * .28; g.lineWidth = w; g.beginPath(); for (let y = 0; y <= 1024; y += 32) g.lineTo(x + Math.sin(y / 160 + k) * 7 + Math.sin(y / 47 + k) * 1.5, y); g.stroke(); }
  g.globalAlpha = 1; return c;
}
export function glow(inner = 'rgba(255,190,110,1)', outer = 'rgba(255,120,60,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, inner); q.addColorStop(.25, inner.replace(/[\d.]+\)$/, '.35)')); q.addColorStop(1, outer); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return c;
}
