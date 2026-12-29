// Loads the draped garments and the body they were draped on, and turns them into posable figures.
import { emblem } from './emblem.js';
import * as THREE from 'three';
import { brocade, hemBand, noiseNormal, tex } from './textures.js';

let lib = null;
export async function loadCouture(base, onProgress) {
  const [json, res] = await Promise.all([fetch(base + 'models/couture.json?v=f2b3f5a3').then((r) => r.json()), fetch(base + 'models/couture.bin?v=f2b3f5a3')]);
  const total = json.bytes || 1; let got = 0; const chunks = [];
  if (res.body?.getReader) { const rd = res.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); got += value.length; onProgress?.(Math.min(1, got / total)); } }
  let blob = chunks.length ? new Blob(chunks) : await res.blob();
  const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer()); // some hosts unpack gzip on the way, some do not
  if (head[0] === 0x1f && head[1] === 0x8b) blob = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
  const buf = await blob.arrayBuffer();
  const unpack = ([o, size, comp], scale) => {
    const lo = new Uint8Array(buf, o, size), hi = new Uint8Array(buf, o + size, size), out = new Float32Array(size), n = size / comp;
    for (let c = 0; c < comp; c++) { let v = 0; for (let i = 0; i < n; i++) { const z = lo[c * n + i] | hi[c * n + i] << 8; v += (z >>> 1) ^ -(z & 1); v = (v << 16) >> 16; out[i * comp + c] = v * scale; } }
    return out;
  };
  const T = { int16: Int16Array, int8: Int8Array, uint8: Uint8Array, uint16: Uint16Array, uint32: Uint32Array };
  const view = ([o, n, t]) => new T[t](buf, o, n);
  const f32 = (a, s) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * s; return o; };
  lib = { ...json, geo: {}, hide: {} };
  for (const [name, m] of Object.entries(json.meshes)) {
    const g = new THREE.BufferGeometry(), n = m.n;
    g.setAttribute('position', new THREE.BufferAttribute(unpack(m.pos, 1e-4), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(f32(view(m.nrm), 1 / 127), 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(view(m.si)), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(f32(view(m.sw), 1 / 255), 4));
    const u = unpack(m.uvh, 3e-4), uv = new Float32Array(n * 2), hem = new Float32Array(n);
    for (let i = 0; i < n; i++) { uv[i * 2] = u[i * 3]; uv[i * 2 + 1] = u[i * 3 + 1]; hem[i] = u[i * 3 + 2]; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('hem', new THREE.BufferAttribute(hem, 1));
    g.morphTargetsRelative = true;
    g.morphAttributes.position = m.morph.map((a) => new THREE.BufferAttribute(unpack(a, 1e-4), 3));
    g.setIndex(new THREE.BufferAttribute(view(m.idx), 1)); let s = 0; m.groups.forEach((c, i) => { if (c) g.addGroup(s, c, i); s += c; });
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .85, 0), 2.2);
    lib.geo[name] = g; if (m.hide) lib.hide[name] = view(m.hide);
  }
  return lib;
}
export const couture = () => lib;

