// A buzuq in the next room. Every note is a plucked string worked out in code; the tune is
// an original improvisation in maqam Kurd (D, E flat, F, G, A, B flat, C).
const SR = 32000, HZ = { D3: 146.83, A3: 220, C4: 261.63, D4: 293.66, Eb4: 311.13, F4: 349.23, G4: 392, A4: 440, Bb4: 466.16, C5: 523.25, D5: 587.33, Eb5: 622.25 };
// note, beats, strength; r is a rest, ~ is a tremolo, the way a buzuq holds a long note
const TUNE = `D3 .5 .5, A3 .5 .4, D4 1.5 .8, Eb4 .25 .5, F4 .25 .5, Eb4 .5 .6, D4 ~2 .7, r .5,
A3 .25 .4, D4 .25 .5, Eb4 .5 .7, F4 .5 .7, G4 1 .85, F4 .25 .5, G4 .25 .5, F4 .5 .6, Eb4 .5 .6, D4 ~2 .7, D3 1 .45, r .5,
D4 .25 .5, F4 .25 .6, G4 .5 .7, A4 ~2 .85, Bb4 .25 .6, A4 .25 .6, G4 .5 .7, A4 1 .7, G4 .25 .5, F4 .25 .5, G4 .5 .6, F4 ~1.5 .6, r .5,
A3 .5 .4, A4 .5 .7, Bb4 .5 .75, C5 .5 .8, D5 ~2 .9, C5 .25 .6, Bb4 .25 .6, C5 .5 .7, Bb4 .5 .65, A4 ~1.5 .7, r .5,
Bb4 .25 .6, A4 .25 .55, G4 .25 .55, F4 .25 .5, G4 .5 .6, A4 .25 .6, G4 .25 .5, F4 .25 .5, Eb4 .25 .5, F4 .5 .6, G4 .25 .55, F4 .25 .5, Eb4 .25 .5, D4 .25 .5, Eb4 1 .65, C4 .5 .55, D4 ~2.5 .75, D3 .5 .5, A3 .5 .4, D4 2 .5, r 1.5,
D3 .5 .5, D4 .25 .5, F4 .25 .55, A4 1 .8, G4 .25 .55, A4 .25 .55, Bb4 .5 .7, A4 .5 .6, G4 ~1.5 .65, r .5,
F4 .25 .5, G4 .25 .55, A4 .5 .7, D5 1.5 .85, Eb5 .25 .6, D5 .25 .6, C5 .5 .65, D5 ~2 .75, r .5,
C5 .25 .6, Bb4 .25 .55, A4 .25 .55, G4 .25 .5, A4 1 .7, D3 .5 .4, G4 .25 .55, F4 .25 .5, Eb4 .5 .6, F4 .5 .55, G4 ~1.5 .65, r .5,
F4 .25 .5, Eb4 .25 .5, D4 .5 .6, C4 .5 .5, D4 .25 .5, Eb4 .25 .55, F4 .25 .5, Eb4 .25 .5, D4 ~2.5 .7, r .5, A3 .5 .4, D3 1 .5, D4 2 .4, r 4`;
function pluck(out, at, f, dur, v, seed) { // two strings a hair apart, like a real course
  for (const [cents, late, w] of [[-3, 0, .6], [4, .006, .5]]) {
    const hz = f * 2 ** (cents / 1200), T = SR / hz - .5, N = Math.floor(T), fr = T - N, b = new Float32Array(N + 1); let s = seed * 9301 + 7, lp = 0;
    for (let i = 0; i <= N; i++) { s = (s * 16807) % 2147483647; lp += ((s / 1073741823 - 1) - lp) * .55; b[i] = lp; }
    const comb = Math.max(1, Math.floor(N * .13)), c = b.slice(); for (let i = 0; i <= N; i++) b[i] = c[i] - .8 * c[(i + comb) % (N + 1)]; // plucked near the bridge
    const o = Math.floor((at + late) * SR), n = Math.min(out.length - o, Math.floor((dur + .9) * SR)), damp = .5 ** (1 / (hz * .55)); let p = 0, last = 0;
    for (let i = 0; i < n; i++) { const a = b[p], z = b[(p + 1) % (N + 1)], y = a + (z - a) * fr; b[p] = (y * .56 + last * .44) * damp; last = y; const t = i / SR, tail = t > dur ? Math.exp(-(t - dur) * 7) : 1; out[o + i] += y * v * w * tail * Math.min(1, i / 24); p = (p + 1) % (N + 1); }
  }
}
let made;
export function tune() {
  if (made) return made; const beat = .62, notes = TUNE.split(',').map((q) => q.trim().split(/\s+/)); let len = 1; for (const n of notes) len += parseFloat(n[1].replace('~', '')) * beat; const out = new Float32Array(Math.ceil((len + 2) * SR)); let t = .2, k = 1;
  for (const [n, d, v] of notes) { const trem = d[0] === '~', b = parseFloat(d.replace('~', '')) * beat; if (n !== 'r') { const push = Math.sin(k * 2.4) * .012; if (trem) { pluck(out, t + push, HZ[n], b, +v, k++); let u = .34, step = .125; while (u < b - .08) { pluck(out, t + u, HZ[n], step * 1.3, +v * (.3 + .25 * Math.sin(u / b * Math.PI)), k++); u += step; step = Math.max(.088, step * .97); } } else { pluck(out, t + push, HZ[n], b * 1.15, +v, k++); if (+v >= .8 && n !== 'D3') pluck(out, t + push + .01, HZ.D3, b, .22, k++); } } t += b; }
  let m = 0; for (const x of out) m = Math.max(m, Math.abs(x)); for (let i = 0; i < out.length; i++) out[i] *= .8 / m; return (made = { data: out, rate: SR });
}
