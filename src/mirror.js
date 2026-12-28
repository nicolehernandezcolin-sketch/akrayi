// The mirror. Shows the guest's digital double, or the guest, live, wearing the piece.
// The camera picture is read on this device only. Nothing is uploaded or stored.
import * as THREE from 'three';
import { Figure, couture } from './couture.js';
import { curtain, mesh, cyl, mats, v3, clamp } from './kit.js';

const ASPECT = 1.75 / 3.15;
export class Mirror {
  constructor(stage, glassGeo) {
    this.stage = stage; this.rt = new THREE.WebGLRenderTarget(720, Math.round(720 / ASPECT), { type: THREE.HalfFloatType, samples: 4 });
    const M = mats(), s = this.scene = new THREE.Scene(); s.environment = stage.envMap; s.environmentIntensity = .7; s.background = new THREE.Color('#1a0408'); s.fog = new THREE.Fog('#1a0408', 5, 9);
    const c = curtain([[-2.2, -.02, -1.1], [0, -.02, -1.6], [2.2, -.02, -1.1]], 4, { folds: 22, depth: .08 }); s.add(c); mesh(new THREE.CircleGeometry(3, 48), M.lacquer, [0, -.002, 0], s, { r: [-Math.PI / 2, 0, 0] }); mesh(cyl(.62, .64, .03, 64), M.marble, [0, -.017, 0], s); mesh(new THREE.TorusGeometry(.63, .008, 8, 80), M.gold, [0, -.003, 0], s, { r: [Math.PI / 2, 0, 0] });
    const k = new THREE.SpotLight('#ffe6cc', 24, 9, .5, .8, 1.5); k.position.set(1.4, 3.2, 3.2); k.target.position.set(0, .9, 0); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.bias = -.0005; k.shadow.normalBias = .02; s.add(k, k.target); const p = new THREE.PointLight('#ff5a3a', 9, 6); p.position.set(-1.8, 2, -.4); s.add(p); const q = new THREE.PointLight('#ffcfa8', 4, 6); q.position.set(-1.5, 1.4, 2.4); s.add(q);
    this.fig = new Figure(); s.add(this.fig); this.cam = new THREE.PerspectiveCamera(25, ASPECT, .1, 20); this.cam.position.set(0, 1.12, 5.1); this.cam.lookAt(0, .97, 0); this.turn = 0; this.spin = 0; this.pose = 'idle';
    // live view, flat like a photograph
    const l = this.live = new THREE.Scene(); l.environment = stage.envMap; l.environmentIntensity = .8; const d = new THREE.DirectionalLight('#fff0de', 2.2); d.position.set(.6, 1.2, 1.6); l.add(d); this.ocam = new THREE.OrthographicCamera(-ASPECT / 2, ASPECT / 2, .5, -.5, -10, 10); this.vmat = new THREE.MeshBasicMaterial({ depthWrite: false, depthTest: false }); this.vplane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.vmat); this.vplane.renderOrder = -10; this.vplane.position.z = -5; l.add(this.vplane); this.ghost = new Figure({ body: 'occluder', shadow: false }); this.ghost.visible = false; l.add(this.ghost);
    this.mode = 'double'; this.u = { map: { value: this.rt.texture }, t: { value: 0 }, rip: { value: 0 }, scan: { value: -1 }, dim: { value: .85 } };
    this.glass = new THREE.Mesh(glassGeo, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u; uniform sampler2D map; uniform float t,rip,scan,dim;
      void main(){ vec2 q=u-vec2(.5,.55); float r=length(q*vec2(.55,1.)); vec2 w=u+normalize(q+1e-4)*sin(r*46.-t*7.)*rip*.02*exp(-r*2.5); vec3 c=texture2D(map,w).rgb*dim; float e=smoothstep(.5,.40,abs(u.x-.5)); c*=mix(.55,1.,e); c+=vec3(.05,.035,.03)*smoothstep(.12,0.,abs(u.x*.8+u.y*.35-.62))*.5;
      if(scan>=0.){ float d=u.y-scan; c+=vec3(3.2,1.7,.55)*exp(-abs(d)*260.); float g=smoothstep(.94,1.,max(fract(u.x*22.),fract(u.y*40.))); c+=vec3(.9,.5,.2)*g*smoothstep(.16,0.,d)*step(0.,d); }
      gl_FragColor=vec4(c,1.);}` }));
    this.smooth = {}; this.seen = 0;
  }
  dress(names) { this.fig.wear(names); this.ghost.wear(names); this.dirty = true; }
  ripple(k = 1) { this.u.rip.value = k; }
  render(t, dt, near) {
    this.u.t.value = t; this.u.rip.value *= Math.exp(-dt * 1.9); this.u.dim.value += ((near ? 1 : .7) - this.u.dim.value) * Math.min(1, dt * 3); this.n = (this.n || 0) + 1; if (!near && this.n % 3) return;
    const r = this.stage.r, au = r.shadowMap.needsUpdate;
    if (this.mode === 'live') this.track(dt); else { this.spin *= .93; this.turn += this.spin; this.fig.rotation.y = this.turn + Math.sin(t * .35) * .12; this.fig.animate(t, { pose: this.pose }); this.cam.position.y = this.fig.height * .6; this.cam.position.z = 5.1 * this.fig.height / 1.76; this.cam.lookAt(0, this.fig.height * .53, 0); r.shadowMap.needsUpdate = true; }
    const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.rt); r.render(this.mode === 'live' ? this.live : this.scene, this.mode === 'live' ? this.ocam : this.cam); r.setRenderTarget(null); r.toneMapping = tm; r.shadowMap.needsUpdate = au;
  }
  // ---------------------------------------------------------------- camera
  async open(base) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('nocam');
    this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
    const v = this.video = document.createElement('video'); v.playsInline = v.muted = true; v.srcObject = this.stream; await v.play(); this.vtex = new THREE.VideoTexture(v); this.vtex.colorSpace = THREE.SRGBColorSpace; this.vmat.map = this.vtex; this.vmat.color.setScalar(1.15); this.vmat.needsUpdate = true;
    if (!this.pl) { const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision'); const f = await FilesetResolver.forVisionTasks(new URL(base + 'mediapipe', location.href).href.replace(/\/$/, '')); const mk = (delegate) => PoseLandmarker.createFromOptions(f, { baseOptions: { modelAssetPath: base + 'mediapipe/pose_landmarker_lite.task', delegate }, runningMode: 'VIDEO', numPoses: 1, outputSegmentationMasks: true }); this.pl = await mk('GPU').catch(() => mk('CPU')); }
    if (!this.stream) throw new Error('closed'); this.mode = 'live'; this.smooth = {}; this.last = -1; this.samples = []; this.seen = 0;
  }
  close() { this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; if (this.video) this.video.srcObject = null; this.mode = 'double'; this.ghost.visible = false; this.u.scan.value = -1; }
  track(dt) {
    const v = this.video; if (!v?.videoWidth) return; const va = v.videoWidth / v.videoHeight, k = Math.max(1, ASPECT / va); this.vplane.scale.set(-va * k, k, 1); this.vmat.side = THREE.DoubleSide;
    if (v.currentTime !== this.last) { this.last = v.currentTime; this.pl.detectForVideo(v, performance.now(), (r) => { const L = r.landmarks?.[0], Wd = r.worldLandmarks?.[0]; if (L) { this.lm = L.map((p) => ({ x: (.5 - p.x) * va * k, y: (.5 - p.y) * k, v: p.visibility ?? 1 })); this.wl = Wd.map((p) => v3(-p.x, -p.y, -p.z)); this.seen = Math.min(this.seen + 1, 99); if (this.sampling) this.measure(r.segmentationMasks?.[0], L, va); } else this.seen = Math.max(0, this.seen - 2); }); }
    this.ghost.visible = this.seen > 2 && !this.sampling; if (this.lm) this.fit(dt);
  }
  get framed() { const l = this.lm; return !!l && this.seen > 2 && [11, 12, 23, 24].every((i) => l[i].v > .5 && Math.abs(l[i].y) < .5); }
  fit(dt) { // move the clothes onto the person. mirrored, so the person's left is the figure's right
    const l = this.lm, w = this.wl, g = this.ghost, a = 1 - Math.exp(-dt * 16), S = this.smooth, mid = (p, i, j) => v3((p[i].x + p[j].x) / 2, (p[i].y + p[j].y) / 2, ((p[i].z || 0) + (p[j].z || 0)) / 2), sm = (n, x) => (S[n] ? S[n].lerp(x, a) : (S[n] = x.clone()));
    const sh = sm('sh', mid(l, 11, 12)), hp = sm('hp', mid(l, 23, 24)), rs = v3(0, (g.rest[5].y + g.rest[8].y) / 2, 0), rh = v3(0, g.rest[11].y, 0), tor = Math.max(sh.distanceTo(hp), .75 * Math.hypot(l[11].x - l[12].x, l[11].y - l[12].y)); const sc = tor / (rs.y - rh.y + .02); S.s = S.s ? S.s + (sc - S.s) * a : sc; g.scale.setScalar(S.s);
    const up = sm('up', mid(w, 11, 12).sub(mid(w, 23, 24)).normalize()).clone().normalize(), rt = sm('rt', w[11].clone().sub(w[12]).add(w[23].clone().sub(w[24])).normalize()).clone(); rt.z *= .8; rt.addScaledVector(up, -rt.dot(up)).normalize(); // figure +x sits on the viewer's right = the person's right hand side in a mirror
    const X = rt.clone().negate(), Z = X.clone().cross(up).normalize(); const Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, up, Z)); if (Z.z < 0) Q.setFromAxisAngle(v3(0, 1, 0), 0);
    const B = g.B; g.bones.forEach((b) => b.quaternion.identity()); B.hips.position.copy(g.hipRest); B.hips.quaternion.copy(Q); const off = g.rest[11].clone().add(g.rest[14]).multiplyScalar(.5).sub(g.hipRest).applyQuaternion(Q).add(g.hipRest).multiplyScalar(S.s); g.position.set(hp.x - off.x, hp.y - off.y, 0);
    const aim = (n, i, tip, pq, name) => { const d0 = g.rest[tip].clone().sub(g.rest[i]).normalize().applyQuaternion(pq), d = sm(name, w[n[1]].clone().sub(w[n[0]]).normalize()).clone().normalize(), q = new THREE.Quaternion().setFromUnitVectors(d0, d).multiply(pq); g.bones[i].quaternion.copy(pq.clone().invert().multiply(q)); return q; };
    const ok = (...n) => n.every((i) => l[i].v > .45);
    for (const [s, e, h, ub, fb, hb] of [[12, 14, 16, 5, 6, 7], [11, 13, 15, 8, 9, 10]]) if (ok(s, e)) { const q = aim([s, e], ub, fb, Q, 'u' + s); if (ok(h)) aim([e, h], fb, hb, q, 'f' + s); }
    for (const [h, k, f, tb, sb, fb] of [[24, 26, 28, 11, 12, 13], [23, 25, 27, 14, 15, 16]]) if (ok(h, k)) { const q = aim([h, k], tb, sb, Q, 't' + h); if (ok(f)) aim([k, f], sb, fb, q, 's' + h); }
  }
  // ---------------------------------------------------------------- scan
  scan(onProgress) { this.sampling = true; this.samples = []; return new Promise((res) => { const t0 = performance.now(); const step = () => { if (!this.sampling) return res(null); const k = clamp(this.samples.length / 24); this.u.scan.value = .5 - .5 * Math.cos((performance.now() - t0) / 700); onProgress(k, this.framed); if (k >= 1) { this.sampling = false; this.u.scan.value = -1; res(this.shapeFrom(this.samples)); } else setTimeout(step, 60); }; step(); }); }
  measure(mask, L, va) {
    if (!this.framed) return; const w = this.wl, d = (a, b) => w[a].distanceTo(w[b]), tor = (d(11, 23) + d(12, 24)) / 2, o = { sh: d(11, 12) / tor, hp: d(23, 24) / tor };
    if (mask) { try { const m = mask.getAsFloat32Array(), W = mask.width, H = mask.height, t = Math.hypot(((L[11].x + L[12].x) - (L[23].x + L[24].x)) / 2 * va, ((L[11].y + L[12].y) - (L[23].y + L[24].y)) / 2), y = Math.round((L[11].y * .3 + L[12].y * .3 + L[23].y * .7 + L[24].y * .7) / 2 * H), cx = Math.round((L[23].x + L[24].x + L[11].x + L[12].x) / 4 * W); let a = cx, b = cx; while (a > 0 && m[y * W + a] > .5) a--; while (b < W && m[y * W + b] > .5) b++; o.waist = (b - a) / W * va / t; } catch { /* outline is optional */ } }
    this.samples.push(o);
  }
  shapeFrom(S) { const med = (k) => { const a = S.map((s) => s[k]).filter(Number.isFinite).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; }; return shapeFromRatios({ sh: med('sh'), hp: med('hp'), waist: med('waist') }); }
}
/** widths relative to the torso, turned into the figure's shape sliders. An estimate, the guest can correct it. */
export function shapeFromRatios({ sh, hp, waist }) {
  const J = couture().joints[0], tor = J[5][1] - J[11][1], r0 = 2 * J[5][0] / tor, h0 = 2 * J[11][0] / tor, f = waist ? (waist - .58) / .3 : 0;
  return { shoulder: clamp((sh / r0 - 1) * 2.2, -.6, 1.2), hips: clamp((hp / h0 - 1.05) * 1.6, -.5, 1), full: clamp(f), slim: clamp(-f * 1.6) };
}
