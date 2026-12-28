// The lobby: wallpaper, chequered marble, chandelier, staircase. All in metres.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mats, mesh, box, cyl, ball, lathe, pipe, scatter, sprite, curtain, arch, archFrame, text, v3 } from '../kit.js';
import { rand } from '../textures.js';
import { chandelier, fringeLamp, telephone, platter, roundTable, mirrorFrame, photobooth, palm, blossom } from './props.js';

const X0 = -7, X1 = 7, Z0 = -7.5, Z1 = 9, H = 7;
export const STAIR = { cx: 7, cz: -1, ri: 3, ro: 5.2, n: 20, rise: 3.2, a0: Math.PI, a1: Math.PI * 1.5 };
export const stairPoint = (t, r = 4.1) => { const a = STAIR.a0 + (STAIR.a1 - STAIR.a0) * t; return v3(STAIR.cx + Math.cos(a) * r, Math.min(1, t * 1.06) * STAIR.rise, STAIR.cz + Math.sin(a) * r); };

function wall(outline, holes, mat) {
  const s = new THREE.Shape(outline.map((p) => new THREE.Vector2(...p))); holes.forEach((h) => s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(...p)))));
  return new THREE.Mesh(new THREE.ShapeGeometry(s, 24), mat);
}
export function wainscot(len, gaps = []) { // panelled wood to dado height, along +x from 0
  const M = mats(), g = new THREE.Group(); let runs = [[0, len]]; for (const [a, b] of gaps) runs = runs.flatMap(([s, e]) => (b <= s || a >= e ? [[s, e]] : [[s, a], [b, e]].filter(([x, y]) => y - x > .05)));
  for (const [s, e] of runs) {
    const L = e - s, c = (s + e) / 2; mesh(box(L, 1.05, .05), M.wood, [c, .525, .025], g); mesh(box(L, .2, .085), M.wood, [c, .1, .042], g); mesh(box(L, .06, .1), M.wood, [c, 1.06, .05], g); mesh(box(L, .014, .11), M.gold, [c, 1.095, .05], g); mesh(box(L, .012, .092), M.gold, [c, .205, .042], g);
    const n = Math.max(1, Math.round(L / .82)), w = L / n; for (let i = 0; i < n; i++) { const x = s + w * (i + .5); for (const [bw, bh, px, py] of [[w - .2, .014, 0, .33], [w - .2, .014, 0, -.33], [.014, .66, -(w - .2) / 2, 0], [.014, .66, (w - .2) / 2, 0]]) mesh(box(bw, bh, .018), M.oldGold, [x + px, .63 + py, .055], g, { cast: false }); }
  } return g;
}
function cornice(len) { const M = mats(), g = new THREE.Group(); for (const [h, d, y, m] of [[.12, .34, -.06, M.wood], [.1, .26, -.17, M.wood], [.03, .29, -.235, M.gold], [.16, .16, -.33, M.wood], [.025, .19, -.42, M.gold], [.09, .07, -.48, M.wood]]) mesh(box(len, h, d), m, [len / 2, y, d / 2], g, { cast: false }); const q = []; for (let x = .1; x < len; x += .22) q.push({ p: [x, -.33, .18], r: [0, 0, Math.PI / 4] }); scatter(box(.07, .07, .03), M.gold, q, g); return g; }

function sconce() {
  const M = mats(), g = new THREE.Group(); mesh(lathe([[0, 0], [.09, 0], [.08, .02], [.03, .04]], 24), M.gold, null, g, { r: [Math.PI / 2, 0, 0], s: [1, 1, 1.9] });
  for (const s of [-1, 1]) { mesh(pipe([[0, -.03, .03], [s * .08, -.09, .1], [s * .16, -.03, .13], [s * .16, .06, .13]], .009, 24, 7), M.gold, null, g); const l = fringeLamp(.085, .1); l.position.set(s * .16, .13, .13); g.add(l); } return g;
}

