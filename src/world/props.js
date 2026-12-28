// The objects guests can touch.
import * as THREE from 'three';
import { mats, mesh, box, cyl, ball, lathe, pipe, scatter, sprite, curtain, archFrame, text, v3, arch } from '../kit.js';
import { rand, tex, INK } from '../textures.js';

// ------------------------------------------------------------------ chandelier
export function chandelier(s = 1) {
  const M = mats(), g = new THREE.Group(), crystals = [], flames = [], cups = [];
  mesh(lathe([[0, .95], [.05, .93], [.09, .8], [.04, .7], [.05, .6], [.16, .5], [.2, .4], [.1, .28], [.06, .1], [.12, -.05], [.26, -.2], [.28, -.3], [.12, -.45], [.05, -.55], [.08, -.62], [0, -.7]]), M.gold, null, g);
  mesh(cyl(.012, .012, 3, 8), M.oldGold, [0, 2.4, 0], g);
  for (const [n, R, y, up] of [[12, 1.15, -.1, .3], [8, .72, .38, .26], [6, .38, .78, .2]]) {
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, c = Math.cos(a), z = Math.sin(a), P = (r, h) => v3(c * r, y + h, z * r);
      mesh(pipe([P(.08, 0), P(R * .4, -.2), P(R * .78, -.16), P(R, .02), P(R, up * .5)], .013, 28, 6), M.gold, null, g);
      cups.push({ p: [c * R, y + up * .5, z * R] }); flames.push({ p: [c * R, y + up * .5 + .22, z * R], s: [1, 2.3, 1] });
      for (let k = 0; k < 4; k++) crystals.push({ p: [c * R, y + up * .3 - .1 - k * .062, z * R], s: k === 3 ? [.95, 1.9, .95] : .62, r: [0, a + k, 0] });
      const b = (i + 1) / n * Math.PI * 2; // swags between the arms
      for (let k = 1; k < 9; k++) { const t = k / 9, d = Math.sin(t * Math.PI); crystals.push({ p: [(c * (1 - t) + Math.cos(b) * t) * R, y + up * .32 - d * .19, (z * (1 - t) + Math.sin(b) * t) * R], s: .5, r: [t * 3, a, 0] }); }
      if (R > 1) for (let k = 0; k < 12; k++) { const t = k / 11; crystals.push({ p: [c * (R * (1 - t) + .1 * t), y - .12 - Math.sin(t * Math.PI * .62) * .62, z * (R * (1 - t) + .1 * t)], s: .55, r: [k, a, 0] }); }
    }
  }
  scatter(lathe([[0, 0], [.045, .01], [.055, .03], [.018, .035], [.016, .17], [0, .17]], 12), M.ivory, cups, g);
  scatter(ball(.018, 8), M.flame, flames, g); scatter(new THREE.OctahedronGeometry(.032), M.crystal, crystals, g);
  sprite(4.6, [0, .25, 0], g, '#ff9a4a', .2); flames.forEach((f, i) => i % 2 || sprite(.34, f.p, g, '#ffb867', .5));
  g.scale.setScalar(s); return g;
}

// ------------------------------------------------------------------ red lampshades with fringe
let FR, SH;
export function fringeLamp(r = .32, h = .34) {
  const M = mats(), g = new THREE.Group();
  if (!FR) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'), q = rand(3); for (let i = 0; i < 512; i += 3) { x.fillStyle = `rgba(${150 + q() * 80},${20 + q() * 20},${22 + q() * 16},1)`; x.fillRect(i, 0, 2, 104 + q() * 24); } FR = tex(c);
    const d = document.createElement('canvas'); d.width = 512; d.height = 128; const y = d.getContext('2d'), k = y.createLinearGradient(0, 0, 0, 128); k.addColorStop(0, '#5c0a0a'); k.addColorStop(.45, '#ff6a2c'); k.addColorStop(1, '#c01d14'); y.fillStyle = k; y.fillRect(0, 0, 512, 128); for (let i = 0; i < 512; i += 32) { y.fillStyle = 'rgba(40,0,0,.5)'; y.fillRect(i, 0, 3, 128); } SH = tex(d);
  }
  const shade = new THREE.MeshStandardMaterial({ map: SH, emissiveMap: SH, emissive: '#ffffff', emissiveIntensity: 1.5, side: THREE.DoubleSide, roughness: 1 });
  mesh(lathe([[r * .42, h], [r * .5, h * .85], [r * .78, h * .35], [r, 0]], 32), shade, null, g, { cast: false });
  mesh(cyl(r, r * .98, h * .75, 48, true), new THREE.MeshStandardMaterial({ map: FR, emissiveMap: FR, emissive: '#ffffff', emissiveIntensity: .8, alphaTest: .4, side: THREE.DoubleSide }), [0, -h * .37, 0], g, { cast: false });
  mesh(new THREE.TorusGeometry(r, .008, 8, 48), M.gold, [0, 0, 0], g, { r: [Math.PI / 2, 0, 0] }); mesh(new THREE.TorusGeometry(r * .42, .008, 8, 32), M.gold, [0, h, 0], g, { r: [Math.PI / 2, 0, 0] });
  mesh(ball(.05), M.flame, [0, h * .2, 0], g, { cast: false }); sprite(r * 5.5, [0, 0, 0], g, '#ff4a22', .3); return g;
}

