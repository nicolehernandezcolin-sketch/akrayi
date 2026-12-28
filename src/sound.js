// Small sounds made on the spot, and a buzuq playing softly in the next room.
import { tune } from './music.js';
let ctx, on = false, room, band;
function startBand() { // through a warm, dark filter and a little stone echo, so it sits behind everything
  const { data, rate } = tune(), b = ctx.createBuffer(1, data.length, rate); b.copyToChannel(data, 0); const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; band = ctx.createGain(); band.gain.value = 0;
  const body = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), wet = ctx.createConvolver(), wg = ctx.createGain(), ir = ctx.createBuffer(2, ctx.sampleRate * 1.8, ctx.sampleRate); body.type = 'peaking'; body.frequency.value = 420; body.gain.value = 5; lp.type = 'lowpass'; lp.frequency.value = 3600;
  for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 3.2; } wet.buffer = ir; wg.gain.value = .5;
  s.connect(body).connect(lp).connect(band); lp.connect(wet).connect(wg).connect(band); band.connect(ctx.destination); s.start();
}
const noise = (d) => { const b = ctx.createBuffer(1, ctx.sampleRate * d, ctx.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; return s; };
const env = (g, a, d, v) => { const t = ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
const hit = (f, q, d, v, type = 'bandpass') => { const s = noise(d + .05), b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(g).connect(ctx.destination); env(g, .002, d, v); s.start(); };
const tone = (f, d, v) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.connect(g).connect(ctx.destination); env(g, .004, d, v); o.start(); o.stop(ctx.currentTime + d + .1); };
export const sound = {
  get on() { return on; },
  toggle() { on = !on; ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); if (on && !room) { room = ctx.createGain(); room.gain.value = 0; const s = noise(4); s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 210; s.connect(f).connect(room).connect(ctx.destination); s.start(); } if (on && !band) startBand(); for (const [g, v, d] of [[room, .02, .8], [band, .34, on ? 3 : .6]]) { if (!g) continue; g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(g.gain.value, ctx.currentTime); g.gain.linearRampToValueAtTime(on ? v : 0, ctx.currentTime + d); } return on; },
  wake() { if (on && ctx?.state === 'suspended') ctx.resume(); }, sleep() { ctx?.suspend(); },
  play(n) { if (!on) return; ({ tick: () => hit(2600, 6, .02, .12), dial: () => hit(1500, 4, .03, .2), bell: () => { tone(1890, 1.1, .05); tone(2520, .9, .035); }, cloth: () => hit(700, .6, .32, .07), print: () => { for (let i = 0; i < 9; i++) setTimeout(() => on && hit(3200, 3, .025, .09), i * 62); }, stamp: () => hit(150, 1, .14, .6, 'lowpass'), flash: () => hit(5200, .7, .25, .13), chime: () => [784, 988, 1319].forEach((f, i) => setTimeout(() => on && tone(f, 1.4, .045), i * 130)) }[n] || (() => {}))(); },
};