export function buildLobby() {
  const M = mats(), g = new THREE.Group(), hot = {}, tick = [], r = rand(2);

  // ---- floor, polished: a real reflection laid under the marble
  const fg = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), refl = new Reflector(fg, { textureWidth: 1024, textureHeight: 1024, clipBias: .002, multisample: 0 });
  refl.rotation.x = -Math.PI / 2; refl.position.set(0, 0, (Z0 + Z1) / 2); refl.updateMatrixWorld(); refl.visible = false;
  const ft = M.checker; ft.repeat.set(1, 1); { const uv = fg.attributes.uv, p = fg.attributes.position, k = .72 * 4, c = Math.SQRT1_2; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - p.getY(i)) * c / k, (p.getX(i) + p.getY(i)) * c / k); }
  const fm = new THREE.MeshStandardMaterial({ map: ft, roughness: .32, metalness: 0, envMapIntensity: .25 });
  fm.onBeforeCompile = (s) => {
    s.uniforms.tR = { value: refl.getRenderTarget().texture }; s.uniforms.uM = { value: refl.material.uniforms.textureMatrix.value };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uM; varying vec4 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=uM*vec4(position,1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tR; varying vec4 vR;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 q=vR.xy/vR.w; float f=pow(1.-clamp(dot(normalize(vViewPosition),normalize(vNormal)),0.,1.),3.); vec3 rc=vec3(0.);
      for(int i=0;i<8;i++){ float a=float(i)*.785+.3; rc+=min(texture2D(tR,q+vec2(cos(a),sin(a)*1.6)*(.0018+.0022*mod(float(i),2.))).rgb,vec3(3.)); }
      totalEmissiveRadiance+=rc/8.*mix(.16,.75,f);`);
  };
  const floor = new THREE.Mesh(fg, fm); floor.rotation.copy(refl.rotation); floor.position.copy(refl.position); floor.receiveShadow = true; g.add(floor); hot.floor = floor;
  const rug = mesh(box(3.5, .018, 5.1), [M.lacquer, M.lacquer, M.rug, M.lacquer, M.lacquer, M.lacquer], [-.1, .009, -.6], g, { cast: false });

  // ---- walls
  const left = wall([[0, 0], [Z1 - Z0, 0], [Z1 - Z0, H], [0, H]], [], M.paper); left.rotation.y = Math.PI / 2; left.position.set(X0, 0, Z1); left.receiveShadow = true; g.add(left);
  const nicheX = -1.1, dado = wainscot(Z1 - Z0, [[Z1 - 1.9, Z1 + .5]].map(([a, b]) => [a, b])); dado.rotation.y = Math.PI / 2; dado.position.set(X0, 0, Z1); g.add(dado);
  const back = wall([[X0, 0], [X1, 0], [X1, H], [X0, H]], [arch(4.3, 4.7).map(([x, y]) => [x + nicheX, y])], M.paper); back.position.z = Z0; back.receiveShadow = true; g.add(back);
  const bd = wainscot(X1 - X0, [[nicheX - 2.3 - X0, nicheX + 2.3 - X0]]); bd.position.set(X0, 0, Z0); g.add(bd);
  const doorZ = -5.1, right = wall([[0, 0], [Z1 - Z0, 0], [Z1 - Z0, H], [0, H]], [arch(1.7, 2.9, 0).map(([x, y]) => [x + (doorZ - Z0), y + STAIR.rise])], M.paper); right.rotation.y = -Math.PI / 2; right.position.set(X1, 0, Z0); right.receiveShadow = true; g.add(right);
  const rd = wainscot(Z1 - Z0); rd.rotation.y = -Math.PI / 2; rd.position.set(X1, 0, Z0); g.add(rd);
  for (const [x, z, ry, L] of [[X0, Z1, Math.PI / 2, Z1 - Z0], [X0, Z0, 0, X1 - X0], [X1, Z0, -Math.PI / 2, Z1 - Z0]]) { const c = cornice(L); c.position.set(x, H, z); c.rotation.y = ry; g.add(c); }
  // pilasters give the paper a rhythm
  const pil = (x, z, ry) => { const p = new THREE.Group(); mesh(box(.34, H - .5, .1), M.wood, [0, (H - .5) / 2, .05], p); mesh(box(.44, .3, .16), M.wood, [0, .15, .08], p); mesh(box(.42, .2, .16), M.gold, [0, H - .62, .08], p); for (const s of [-.1, 0, .1]) mesh(box(.016, H - 1.9, .02), M.oldGold, [s, H / 2 + .2, .105], p, { cast: false }); p.position.set(x, 0, z); p.rotation.y = ry; g.add(p); };
  for (const z of [-3.1, 3.3, 6.4]) pil(X0, z, Math.PI / 2); for (const x of [-4.1, 1.9]) pil(x, Z0, 0); pil(X1, 1.5, -Math.PI / 2);
  // ceiling: night sky between beams
  mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), new THREE.MeshStandardMaterial({ color: '#0d0306', roughness: 1 }), [0, H, (Z0 + Z1) / 2], g, { r: [Math.PI / 2, 0, 0] });
  for (const x of [-3.5, 0, 3.5]) { mesh(box(.3, .26, Z1 - Z0), M.wood, [x, H - .13, (Z0 + Z1) / 2], g, { cast: false }); mesh(box(.32, .02, Z1 - Z0), M.oldGold, [x, H - .27, (Z0 + Z1) / 2], g, { cast: false }); } for (let z = -5; z < 9; z += 2.6) mesh(box(X1 - X0, .26, .3), M.wood, [0, H - .14, z], g, { cast: false });
  { const n = 520, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = X0 + r() * 14; p[i * 3 + 1] = H - .05 - r() ** 3 * 1.1; p[i * 3 + 2] = Z0 + r() * 16; } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); const st = new THREE.Points(q, new THREE.PointsMaterial({ color: new THREE.Color(2.4, 1.5, .8), size: .026, transparent: true, opacity: .85, depthWrite: false })); g.add(st); tick.push((t) => { st.material.opacity = .72 + .18 * Math.sin(t * 1.3); }); }

  // ---- the fitting niche, where the mannequin stands
  const niche = new THREE.Group(); niche.position.set(nicheX, 0, Z0); g.add(niche); const NR = 2.35, path = []; for (let i = 0; i <= 14; i++) { const a = Math.PI + i / 14 * Math.PI; path.push([Math.cos(a) * NR, 0, Math.sin(a) * NR * .82]); }
  const drape = curtain(path, 5, { folds: 30, depth: .075 }); drape.receiveShadow = true; niche.add(drape); mesh(new THREE.CylinderGeometry(NR, NR, .02, 48, 1, false, Math.PI / 2, Math.PI), M.black, [0, 5, 0], niche); mesh(cyl(2.3, 2.3, .02, 64), M.marble, [0, .005, -.02], niche, { s: [1, 1, .9] });
  mesh(cyl(1.5, 1.55, .18, 72), M.marble, [0, .09, -.55], niche); mesh(new THREE.TorusGeometry(1.51, .018, 8, 90), M.gold, [0, .175, -.55], niche, { r: [Math.PI / 2, 0, 0] });
  niche.add(archFrame(4.4, 4.75, .1, .15, M.gold)); for (const s of [-1, 1]) { const c = curtain([[s * 2.12, 0, -.16], [s * 1.6, 0, -.13], [s * .55, 0, -.16]], 4.75, { folds: 6, depth: .07, gather: .62 }); c.castShadow = true; niche.add(c); mesh(new THREE.TorusGeometry(.17, .025, 10, 28), M.gold, [s * 1.93, 2.14, -.12], niche, { r: [Math.PI / 2, s * .2, 0] }); }
  for (const s of [-1, 1]) { const p = palm(s + 5, .98); p.position.set(nicheX + s * 2.85, 0, Z0 + .75); g.add(p); }
  hot.niche = niche;

  // ---- staircase
  const st = new THREE.Group(); g.add(st); const { cx, cz, ri, ro, n, rise, a0, a1 } = STAIR, da = (a1 - a0) / (n + 1), dh = rise / n;
  const sector = (r0, r1, b0, b1, h, y, mat) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, b0, b1, false); s.absarc(0, 0, r0, b1, b0, true); const e = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 3 }); e.rotateX(Math.PI / 2); return mesh(e, mat, [cx, y, cz], st); };
  const nose = [], bal = [], h2 = [];
  for (let i = 0; i < n; i++) {
    const b0 = a0 + i * da, b1 = i === n - 1 ? a1 + .02 : b0 + da + .012, y = (i + 1) * dh; sector(ri, ro, b0, b1, Math.min(y, .55), y, M.wood); const run = sector(ri + .42, ro - .42, b0 + .002, b1, dh + .006, y + .012, M.runner); const uv = run.geometry.attributes.uv, p = run.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const R = Math.hypot(p.getX(k), p.getZ(k)), a = Math.atan2(p.getZ(k), p.getX(k)); uv.setXY(k, (R - ri - .42) / (ro - ri - .84), ((a < 0 ? a + Math.PI * 2 : a) * 4.1 - p.getY(k)) / 1.85); }
    mesh(pipe([0, .5, 1].map((t) => { const R = ri + .4 + t * (ro - ri - .8); return [cx + Math.cos(b0 + .008) * R, y + .012, cz + Math.sin(b0 + .008) * R]; }), .011, 6, 6), M.gold, null, st, { cast: false });
    for (const R of [ri + .1, ro - .1]) for (const o of [.25, .75]) bal.push({ p: [cx + Math.cos(b0 + da * o) * R, y, cz + Math.sin(b0 + da * o) * R] });
  }
  const skirt = (R) => { const m = 50, pos = [], id = []; for (let i = 0; i <= m; i++) { const a = a0 + (a1 - a0) * i / m, y = Math.min(rise, (i / m) * (rise + dh)) + .02; pos.push(cx + Math.cos(a) * R, 0, cz + Math.sin(a) * R, cx + Math.cos(a) * R, y, cz + Math.sin(a) * R); if (i < m) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const uv = []; for (let i = 0; i <= m; i++) uv.push(i / m * 7 / .95, 0, i / m * 7 / .95, (i / m) * rise / 1.27); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(id); q.computeVertexNormals(); const mm = M.lacquer.clone(); mm.side = THREE.DoubleSide; mesh(q, mm, null, st); };
  skirt(ri + .02); skirt(ro - .02);
  scatter(lathe([[0, 0], [.022, 0], [.024, .03], [.012, .06], [.012, .2], [.03, .3], [.034, .38], [.014, .46], [.011, .7], [.024, .78], [.012, .82], [.012, .92], [0, .92]], 10), M.oldGold, bal, st, { cast: true });
  for (const R of [ri + .1, ro - .1]) {
    const p = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = a0 + (a1 - a0) * t; p.push(v3(cx + Math.cos(a) * R, Math.min(rise, dh + t * (rise)) + .95, cz + Math.sin(a) * R)); } mesh(pipe(p, .036, 110, 12), M.wood, null, st); mesh(pipe(p.map((q) => q.clone().add(v3(0, -.045, 0))), .012, 110, 8), M.gold, null, st);
    const np = [cx - R, 0, cz + .1]; mesh(lathe([[0, 0], [.13, 0], [.13, .14], [.09, .17], [.075, .3], [.1, .5], [.075, .8], [.06, 1.02], [.11, 1.08], [.11, 1.14], [0, 1.15]], 28), M.wood, np, st); mesh(new THREE.TorusGeometry(.088, .012, 8, 32), M.gold, [np[0], .3, np[2]], st, { r: [Math.PI / 2, 0, 0] });
    mesh(ball(.13, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 1.25, .5) }), [np[0], 1.31, np[2]], st, { cast: false }); mesh(new THREE.TorusGeometry(.07, .012, 8, 24), M.gold, [np[0], 1.185, np[2]], st, { r: [Math.PI / 2, 0, 0] }); sprite(1.1, [np[0], 1.31, np[2]], st, '#ffa24e', .42);
  }
  // the doorway at the top, glowing
  const door = new THREE.Group(); door.position.set(X1, rise, doorZ); door.rotation.y = -Math.PI / 2; g.add(door); door.add(archFrame(1.75, 2.93, .1, .11, M.gold));
  { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const q = c.getContext('2d'), l = q.createRadialGradient(64, 130, 6, 64, 130, 130); l.addColorStop(0, '#ffcf87'); l.addColorStop(.3, '#c2521f'); l.addColorStop(1, '#2b0309'); q.fillStyle = l; q.fillRect(0, 0, 128, 256); mesh(new THREE.PlaneGeometry(2.2, 3.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(1.9, 1.7, 1.5) }), [0, 1.5, -.22], door, { cast: false }); for (const s of [-1, 1]) { const d = curtain([[s * .85, 0, -.12], [s * .6, 0, -.08], [s * .28, 0, -.12]], 2.7, { folds: 4, depth: .05, gather: .6 }); door.add(d); } }
  hot.stairs = st; hot.door = door;
  const flower = [{ c: [6.7, 6.2, -5.1], r: [.9, .8, 2.4], n: 520, drop: 1.0 }, { c: [6.75, 5.9, -2], r: [.6, 1, 1.6], n: 380, drop: 2.4 }, { c: [6.8, 5.6, .8], r: [.4, .9, 1.2], n: 260, drop: 2.2 }, { c: [4.6, 6.4, -7], r: [2, .5, .7], n: 300, drop: 1.3 }];
  for (let i = 0; i <= 12; i++) { const p = stairPoint(.16 + i / 12 * .84, ro + .02); flower.push({ c: [p.x, p.y + 1.0 - (i % 3) * .06, p.z], r: [.28, .22, .28], n: 34 + i * 8, drop: .5 + i * .07 }); }
  g.add(blossom(flower));

  // ---- chandelier and hanging lamps
  const ch = chandelier(1.18); ch.position.set(-.1, 4.75, -.4); g.add(ch); hot.chandelier = ch; tick.push((t) => { ch.rotation.y = Math.sin(t * .13) * .09; ch.rotation.z = Math.sin(t * .5) * .004; });
  [[-5.9, 4.9, -5.2, .42], [-5.1, 4.2, -6.1, .32], [-5.2, 5.5, -4.2, .36], [-6.2, 3.95, -4.2, .26]].forEach(([x, y, z, s], i) => { const l = fringeLamp(s, s * 1.05); l.position.set(x, y, z); g.add(l); mesh(cyl(.006, .006, H - y, 6), M.black, [x, (H + y) / 2, z], g, { cast: false }); tick.push((t) => { l.rotation.z = Math.sin(t * .6 + i) * .012; }); });

  // ---- left wall: the mirror
  const mirror = mirrorFrame(1.75, 3.15); mirror.position.set(X0 + .16, .12, .1); mirror.rotation.y = Math.PI / 2; g.add(mirror); hot.mirror = mirror;
  for (const z of [-1.7, 1.9]) { const s = sconce(); s.position.set(X0 + .02, 2.35, z); s.rotation.y = Math.PI / 2; g.add(s); } for (const x of [-4.9, 3.2]) { const s = sconce(); s.position.set(x, 2.4, Z0 + .02); g.add(s); }
  const mrug = mesh(new THREE.PlaneGeometry(1.5, 2.1), M.runner, [X0 + 1.55, .012, .1], g, { cast: false, r: [-Math.PI / 2, 0, Math.PI / 2] });

  // ---- photobooth, back left corner
  const booth = photobooth(); booth.position.set(-5.55, 0, -5.75); booth.rotation.y = .72; g.add(booth); hot.booth = booth;

  // ---- table with the platter
  const table = roundTable(.56, .78); table.position.set(-3.15, 0, 2.7); g.add(table); const pl = platter(); pl.position.set(0, .797, 0); pl.rotation.y = .5; table.add(pl); hot.platter = pl;

  // ---- reception desk
  const desk = new THREE.Group(); desk.position.set(4.35, 0, 3.5); desk.rotation.y = -.62; g.add(desk);
  mesh(box(2.5, .98, .7), M.wood, [0, .49, 0], desk); mesh(box(2.62, .12, .8), M.wood, [0, .06, 0], desk); mesh(box(2.7, .05, .88), M.marble, [0, 1.02, 0], desk); mesh(box(2.72, .018, .9), M.gold, [0, .99, 0], desk); mesh(box(2.52, .012, .72), M.gold, [0, .13, 0], desk);
  for (let i = -2; i <= 2; i++) { for (const [w, h, x, y] of [[.42, .014, 0, .33], [.42, .014, 0, -.33], [.014, .66, -.21, 0], [.014, .66, .21, 0]]) mesh(box(w, h, .02), M.gold, [i * .49 + x, .56 + y, .352], desk, { cast: false }); for (const s of [.2, .12, .05]) mesh(new THREE.TorusGeometry(s, .006, 4, 4), M.gold, [i * .49, .56, .354], desk, { cast: false, s: [.8, 1.25, 1] }); }
  const ph = telephone(); ph.position.set(-.28, 1.045, .06); ph.rotation.y = .12; ph.scale.setScalar(1.15); desk.add(ph); hot.phone = ph;
  const lamp = fringeLamp(.2, .22); lamp.position.set(.72, 1.55, -.08); desk.add(lamp); mesh(lathe([[0, 0], [.1, 0], [.1, .02], [.03, .05], [.02, .16], [.045, .26], [.02, .36], [.012, .5], [0, .5]], 28), M.gold, [.72, 1.045, -.08], desk);
  mesh(lathe([[.062, 0], [.062, .008], [.05, .03], [.03, .05], [0, .056]], 28), M.gold, [.28, 1.055, .22], desk); mesh(ball(.009), M.gold, [.28, 1.118, .22], desk); // bell
  const cs = new THREE.Group(); cs.position.set(-.86, 1.045, .08); cs.rotation.y = .3; desk.add(cs); mesh(box(.36, .1, .27), M.lacquer, [0, .05, 0], cs); mesh(box(.365, .012, .275), M.gold, [0, .1, 0], cs); const fan = []; for (let i = 0; i < 5; i++) fan.push(mesh(box(.12, .175, .003), [M.gold, M.gold, M.gold, M.gold, i % 2 ? M.runner : M.brocadeCard || M.rug, M.gold], [(i - 2) * .05, .15 - Math.abs(i - 2) * .008, -.03 + i * .012], cs, { r: [-.18, 0, -(i - 2) * .13] })); hot.cards = cs;

  // ---- light
  g.add(new THREE.HemisphereLight('#ff9d70', '#2a0509', .34));
  const key = new THREE.SpotLight('#ffbe7d', 190, 0, 1.12, .75, 1.7); key.position.set(-.1, 6.6, -.2); key.target.position.set(-.1, 0, -.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .03; key.shadow.camera.near = 1.2; key.shadow.radius = 5; g.add(key, key.target);
  const P = (c, i, d, p) => { const l = new THREE.PointLight(c, i, d, 1.8); l.position.set(...p); g.add(l); return l; };
  P('#ffa562', 30, 14, [-.1, 4.3, -.4]); P('#ff5a30', 22, 7, [-5.5, 4.2, -4.7]); P('#ff9f68', 11, 7, [-4.7, 2.9, .1]); P('#ffad66', 34, 9, [5.6, 5.1, -4.6]); P('#ff9a58', 13, 6, [4.4, 1.9, 3.2]); P('#ff9450', 14, 6, [2.6, 1.6, -.4]);
  const ns = new THREE.SpotLight('#ffe0bd', 58, 11, .55, .7, 1.6); ns.position.set(nicheX, 4.9, Z0 + 2.4); ns.target.position.set(nicheX, .7, Z0 - .6); g.add(ns, ns.target); P('#ff7a4a', 6, 5, [nicheX, 2.8, Z0 - .4]);

  return { group: g, hot, tick, reflect: (rn, sc, cam) => { floor.visible = false; refl.onBeforeRender(rn, sc, cam); floor.visible = true; }, reflSize: (w, h) => refl.getRenderTarget().setSize(w, h), key, nicheX, Z0, bounds: { X0, X1, Z0, Z1 } };
}