// ------------------------------------------------------------------ rotary telephone
export function telephone() {
  const M = mats(), g = new THREE.Group(), red = new THREE.MeshPhysicalMaterial({ color: '#4a0410', roughness: .22, clearcoat: 1, clearcoatRoughness: .08 });
  const sq = (pts) => { const q = lathe(pts, 4); q.rotateY(Math.PI / 4); return q; };
  mesh(sq([[0, 0], [.205, 0], [.2, .018], [.18, .03], [.172, .04], [.135, .09], [.1, .135], [.082, .16], [0, .165]]), red, null, g); mesh(sq([[.205, .0], [.212, .009], [.2, .02]]), M.gold, null, g);
  for (const [x, z] of [[-.13, -.13], [.13, -.13], [-.13, .13], [.13, .13]]) mesh(ball(.02), M.gold, [x, .004, z], g);
  // the dial sits on its own drum, facing the caller
  const dial = new THREE.Group(); dial.position.set(0, .112, .128); dial.rotation.x = -.66; g.add(dial);
  mesh(cyl(.094, .08, .09, 48), red, [0, 0, -.049], dial, { r: [Math.PI / 2, 0, 0] }); mesh(cyl(.097, .099, .014, 64), M.gold, null, dial, { r: [Math.PI / 2, 0, 0] });
  const face = document.createElement('canvas'); face.width = face.height = 1024; const c = face.getContext('2d'); c.scale(2, 2); c.fillStyle = '#ecdcb8'; c.fillRect(0, 0, 512, 512); c.textAlign = 'center'; c.textBaseline = 'middle';
  // like the real thing: 1 at the upper right, counting anticlockwise round to 0, with the finger stop in the gap
  const L = ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PRS', 'TUV', 'WXY', 'Z'], R = .0635, stop = 8 * Math.PI / 180, ang = (n) => (60 + (n - 1) * 30) * Math.PI / 180, travel = (n) => ang(n) - stop - .24;
  for (let n = 1; n <= 10; n++) { const a = ang(n), q = R / .09 * 256, x = 256 + Math.cos(a) * q, y = 256 - Math.sin(a) * q; c.font = '40px Gloock'; c.fillStyle = '#2a0610'; c.fillText(String(n % 10), x, y + (L[n - 1] ? 8 : 1)); c.font = '700 14px "Instrument Sans Variable"'; c.fillStyle = '#8a1a22'; c.fillText(L[n - 1], x, y - 19); }
  const ft = tex(face); ft.anisotropy = 8; mesh(new THREE.CircleGeometry(.09, 64), new THREE.MeshStandardMaterial({ map: ft, roughness: .5 }), [0, 0, .0078], dial, { cast: false });
  const wheel = new THREE.Group(); wheel.position.z = .0112; dial.add(wheel);
  const sh = new THREE.Shape().absarc(0, 0, .088, 0, Math.PI * 2); for (let n = 1; n <= 10; n++) { const a = ang(n); sh.holes.push(new THREE.Path().absarc(Math.cos(a) * R, Math.sin(a) * R, .0142, 0, Math.PI * 2, true)); }
  mesh(new THREE.ExtrudeGeometry(sh, { depth: .003, bevelEnabled: true, bevelSize: .0008, bevelThickness: .0008, bevelSegments: 2, curveSegments: 48 }), M.gold, null, wheel, { cast: false });
  mesh(new THREE.CircleGeometry(.036, 48), new THREE.MeshStandardMaterial({ map: text('akrayi', { font: 'Italiana', size: 168, color: '#f0d596', w: 512, h: 512, bg: '#4b0a18' }), roughness: .5 }), [0, 0, .0058], wheel, { cast: false }); mesh(new THREE.TorusGeometry(.036, .002, 8, 48), M.gold, [0, 0, .0058], wheel, { cast: false });
  const finger = mesh(new THREE.TorusGeometry(.0148, .0016, 8, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.2, .5) }), [0, 0, .006], wheel, { cast: false }); finger.visible = false;
  mesh(pipe([[Math.cos(stop) * .1, Math.sin(stop) * .1, .004], [Math.cos(stop) * .097, Math.sin(stop) * .097, .02], [Math.cos(stop) * .075, Math.sin(stop) * .075, .021], [Math.cos(stop) * .056, Math.sin(stop) * .056, .0185]], .0028, 20, 8), M.gold, null, dial, { cast: false });
  // cradle and handset
  for (const s of [-1, 1]) mesh(pipe([[s * .05, .15, -.03], [s * .062, .2, -.03], [s * .085, .215, -.03], [s * .1, .245, -.03]], .009, 20, 8), M.gold, null, g);
  const hs = new THREE.Group(); hs.position.set(0, .232, -.03); g.add(hs);
  mesh(pipe([[-.125, .0, 0], [-.09, .035, 0], [0, .048, 0], [.09, .035, 0], [.125, 0, 0]], .0155, 40, 14), red, null, hs);
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * .132, -.012, 0); e.rotation.z = s * .22; hs.add(e); mesh(lathe([[0, .03], [.018, .028], [.024, .01], [.04, -.012], [.041, -.026], [.03, -.03], [0, -.028]], 28), red, null, e); mesh(new THREE.TorusGeometry(.041, .0028, 8, 32), M.gold, [0, -.02, 0], e, { r: [Math.PI / 2, 0, 0] }); }
  const cord = []; for (let i = 0; i <= 220; i++) { const t = i / 220, a = i * .9; cord.push(v3(-.15 - Math.sin(t * Math.PI) * .13 + Math.cos(a) * .009, .02 + (1 - t) * .19 * (1 - Math.sin(t * Math.PI) * .7) + Math.sin(a) * .009, -.03 - t * .09)); } mesh(pipe(cord, .0028, 700, 5), M.black, null, g);
  g.userData = { wheel, handset: hs, ang, travel, finger, R }; return g;
}

