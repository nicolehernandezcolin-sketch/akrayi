// Renderer, post, camera and the loop.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { ease, clamp, v3 } from './kit.js';

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const touch = matchMedia('(pointer: coarse)').matches;

export class Stage {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.cam = new THREE.PerspectiveCamera(46, 1, .05, 60); this.fov = 46; this.scenes = {}; this.current = null; this.pos = v3(.3, 1.75, 11); this.look = v3(.2, 2.2, -2); this.shift = [0, 0]; this.sway = 1;
    this.yaw = this.pitch = this.vy = this.vp = 0; this.mx = this.my = this.sx = this.sy = 0; this.t = 0; this.before = []; this.pr = Math.min(devicePixelRatio, touch ? 1.5 : 1.75);
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: touch ? 2 : 4 }); this.comp = new EffectComposer(r, rt);
    this.rp = new RenderPass(new THREE.Scene(), this.cam); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .2, .6, 1.15); this.comp.addPass(this.rp);
    // one broken pixel would black out the whole bloom, so tidy first
    this.comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u; uniform sampler2D tDiffuse; void main(){ vec3 c=texture2D(tDiffuse,u).rgb; bvec3 ok=bvec3(c.r>=0.&&c.r<1e4,c.g>=0.&&c.g<1e4,c.b>=0.&&c.b<1e4); gl_FragColor=vec4(ok.x?min(c.r,7.):0.,ok.y?min(c.g,7.):0.,ok.z?min(c.b,7.):0.,1.); }' })); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
    this.grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, fade: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float t,fade;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      void main(){ vec3 c=texture2D(tDiffuse,u).rgb; float l=dot(c,vec3(.3,.59,.11)); c=mix(c,c*vec3(1.05,.95,.93),.6); c=mix(c,c+vec3(.022,.0,.006),1.-smoothstep(0.,.3,l));
      vec2 q=u-.5; c*=1.-dot(q,q)*.72; c+=(h(gl_FragCoord.xy+fract(t)*91.)-.5)*.026; gl_FragColor=vec4(c*(1.-fade),1.);}` }); this.comp.addPass(this.grade);
    this.env(); this.resize(); addEventListener('resize', () => this.resize());
    addEventListener('pointermove', (e) => { this.mx = e.clientX / innerWidth * 2 - 1; this.my = e.clientY / innerHeight * 2 - 1; });
  }
  env() { // a dark room with lamps in it, for metal and glass to reflect
    const s = new THREE.Scene(), b = (w, h, d, p, c, k = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); s.add(m); };
    b(20, 10, 20, [0, 2, 0], '#3a0c10', .55); b(19, .1, 19, [0, -2.8, 0], '#3b2018', .5); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; b(.3, .8, .3, [Math.cos(a) * 3, 4.4, Math.sin(a) * 3], '#ffb56b', 26); } b(5, .1, 5, [0, 6.5, 0], '#ffa257', 1.6); b(.1, 5, 1.6, [-9, 2, 2], '#ffc890', 5); b(.1, 4, 1, [9, 2, -3], '#ff7a45', 5); b(3, 3, .1, [2, 3, 9.6], '#ffd9ae', 2.4); b(1, 4, .1, [-4, 1, -9], '#ff8a55', 4);
    const p = new THREE.PMREMGenerator(this.r); this.envMap = p.fromScene(s, .03).texture; p.dispose();
  }
  addScene(name, fog = [9, 34]) { const s = new THREE.Scene(); s.environment = this.envMap; s.environmentIntensity = .62; s.background = new THREE.Color('#0c0205'); s.fog = new THREE.Fog('#160408', ...fog); this.scenes[name] = s; return s; }
  show(name) { this.current = name; this.rp.scene = this.scenes[name]; this.yaw = this.pitch = 0; this.r.shadowMap.needsUpdate = true; }
  resize() {
    const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.comp.setPixelRatio(this.pr); this.comp.setSize(w, h); this.bloom.setSize(w * this.pr / 2, h * this.pr / 2); this.cam.aspect = w / h; this.portrait = h > w * 1.05; this.onresize?.();
  }
  /** glide the camera; path lets it follow a curve */
  go(pos, look, { ms = 1900, fov, shift, path, lookPath } = {}) {
    this.tw?.done?.(); const a = { p: this.pos.clone(), l: this.look.clone(), f: this.fov, s: [...this.shift], y: this.yaw, i: this.pitch }; if (calm) ms = 1; this.vy = this.vp = 0;
    return new Promise((res) => { this.tw = { t: 0, ms, a, done: res, step: (k) => { const e = ease(k); path ? this.pos.copy(path(e)) : this.pos.lerpVectors(a.p, pos, e); lookPath ? this.look.copy(lookPath(e)) : this.look.lerpVectors(a.l, look, e); if (fov) this.fov = a.f + (fov - a.f) * e; if (shift) this.shift = a.s.map((v, i) => v + (shift[i] - v) * e); this.yaw = a.y * (1 - e); this.pitch = a.i * (1 - e); } }; });
  }
  async fade(to, ms = 420) { const f = this.grade.uniforms.fade, a = f.value; if (calm) ms = 120; return new Promise((r) => { this.fd = { t: 0, ms, step: (k) => { f.value = a + (to - a) * k; }, done: r }; }); }
  drag(el, on) { let d = null; el.addEventListener('pointerdown', (e) => { d = [e.clientX, e.clientY]; this.moved = 0; }); addEventListener('pointermove', (e) => { if (!d) return; const dx = e.clientX - d[0], dy = e.clientY - d[1]; d = [e.clientX, e.clientY]; this.moved += Math.abs(dx) + Math.abs(dy); on(dx, dy); }); addEventListener('pointerup', () => { d = null; }); addEventListener('pointercancel', () => { d = null; }); }
  frame(dt) {
    this.t += dt; const ms = dt * 1000;
    for (const k of ['tw', 'fd']) { const w = this[k]; if (w) { w.t += ms; const q = clamp(w.t / w.ms); w.step(q); if (q >= 1) { this[k] = null; w.done(); } } }
    this.sx += (this.mx - this.sx) * Math.min(1, dt * 2.5); this.sy += (this.my - this.sy) * Math.min(1, dt * 2.5); this.yaw += this.vy; this.pitch += this.vp; this.vy *= .9; this.vp *= .9;
    const c = this.cam, lim = this.limit || [0, 0]; this.yaw = clamp(this.yaw, -lim[0], lim[0]); this.pitch = clamp(this.pitch, -lim[1], lim[1]);
    const d = this.look.clone().sub(this.pos), k = touch || calm ? 0 : this.sway; d.applyAxisAngle(v3(0, 1, 0), this.yaw - this.sx * .07 * k); const side = v3(0, 1, 0).cross(d).normalize(); d.applyAxisAngle(side, this.pitch + this.sy * .035 * k);
    c.position.copy(this.pos); if (!calm) c.position.y += Math.sin(this.t * .7) * .006 * this.sway; c.lookAt(c.position.clone().add(d)); c.fov = this.portrait ? Math.min(78, 2 * Math.atan(Math.tan(this.fov * Math.PI / 360) * (this.wide ?? 1.45)) * 180 / Math.PI) : this.fov;
    const w = innerWidth, h = innerHeight; c.setViewOffset(w, h, this.shift[0] * w, this.shift[1] * h, w, h); c.updateProjectionMatrix(); c.updateMatrixWorld();
    for (const f of this.before) f(this.t, dt); this.grade.uniforms.t.value = this.t; this.comp.render(dt);
  }
  run() {
    let last = performance.now(), slow = 0, n = 0; const loop = (now) => { const raw = now - last; last = now; const dt = Math.min(.1, raw / 1000); if (!document.hidden) this.frame(dt);
      if (raw < 250) { slow += raw; if (++n === 50) { const avg = slow / n; if (avg > 30 && this.pr > .8) { this.pr = Math.max(.75, this.pr * .82); this.resize(); } n = slow = 0; } } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  /** photograph a scene straight to a 2D canvas */
  snap(scene, cam, w, h, bg) {
    const r = this.r, pr = r.getPixelRatio(), old = scene.background; if (bg !== undefined) scene.background = bg; r.setPixelRatio(1); r.setSize(w, h, false); r.shadowMap.needsUpdate = true; const a = r.getClearAlpha(); r.setRenderTarget(null); r.render(scene, cam);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(r.domElement, 0, 0); scene.background = old; r.setPixelRatio(pr); r.setSize(innerWidth, innerHeight, false); r.shadowMap.needsUpdate = true; return c;
  }
}
