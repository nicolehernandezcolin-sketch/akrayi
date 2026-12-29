import './style.css';
import * as THREE from 'three';
import { Stage, calm, touch } from './stage.js';
import { v3, clamp, ease, mats, mesh, curtain } from './kit.js';
import { wallpaperCSS } from './textures.js';
import { loadCouture, Figure, SKIN, HAIR } from './couture.js';
import { buildLobby, stairPoint, STAIR } from './world/lobby.js';
import { buildCloset, W } from './world/closet.js';
import { stand, shoppingBag } from './world/props.js';
import { Mirror } from './mirror.js';
import { PRODUCTS, SIZES, BOTTLES, CONFIG, money, find } from './products.js';
import { guestCheck, tradeCard, photoStrip } from './print.js';

const BASE = import.meta.env.BASE_URL, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, calm ? Math.min(ms, 60) : ms));
const panel = $('#panel'), hint = $('#hint'), back = $('#back'), tag = $('#tag'), labels = $('#labels'), canvas = $('#hotel');

// ------------------------------------------------------------------ what the hotel remembers, on this device only
const KEY = 'akrayi', blank = { double: { made: false, skin: SKIN[2], hair: HAIR[0], hairStyle: 'long', cm: 170, shape: {} }, look: ['gown'], cart: [], cards: [], bottles: [] };
const S = (() => { try { return { ...structuredClone(blank), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return structuredClone(blank); } })();
if ('masc' in S.double.shape) { delete S.double.shape.masc; if (S.double.hairStyle === 'bun') S.double.hairStyle = 'long'; } S.look = S.look.filter(find); S.cart = S.cart.filter((c) => find(c.id));
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } $('#count').textContent = S.cart.length; };

let stage, lobby, closet, mirror, guest, place = null, busy = false, thumbs = {}, forms = [], bag = null, walking = null, closetAt = 0, token = 0;

// ------------------------------------------------------------------ opening
(async function open() {
  $('#intro').style.backgroundImage = `url(${wallpaperCSS().toDataURL()})`; const en = $('#enter'), prog = (p, t) => { en.style.setProperty('--p', p * 100 + '%'); if (t) $('#load').textContent = t; }; save();
  try {
    await Promise.all([document.fonts.load('40px Italiana'), document.fonts.load('40px Gloock', 'aşêî'), document.fonts.load('40px "Marck Script"', 'aşêî'), document.fonts.load('600 20px "Instrument Sans Variable"'), loadCouture(BASE, (p) => prog(p * .6))]);
    prog(.62, 'Hanging the wallpaper'); await wait(30); stage = new Stage(canvas); const L = stage.addScene('lobby'); lobby = buildLobby(); L.add(lobby.group);
    prog(.78, 'Pressing the clothes'); await wait(30); const C = stage.addScene('closet', [7, 24]); closet = buildCloset(PRODUCTS); C.add(closet.group);
    prog(.9, 'Polishing the mirror'); await wait(30); mirror = new Mirror(stage, lobby.hot.mirror.userData.glass); mirror.glass.position.z = -.0; lobby.hot.mirror.add(mirror.glass); applyDouble(); mirror.dress(S.look);
    makeThumbs(); setupHot(); setupPicks(); refreshForms(); stage.show('lobby'); stage.before.push(loop); stage.limit = [.75, .3]; bind(); stage.run();
    prog(1, 'Come in'); en.disabled = false; en.onclick = enter; window.done = 1; window.hotel = { stage, lobby, closet, mirror, S, get forms() { return forms; } };
    if (new URLSearchParams(location.search).has('open')) enter();
  } catch (e) { console.error(e); const x = $('#err'); x.hidden = false; x.textContent = 'The hotel could not open on this browser. It needs 3D graphics (WebGL 2). Try a recent version of Chrome, Safari, Edge or Firefox.'; $('#load').textContent = 'Closed'; }
})();
async function enter() {  $('#intro').classList.add('gone'); $('#bar').hidden = false; route(true); }

const bgc = new THREE.Color('#2a0710');
function studio(fig) { const s = new THREE.Scene(); s.environment = stage.envMap; s.environmentIntensity = 1.5; const k = new THREE.DirectionalLight('#ffe2c0', 4.4); k.position.set(1.5, 2.5, 3); s.add(k); const r = new THREE.DirectionalLight('#ff6a4a', 3); r.position.set(-3, 2, -1); s.add(r, fig); return s; }
function makeThumbs() {
  const f = new Figure({ body: 'ghost', shadow: false }), s = studio(f), cam = new THREE.PerspectiveCamera(20, .8, .1, 20), fr = { corset: [1.14, 1.9], blouse: [1.2, 2.5], gown: [.72, 4.6] };
  for (const p of PRODUCTS) { f.wear([p.id]); f.animate(0); f.rotation.y = -.35; const [y, d] = fr[p.id] || [p.id === 'cape' ? .98 : .72, p.id === 'cape' ? 4 : 4.4]; cam.position.set(0, y + .1, d); cam.lookAt(0, y, 0); cam.updateMatrixWorld(); const c = stage.snap(s, cam, 392, 490, bgc); thumbs[p.id] = { c, url: c.toDataURL('image/jpeg', .86) }; }
}
const cardFor = (p, n) => tradeCard({ title: p.card, sub: `${p.name}, ${p.type.toLowerCase()}`, no: PRODUCTS.indexOf(p) + 1, img: thumbs[p.id].c });