// ------------------------------------------------------------------ gold platter and the five bottles
export function platter() {
  const M = mats(), g = new THREE.Group(), r = rand(5), bottles = [];
  const d = mesh(lathe([[0, .012], [.3, .012], [.36, .02], [.4, .045], [.41, .043], [.37, .012], [.3, 0], [0, 0]], 72), M.gold, null, g); d.scale.z = .68;
  const beads = []; for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; beads.push({ p: [Math.cos(a) * .407, .047, Math.sin(a) * .407 * .68] }); } scatter(ball(.0125, 10), M.gold, beads, g);
  const glass = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .04, metalness: 0, transparent: true, opacity: .82, envMapIntensity: 2.6, clearcoat: 1, emissive: c, emissiveIntensity: .22 });
  const make = [
    () => { const b = new THREE.Group(), m = glass('#b51f2a'); mesh(lathe([[0, 0], [.045, 0], [.062, .02], [.066, .055], [.045, .095], [.016, .108], [.016, .12]], 6), m, null, b); mesh(ball(.024, 14), M.gold, [0, .142, 0], b); mesh(cyl(.018, .018, .012), M.gold, [0, .118, 0], b); return b; },
    () => { const b = new THREE.Group(); mesh(box(.075, .12, .04), glass('#e3a94e'), [0, .06, 0], b); mesh(box(.028, .035, .028), M.lacquer, [0, .142, 0], b); mesh(box(.078, .004, .043), M.gold, [0, .121, 0], b); return b; },
    () => { const b = new THREE.Group(); mesh(lathe([[0, 0], [.03, 0], [.026, .01], [.02, .025], [.04, .06], [.043, .09], [.03, .13], [.012, .15], [.012, .165]], 28), glass('#5b0c1c'), null, b); mesh(lathe([[0, 0], [.014, 0], [.02, .018], [.008, .05], [0, .07]], 16), M.gold, [0, .165, 0], b); return b; },
    () => { const b = new THREE.Group(); const o = mesh(new THREE.OctahedronGeometry(.062), glass('#efc9a0'), [0, .062, 0], b, { s: [1, 1, .62] }); o.material.flatShading = true; mesh(cyl(.012, .014, .02), M.gold, [0, .128, 0], b); mesh(new THREE.OctahedronGeometry(.024), M.gold, [0, .158, 0], b); return b; },
    () => { const b = new THREE.Group(); mesh(cyl(.034, .034, .085, 32), glass('#27305c'), [0, .0425, 0], b); mesh(cyl(.036, .036, .012, 32), M.gold, [0, .09, 0], b); mesh(ball(.034, 20), glass('#27305c'), [0, .1, 0], b); mesh(new THREE.TorusGeometry(.013, .003, 8, 20), M.gold, [0, .146, 0], b); return b; },
  ];
  [[-.22, .03], [-.1, -.1], [.02, .07], [.13, -.08], [.24, .05]].forEach(([x, z], i) => { const b = make[i](); b.position.set(x, .014, z); b.rotation.y = r() * .6 - .3; b.scale.setScalar(1.18); b.userData.bottle = i; g.add(b); bottles.push(b); });
  g.userData = { bottles }; return g;
}
export function roundTable(r = .55, h = .78) {
  const M = mats(), g = new THREE.Group(); mesh(cyl(r, r, .035, 56), M.marble, [0, h, 0], g); mesh(new THREE.TorusGeometry(r, .016, 10, 72), M.gold, [0, h - .004, 0], g, { r: [Math.PI / 2, 0, 0] });
  mesh(lathe([[0, 0], [.28, 0], [.29, .03], [.2, .06], [.08, .12], [.06, .2], [.11, .3], [.12, .38], [.05, .5], [.045, .6], [.12, .72], [.2, .755], [0, .76]], 40), M.wood, null, g); mesh(new THREE.TorusGeometry(.115, .01, 8, 40), M.gold, [0, .34, 0], g, { r: [Math.PI / 2, 0, 0] }); return g;
}

