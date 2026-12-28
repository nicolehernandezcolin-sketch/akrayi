// The Royal Closet: a long arcade of wardrobes with one piece per bay.
import * as THREE from 'three';
import { mats, mesh, box, cyl, ball, lathe, pipe, scatter, sprite, curtain, arch, archFrame, v3 } from '../kit.js';
import { rand } from '../textures.js';
import { chandelier, blossom, stand } from './props.js';
import { Figure } from '../couture.js';

export const BAY = 2.45, W = 3.3;
export function buildCloset(products) {
  const M = mats(), g = new THREE.Group(), tick = [], r = rand(12), n = Math.ceil(products.length / 2), L = (n + 1) * BAY, H = 4.3, bays = [];
  const slot = (k) => -(k + .5) * BAY, zOf = (i) => slot(i >> 1);
  // floor and carpet
  const len = L + 12, mid = -L / 2 + 5.5, fl = mesh(new THREE.PlaneGeometry(W * 2 + 2, len), new THREE.MeshPhysicalMaterial({ map: M.wood.map, color: '#5a3830', roughness: .22, clearcoat: .7 }), [0, 0, mid], g, { r: [-Math.PI / 2, 0, 0] }); { const uv = fl.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * len / 3); }
  const cp = mesh(new THREE.PlaneGeometry(2.3, len), M.runner, [0, .012, mid], g, { r: [-Math.PI / 2, 0, 0] }); { const uv = cp.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * len / 3.07); }
  // barrel vault
  const vg = new THREE.CylinderGeometry(W, W, len, 40, 1, true, Math.PI / 2, Math.PI); vg.rotateX(Math.PI / 2); { const uv = vg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W * Math.PI, uv.getY(i) * len); } const vm = M.paper.clone(); vm.side = THREE.DoubleSide; mesh(vg, vm, [0, H - 1.05, mid], g, { cast: false }).scale.y = .8;
  const dark = M.velvet.clone(); dark.color.set('#1b0409'); dark.sheen = .45; const lights = [], hang = [], hangers = [], C = new THREE.Color(), boxes = [];
  const slab = new THREE.BufferGeometry(); { const p = [], id = [], a = 9, b = 5; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const u = i / a - .5, k = j / b, w = (.12 + .32 * Math.min(1, k * 3) * .8 + k * .06); p.push(u * w * 2, -k, Math.sin(i * 2.2) * .03 * k + (1 - (u * 2) ** 2) * .028); } for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = j * (a + 1) + i; id.push(q, q + a + 1, q + 1, q + 1, q + a + 1, q + a + 2); } slab.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); slab.setIndex(id); slab.computeVertexNormals(); }
  const pal = ['#4a0713', '#6d0f1e', '#1c0509', '#8a1c26', '#c9ad82', '#2e0a12', '#5a2a18', '#12121f'];
  const bay = (side, z, hero) => {
    const b = new THREE.Group(); b.position.set(side * W, 0, z); b.rotation.y = -side * Math.PI / 2; g.add(b); const w = BAY - .55, D = 1.05;
    const s = new THREE.Shape([[-BAY / 2, 0], [BAY / 2, 0], [BAY / 2, H - .9], [-BAY / 2, H - .9]].map((p) => new THREE.Vector2(...p))); s.holes.push(new THREE.Path(arch(w, 3.15, .12).map((p) => new THREE.Vector2(...p)))); mesh(new THREE.ShapeGeometry(s, 20), M.wood, null, b).geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * .6; });
    const f = archFrame(w + .02, 3.28, .06, .06, M.gold); f.position.z = .02; b.add(f);
    const im = hero ? dark : M.lacquer; mesh(new THREE.PlaneGeometry(w + .3, 3.4), im, [0, 1.7, -D], b); for (const q of [-1, 1]) mesh(new THREE.PlaneGeometry(D, 3.4), M.wood, [q * (w / 2 + .1), 1.7, -D / 2], b, { r: [0, -q * Math.PI / 2, 0] }); mesh(box(w + .3, .12, D), M.wood, [0, .06, -D / 2], b); mesh(box(w, .02, .03), M.gold, [0, .125, .01], b);
    for (const q of [-1, 1]) { mesh(lathe([[0, 0], [.13, 0], [.13, .1], [.085, .14], [.075, .3], [.085, 2.0], [.07, 2.9], [.12, 2.96], [.13, 3.1], [0, 3.1]], 22), M.wood, [q * BAY / 2, 0, .06], b); mesh(new THREE.TorusGeometry(.082, .012, 8, 26), M.gold, [q * BAY / 2, .3, .06], b, { r: [Math.PI / 2, 0, 0] }); mesh(new THREE.TorusGeometry(.076, .014, 8, 26), M.gold, [q * BAY / 2, 2.88, .06], b, { r: [Math.PI / 2, 0, 0] }); }
    if (hero) {
      b.add(curtain([[-w / 2, .12, -D + .12], [0, .12, -D + .06], [w / 2, .12, -D + .12]], 3.2, { folds: 12, depth: .05, mat: dark }));
      mesh(cyl(.62, .66, .13, 56), M.marble, [0, .185, .3], b); mesh(new THREE.TorusGeometry(.625, .012, 8, 70), M.gold, [0, .25, .3], b, { r: [Math.PI / 2, 0, 0] });
      const bust = ['corset', 'blouse', 'skirt', 'trousers'].includes(hero.id), fig = new Figure({ body: bust ? 'form' : 'ghost' }); if (bust) fig.add(stand()); fig.wear([hero.id]); fig.animate(0); fig.position.set(0, .25, .3); b.add(fig); bays.push({ fig, group: b, side, z, product: hero });
      for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI; lights.push({ p: v3(Math.cos(a) * (w / 2 - .02), 2.0 + Math.sin(a) * (w / 2 - .02), .0).applyEuler(b.rotation).add(b.position).toArray() }); }
    } else {
      mesh(cyl(.016, .016, w, 10), M.gold, [0, 2.05, -.5], b, { r: [0, 0, Math.PI / 2] });
      for (let i = 0; i < 17; i++) { const p = v3(-w / 2 + .12 + i / 16 * (w - .24), 1.98, -.5).applyEuler(b.rotation).add(b.position), long = r() < .5; hang.push({ p: p.toArray(), r: [0, b.rotation.y + Math.PI / 2 + (r() - .5) * .35, 0], s: [1, long ? 1.45 : .95 + r() * .2, 1], c: C.set(pal[r() * pal.length | 0]).multiplyScalar(.8 + r() * .5).clone() }); hangers.push({ p: [p.x, 2.02, p.z] }); }
      mesh(box(w + .1, .03, .6), M.wood, [0, 2.42, -.6], b); for (let i = 0; i < 4; i++) { const ww = .36 + r() * .14; mesh(cyl(ww / 2, ww / 2, .2 + r() * .1, 32), i % 2 ? M.lacquer : M.velvet, [-w / 2 + .35 + i * .6, 2.56, -.55], b); mesh(new THREE.TorusGeometry(ww / 2, .007, 6, 40), M.gold, [-w / 2 + .35 + i * .6, 2.6, -.55], b, { r: [Math.PI / 2, 0, 0] }); }
      mesh(new THREE.SphereGeometry(.035, 12, 8), M.flame, [0, 2.95, -.4], b, { cast: false });
    }
  };
  products.forEach((p, i) => { const s = i % 2 ? 1 : -1; bay(s, zOf(i), p); }); for (const k of [-3, -2, -1, n]) for (const s of [-1, 1]) bay(s, slot(k), null);
  scatter(slab, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .85 }), hang, g, { cast: false }); scatter(new THREE.TorusGeometry(.03, .004, 6, 14, 4), M.gold, hangers, g); scatter(ball(.013, 6), M.flame, lights, g);
  // ribs, fairy lights
  for (let i = -4; i <= n; i++) { const p = []; for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI; p.push([Math.cos(a) * (W - .02), H - 1.05 + Math.sin(a) * W * .8, -(i + 1) * BAY + 0]); } mesh(pipe(p, .055, 50, 8), M.gold, null, g, { cast: false }); }
  mesh(box(.1, .16, len), M.wood, [-W + .05, H - 1.0, mid], g); mesh(box(.1, .16, len), M.wood, [W - .05, H - 1.0, mid], g); mesh(box(.13, .02, len), M.gold, [-W + .06, H - 1.09, mid], g); mesh(box(.13, .02, len), M.gold, [W - .06, H - 1.09, mid], g);
  { const q = []; for (let i = 0; i < 900; i++) { const a = r() * Math.PI, R = W * (.72 + r() * .24); q.push({ p: [Math.cos(a) * R, H - 1.05 + Math.sin(a) * R * .8, 5 - r() * (L + 5)], s: .6 + r() * .7 }); } const m = scatter(ball(.012, 6), M.flame, q, g); }
  g.add(blossom(Array.from({ length: n + 1 }, (_, i) => ({ c: [0, H + 1.2, -i * BAY], r: [2.2, .28, .34], n: 150, drop: .55 })), 9));
  for (const i of [0, 2]) { const c = chandelier(.5); c.position.set(0, 4.3, -i * BAY - BAY / 2); g.add(c); tick.push((t) => { c.rotation.y = Math.sin(t * .2 + i) * .1; }); }
  // the end of the hall
  const end = new THREE.Group(); end.position.set(0, 0, -L - .4); g.add(end); mesh(new THREE.PlaneGeometry(9, 8), M.paper, [0, 3, -.5], end); const c1 = curtain([[-1.6, 0, 0], [0, 0, -.15], [1.6, 0, 0]], 3.4, { folds: 16, depth: .08 }); end.add(c1); end.add(archFrame(3, 3.6, .1, .12, M.gold)); sprite(3.5, [0, 2, .3], end, '#ff9a50', .35);
  mesh(new THREE.PlaneGeometry(9, 8), M.velvet, [0, 3, 10.4], g, { r: [0, Math.PI, 0] });

  g.add(new THREE.HemisphereLight('#ffa679', '#3a0a10', .75));
  const key = new THREE.SpotLight('#ffe2c4', 40, 9, .62, .6, 1.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0005; key.shadow.normalBias = .02; key.shadow.radius = 4; g.add(key, key.target);
  const rim = new THREE.PointLight('#ff9a6c', 7, 4, 1.7), amb = new THREE.PointLight('#ffb070', 14, 9, 1.6); g.add(rim, amb); for (let k = 0; k < n; k++) { const q = new THREE.PointLight('#ffc794', 17, 6.5, 1.5); q.position.set(0, 2.7, slot(k) + .5); g.add(q); }
  const place = (z, side) => { key.position.set(-side * .5, 3.35, z + .9); key.target.position.set(side * (W + .42), 1.05, z); rim.position.set(side * (W + .2), 2.75, z - .7); amb.position.set(0, 2.9, z + 1.2); };
  place(zOf(0), -1);
  return { group: g, slot, bays, tick, key, L, H, place, zOf };
}