// ------------------------------------------------------------------ things to touch
const hot = [], ray = new THREE.Raycaster();
function setupHot() {
  const add = (id, label, obj, at, pad = 0, route_ = '#' + id) => { lobby.group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(obj).expandByScalar(pad), sz = b.getSize(v3(0, 0, 0)), m = new THREE.Mesh(new THREE.BoxGeometry(sz.x, sz.y, sz.z)); b.getCenter(m.position); m.updateMatrixWorld(); const el = document.createElement('button'); el.innerHTML = `<span>${label}</span>`; el.style.setProperty('--d', (hot.length * -.9) + 's'); el.onclick = () => { location.hash = route_; }; el.onfocus = () => el.classList.add('on'); el.onblur = () => el.classList.remove('on'); labels.append(el); hot.push({ id, el, box: m, at: at || v3(m.position.x, b.max.y + .12, m.position.z), route: route_ }); };
  const h = lobby.hot, n = lobby.nicheX;
  add('booth', 'Photobooth', h.booth, null, 0); add('mirror', 'The mirror', h.mirror, v3(-6.6, 3.7, .1)); add('perfume', 'Perfume tray', h.platter, null, .12); h.nbox = new THREE.Object3D(); h.nbox.add(mesh(new THREE.BoxGeometry(3.4, 3.4, 2), mats().black, [n, 1.7, lobby.Z0 - .2])); add('niche', 'Your bag', h.nbox, v3(n, 2.55, lobby.Z0));
  h.sbox = new THREE.Object3D(); h.sbox.add(mesh(new THREE.BoxGeometry(2.6, 2.2, 3.6), mats().black, [4.0, 1.2, -3.1])); add('closet', 'The closet', h.sbox, v3(3.3, 2.15, -2.2)); add('phone', 'Call us', h.phone, world(h.phone, .1, .62, 0), .1); add('cards', 'Trade cards', h.cards, world(h.cards, -.1, .2, 0), .05);
}
function overHot(x, y) { ray.setFromCamera(new THREE.Vector2(x, y), stage.cam); const i = ray.intersectObjects(hot.map((h) => h.box), false)[0]; return i && hot.find((h) => h.box === i.object); }
const picks = [];
function setupPicks() { closet.group.updateMatrixWorld(true); closet.bays.forEach((b, i) => { const p = PRODUCTS[i], el = document.createElement('button'), m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.1, 1.1)), w = b.fig.getWorldPosition(v3(0, 0, 0)); m.position.copy(w).add(v3(0, .95, 0)); m.updateMatrixWorld(); el.innerHTML = `<span>${p.name}<small>${p.type}</small></span>`; el.style.setProperty('--d', (i * -.7) + 's'); el.onclick = () => { location.hash = '#closet/' + p.id; }; $('#picks').append(el); picks.push({ el, box: m, id: p.id, at: w.clone().add(v3(0, [2.0, 2.02, 2.04, 2.62][i >> 1], 0)) }); }); $('#picks').className = 'off'; }
function overPick(x, y) { ray.setFromCamera(new THREE.Vector2(x, y), stage.cam); const i = ray.intersectObjects(picks.map((h) => h.box), false)[0]; return i && picks.find((h) => h.box === i.object); }
function pin(h) { P2.copy(h.at).project(stage.cam); const v = P2.z < 1 && Math.abs(P2.x) < 1.05 && Math.abs(P2.y) < 1; h.el.style.visibility = v ? 'visible' : 'hidden'; if (v) h.el.style.transform = `translate(${((P2.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - P2.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; }
const P2 = v3(0, 0, 0);
function loop(t, dt) {
  const inLobby = stage.current === 'lobby';
  if (inLobby) {
    lobby.tick.forEach((f) => f(t, dt)); const still = ['phone', 'perfume', 'cards', 'booth', 'niche'].includes(place) && !stage.tw; stage.n = (stage.n || 0) + 1; if (!still || stage.n % 12 === 0) mirror.render(t, still ? dt * 12 : dt, place === 'mirror'); if (walking) stepWalk(t, dt); if (stage.n % (still ? 6 : touch ? 2 : 1) === 0) lobby.reflect(stage.r, stage.scenes.lobby, stage.cam);
    if (place === 'lobby' && !walking) hot.forEach(pin);
    forms.forEach((f) => { f.rotation.y += ((f.userData.ry || 0) - f.rotation.y) * Math.min(1, dt * 4); });
  } else { closet.tick.forEach((f) => f(t, dt)); if (closetAt < 0) picks.forEach(pin); closet.bays.forEach((b, i) => { if (i === closetAt) { b.spin = (b.spin || 0) * .94; b.a = (b.a || 0) + b.spin; b.fig.rotation.y += ((b.a + Math.sin(t * .4) * .22 + b.side * .62) - b.fig.rotation.y) * Math.min(1, dt * 5); b.fig.animate(t, {}); stage.r.shadowMap.needsUpdate = true; } }); }
  anim.forEach((a) => a(dt));
}
const anim = new Set();
function run(ms, f, shadows = true) { if (calm) ms = Math.min(ms, 200); return new Promise((res) => { let t = 0; const a = (dt) => { t += dt * 1000; const k = clamp(t / ms); f(k); if (shadows) stage.r.shadowMap.needsUpdate = true; if (k >= 1) { anim.delete(a); res(); } }; anim.add(a); }); }
function bind() {
  stage.drag(canvas, (dx, dy) => { const k = 2.4 / innerWidth; if (place === 'mirror') { mirror.spin += dx * k * .35; return; } if (place === 'closet' && closetAt >= 0) { const b = closet.bays[closetAt]; b.spin = (b.spin || 0) + dx * k * .35; return; } if (walking) { walking.yaw -= dx * k * 1.4; return; } stage.vy += dx * k * .09; stage.vp -= dy * k * .05; });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; if (place === 'lobby' && !walking) { const h = overHot(stage.mx, stage.my); canvas.classList.toggle('hot', !!h); hot.forEach((o) => o.el.classList.toggle('on', o === h)); } if (place === 'closet' && closetAt < 0) { const h = overPick(stage.mx, stage.my); canvas.classList.toggle('hot', !!h); picks.forEach((o) => o.el.classList.toggle('on', o === h)); } if (place === 'niche') hoverPiece(e); if (place === 'perfume') canvas.classList.toggle('hot', bottleAt(e) >= 0); });
  canvas.addEventListener('click', (e) => { if (stage.moved > 8 || busy) return; const x = e.clientX / innerWidth * 2 - 1, y = -(e.clientY / innerHeight) * 2 + 1; if (walking) return walkTo(x, y); if (place === 'lobby') { const h = overHot(x, y); if (h) location.hash = h.route; } if (place === 'closet' && closetAt < 0) { const h = overPick(x, y); if (h) location.hash = '#closet/' + h.id; } if (place === 'niche') hoverPiece(e); if (place === 'perfume') { const b = bottleAt(e); if (b >= 0) smell(b); } if (place === 'phone') dialUs(); });
  let wl = 0; addEventListener('wheel', (e) => { if (place !== 'closet' || closetAt < 0 || e.target.closest?.('.slip') || busy) return; const n = performance.now(); if (n - wl < 700 || Math.abs(e.deltaY + e.deltaX) < 8) return; wl = n; step(e.deltaY + e.deltaX > 0 ? 1 : -1); }, { passive: true });
  addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; if (e.target.matches?.('input')) return; if (e.key === 'Escape' && !$('dialog[open]') && place !== 'lobby') location.hash = place === 'closet' && closetAt >= 0 ? '#closet' : '#lobby'; if (place === 'closet' && closetAt >= 0 && !e.target.closest?.('.pick')) { if (['ArrowRight', 'ArrowDown'].includes(e.key)) step(1); if (['ArrowLeft', 'ArrowUp'].includes(e.key)) step(-1); } }); addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  addEventListener('hashchange', () => route()); back.onclick = () => { if (location.hash === '#lobby') route(); else location.hash = '#lobby'; }; $('#b-dir').onclick = directory;
}
const keys = {};

// ------------------------------------------------------------------ places
const watch = new ResizeObserver(([e]) => document.documentElement.style.setProperty('--sh', e.target.offsetHeight + 'px'));
const setPanel = (html) => { panel.innerHTML = html; watch.disconnect(); const a = $('.slip', panel); if (a) watch.observe(a); }; const say = (t) => { hint.textContent = t; };
const sh = () => (innerWidth > 820 && innerHeight > 560 ? [.11, 0] : [0, .2]), none = [0, 0];
const world = (o, x, y, z) => o.localToWorld(v3(x, y, z));
const homeView = () => (stage.portrait ? { p: v3(-.4, 1.85, 8.6), l: v3(-.5, 2.35, -4) } : { p: v3(.2, 1.75, 8.7), l: v3(-.1, 2.2, -3), fov: 60 });
function views(n) {
  const h = lobby.hot; lobby.group.updateMatrixWorld(true);
  if (n === 'mirror') return { p: v3(-6.84 + (stage.portrait ? 8.6 : 4.55), 1.72, .1), l: v3(-6.84, stage.portrait ? 1.42 : 1.72, .1), fov: 46 };
  if (n === 'phone') return { p: world(h.phone, .1, .5, .74), l: world(h.phone, 0, .125, .04), fov: 40 };
  if (n === 'perfume') return { p: world(h.platter, .18, .46, .98), l: world(h.platter, 0, .07, 0), fov: 42 };
  if (n === 'booth') return { p: world(h.booth, .1, 1.45, 3.9), l: world(h.booth, 0, 1.28, 0), fov: 46 };
  if (n === 'cards') return { p: world(h.cards, .1, .5, .75), l: world(h.cards, 0, .1, 0), fov: 42 };
  if (n === 'niche') return { p: v3(lobby.nicheX, 1.62, lobby.Z0 + 4.6), l: v3(lobby.nicheX, 1.25, lobby.Z0 - .5), fov: 40 };
}
async function route(first) {
  const [n0, arg] = location.hash.slice(1).split('/'), n = ['mirror', 'phone', 'perfume', 'booth', 'niche', 'closet', 'cards', 'walk'].includes(n0) ? n0 : 'lobby'; if (!first && $('#bar').hidden) return; $('#directory').close();
  const me = ++token, from = place; if (from === 'closet' && n === 'closet' && stage.current === 'closet') { const i = PRODUCTS.findIndex((p) => p.id === arg); return i < 0 ? hall() : focusBay(i); }
  if (walking) stopWalk(); if (from === 'mirror') { mirror.close(); mirror.sampling = false; } place = n; busy = true; setPanel(''); say(''); tag.hidden = true; canvas.classList.remove('hot'); $('#rail')?.remove(); labels.classList.toggle('off', n !== 'lobby'); $('#picks').className = 'off'; stripAway(); back.hidden = n === 'lobby'; back.textContent = n === 'closet' ? 'Go downstairs' : 'Back to the lobby'; stage.sway = n === 'lobby' ? 1 : .35;
  if (n === 'closet') {
    if (from === 'lobby' && !first) { await climb(); } else { await stage.fade(1, first ? 10 : 320); } if (me !== token) return;
    stage.show('closet'); closetAt = -1; const i = PRODUCTS.findIndex((p) => p.id === arg); if (i < 0) return hall(true); busy = false; focusBay(i, true); stage.fade(0, 500); return;
  }
  if (stage.current === 'closet' || first) { if (!first) await stage.fade(1, 320); if (me !== token) return; stage.show('lobby'); lobbyFresh = true; if (!first && n === 'lobby') { await descend(); if (me !== token) return; } else stage.fade(0, 600); }
  stage.limit = n === 'lobby' ? [stage.portrait ? 1.15 : .75, .3] : [0, 0]; stage.wide = { mirror: 1.0, niche: 1.25, booth: 1.35 }[n] ?? 1.45; if (n === 'niche') refreshForms();
  const V = n === 'lobby' || n === 'walk' ? homeView() : views(n); if (lobbyFresh && n !== 'lobby' && !first) { stage.pos.copy(V.p); stage.look.copy(V.l); stage.fov = V.fov || 46; stage.shift = n === 'walk' ? [...none] : sh(); } lobbyFresh = false; if (stage.fd || stage.grade.uniforms.fade.value > 0) stage.fade(0, 400); await stage.go(V.p, V.l, { fov: V.fov || 46, shift: n === 'lobby' || n === 'walk' ? none : sh(), ms: first ? 3200 : 1700 }); if (me !== token) return; busy = false;
  ({ lobby: () => say(touch ? 'Drag to look around. Tap a name to go there.' : 'Drag to look around. Click a name to go there.'), mirror: () => mirrorPanel(), phone: phonePanel, perfume: perfumePanel, booth: boothPanel, niche: nichePanel, cards: album, walk: startWalk })[n]();
}
let lobbyFresh = false;
async function descend() { // back down the staircase you came up
  const o = v3(0, 1.62, 0), f = (k) => stairPoint((1 - k) * .93).add(o); stage.wide = 1.45; stage.shift = [0, 0]; stage.limit = [0, 0]; stage.fov = 50; stage.pos.copy(f(0)); stage.look.copy(f(.3)); stage.fade(0, 500);
  await stage.go(null, null, { ms: 2600, path: f, lookPath: (k) => f(Math.min(1, k + .3)).lerp(v3(-3, 1.3, -1.5), k) });
}
async function climb() { const o = v3(0, 1.62, 0), f = (k) => stairPoint(k * .93).add(o), a = stage.pos.clone(), l = stage.look.clone(); await stage.go(f(0).add(v3(-.1, 0, 1.3)), stairPoint(.55).add(o), { ms: 1300 }); if (place !== 'closet') return; await stage.go(null, null, { ms: 2500, path: f, lookPath: (k) => { const p = f(Math.min(1, k + .3)); return p.lerp(v3(9, STAIR.rise + 1.5, -5.1), k); } }); await stage.fade(1, 260); }

function directory() {
  const d = $('#directory'), rows = [['lobby', 'Lobby', 'Where you came in'], ['closet', 'Royal Closet', 'The whole collection, upstairs'], ['mirror', 'The mirror', 'Scan yourself or build your double, then try things on'], ['walk', 'Walk around', S.double.made ? 'Take your double through the lobby' : 'Stroll the lobby as your double'], ['niche', 'Your bag', 'What you picked, dressed up, and where you pay'], ['booth', 'Photobooth', 'Four poses, one strip to keep'], ['perfume', 'Perfume tray', 'Five bottles, five hints'], ['cards', 'Trade cards', 'The ones you have collected'], ['phone', 'Telephone', 'Customer service']];
  d.innerHTML = `<button class="x">Close</button><h2>Directory</h2><ul class="dir">${rows.map(([h, a, b]) => `<li><a href="#${h}"><b>${a}</b><span>${b}</span></a></li>`).join('')}</ul>`; $('.x', d).onclick = () => d.close(); $$('a', d).forEach((a) => a.addEventListener('click', () => { d.close(); if (a.hash === location.hash) route(); })); d.showModal();
}

// ------------------------------------------------------------------ closet
async function hall(dark) { // the whole room. it simply appears, no flying about
  const me = token; busy = true; setPanel(''); $('#picks').className = 'off'; if (!dark) { await stage.fade(1, 200); if (me !== token) return; } closetAt = -1; busy = true; setPanel(''); canvas.classList.remove('hot'); const pt = stage.portrait; closet.place(-3.6, 0); stage.r.shadowMap.needsUpdate = true; stage.wide = pt ? 1.7 : 1.25; stage.limit = [0, 0]; cut(v3(0, 1.95, pt ? 6.2 : 3.7), v3(0, pt ? 1.9 : 1.72, -8), pt ? 46 : 54, pt ? [0, .1] : [0, 0]); stage.fade(0, 380); busy = false; stage.limit = pt ? [.42, .16] : [.5, .2]; stage.sway = .6; $('#picks').className = pt ? 'off' : ''; if (pt) { setPanel(`<div id="shelf" role="group" aria-label="All pieces">${PRODUCTS.map((p) => `<a href="#closet/${p.id}"><img src="${thumbs[p.id].url}" alt=""><b>${p.name}</b><small>${money(p.price)}</small></a>`).join('')}</div>`); } say(pt ? '' : touch ? 'Tap a piece to see it up close' : 'The whole closet. Click a piece to see it up close.');
}
function step(d) { const n = PRODUCTS.length, i = (closetAt + d + n) % n; history.replaceState(null, '', '#closet/' + PRODUCTS[i].id); focusBay(i); }
const cut = (p, l, fov, shift) => { stage.tw?.done?.(); stage.tw = null; stage.pos.copy(p); stage.look.copy(l); stage.fov = fov; stage.shift = [...shift]; stage.yaw = stage.pitch = stage.vy = stage.vp = 0; };
async function focusBay(i, now) {
  closetAt = i; busy = false; say(''); $('#picks').className = 'off'; stage.limit = [0, 0]; stage.wide = 1.25; stage.sway = .35; const p = PRODUCTS[i], b = closet.bays[i], z = b.z, s = b.side; closet.place(z, s); stage.r.shadowMap.needsUpdate = true; productPanel(p, i);
  const top = ['corset', 'blouse'].includes(p.id); const P = v3(s * (W - 3.7), 1.5, z + 2.3), L = v3(s * (W - .3), top ? 1.42 : 1.2, z - .05), fov = top ? 25 : 37; if (now) cut(P, L, fov, sh()); else { if (stage.grade.uniforms.fade.value > 0) stage.fade(0, 300); await stage.go(P, L, { ms: 1200, fov, shift: sh() }); }
}
const sizes = {};
function productPanel(p, i) {
  const size = sizes[p.id] ||= suggest(); setPanel(`<article class="slip item"><header><h2>${p.name}<small>${p.gloss}</small></h2><b class="hand">${money(p.price)}</b></header><p>${p.type}. ${p.cut}</p><p class="fine">${p.cloth}. ${p.care}.</p><div class="pick" role="group" aria-label="Size">${SIZES.map((x) => `<button aria-pressed="${x === size}" data-s="${x}">${x}</button>`).join('')}</div>${S.double.made ? `<p class="fine">Your double suggests ${suggest()}, as an estimate.</p>` : ''}<div class="two"><button class="btn" id="try">Try it on</button><button class="btn alt" id="put">Add to bag</button></div></article><div class="steps"><button id="prev" aria-label="Previous piece">Previous</button><button id="all8">See the whole closet</button><button id="next" aria-label="Next piece">Next</button></div>`);
  $('#all8').onclick = () => { location.hash = '#closet'; };
  $$('[data-s]', panel).forEach((b) => { b.onclick = () => { sizes[p.id] = b.dataset.s; $$('[data-s]', panel).forEach((o) => o.setAttribute('aria-pressed', o === b)); }; }); $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1); $('#try').onclick = () => { wear(p.id, true); location.hash = '#mirror'; }; $('#put').onclick = (e) => { addToCart(p.id, sizes[p.id]); e.target.textContent = 'Added'; setTimeout(() => { if (e.target.isConnected) e.target.textContent = 'Add another'; }, 1800); };
}
function addToCart(id, size) { S.cart.push({ id, size, k: Date.now() + Math.random() }); save(); refreshForms(); }
function wear(id, only) { const p = find(id), on = S.look.includes(id); if (on && !only) S.look = S.look.filter((x) => x !== id); else if (!on) S.look = [...S.look.filter((x) => { const q = find(x); return !q.slots.some((s) => p.slots.includes(s)) && !q.clash?.includes(id) && !p.clash?.includes(x); }), id]; save(); mirror.dress(S.look); guest?.wear(S.look); }
function suggest() { const s = S.double.shape, k = 1.4 + (s.full || 0) * 2.8 - (s.slim || 0) * 1.1 + (s.bust || 0) * .35 + (s.shoulder || 0) * .3 + (S.double.cm - 170) / 24; return SIZES[clamp(Math.round(k), 0, 5)]; }

// ------------------------------------------------------------------ mirror
function applyDouble() { const d = S.double; for (const f of [mirror.fig, guest].filter(Boolean)) { f.setLook(d); f.setShape({ bust: 0, full: 0, slim: 0, shoulder: 0, hips: 0, ...d.shape }); f.scale.setScalar(d.cm / 100 / f.height); } }
function rail() { $('#rail')?.remove(); const r = document.createElement('div'); r.id = 'rail'; r.setAttribute('role', 'group'); r.setAttribute('aria-label', 'Try on'); r.innerHTML = PRODUCTS.map((p) => `<button data-id="${p.id}" aria-pressed="${S.look.includes(p.id)}" aria-label="${p.name}, ${p.type}"><img src="${thumbs[p.id].url}" alt=""><span>${p.name}</span></button>`).join(''); document.body.append(r); $$('button', r).forEach((b) => { b.onclick = () => { wear(b.dataset.id); $$('button', r).forEach((o) => o.setAttribute('aria-pressed', S.look.includes(o.dataset.id))); const f = $('#lookname'); if (f) f.innerHTML = lookName(); }; }); }
const lookName = () => (S.look.length ? S.look.map((x) => find(x).name).join(' and ') : 'Nothing yet');
function mirrorPanel(tab) {
  rail(); const live = mirror.mode === 'live'; say(live ? '' : 'Drag to turn around'); if (!S.double.made && !tab) tab = 'hello';
  if (tab === 'hello') { setPanel(`<article class="slip"><h2>Who is in the mirror?</h2><p>Stand in front of your camera and the mirror will dress you, live. It also reads your proportions and makes a digital double that can wander the hotel.</p><button class="btn" id="scan">Scan me</button><button class="btn alt" id="hand">Build my double by hand</button><p class="fine">The camera picture stays on this device. Nothing is recorded, uploaded or saved, only the shape of your double.</p><p class="err" id="cerr"></p></article>`); $('#scan').onclick = startScan; $('#hand').onclick = () => { S.double.made = true; save(); mirrorPanel('shape'); }; return; }
  if (tab === 'shape') return shapePanel();
  setPanel(`<article class="slip"><h2 id="lookname">${lookName()}</h2><p>${live ? 'This is you. Turn, lift an arm, step closer.' : 'This is your double. Swap pieces on the rail and see what works together.'}</p>${live ? '' : `<span class="lab" id="po">Pose</span><div class="pick" role="group" aria-labelledby="po">${[['idle', 'Stand'], ['hip', 'Hand on hip'], ['over', 'From the back']].map(([k, l]) => `<button data-p="${k}" aria-pressed="${mirror.pose === k}">${l}</button>`).join('')}</div>`}<button class="btn" id="all">Add this look to my bag</button><button class="btn alt" id="lv">${live ? 'Back to my double' : 'See it on me, live'}</button><button class="btn alt" id="ed">Edit my double</button><button class="btn alt" id="wk">Walk the lobby in this</button><p class="err" id="cerr"></p></article>`);
  $$('[data-p]', panel).forEach((b) => { b.onclick = () => { mirror.pose = b.dataset.p; mirror.turn = 0; $$('[data-p]', panel).forEach((o) => o.setAttribute('aria-pressed', o === b)); }; });
  $('#all').onclick = (e) => { S.look.forEach((id) => addToCart(id, sizes[id] || suggest())); if (S.look.length) e.target.textContent = 'Added to your bag'; }; $('#ed').onclick = () => { mirror.close(); mirrorPanel('shape'); }; $('#wk').onclick = () => { location.hash = '#walk'; }; $('#lv').onclick = async () => { if (live) { mirror.close(); return mirrorPanel('main'); } if (await camera()) mirrorPanel('main'); };
}
async function camera() {
  const b = $$('.btn', panel), me = token; b.forEach((x) => { x.disabled = true; }); say('Waking up the mirror'); try { await mirror.open(BASE); if (me !== token) { mirror.close(); return false; } say(''); return true; }
  catch (e) { mirror.close(); if (me !== token) return false; say(''); b.forEach((x) => { x.disabled = false; }); const c = $('#cerr'); if (c) c.textContent = e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it in your browser, then try again, or build your double by hand.' : e.name === 'NotFoundError' || e.message === 'nocam' ? 'No camera found here. You can build your double by hand.' : 'The mirror could not start. Try again, or build your double by hand.'; console.warn(e); return false; }
}
async function startScan() {
  if (!await camera()) return; const me = token; setPanel(`<article class="slip"><h2>Hold still</h2><p id="sm">Step back until your shoulders and hips are in the mirror. Arms a little away from your sides.</p><div class="range"><span>Scan</span><progress id="pg" max="1" value="0" style="width:100%;accent-color:#a91c26"></progress><span id="pc">0%</span></div><button class="btn alt" id="cx">Stop</button></article>`); $('#cx').onclick = () => { mirror.close(); mirror.sampling = false; mirrorPanel('hello'); };
  const shape = await mirror.scan((k, ok) => { const p = $('#pg'); if (!p) return; p.value = k; $('#pc').textContent = Math.round(k * 100) + '%'; $('#sm').textContent = ok ? 'Got you. Hold it there.' : 'Step back until your shoulders and hips are in the mirror. Arms a little away from your sides.'; }); if (!shape || me !== token) return;
  S.double.shape = { ...shape, bust: S.double.shape.bust || 0 }; S.double.made = true; save(); applyDouble(); mirror.close(); mirrorPanel('shape'); $('.slip h2').textContent = 'Here you are'; $('#dsub').textContent = 'The mirror made its best guess from your shoulders, waist and hips. Fix anything it got wrong.';
}
function shapePanel() {
  const d = S.double, s = d.shape, w = (s.full || 0) - (s.slim || 0), R = (id, a, b, v, min, max, st) => `<label class="lab" for="${id}">${a}</label><div class="range"><span>${b[0]}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${st}" value="${v}"><span>${b[1]}</span></div>`; say('Drag to turn around');
  setPanel(`<article class="slip"><h2>Your double</h2><p id="dsub">Set it to look like you. Only you see it.</p>${R('cm', `Height, <span id="cmv">${d.cm}</span> cm`, ['145', '205'], d.cm, 145, 205, 1)}${R('bu', 'Bust', ['Smaller', 'Fuller'], s.bust || 0, -.8, 1, .02)}${R('fu', 'Build', ['Slim', 'Full'], w, -1, 1, .02)}${R('so', 'Shoulders', ['Narrow', 'Wide'], s.shoulder || 0, -.8, 1.2, .02)}${R('hi', 'Hips', ['Narrow', 'Wide'], s.hips || 0, -.8, 1.2, .02)}<span class="lab" id="l1">Skin</span><div class="pick sw" role="group" aria-labelledby="l1">${SKIN.map((c, i) => `<button style="--c:${c}" data-skin="${c}" aria-label="Tone ${i + 1}" aria-pressed="${c === d.skin}"></button>`).join('')}</div><span class="lab" id="l2">Hair</span><div class="pick sw" role="group" aria-labelledby="l2">${HAIR.map((c, i) => `<button style="--c:${c}" data-hair="${c}" aria-label="Hair colour ${i + 1}" aria-pressed="${c === d.hair}"></button>`).join('')}</div><div class="pick" role="group" aria-label="Hair style">${[['long', 'Long'], ['bun', 'Low bun'], ['crop', 'Cropped']].map(([k, l]) => `<button data-hs="${k}" aria-pressed="${k === d.hairStyle}">${l}</button>`).join('')}</div><button class="btn" id="ok">That is me</button><button class="btn alt" id="re">Scan me instead</button><p class="err" id="cerr"></p></article>`);
  const up = () => { const f = +$('#fu').value; d.cm = +$('#cm').value; $('#cmv').textContent = d.cm; d.shape = { bust: +$('#bu').value, full: Math.max(0, f), slim: Math.max(0, -f), shoulder: +$('#so').value, hips: +$('#hi').value }; applyDouble(); save(); }; $$('input', panel).forEach((i) => { i.oninput = up; });
  for (const [a, k] of [['skin', 'skin'], ['hair', 'hair'], ['hs', 'hairStyle']]) $$(`[data-${a}]`, panel).forEach((b) => { b.onclick = () => { d[k] = b.dataset[a]; $$(`[data-${a}]`, panel).forEach((o) => o.setAttribute('aria-pressed', o === b)); applyDouble(); save(); }; });
  $('#ok').onclick = () => { S.double.made = true; save(); for (const k in sizes) delete sizes[k]; mirrorPanel('main'); }; $('#re').onclick = startScan;
}