// ------------------------------------------------------------------ the mirror
export function mirrorFrame(w = 1.7, h = 3.1) {
  const M = mats(), g = new THREE.Group(); g.add(archFrame(w + .16, h + .08, .1, .13, M.gold));
  const R = w / 2 + .2, cy = h - w / 2, list = [], gems = []; // hooked diamonds travelling round the frame
  const put = (x, y, a) => { list.push({ p: [x, y, .05], r: [0, 0, a + Math.PI / 4], s: [1, 1, .5] }); gems.push({ p: [x, y, .1], r: [0, 0, a + Math.PI / 4], s: [1, 1, .7] }); };
  for (let y = .15; y < cy; y += .2) { put(-R, y, 0); put(R, y, 0); } for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; put(Math.cos(a) * R, cy + Math.sin(a) * R, a); }
  scatter(box(.075, .075, .08), M.gold, list, g, { cast: true }); scatter(box(.034, .034, .08), new THREE.MeshPhysicalMaterial({ color: '#7a0f1c', roughness: .1, clearcoat: 1, emissive: '#5a0612' }), gems, g);
  const top = new THREE.Group(); top.position.set(0, h + .14, .06); g.add(top); for (let i = -4; i <= 4; i++) mesh(new THREE.OctahedronGeometry(.075), M.gold, [i * .1, .2 - i * i * .012, 0], top, { s: [.42, 2.1 - Math.abs(i) * .3, .4], r: [0, 0, -i * .2] }); mesh(new THREE.OctahedronGeometry(.1), new THREE.MeshPhysicalMaterial({ color: '#9a1424', roughness: .05, clearcoat: 1, emissive: '#700818' }), [0, .1, .08], top, { s: [1, 1.2, .5] });
  mesh(box(w + .62, .14, .32), M.gold, [0, -.02, .06], g); mesh(box(w + .5, .05, .36), M.oldGold, [0, .06, .06], g);
  const s = new THREE.Shape(arch(w, h).map((p) => new THREE.Vector2(...p))), geo = new THREE.ShapeGeometry(s, 24), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h);
  g.userData = { glass: geo, w, h }; return g;
}

