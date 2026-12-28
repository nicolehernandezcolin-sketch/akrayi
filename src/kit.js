// Small building blocks shared by every room.
import * as THREE from 'three';
import * as X from './textures.js';
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
let M = null;
export function mats() {
  if (M) return M;
  const S = (o) => new THREE.MeshStandardMaterial(o), wt = X.tex(X.wood()), wp = X.wallpaper(), ch = X.tex(X.checker());
  const pap = (c, srgb) => { const t = X.tex(c, { srgb, aniso: 16 }); t.repeat.set(1 / .95, 1 / 1.27); return t; };
  const g = X.rug('grand'), rn = X.rug('runner'), nv = X.tex(X.noiseNormal(256, 'velvet'), { srgb: false }); nv.repeat.set(6, 6);
  M = {
    gold: S({ color: '#c8963e', metalness: 1, roughness: .27 }),
    oldGold: S({ color: '#8f6a30', metalness: 1, roughness: .42 }),
    wood: S({ map: wt, color: '#b98a7a', roughness: .38, metalness: .05 }),
    lacquer: new THREE.MeshPhysicalMaterial({ color: '#23040b', roughness: .3, clearcoat: .8, clearcoatRoughness: .15 }),
    paper: S({ map: pap(wp.map, true), metalnessMap: pap(wp.mr, false), roughnessMap: pap(wp.mr, false), bumpMap: pap(wp.bump, false), bumpScale: 1.6, metalness: 1, roughness: 1 }),
    marble: new THREE.MeshPhysicalMaterial({ map: X.tex(X.marble('#16060a', '#8a5648', 21)), color: '#8c7a78', roughness: .24, clearcoat: .35 }),
    cream: S({ map: X.tex(X.marble('#d8c5a2', '#7c4a35', 22)), roughness: .25 }),
    velvet: new THREE.MeshPhysicalMaterial({ color: '#4c0614', roughness: .9, sheen: 1, sheenColor: new THREE.Color('#d8405a'), sheenRoughness: .42, side: THREE.DoubleSide, normalMap: nv, normalScale: new THREE.Vector2(.3, .3) }),
    checker: ch, rug: S({ map: X.tex(g.map), bumpMap: X.tex(g.bump, { srgb: false }), bumpScale: 2, roughness: 1 }),
    runner: S({ map: X.tex(rn.map), bumpMap: X.tex(rn.bump, { srgb: false }), bumpScale: 2, roughness: 1, side: THREE.DoubleSide }),
    black: S({ color: '#080305', roughness: .5 }), ivory: S({ color: '#e6d6b6', roughness: .4 }),
    flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 3.1, 1.25) }), warm: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.5, .55) }),
    crystal: new THREE.MeshPhysicalMaterial({ color: '#fff1d6', metalness: .15, roughness: .02, envMapIntensity: 3.2, transparent: true, opacity: .72, emissive: '#ffb45e', emissiveIntensity: .22, flatShading: true }),
  };
  return M;
}
export function mesh(geo, mat, p, parent, { cast = true, receive = true, r, s } = {}) {
  const m = new THREE.Mesh(geo, mat); if (p) m.position.set(...p); if (r) m.rotation.set(...r); if (s) typeof s === 'number' ? m.scale.setScalar(s) : m.scale.set(...s);
  m.castShadow = cast; m.receiveShadow = receive; parent?.add(m); return m;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, n = 32, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
export const ball = (r, n = 20) => new THREE.SphereGeometry(r, n, Math.round(n * .7));
export const lathe = (pts, n = 40) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n);
export const pipe = (pts, r, n = 64, k = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : v3(...p))), closed), n, r, k, closed);
export function scatter(geo, mat, list, parent, { cast = false } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((l, i) => { o.position.set(...l.p); o.rotation.set(...(l.r || [0, 0, 0])); const s = l.s ?? 1; typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (l.c) m.setColorAt(i, l.c); });
  m.castShadow = cast; m.receiveShadow = false; m.frustumCulled = false; parent?.add(m); return m;
}
export function sprite(size, p, parent, color = '#ffb066', op = .5) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(...p); m.scale.setScalar(size); parent?.add(m); return m;
}
let GT; const glowTex = () => (GT ||= X.tex(X.glow('rgba(255,220,170,1)', 'rgba(255,150,80,0)')));

/** heavy curtain hanging along a path of floor points */
export function curtain(path, h, { folds = 16, depth = .07, gather = 0, mat = mats().velvet } = {}) {
  const n = folds * 8, m = 24, c = new THREE.CatmullRomCurve3(path.map((p) => v3(...p))), pos = [], idx = [], uv = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const u = i / n, k = j / m, g = gather * Math.exp(-(((k - .55) / .28) ** 2)), uu = u * (1 - g), p = c.getPointAt(Math.min(1, uu)), t = c.getTangentAt(Math.min(1, uu));
    const a = Math.sin(u * folds * Math.PI * 2 + Math.sin(u * 9) * .8) * depth * (.65 + .35 * k) * (1 - g * .4) + Math.sin(u * folds * 1.3 + k * 2) * depth * .3;
    pos.push(p.x - t.z * a, p.y + h * (1 - k), p.z + t.x * a); uv.push(u * folds * .4, k * 2);
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
export function arch(w, h, y0 = 0, n = 24) { // outline of an arched opening, base at y0
  const r = w / 2, p = [[-r, y0], [r, y0], [r, y0 + h - r]]; for (let i = 1; i < n; i++) { const a = i / n * Math.PI; p.push([Math.cos(a) * r, y0 + h - r + Math.sin(a) * r]); } p.push([-r, y0 + h - r]); return p;
}
export function archFrame(w, h, d, t, mat) { // moulded frame around an arch
  const p = arch(w, h).slice(1); p.push([-w / 2, 0]); const g = new THREE.Group(), c = p.map(([x, y]) => v3(x, y, 0));
  const path = new THREE.CurvePath(); for (let i = 0; i < c.length - 1; i++) path.add(new THREE.LineCurve3(c[i], c[i + 1]));
  for (const [r, off, z] of [[t * .5, 0, 0], [t * .22, t * .75, d * .25], [t * .16, -t * .6, d * .3]]) {
    const q = p.map(([x, y]) => { const R = w / 2, cy = h - R; if (y > cy) { const L = Math.hypot(x, y - cy); return v3(x * (L + off) / L, cy + (y - cy) * (L + off) / L, z); } return v3(x + Math.sign(x) * off, y, z); });
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q, false, 'catmullrom', .05), 90, r, 10), mat, null, g);
  } return g;
}
export function text(str, { font = 'Gloock', size = 120, color = '#e2b566', w = 1024, h = 256, bg = null, weight = '', track = 0 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.font = `${weight} ${size}px "${font}", serif`; g.letterSpacing = track + 'px'; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, w / 2 + track / 2, h / 2 + size * .04); return X.tex(c);
}
export const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