// ------------------------------------------------------------------ walking the lobby
function startWalk() {
  if (!guest) { guest = new Figure(); lobby.group.add(guest); } applyDouble(); guest.wear(S.look); guest.visible = true; guest.position.set(0, .02, 3.4); guest.rotation.y = Math.PI; walking = { yaw: 0, st: -1, way: [], to: null, k: 0, t: 0, face: Math.PI, cam: stage.pos.clone() }; setPanel('<div class="steps up"><button id="upst">Take the stairs up</button></div>'); $('#upst').onclick = goUp; say(touch ? 'Tap the floor to walk there, or tap the stairs to go up.' : 'Click the floor or use the arrow keys. Climb the stairs to reach the closet.');
}
function stopWalk() { walking = null; if (guest) guest.visible = false; stage.r.shadowMap.needsUpdate = true; }
const blocks = [[-3.15, 2.7, .85], [4.35, 3.5, 1.65], [-5.5, -5.7, 1.35], [-3.95, -6.75, .55], [1.75, -6.75, .55]];
// the staircase is a quarter circle. st is how far up it the guest is, 0 to 1, or -1 on the floor
const FOOT = v3(2.9, 0, -.35), GAP = [2.15, 3.65], onStair = (p) => (Math.atan2(p.z - STAIR.cz, p.x - STAIR.cx) + Math.PI * 2 - STAIR.a0) / (STAIR.a1 - STAIR.a0), rise = (t) => Math.min(STAIR.rise, (t * (STAIR.n + 1) + .5) * STAIR.rise / STAIR.n);
const steps = (a, b) => { const l = [], n = Math.max(1, Math.ceil(Math.abs(b - a) / .08)); for (let i = 1; i <= n; i++) l.push(stairPoint(a + (b - a) * i / n)); return l; };
function goUp() { const w = walking, p = guest.position; w.way = w.st >= 0 ? steps(w.st, 1) : [...(p.z < -.6 && p.x < 2 ? [v3(1.1, 0, -.1)] : []), FOOT.clone(), ...steps(0, 1)]; w.to = w.way.shift(); }
function walkTo(x, y) {
  const w = walking, p = guest.position; ray.setFromCamera(new THREE.Vector2(x, y), stage.cam); const h = ray.intersectObjects([lobby.hot.floor, lobby.hot.stairs, lobby.hot.door], true)[0]; if (!h) return;
  let o = h.object, up = false; while (o) { if (o === lobby.hot.stairs || o === lobby.hot.door) up = true; o = o.parent; }
  if (up) return goUp(); w.way = w.st >= 0 ? [...steps(w.st, 0), FOOT.clone(), h.point] : [h.point]; w.to = w.way.shift();
}
function stepWalk(t, dt) {
  const w = walking, g = guest, p = g.position, f = v3(Math.sin(w.yaw + Math.PI), 0, Math.cos(w.yaw + Math.PI)), rt = v3(-f.z, 0, f.x), d = v3(0, 0, 0), K = (a, b) => (keys[a] || keys[b] ? 1 : 0), z0 = p.z; d.addScaledVector(f, K('arrowup', 'w') - K('arrowdown', 's')).addScaledVector(rt, K('arrowright', 'd') - K('arrowleft', 'a'));
  if (d.lengthSq()) { w.to = null; w.way = []; } else if (w.to) { d.copy(w.to).sub(p).setY(0); if (d.length() < .14) { w.to = w.way.shift() || null; d.set(0, 0, 0); if (w.to) d.copy(w.to).sub(p).setY(0); } }
  const go = d.lengthSq() > .001; w.k += ((go ? 1 : 0) - w.k) * Math.min(1, dt * 6); if (go) { d.normalize(); const a = Math.atan2(d.x, d.z); let q = a - w.face; q = Math.atan2(Math.sin(q), Math.cos(q)); w.face += q * Math.min(1, dt * 7); w.t += dt; p.addScaledVector(d, dt * (w.st >= 0 ? 1.0 : 1.15) * w.k); }
  if (w.st >= 0) { // on the stairs: stay between the rails, and turn the view to follow the curve
    const a = Math.atan2(p.z - STAIR.cz, p.x - STAIR.cx), R = clamp(Math.hypot(p.x - STAIR.cx, p.z - STAIR.cz), STAIR.ri + .4, STAIR.ro - .4); if (p.z < STAIR.cz) { p.x = STAIR.cx + Math.cos(a) * R; p.z = STAIR.cz + Math.sin(a) * R; w.st = onStair(p); } else { p.x = clamp(p.x, ...GAP); w.st = p.z > STAIR.cz + .12 ? -1 : 0; }
    if (w.st >= 0 && go) { const tx = -Math.sin(a), tz = Math.cos(a), up = d.x * tx + d.z * tz, s = up >= 0 ? 1 : -1; if (Math.abs(up) > .3 && (s > 0 || w.to)) { let q = Math.atan2(tx * s, tz * s) - Math.PI - w.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); w.yaw += q * Math.min(1, dt * 2.2); } }
    if (w.st > .9) { location.hash = '#closet'; }
  } else {
    if (p.z <= STAIR.cz && z0 > STAIR.cz && p.x > GAP[0] && p.x < GAP[1]) w.st = 0;
    else { const x = p.x - STAIR.cx, z = p.z - STAIR.cz, l = Math.hypot(x, z), R = STAIR.ro + .35; if (z < .15 && l < R && !(p.x > GAP[0] && p.x < GAP[1] && z > -.2)) { if (z0 >= STAIR.cz + .1) p.z = STAIR.cz + .15; else { p.x = STAIR.cx + x / l * R; p.z = STAIR.cz + z / l * R; } if (go) w.stuck = (w.stuck || 0) + dt; } }
    for (const [x, z, r] of blocks) { const a = p.x - x, b = p.z - z, l = Math.hypot(a, b); if (l < r) { p.x = x + a / l * r; p.z = z + b / l * r; if (go) w.stuck = (w.stuck || 0) + dt; } } if (w.stuck > .8) { w.to = null; w.way = []; w.stuck = 0; } p.x = clamp(p.x, -5.9, 6.3); p.z = clamp(p.z, -6.6, 6.6);
  }
  const on = w.st >= 0; p.y += ((on ? rise(w.st) : .02) - p.y) * Math.min(1, dt * 9);
  g.rotation.y = w.face; g.animate(w.k > .05 ? w.t : t, { walk: w.k }); stage.r.shadowMap.needsUpdate = true; if (stage.tw) return; const D = on ? 2.7 : 3.6, c = v3(p.x - f.x * D, p.y + 1.95, p.z - f.z * D); c.x = clamp(c.x, -6.4, 6.4); c.z = Math.min(c.z, 8.7); stage.pos.lerp(c, Math.min(1, dt * 3)); stage.look.lerp(v3(p.x + f.x * .8, p.y + 1.25, p.z + f.z * .8), Math.min(1, dt * 4));
}