// ------------------------------------------------------------------ photobooth
export function photobooth() {
  const M = mats(), g = new THREE.Group(), W = 1.9, H = 2.15, D = 1;
  mesh(box(.95, H, D), M.lacquer, [-.475, H / 2, 0], g); mesh(box(.06, H, D), M.lacquer, [.92, H / 2, 0], g); mesh(box(W, .06, D), M.lacquer, [0, H, 0], g); mesh(box(W, .1, D), M.wood, [0, .05, 0], g); mesh(box(.95, H, .05), M.lacquer, [.45, H / 2, -.47], g);
  const c = curtain([[.02, .75, .42], [.5, .75, .45], [.88, .75, .42]], 1.35, { folds: 7, depth: .035 }); c.castShadow = true; g.add(c); mesh(cyl(.012, .012, .9, 10), M.gold, [.45, 2.09, .43], g, { r: [0, 0, Math.PI / 2] });
  mesh(cyl(.17, .17, .05, 28), M.velvet, [.45, .52, .05], g); mesh(cyl(.03, .06, .44, 14), M.gold, [.45, .28, .05], g);
  const sign = mesh(box(W, .36, .3), M.gold, [0, H + .2, .3], g); mesh(new THREE.PlaneGeometry(W - .08, .28), new THREE.MeshBasicMaterial({ map: text('akrayi photos', { font: 'Italiana', size: 150, color: '#2a0208', bg: '#ffd9a0', w: 1024, h: 160 }), color: new THREE.Color(1.5, 1.4, 1.25) }), [0, 0, .152], sign, { cast: false });
  const bulbs = []; for (let i = 0; i <= 18; i++) for (const y of [H + .39, H + .01]) bulbs.push({ p: [-W / 2 + i / 18 * W, y, .46] }); scatter(ball(.016, 8), M.flame, bulbs, g);
  mesh(box(.42, .62, .02), M.gold, [-.48, 1.45, .505], g); const glass = mesh(new THREE.PlaneGeometry(.37, .57), new THREE.MeshPhysicalMaterial({ color: '#14060a', roughness: .1, clearcoat: 1 }), [-.48, 1.45, .517], g);
  mesh(box(.12, .3, .02), M.gold, [-.48, .85, .505], g); mesh(box(.085, .25, .03), M.black, [-.48, .85, .502], g); mesh(ball(.022), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .5, .3) }), [-.25, .95, .51], g);
  g.userData = { glass }; return g;
}

// ------------------------------------------------------------------ palms, bougainvillea
export function palm(seed = 1, s = 1) {
  const M = mats(), g = new THREE.Group(), r = rand(seed), leaf = [], C = new THREE.Color(), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.02, 0, 0, .02, .2, .012, .024, .2, .012, -.024, .5, -.07, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); geo.computeVertexNormals();
  mesh(lathe([[0, 0], [.2, 0], [.24, .06], [.2, .1], [.27, .3], [.31, .46], [.28, .5], [0, .47]], 32), M.gold, null, g);
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4 + r() * .4, L = 1.1 + r() * .7, up = .6 + r() * 1.1, pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(v3(Math.cos(a) * L * t * (.5 + .5 * t), .45 + up * Math.sin(t * 1.9) * 1.1, Math.sin(a) * L * t * (.5 + .5 * t))); }
    mesh(pipe(pts, .008, 16, 5), M.black, null, g); const cv = new THREE.CatmullRomCurve3(pts);
    for (let k = 3; k < 26; k++) { const t = k / 26, p = cv.getPointAt(t); for (const sd of [-1, 1]) leaf.push({ p: p.toArray(), r: [r() * .3, -a + sd * (1.15 - t * .5), -.25 - t * .3], s: .95 * Math.sin(t * 2.7 + .3), c: C.setHSL(.33 + r() * .05, .35, .05 + r() * .055).clone() }); }
  }
  scatter(geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .5 }), leaf, g, { cast: true }); g.scale.setScalar(s); return g;
}
export function blossom(clouds, seed = 4) { // clouds: [{c:[x,y,z], r:[rx,ry,rz], n, drop}]
  const r = rand(seed), pet = [], lv = [], lights = [], C = new THREE.Color(), pal = ['#5c0716', '#8a0f22', '#a3152c', '#6d0a1e', '#c0263a', '#3e0612'], geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .035, .018, .03, 0, .085, .012, -.035, .018, .03], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals(); const G = (n = 3) => { let s = 0; for (let i = 0; i < n; i++) s += r(); return s / n * 2 - 1; };
  for (const q of clouds) for (let i = 0; i < q.n; i++) {
    const p = [q.c[0] + G() * q.r[0], q.c[1] + G() * q.r[1] - (q.drop || 0) * r() ** 2, q.c[2] + G() * q.r[2]], a = r() * 6.28, k = pal[r() * pal.length | 0];
    for (let j = 0; j < 3; j++) pet.push({ p, r: [r() * .9 - .2, a + j * 2.09, r() * .6], s: .85 + r() * .6, c: C.set(k).multiplyScalar(.7 + r() * .7).clone() });
    if (r() < .32) lv.push({ p: [p[0] + G() * .06, p[1] - .03, p[2] + G() * .06], r: [r() * 3, r() * 6, r() * 3], s: 1.2, c: C.setHSL(.32, .3, .035 + r() * .04).clone() }); if (r() < .035) lights.push({ p });
  }
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .75 }); scatter(geo, m, pet, g, { cast: true }); scatter(geo, m, lv, g); scatter(ball(.012, 6), mats().flame, lights, g); return g;
}