// ------------------------------------------------------------------ cloth
let F = null;
export function fabrics() {
  if (F) return F;
  const n = (k, r, s) => { const t = tex(noiseNormal(256, k), { srgb: false }); t.repeat.set(r, r); return { normalMap: t, normalScale: new THREE.Vector2(s, s) }; };
  const bro = brocade(), bt = (c, srgb) => { const t = tex(c, { srgb }); t.repeat.set(11, 8.2); return t; };
  const band = tex(hemBand()); band.wrapT = THREE.ClampToEdgeWrapping;
  const M = (o) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o });
  F = {
    gold: M({ color: '#c9973e', metalness: 1, roughness: .28 }),
    velvet: M({ color: '#4a0512', roughness: .82, sheen: 1, sheenColor: new THREE.Color('#a8283a'), sheenRoughness: .38, ...n('velvet', 14, .35) }),
    satin: M({ color: '#8c0f1c', roughness: .3, metalness: .12, sheen: .5, sheenColor: new THREE.Color('#ff8a6a'), sheenRoughness: .3, ...n('plain', 22, .04) }),
    brocade: M({ map: bt(bro.map, true), metalnessMap: bt(bro.mr, false), roughnessMap: bt(bro.mr, false), bumpMap: bt(bro.bump, false), bumpScale: 1.2, metalness: 1, roughness: .9 }),
    wool: M({ color: '#33060f', roughness: .92, sheen: .7, sheenColor: new THREE.Color('#9a3442'), sheenRoughness: .6, ...n('twill', 9, .5) }),
    silk: M({ color: '#e8dac0', roughness: .46, sheen: .6, sheenColor: new THREE.Color('#fff2d8'), sheenRoughness: .4, ...n('plain', 22, .08) }),
    midnight: M({ color: '#13060b', roughness: .8, sheen: .6, sheenColor: new THREE.Color('#6d2a38'), sheenRoughness: .5, ...n('twill', 9, .45) }),
    pleat: M({ color: '#6b0a18', roughness: .5, sheen: .5, sheenColor: new THREE.Color('#c2454a'), sheenRoughness: .4, ...n('plain', 16, .12) }),
    shoe: M({ color: '#3a0510', roughness: .7, sheen: 1, sheenColor: new THREE.Color('#c23a4c'), sheenRoughness: .4 }),
    linen: M({ color: '#8f744f', roughness: .95, ...n('plain', 60, .6) }),
  };
  const banded = (m, h, rep) => {
    m = m.clone(); m.customProgramCacheKey = () => 'band' + h;
    m.onBeforeCompile = (s) => {
      s.uniforms.uBand = { value: band };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float hem; varying float vHem; varying float vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHem=hem; vU=uv.x;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uBand; varying float vHem; varying float vU; float gBand;')
        .replace('#include <map_fragment>', `#include <map_fragment>\n gBand=0.; if(vHem<${h.toFixed(3)}){ vec4 b=texture2D(uBand, vec2(vU*${rep.toFixed(2)}, vHem/${h.toFixed(3)})); gBand=b.a; diffuseColor.rgb=mix(diffuseColor.rgb, b.rgb, b.a);} `)
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=mix(metalnessFactor,.85,gBand);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.38,gBand);');
    }; return m;
  };
  F.velvetBand = banded(F.velvet, .13, 12); F.woolBand = banded(F.wool, .10, 9); F.silkBand = banded(F.silk, .045, 11);
  F.capeBand = banded(F.velvet, .15, 7);
  F.capeBand.color.set('#5a0816');
  return F;
}
// the dress form is printed with the house emblem, wrapped round the body in columns
let printed; function formLinen() {
  if (printed) return printed; const c = document.createElement('canvas'), n = 2; c.width = 512; c.height = 2048; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 2048);
  for (const y of [40, 40 - 2048]) emblem(g, 128, y, 1780, '#fff', 2.6); for (const y of [1064, 1064 - 2048]) emblem(g, 384, y, 1780, '#fff', 2.6);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; printed = fabrics().linen.clone(); printed.color.set('#b49a72');
  printed.onBeforeCompile = (s) => { s.uniforms.uMark = { value: t }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBind=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind; uniform sampler2D uMark;').replace('#include <map_fragment>', `#include <map_fragment>
 { float a=atan(vBind.x,vBind.z)/6.2831853; vec2 q=vec2(a*4.+.25,(vBind.y-1.5)/.6); vec2 dx=dFdx(q), dy=dFdy(q); if(abs(dx.x)>1.)dx.x=0.; if(abs(dy.x)>1.)dy.x=0.; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.004,.012),textureGrad(uMark,q,dx,dy).r*.95); }`); };
  printed.customProgramCacheKey = () => 'emblem-linen'; return printed;
}
export const CLOTH = { gown: 'velvetBand', slip: 'satin', corset: 'brocade', skirt: 'pleat', cape: 'capeBand', blouse: 'silkBand', coat: 'woolBand', trousers: 'midnight', shoes: 'shoe', form: 'linen' };

export const SKIN = ['#f3d3bd', '#e2b592', '#cf9a72', '#b67c52', '#935a38', '#6f3f26', '#4c2a1a', '#d9b48c'];
export const HAIR = ['#0d0706', '#2a140c', '#54291a', '#7d1f18', '#a8763d', '#cfc4b4'];

// eyes, lashes and brows share one mesh; the hem channel says which is which
function faceMaterial(fig) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: .35, side: THREE.DoubleSide }); fig.brow = { value: new THREE.Color('#1a0c08') };
  m.onBeforeCompile = (s) => { s.uniforms.uBrow = fig.brow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float hem; varying float vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=hem;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vF; uniform vec3 uBrow;').replace('#include <map_fragment>', `#include <map_fragment>
 if(vF<4.){ vec3 iris=mix(vec3(.16,.07,.03),vec3(.05,.02,.012),smoothstep(.36,.5,vF)); diffuseColor.rgb=mix(mix(vec3(.004),iris,smoothstep(.2,.26,vF)),vec3(.62,.55,.5),smoothstep(.48,.55,vF)); } else if(vF<5.5) diffuseColor.rgb=vec3(.012,.006,.005); else diffuseColor.rgb=uBrow;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=vF<4.?.12:.85;'); };
  m.customProgramCacheKey = () => 'face'; return m;
}
function skinMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: SKIN[2], roughness: .5, sheen: .35, sheenColor: new THREE.Color('#ff9c7a'), sheenRoughness: .5 });
  m.userData.suit = { value: new THREE.Color('#1a0509') };
  m.onBeforeCompile = (s) => {
    s.uniforms.uSuit = m.userData.suit;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float hem; varying float vSuit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSuit=hem;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSuit; varying float vSuit;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,uSuit,smoothstep(.4,.6,vSuit)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.2,.22)+vec3(.05,.0,.006),smoothstep(.15,.6,-vSuit));');
  }; return m;
}