// ------------------------------------------------------------------ telephone
function phonePanel() { setPanel(`<article class="slip"><h2>Call us</h2><p>Spin the dial and it will find the front desk.</p><p id="dial" aria-label="akrayi"></p><div id="mail"></div><button class="btn" id="spin">Spin the dial</button></article>`); $('#spin').onclick = dialUs; }
let dialing = false;
async function dialUs() {
  if (dialing || place !== 'phone' || !$('#dial')) return; dialing = true; const me = token, { wheel, handset, travel, ang, finger, R } = lobby.hot.phone.userData, out = $('#dial'), y0 = .232, gone = () => me !== token; $('#spin').disabled = true; $('#spin').textContent = 'Dialling'; out.innerHTML = [...'akrayi'].map((c) => `<span>${c}</span>`).join(''); $('#mail').innerHTML = '';
  const lift = (e) => { handset.position.y = y0 + e * .085; handset.position.z = -.03 - e * .03; handset.rotation.z = e * .16; }, go = (ms, f) => (gone() ? null : run(ms, f, false));
  await go(520, (k) => lift(ease(k)));
  let i = 0; for (const n of [2, 5, 7, 2, 9, 4]) { // finger in, wind to the stop, let go, and the governor brings it home at one steady speed
    if (gone()) break; const T = travel(n), a = ang(n); finger.position.set(Math.cos(a) * R, Math.sin(a) * R, .006); finger.visible = true; await go(130, () => {});
    await go(260 + T * 95, (k) => { wheel.rotation.z = -T * (k * k * (3 - 2 * k)); }); await go(70, () => {}); finger.visible = false; if (gone()) break; out.children[i++].className = 'on';
    await go(T * 215, (k) => { const q = k < .06 ? k * k / .12 : k - .03; wheel.rotation.z = -T * Math.max(0, 1 - q / .97); }); wheel.rotation.z = 0; await go(110, () => {});
  }
  wheel.rotation.z = 0; finger.visible = false; if (gone()) { lift(0); dialing = false; return; } await go(300, () => {}); await run(460, (k) => lift(1 - ease(k)), false); lift(0); dialing = false; if (gone() || !$('#mail')) return; const m = CONFIG.email;
  $('#mail').innerHTML = `<p>Write to the front desk</p><p class="hand" style="margin-top:0;overflow-wrap:anywhere">${CONFIG.emailIsLive ? `<a href="mailto:${m}">${m}</a>` : m}</p><p class="fine">Sizing, orders, returns, or just to say hello.</p><button class="btn alt" id="cp">Copy the address</button>`; $('#cp').onclick = async (e) => { try { await navigator.clipboard.writeText(m); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Select the address above to copy it'; } }; $('#spin').disabled = false; $('#spin').textContent = 'Spin again';
}

// ------------------------------------------------------------------ perfume
function bottleAt(e) { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), stage.cam); const h = ray.intersectObjects(lobby.hot.platter.userData.bottles, true)[0]; let o = h?.object; while (o && o.userData.bottle === undefined) o = o.parent; return o ? o.userData.bottle : -1; }
function perfumePanel(i) {
  const b = BOTTLES[i], all = S.bottles.length === BOTTLES.length; setPanel(`<article class="slip"><h2>${b ? b.name : 'Perfume tray'}<small>${b ? b.hint : 'what comes next'}</small></h2><p>${b ? b.line : 'Five bottles on a gold platter. Lift each stopper for a hint about where the house is going.'}</p><div class="pick" role="group" aria-label="Bottles">${BOTTLES.map((x, k) => `<button data-b="${k}" aria-pressed="${k === i}">${x.name}</button>`).join('')}</div><p class="fine">${all ? 'You found all five. A hidden card is in your trade card box.' : `${S.bottles.length} of 5 opened. Something happens at five.`}</p>${all ? '<a class="btn" href="#cards">See the hidden card</a>' : ''}</article>`); $$('[data-b]', panel).forEach((x) => { x.onclick = () => smell(+x.dataset.b); });
}
function smell(i) { if (!S.bottles.includes(i)) S.bottles.push(i); if (S.bottles.length === 5 && !S.cards.includes('secret')) S.cards.push('secret'); save(); perfumePanel(i); const o = lobby.hot.platter.userData.bottles[i], y = .014; run(900, (k) => { const s = Math.sin(k * Math.PI); o.position.y = y + s * .07; o.rotation.y += .06 * s; }).then(() => { o.position.y = y; }); }

