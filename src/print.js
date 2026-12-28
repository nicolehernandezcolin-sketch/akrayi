// Printed matter: the guest check, trade cards and photo strips.
import { money, CONFIG } from './products.js';
import { rand } from './textures.js';
import { emblem } from './emblem.js';
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export function paperGrain(g, w, h, tint = '#efe2c4', seed = 1) { g.fillStyle = tint; g.fillRect(0, 0, w, h); const r = rand(seed); for (let i = 0; i < w * h / 260; i++) { g.fillStyle = r() < .5 ? 'rgba(120,80,30,.07)' : 'rgba(255,250,235,.25)'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1); } const q = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.hypot(w, h) * .6); q.addColorStop(0, 'rgba(150,100,40,0)'); q.addColorStop(1, 'rgba(130,80,30,.24)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }

export function guestCheck(items, { no, date, demo }) {
  const W = 760, rows = Math.max(9, items.length * 2 + 3), H = 470 + rows * 54 + 300, [c, g] = cv(W, H), ink = '#2b1512', red = '#b5222b', sans = '"Instrument Sans Variable", sans-serif'; paperGrain(g, W, H, '#f1e4c6', no);
  g.globalCompositeOperation = 'destination-out'; for (const x of [W * .33, W * .67]) { g.beginPath(); g.arc(x, 46, 22, 0, 7); g.fill(); } for (let x = 0; x < W; x += 17) { g.beginPath(); g.arc(x + 8, H, 6, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over';
  const T = (s, x, y, f, a = 'left', col = ink) => { g.font = f; g.textAlign = a; g.fillStyle = col; g.fillText(s, x, y); }, line = (y, a = 40, b = W - 40, w = 1.6) => { g.fillStyle = ink; g.fillRect(a, y, b - a, w); };
  T('Lobby desk', 40, 116, `500 21px ${sans}`); T('Prompt delivery', W - 40, 116, `500 21px ${sans}`, 'right'); T('akrayi', W / 2, 196, '112px Italiana', 'center'); T('Guest check', W / 2, 236, `600 26px ${sans}`, 'center'); T(String(no), W - 42, 292, '46px Gloock', 'right', red); T('Date', 40, 290, `500 20px ${sans}`); line(298, 92, 380); T(date, 104, 292, '38px "Marck Script"', 'left', red); T('Name', 40, 344, `500 20px ${sans}`); line(352, 104, W - 40); T('Guest of the house', 118, 346, '40px "Marck Script"', 'left', red);
  const y0 = 386; line(y0, 40, W - 40, 3); for (let i = 1; i <= rows; i++) line(y0 + i * 54); for (const x of [104, W - 190]) { g.fillStyle = ink; g.fillRect(x, y0, 1.6, rows * 54); }
  const hand = '42px "Marck Script"'; items.forEach((it, i) => { const y = y0 + 42 + i * 108; g.save(); g.translate(0, y); g.rotate(-.008 + (i % 3) * .005); T('1', 72, 0, hand, 'center', red); T(it.p.name, 122, 0, hand, 'left', red); T(it.p.price.toLocaleString('en-US'), W - 56, 0, hand, 'right', red); T(`${it.p.type}, size ${it.size}`, 122, 52, '31px "Marck Script"', 'left', red); g.restore(); });
  const yt = y0 + rows * 54 + 62; T('Total', W - 220, yt, `600 26px ${sans}`, 'right'); T(money(items.reduce((a, i) => a + i.p.price, 0)), W - 48, yt + 4, '54px "Marck Script"', 'right', red); line(yt + 18, W - 300, W - 40, 3);
  g.save(); g.translate(170, yt + 60); g.rotate(-.14); g.strokeStyle = red; g.lineWidth = 5; g.globalAlpha = .82; g.strokeRect(-104, -46, 208, 76); T(demo ? 'Demo' : 'Paid', 0, 12, '58px Gloock', 'center', red); g.restore();
  T(demo ? 'Demo check. No payment was taken.' : 'Thank you. Please keep this check.', W / 2, H - 78, `500 21px ${sans}`, 'center'); T('Come back down to the lobby any time.', W / 2, H - 46, `500 21px ${sans}`, 'center'); return c;
}

function lace(g, W, H, col) { // scalloped lace edge with eyelets
  g.fillStyle = col; g.strokeStyle = col; const m = 26, s = 44, nx = Math.round((W - m * 2) / s), ny = Math.round((H - m * 2) / s), sx = (W - m * 2) / nx, sy = (H - m * 2) / ny, pt = [];
  for (let i = 0; i < nx; i++) { pt.push([m + sx * (i + .5), m, 0], [m + sx * (i + .5), H - m, 2]); } for (let i = 0; i < ny; i++) { pt.push([m, m + sy * (i + .5), 3], [W - m, m + sy * (i + .5), 1]); }
  for (const [x, y, d] of pt) { const a = [0, Math.PI / 2, Math.PI, -Math.PI / 2][d]; g.save(); g.translate(x, y); g.rotate(a); g.lineWidth = 2.2; for (const r of [22, 15]) { g.beginPath(); g.arc(0, 4, r, Math.PI, 0); g.stroke(); } for (let k = 0; k < 5; k++) { const b = Math.PI + (k + .5) / 5 * Math.PI; g.beginPath(); g.arc(Math.cos(b) * 18.5, 4 + Math.sin(b) * 18.5, 1.9, 0, 7); g.fill(); } g.beginPath(); for (let k = 0; k < 6; k++) { const b = k / 6 * 6.283; g.ellipse(Math.cos(b) * 5, 1 + Math.sin(b) * 5, 4, 2, b, 0, 7); } g.lineWidth = 1; g.stroke(); g.beginPath(); g.moveTo(-22, 12); g.lineTo(22, 12); g.lineWidth = 1.6; g.stroke(); g.restore(); }
}
export function tradeCard({ title, sub, no, img, secret }) {
  const W = 600, H = 860, [c, g] = cv(W, H); g.fillStyle = secret ? '#14060b' : '#3d0612'; g.fillRect(0, 0, W, H); const q = g.createRadialGradient(W / 2, H * .42, 40, W / 2, H * .42, 520); q.addColorStop(0, secret ? '#3a1a2a' : '#8a1626'); q.addColorStop(1, 'rgba(20,3,8,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  const r = rand(no * 7 + 3); // pressed flowers in the corners
  const flower = (x, y, s, a) => { g.save(); g.translate(x, y); g.rotate(a); for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * .5, -s * .3, s * .45, -s, 0, -s * 1.05); g.bezierCurveTo(-s * .45, -s, -s * .5, -s * .3, 0, 0); g.fillStyle = `rgba(${190 + r() * 40},${50 + r() * 40},${60 + r() * 30},.3)`; g.fill(); g.strokeStyle = 'rgba(230,190,130,.5)'; g.lineWidth = 1; g.stroke(); } g.beginPath(); g.arc(0, 0, s * .16, 0, 7); g.fillStyle = '#d9ab57'; g.fill(); g.restore(); };
  for (const [cx, cy] of [[70, 80], [W - 70, 80], [60, 640], [W - 60, 640]]) for (let i = 0; i < 5; i++) flower(cx + (r() - .5) * 110, cy + (r() - .5) * 150, 18 + r() * 28, r() * 6);
  g.save(); g.beginPath(); g.ellipse(W / 2, 350, 196, 262, 0, 0, 7); g.clip(); g.fillStyle = secret ? '#0a0306' : '#1c0409'; g.fillRect(0, 0, W, H); if (img) { const k = Math.max(392 / img.width, 524 / img.height); g.drawImage(img, W / 2 - img.width * k / 2, 350 - img.height * k / 2, img.width * k, img.height * k); } else { g.fillStyle = '#d9ab57'; g.font = '300px Gloock'; g.textAlign = 'center'; g.fillText('?', W / 2, 455); } g.restore();
  g.strokeStyle = '#d9ab57'; g.lineWidth = 5; g.beginPath(); g.ellipse(W / 2, 350, 198, 264, 0, 0, 7); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.ellipse(W / 2, 350, 208, 274, 0, 0, 7); g.stroke(); lace(g, W, H, 'rgba(240,222,188,.86)');
  g.textAlign = 'center'; g.fillStyle = '#f0dfba'; g.font = `${title.length > 16 ? 44 : 50}px Gloock`; g.fillText(title, W / 2, 714); g.fillStyle = '#d9ab57'; g.font = '500 23px "Instrument Sans Variable"'; g.fillText(sub, W / 2, 752); g.font = '38px Italiana'; g.fillText(secret ? 'akrayi' : `akrayi  ${no}`, W / 2, 796); return c;
}
export function photoStrip(shots) { // the emblem runs down both edges like a woven border
  const w = 380, h = 420, side = 112, gap = 16, top = 30, foot = 190, W = w + side * 2, H = top + shots.length * (h + gap) + foot, [c, g] = cv(W, H); paperGrain(g, W, H, '#f3e8cf', 4);
  shots.forEach((s, i) => { const y = top + i * (h + gap), k = Math.max(w / s.width, h / s.height); g.save(); g.beginPath(); g.rect(side, y, w, h); g.clip(); g.filter = 'sepia(.22) contrast(1.06) saturate(1.08)'; g.drawImage(s, side + w / 2 - s.width * k / 2, y + h / 2 - s.height * k / 2, s.width * k, s.height * k); g.restore(); });
  const eh = (H - top * 2 - 40) / 3; for (const x of [side / 2, W - side / 2]) for (let i = 0; i < 3; i++) emblem(g, x, top + i * (eh + 20), eh, '#4b0815', .8);
  g.textAlign = 'center'; g.fillStyle = '#4b0815'; g.font = '118px Italiana'; g.fillText('akrayi', W / 2, H - 86); g.font = '36px "Marck Script"'; g.fillStyle = '#b5222b'; g.fillText('a night at the hotel', W / 2, H - 34); return c;
}
export { CONFIG };