// ------------------------------------------------------------------ figure
const V = (a) => new THREE.Vector3(...a);
export class Figure extends THREE.Group {
  /** body: 'person' | 'form' | 'ghost' | 'occluder' */
  constructor({ body = 'person', shadow = true } = {}) {
    super(); this.kind = body; this.meshes = {}; this.shape = Object.fromEntries(lib.morphs.map((m) => [m, 0])); this.worn = []; this.shadow = shadow;
    this.bones = lib.bones.map((n) => { const b = new THREE.Bone(); b.name = n; return b; });
    lib.parents.forEach((p, i) => { if (p >= 0) this.bones[p].add(this.bones[i]); });
    this.B = Object.fromEntries(this.bones.map((b) => [b.name, b]));
    this.rig = new THREE.Group(); this.add(this.rig); this.rig.add(this.bones[0]);
    this.skeleton = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
    this.rest = lib.joints[0].map(V);
    if (body === 'person' || body === 'occluder') {
      this.skin = body === 'person' ? skinMaterial() : new THREE.MeshBasicMaterial({ colorWrite: false });
      const g = lib.geo.body.clone(); g.clearGroups(); this.bodyMesh = this.addMesh('body', g, this.skin);
      if (body === 'occluder') this.bodyMesh.renderOrder = -1;
    }
    if (body === 'person') { this.addMesh('face', lib.geo.face, faceMaterial(this)); this.hairMat = new THREE.MeshPhysicalMaterial({ color: HAIR[0], roughness: .5, sheen: .12, sheenColor: new THREE.Color('#8a5a48'), envMapIntensity: .5, side: THREE.DoubleSide }); this.setHair('long'); this.addMesh('shoes', lib.geo.shoes, [fabrics().shoe, fabrics().gold]); }
    if (body === 'form') this.addMesh('form', lib.geo.form, [formLinen(), fabrics().gold]);
    this.applyShape();
  }
  addMesh(name, geo, mat) {
    const m = new THREE.SkinnedMesh(geo, mat); m.name = name; m.bind(this.skeleton, new THREE.Matrix4());
    m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = this.shadow; this.rig.add(m); this.meshes[name] = m; m.morphTargetInfluences = lib.morphs.map((k) => this.shape[k]); return m;
  }
  drop(name) { const m = this.meshes[name]; if (m) { this.rig.remove(m); delete this.meshes[name]; } }
  setHair(style) { this.drop('bun'); this.drop('crop'); this.drop('long'); this.hair = style; if (style !== 'none') this.addMesh(style, lib.geo[style], [this.hairMat, fabrics().gold]); }
  setLook({ skin, hair, hairStyle }) { if (skin) this.skin.color.set(skin); if (hair) { this.hairMat.color.set(hair); this.brow.value.set(hair).multiplyScalar(.6); } if (hairStyle) this.setHair(hairStyle); }
  wear(names) {
    for (const n of this.worn) if (!names.includes(n)) this.drop(n);
    for (const n of names) if (!this.meshes[n]) { const f = fabrics(); this.addMesh(n, lib.geo[n], [f[CLOTH[n]], f.gold]); this.meshes[n].userData.garment = n; }
    this.worn = [...names]; this.hideCovered();
  }
  hideCovered() {
    if (!this.bodyMesh) return;
    const src = lib.geo.body.index.array, bits = this.worn.map((n) => lib.hide[n]); if (this.kind === 'person') bits.push(lib.hide.shoes);
    const hid = (i) => bits.some((b) => b[i >> 3] >> (i & 7) & 1), out = new Uint16Array(src.length); let k = 0;
    for (let i = 0; i < src.length; i += 3) if (!(hid(src[i]) && hid(src[i + 1]) && hid(src[i + 2]))) { out[k++] = src[i]; out[k++] = src[i + 1]; out[k++] = src[i + 2]; }
    this.bodyMesh.geometry.setIndex(new THREE.BufferAttribute(out.slice(0, k), 1));
  }
  setShape(s) { Object.assign(this.shape, s); this.applyShape(); }
  applyShape() {
    const w = lib.morphs.map((m) => this.shape[m] || 0);
    lib.joints[0].forEach((j, b) => { const o = this.rest[b].set(...j); w.forEach((k, m) => { if (k) { const q = lib.joints[m + 1][b]; o.x += k * (q[0] - j[0]); o.y += k * (q[1] - j[1]); o.z += k * (q[2] - j[2]); } }); });
    this.bones.forEach((b, i) => { const p = lib.parents[i]; b.position.copy(this.rest[i]); if (p >= 0) b.position.sub(this.rest[p]); this.skeleton.boneInverses[i].makeTranslation(-this.rest[i].x, -this.rest[i].y, -this.rest[i].z); });
    for (const m of Object.values(this.meshes)) m.morphTargetInfluences = w;
    this.hipRest = this.bones[0].position.clone(); this.height = lib.heights[0] + w.reduce((a, k, m) => a + k * (lib.heights[m + 1] - lib.heights[0]), 0);
  }
  /** simple living poses. t seconds, walk 0..1 */
  animate(t, { walk = 0, turn = 0, pose = 'idle' } = {}) {
    const B = this.B, s = Math.sin, br = s(t * 1.5) * .5 + .5; this.bones.forEach((b) => b.rotation.set(0, 0, 0));
    B.hips.position.copy(this.hipRest); const long = this.worn.some((n) => ['gown', 'slip', 'skirt', 'coat', 'cape'].includes(n)), P = t * 5.2, a = walk * (long ? .34 : .9);
    const sway = s(t * .6) * (1 - a);
    B.hips.position.x += sway * .014; B.hips.position.y += a * (-.012 + .014 * Math.cos(P * 2)); B.hips.rotation.z = sway * .022 + a * s(P) * .035; B.hips.rotation.y = a * s(P) * .10 + turn;
    B.spine.rotation.z = -sway * .03 - a * s(P) * .03; B.chest.rotation.set(-.015 * br, -a * s(P) * .14, -sway * .01); B.neck.rotation.set(.02, a * s(P) * .05, 0); B.head.rotation.set(.01 + .02 * s(t * .5), .12 * s(t * .31) * (1 - a), .02 * s(t * .43));
    B.armL.rotation.set(-a * s(P) * .30, 0, -.2 - .008 * br); B.armR.rotation.set(a * s(P) * .30, 0, .2 + .008 * br); // arms down, relaxed
    B.foreL.rotation.set(-.02 - a * .22 * Math.max(0, s(P)), 0, .02); B.foreR.rotation.set(-.02 - a * .22 * Math.max(0, -s(P)), 0, -.02);
    B.thighL.rotation.set(a * s(P) * .36, 0, -sway * .02 + .02); B.thighR.rotation.set(-a * s(P) * .36, 0, -sway * .02 - .02);
    B.shinL.rotation.x = a * Math.max(0, Math.cos(P)) * .62 * 1; B.shinR.rotation.x = a * Math.max(0, -Math.cos(P)) * .62;
    B.footL.rotation.x = -B.thighL.rotation.x * .4 - B.shinL.rotation.x * .45; B.footR.rotation.x = -B.thighR.rotation.x * .4 - B.shinR.rotation.x * .45;
    if (pose === 'hip') { B.armR.rotation.set(.25, 0, -.42); B.foreR.rotation.set(-.35, 0, 1.45); B.hips.rotation.z = .05; B.spine.rotation.z = -.07; B.head.rotation.set(.02, -.3, .05); }
    if (pose === 'over') { B.hips.rotation.y = 2.5; B.chest.rotation.y = -.28; B.neck.rotation.y = -.45; B.head.rotation.set(.04, -.75, -.04); }
    if (pose === 'wave') { B.armL.rotation.set(0, 0, 1.75); B.foreL.rotation.set(0, 0, 1.0 + .2 * s(t * 6)); B.head.rotation.z = -.12; }
    if (pose === 'scan') { B.armL.rotation.set(0, 0, .28); B.armR.rotation.set(0, 0, -.28); B.head.rotation.set(0, 0, 0); }
  }
}