// ------------------------------------------------------------------ trade cards
function album() {
  const have = [...new Set(S.cards)]; setPanel(`<article class="slip"><h2>Trade cards</h2><p>${have.length ? `You have ${have.length} of ${PRODUCTS.length + 1}.` : 'Every order comes with one. You have none yet.'} Hold on to them. They will open something later.</p><div class="album">${[...PRODUCTS.map((p) => p.id), 'secret'].map((id) => (have.includes(id) ? `<img alt="${id === 'secret' ? 'The hidden card' : find(id).card}" src="${(id === 'secret' ? tradeCard({ title: 'The Box', sub: 'Not yet', no: 9, secret: true }) : cardFor(find(id))).toDataURL('image/jpeg', .85)}">` : '<i aria-label="Not collected yet">?</i>')).join('')}</div><a class="btn" href="#closet">Go to the closet</a></article>`);
}

// ------------------------------------------------------------------ photobooth
function boothPanel(strip) {
  if (strip) { const u = strip.toDataURL('image/png'), alt = 'Your akrayi photo strip, with the house emblem down both sides'; setPanel(`<img class="bigstrip" alt="${alt}" src="${u}"><article class="slip"><h2>Keep it</h2><img class="strip" alt="${alt}" src="${u}"><a class="btn" download="akrayi-photo-strip.png" href="${u}">Save the strip</a><button class="btn alt" id="again">Go again</button></article>`); $('#again').onclick = () => { stripAway(); const V = views('booth'); stage.go(V.p, V.l, { fov: V.fov, shift: sh(), ms: 900 }); boothPanel(); }; return; }
  setPanel(`<article class="slip"><h2>Photobooth</h2><p>Four flashes, one strip. Your double is wearing ${S.look.length ? lookName() : 'very little'}.</p><button class="btn" id="d">Photograph my double</button><button class="btn alt" id="c">Photograph me</button><p class="fine">Photos stay on this device unless you save them.</p><p class="err" id="cerr"></p></article>`);
  $('#d').onclick = async () => { $$('.btn', panel).forEach((b) => { b.disabled = true; }); const me = token, f = new Figure(), d = S.double; f.setLook(d); f.setShape(d.shape); f.wear(S.look); const s = studio(f); s.add(curtain([[-1.6, 0, -.55], [0, 0, -.75], [1.6, 0, -.55]], 3, { folds: 16, depth: .06 })); const cam = new THREE.PerspectiveCamera(24, 6 / 7, .1, 20), H = f.height, shots = [], T = [['idle', -.25, .82, 1.75], ['hip', .3, .74, 2.6], ['over', .1, .76, 2.3], ['wave', 0, .8, 2.3]]; for (const [pose, ry, y, dd] of T) { f.animate(1.3, { pose }); f.rotation.y = ry; cam.position.set(0, H * y + .04, dd); cam.lookAt(0, H * y, 0); cam.updateMatrixWorld(); flash(); shots.push(stage.snap(s, cam, 540, 630)); await wait(720); } if (me === token) { printStrip(photoStrip(shots)); } };
  $('#c').onclick = async () => { let st; try { if (!navigator.mediaDevices) throw 0; st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } } }); } catch { $('#cerr').textContent = 'No camera, or it is blocked. Your double can sit in for you.'; return; } const me = token, v = document.createElement('video'); v.muted = v.playsInline = true; v.srcObject = st; await v.play(); setPanel('<article class="slip"><h2 id="cd">Ready</h2><p>Look at the lens. Change your pose after each flash.</p><div id="vw"></div></article>'); v.style.cssText = 'width:100%;margin-top:14px;transform:scaleX(-1);background:#2a0610'; $('#vw').append(v); const shots = []; for (let i = 0; i < 4 && me === token; i++) { for (const n of ['3', '2', '1']) { if (me !== token) break; $('#cd').textContent = n; await new Promise((r) => setTimeout(r, 650)); } if (me !== token) break; flash(); const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; const g = c.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(v, 0, 0); shots.push(c); } st.getTracks().forEach((t) => t.stop()); if (me === token) printStrip(photoStrip(shots)); };
}
let paper = null; function stripAway() { if (paper) { lobby.hot.booth.remove(paper); paper = null; } }
async function printStrip(c) { // it slides out of the slot on the booth, then into your hand
  const me = token, B = lobby.hot.booth, h = .74, w = h * c.width / c.height, x = -.48, y = .985; stripAway(); setPanel(''); say('Your strip is coming out'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; stage.r.localClippingEnabled = true;
  paper = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.25, 1.2, 1.1), side: THREE.DoubleSide, clippingPlanes: [new THREE.Plane(v3(0, -1, 0), world(B, 0, y, 0).y)] }), [x, y + h / 2, .56], B, { cast: false }); const p = paper;
  await stage.go(world(B, -.12, 1.0, 2.0), world(B, x + .06, .74, .5), { ms: 900, fov: 40, shift: none }); if (me !== token) return; const n = 9; await run(2300, (k) => { const s = Math.min(1, (Math.floor(k * n) + ease(clamp((k * n % 1) * 1.7))) / n); p.position.y = y + h / 2 - s * h; p.rotation.x = -.05 * s; }, false); if (me !== token) return; await run(420, () => {}, false); if (me !== token) return; say(''); stage.go(stage.pos.clone(), stage.look.clone(), { ms: 700, shift: sh() }); boothPanel(c); await wait(350); if (paper === p) stripAway();
}
function flash() { const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }

// ------------------------------------------------------------------ the bag, dressed on forms, is the checkout
function refreshForms() {
  if (!lobby) return; forms.forEach((f) => lobby.hot.niche.remove(f)); forms = []; if (bag) { lobby.hot.niche.remove(bag); bag = null; } const looks = [];
  for (const c of S.cart) { const p = find(c.id), l = looks.find((k) => k.every((o) => { const q = find(o.id); return !q.slots.some((s) => p.slots.includes(s)) && !q.clash?.includes(p.id) && !p.clash?.includes(q.id); })); l ? l.push(c) : looks.push([c]); }
  const show = looks.length ? looks.slice(0, 5) : [[]], n = show.length, gap = Math.min(.95, 2.7 / n); show.forEach((l, i) => { const g = new THREE.Group(), f = new Figure({ body: 'form' }); f.wear(l.map((c) => c.id)); f.animate(0); f.traverse((o) => { if (o.isBone) o.rotation.set(0, 0, 0); }); g.add(f, stand()); g.position.set((i - (n - 1) / 2) * gap, .18, -.65 - Math.abs(i - (n - 1) / 2) * .16); g.userData = { look: l, fig: f, ry: -(i - (n - 1) / 2) * .22 }; g.rotation.y = g.userData.ry; const s = n > 3 ? .86 : 1; g.scale.setScalar(s);
    const hasOuter = l.some((c) => c.id === 'cape') && l.length > 1; g.userData.boxes = l.map((c) => { const q = find(c.id).slots, r = c.id === 'cape' ? (hasOuter ? [.98, 1.6, .7] : [.3, 1.6, .8]) : hasOuter && q.length > 1 ? [0, .98, .8] : q.includes('top') && q.includes('bottom') ? [0, 1.55, .72] : q.includes('top') ? [1.0, 1.58, .72] : [0, 1.0, .72], m = new THREE.Mesh(new THREE.BoxGeometry(r[2], r[1] - r[0], .55)); m.position.y = (r[0] + r[1]) / 2; m.visible = false; m.userData.item = c; g.add(m); return m; }); lobby.hot.niche.add(g); forms.push(g); }); lobby.group.updateMatrixWorld(true); if (stage) stage.r.shadowMap.needsUpdate = true;
}
const total = () => S.cart.reduce((a, c) => a + find(c.id).price, 0);
function showTag(c, x, y) { if (!c) { tag.hidden = true; return; } const p = find(c.id); tag.innerHTML = `<b>${p.name}</b><div>${p.type}</div><div>Size ${c.size}, ${money(p.price)}</div><div>${p.cloth}</div><div>${p.care}</div>`; tag.hidden = false; const w = tag.offsetWidth, h = tag.offsetHeight; tag.style.transform = `translate(${clamp(x + 18, 8, innerWidth - w - 8)}px,${clamp(y - h / 2, 70, innerHeight - h - 8)}px)`; }
function hoverPiece(e) { if (bag || !forms.length) return showTag(); ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), stage.cam); const h = ray.intersectObjects(forms.flatMap((f) => f.userData.boxes), false)[0]; canvas.classList.toggle('hot', !!h); forms.forEach((f) => { f.userData.ry = h && f.userData.boxes.includes(h.object) ? (e.clientX / innerWidth - .4) * .9 : f.userData.ry * .98; }); showTag(h?.object.userData.item, e.clientX, e.clientY); }
function tagFor(k) { const f = forms.find((g) => g.userData.boxes.some((b) => b.userData.item.k === k)); if (!f) return showTag(); const b = f.userData.boxes.find((x) => x.userData.item.k === k), p = b.getWorldPosition(v3(0, 0, 0)).project(stage.cam); showTag(b.userData.item, (p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight); }
function nichePanel() {
  const paid = new URLSearchParams(location.search).get('paid'); if (paid && S.cart.length) { history.replaceState(null, '', location.pathname + location.hash); return ritual(false); }
  if (!S.cart.length) { setPanel(`<article class="slip"><h2>Your bag is empty</h2><p>Whatever you add gets dressed on the form here, so you see it all together before you pay.</p><a class="btn" href="#closet">Go to the closet</a></article>`); return; }
  say(touch ? 'Tap a piece to read its tag' : 'Hover over a piece to read its tag');
  setPanel(`<article class="slip"><h2>Your bag</h2><ul class="items">${S.cart.map((c) => { const p = find(c.id); return `<li data-k="${c.k}"><img src="${thumbs[p.id].url}" alt=""><div>${p.name}<small>${p.type}</small><small>Size ${c.size}</small></div><div style="text-align:right"><span>${money(p.price)}</span><br><button data-rm="${c.k}" aria-label="Remove ${p.name}">Remove</button></div></li>`; }).join('')}</ul><div class="rows" style="border-top:0;margin-top:0"><div><span class="k">Total</span><span class="hand">${money(total())}</span></div></div><button class="btn" id="pay">Ask for the check</button><a class="btn alt" href="#closet">Keep looking</a></article>`);
  $$('[data-rm]', panel).forEach((b) => { b.onclick = () => { S.cart = S.cart.filter((c) => String(c.k) !== b.dataset.rm); save(); refreshForms(); showTag(); nichePanel(); }; }); $$('[data-k]', panel).forEach((l) => { l.onmouseenter = () => tagFor(+l.dataset.k); l.onmouseleave = () => showTag(); }); $('#pay').onclick = payPanel;
}
function payPanel() {
  showTag(); say(''); const live = !!CONFIG.checkoutEndpoint; setPanel(`<article class="slip"><h2>Guest check</h2><div class="rows">${S.cart.map((c) => `<div><span class="hand">${find(c.id).name}, ${c.size}</span><span class="hand">${find(c.id).price.toLocaleString('en-US')}</span></div>`).join('')}<div><span class="k">Total</span><span class="hand">${money(total())}</span></div></div><p>${live ? 'You will pay on a secure Stripe page, then come straight back here for your bag.' : 'This is a preview, so nothing is charged. When Stripe is connected, this button opens the secure payment page.'}</p><button class="btn" id="go">${live ? 'Pay with Stripe' : 'Pay (preview, no charge)'}</button><button class="btn alt" id="bk">Back to my bag</button><p class="err" id="perr"></p></article>`); $('#bk').onclick = nichePanel;
  $('#go').onclick = async (e) => { e.target.disabled = true; if (!live) return ritual(true); try { const r = await fetch(CONFIG.checkoutEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: S.cart.map(({ id, size }) => ({ id, size })) }) }), j = await r.json(); if (!r.ok || !j.url) throw new Error(j.error || r.status); location.href = j.url; } catch (x) { console.error(x); e.target.disabled = false; $('#perr').textContent = 'Stripe did not answer. You have not been charged. Try again in a moment.'; } };
}
async function ritual(demo) {
  busy = true; setPanel(''); say(''); const me = token, items = S.cart.map((c) => ({ p: find(c.id), size: c.size })), N = lobby.hot.niche, b = shoppingBag(); refreshFormsKeep(); bag = b; N.add(b); b.position.set(0, .18, .62); b.scale.setScalar(.001); b.userData.tissue.visible = false;
  stage.go(v3(lobby.nicheX, 1.35, lobby.Z0 + 4.1), v3(lobby.nicheX, .85, lobby.Z0), { ms: 1300, shift: none }); await run(700, (k) => { const e = 1 - (1 - k) ** 3; b.scale.setScalar(Math.max(.001, e * (1 + .16 * Math.sin(k * Math.PI)))); });
  for (const f of forms) { for (const n of [...f.userData.fig.worn].reverse()) { const g = new Figure({ body: 'ghost' }); g.wear([n]); g.animate(0); g.traverse((o) => { if (o.isBone) o.rotation.set(0, 0, 0); }); const p0 = f.position.clone(), s0 = f.scale.x; g.position.copy(p0); N.add(g); f.userData.fig.wear(f.userData.fig.worn.filter((x) => x !== n)); await run(1050, (k) => { const e = ease(k), s = s0 * (1 - e * .9); g.scale.set(s * (1 - .3 * Math.sin(e * Math.PI)), s, s); g.position.set(p0.x * (1 - e), p0.y + (.62 - p0.y) * e + Math.sin(e * Math.PI) * .75, p0.z + (.62 - p0.z) * e); g.rotation.y = e * 1.4; }); N.remove(g); run(260, (k) => { b.scale.set(1 + .05 * Math.sin(k * Math.PI), 1 - .05 * Math.sin(k * Math.PI), 1); }); } }
  b.userData.tissue.visible = true; b.userData.tissue.position.y = 0; const no = 1000 + (Date.now() % 9000), won = items.map((i) => i.p).find((p) => !S.cards.includes(p.id)) || items[0].p; S.cards.push(won.id); S.cart = []; save();
  const chk = guestCheck(items, { no, date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), demo }), crd = cardFor(won), T = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const ch = .36, cw = ch * chk.width / chk.height, rg = new THREE.PlaneGeometry(cw, ch, 6, 20); { const p = rg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / ch + .5; p.setZ(i, .03 * (1 - y) ** 2 + .006 * Math.sin(y * 6)); } rg.translate(0, -ch / 2, 0); rg.computeVertexNormals(); } const rm = mesh(rg, new THREE.MeshStandardMaterial({ map: T(chk), color: '#a89e90', side: THREE.DoubleSide, roughness: .9, transparent: true, alphaTest: .4 }), [.2, .83, .16], b); await run(900, (k) => { const e = 1 - (1 - k) ** 3; rm.scale.y = Math.max(.01, e); rm.rotation.z = .1 * Math.sin(k * 9) * (1 - k) + .09; });
  mesh(new THREE.TorusGeometry(.012, .003, 6, 20), mats().gold, [.2, .835, .16], b); const cm = mesh(new THREE.PlaneGeometry(.21, .21 * 860 / 600), new THREE.MeshPhysicalMaterial({ map: T(crd), roughness: .35, clearcoat: 1, side: THREE.DoubleSide, envMapIntensity: 1.4 }), [-.16, .9, .1], b); await run(1000, (k) => { const e = ease(k); cm.position.y = 1.3 - e * .47; cm.rotation.y = (1 - e) * Math.PI * 2; cm.rotation.z = .12 * e; });
  if (me !== token) return; refreshFormsKeep(); stage.go(v3(lobby.nicheX + .1, 1.15, lobby.Z0 + 3.1), v3(lobby.nicheX, .72, lobby.Z0 + .5), { ms: 1500, shift: sh() }); await wait(700); if (me !== token) return; busy = false; const a = chk.toDataURL('image/png'), c = crd.toDataURL('image/png');
  setPanel(`<article class="slip"><h2>All wrapped up</h2><p>${demo ? 'This was a preview, so nothing was charged. The card is yours to keep all the same.' : 'Your bag is on its way. Keep the check, and hold on to the card.'}</p><div class="proof"><figure class="chk"><img src="${a}" alt="Guest check number ${no}: ${items.map((i) => `${i.p.name}, size ${i.size}, ${money(i.p.price)}`).join('; ')}"><a download="akrayi-check-${no}.png" href="${a}">Save the check</a></figure><figure class="crd"><img src="${c}" alt="Trade card: ${won.card}"><a download="akrayi-card.png" href="${c}">Save the card</a></figure></div><a class="btn" href="#cards">See my trade cards</a><a class="btn alt" href="#lobby">Back to the lobby</a></article>`);
}
function refreshFormsKeep() { /* forms stay standing, bare, until the guest leaves */ }