// ------------------------------------------------------------------ mannequin stand, shopping bag
export function stand() {
  const M = mats(), g = new THREE.Group(); mesh(cyl(.017, .017, .8, 16), M.gold, [0, .4, 0], g); mesh(lathe([[0, 0], [.2, 0], [.21, .012], [.12, .03], [.035, .05], [.025, .1], [.04, .13], [.02, .16]], 40), M.gold, null, g); mesh(lathe([[0, 0], [.035, .0], [.04, .02], [.018, .04], [.012, .06], [.028, .085], [.02, .11], [0, .12]], 24), M.gold, [0, 1.555, 0], g); return g;
}
export function shoppingBag() {
  const M = mats(), g = new THREE.Group(), W = .62, H = .74, D = .26, c = document.createElement('canvas'); c.width = 992; c.height = 1184; const x = c.getContext('2d');
  x.fillStyle = '#4b0815'; x.fillRect(0, 0, 992, 1184); x.strokeStyle = '#c8973f'; x.lineWidth = 5; x.strokeRect(46, 46, 900, 1092); x.lineWidth = 2; x.strokeRect(62, 62, 868, 1060); x.fillStyle = '#d9ab57'; x.textAlign = 'center'; x.font = '310px Italiana'; x.fillText('akrayi', 496, 660);
  x.save(); x.translate(496, 850); x.rotate(Math.PI / 4); for (const s of [70, 48, 22]) x.strokeRect(-s / 2, -s / 2, s, s); x.restore();
  const front = new THREE.MeshPhysicalMaterial({ map: tex(c), roughness: .55, clearcoat: .25, side: THREE.DoubleSide }), side = new THREE.MeshPhysicalMaterial({ color: '#43070f', roughness: .55, clearcoat: .25, side: THREE.DoubleSide });
  mesh(new THREE.PlaneGeometry(W, H), front, [0, H / 2, D / 2], g); mesh(new THREE.PlaneGeometry(W, H), front, [0, H / 2, -D / 2], g, { r: [0, Math.PI, 0] }); for (const s of [-1, 1]) mesh(new THREE.PlaneGeometry(D, H), side, [s * W / 2, H / 2, 0], g, { r: [0, s * Math.PI / 2, 0] }); mesh(new THREE.PlaneGeometry(W, D), side, [0, .003, 0], g, { r: [-Math.PI / 2, 0, 0] });
  for (const s of [-1, 1]) mesh(pipe([[-.13, H - .05, s * D / 2], [-.135, H + .1, s * D / 2], [-.09, H + .23, s * D / 2 * .7], [.09, H + .23, s * D / 2 * .7], [.135, H + .1, s * D / 2], [.13, H - .05, s * D / 2]], .008, 50, 8), M.gold, null, g);
  const tissue = new THREE.Group(), r = rand(8), tm = new THREE.MeshStandardMaterial({ color: '#ead9b8', side: THREE.DoubleSide, roughness: .9, flatShading: true }); for (let i = 0; i < 9; i++) { const q = new THREE.ConeGeometry(.12, .3, 7, 3, true), p = q.attributes.position; for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) + (r() - .5) * .04, p.getY(k) + (r() - .5) * .05, p.getZ(k) + (r() - .5) * .04); q.computeVertexNormals(); mesh(q, tm, [(i / 8 - .5) * .46, H - .03, (r() - .5) * .1], tissue, { r: [Math.PI + (r() - .5) * .5, r() * 6, (r() - .5) * .5] }); } g.add(tissue);
  g.userData = { tissue, W, H, D }; return g;
}
export { INK };
