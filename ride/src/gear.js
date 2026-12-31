/* What the rider wears. He picks the pieces, the designs, the colors and the number, and mixes them any way he wants. All designs are original. */
import * as THREE from 'three';
import { rng } from './tex.js';

export const COLORS = [['Red', '#dd2f35'], ['Coral', '#ff5a3c'], ['Orange', '#ff8a1f'], ['Yellow', '#ffd23d'], ['Lime', '#c8f032'], ['Green', '#25b356'], ['Teal', '#14b5a4'], ['Sky', '#59c8ff'], ['Blue', '#2a4cf5'], ['Navy', '#17255f'], ['Purple', '#7a3df0'], ['Pink', '#ff6fc4'], ['White', '#fff6e4'], ['Gray', '#8b90a0'], ['Black', '#1b1c26'], ['Gold', '#e8a91c']];
const HEX = Object.fromEntries(COLORS), NAME = COLORS.map(q => q[0]);
/* the pieces: id, name, coins */
export const HELMETS = [['moto', 'Moto', 0], ['street', 'Street', 0], ['open', 'Open', 10], ['spikes', 'Spikes', 20], ['space', 'Space', 30]];
export const TOPS = [['jersey', 'Jersey', 0], ['hoodie', 'Hoodie', 15], ['armor', 'Armor', 25]];
export const SHIRTS = [['race', 'Race', 0], ['stripes', 'Stripes', 0], ['fade', 'Fade', 0], ['plain', 'Plain', 0], ['bolt', 'Bolt', 10], ['check', 'Checker', 10], ['camo', 'Camo', 15], ['flames', 'Flames', 20]];
export const PANTS = [['race', 'Race', 0], ['stripe', 'Stripe', 0], ['plain', 'Plain', 0], ['fade', 'Fade', 0], ['camo', 'Camo', 10]];
export const FITS = [['slim', 'Slim', 0], ['race', 'Regular', 0], ['baggy', 'Baggy', 0]], WIDE = { slim: 0.88, race: 1, baggy: 1.2 };
export const LOOK0 = { helmet: 'moto', h1: 'White', h2: 'Black', h3: 'Coral', lens: 'Blue', top: 'jersey', shirt: 'race', s1: 'Blue', s2: 'Lime', s3: 'Coral', fit: 'race', pants: 'race', p1: 'Black', p2: 'Blue', legs: 'race', boots: 'White', gloves: 'Black', num: '26', n1: 'White' };
const LISTS = { helmet: HELMETS, top: TOPS, shirt: SHIRTS, fit: FITS, pants: PANTS, legs: FITS };
export const costOf = (key, v) => LISTS[key] ? (LISTS[key].find(q => q[0] === v) || [0, 0, 0])[2] : 0;
/* a saved look, with anything unknown put back to normal */
export function tidy(L) { const o = { ...LOOK0 }; for (const k in LOOK0) { const v = L && L[k]; if (v === undefined) continue; if (k === 'num' ? /^\d{1,2}$/.test(v) : LISTS[k] ? LISTS[k].some(q => q[0] === v) : NAME.includes(v)) o[k] = v; } return o; }
/* a surprise outfit from pieces he can already use. Colors that stand apart from each other. */
export function surprise(L, can, r = Math.random) {
  const o = { ...L }, one = A => A[r() * A.length | 0], C = () => one(NAME); for (const k in LISTS) o[k] = one(LISTS[k].filter(q => can(k, q[0])))[0]; const far = (a, not) => { let c = C(); for (let i = 0; i < 30 && (not.includes(c) || Math.abs(lum(HEX[c]) - lum(HEX[a])) < 0.22); i++) c = C(); return c; };
  o.s1 = C(); o.s2 = far(o.s1, [o.s1]); o.s3 = far(o.s2, [o.s1, o.s2]); o.h1 = r() < 0.5 ? o.s1 : o.s2; o.h2 = o.h1 === o.s1 ? o.s2 : o.s1; o.h3 = o.s3; o.lens = C(); o.p1 = one(['Black', 'Navy', 'Gray', 'White', o.s1]); o.p2 = far(o.p1, [o.p1]); o.boots = one(['White', 'Black', o.s2, o.s3]); o.gloves = one(['Black', o.s1, o.s3]); o.n1 = far(o.s1, [o.s1]); return o;
}

/* ---- color helpers ---- */
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''), lum = h => { const [r, g, b] = rgb(h); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * k)); }, dark = (h, k) => mix(h, '#05060f', k), light = (h, k) => mix(h, '#ffffff', k), edge = h => lum(h) > 0.5 ? '#12142a' : lum(h) > 0.2 ? '#0a0c1c' : '#fff6e4';
const font = '"Ride","Arial Narrow",sans-serif', cut = (g, P, c) => { g.fillStyle = c; g.beginPath(); P.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); };
const word = (g, t, x, y, z, f, st, lw) => { g.textAlign = 'center'; g.lineJoin = 'round'; g.font = `italic 800 ${z}px ${font}`; g.strokeStyle = st; g.lineWidth = lw; g.strokeText(t, x, y); g.fillStyle = f; g.fillText(t, x, y); };
const blobs = (g, w, h, cols, n, s, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; const x = r() * w, y = r() * h, R = s * (0.5 + r()); for (const ox of [-w, 0, w]) { g.beginPath(); for (let j = 0; j <= 9; j++) { const a = j / 9 * 6.283, q = R * (0.65 + 0.45 * Math.sin(j * 2.4 + i)); g.lineTo(x + ox + Math.cos(a) * q * 1.5, y + Math.sin(a) * q); } g.closePath(); g.fill(); } } };
const down = (g, w, h, S) => { const G = g.createLinearGradient(0, 0, 0, h); S.forEach(q => G.addColorStop(q[0], q[1])); g.fillStyle = G; g.fillRect(0, 0, w, h); };

/* the shirt. The middle of the picture is the middle of his back, and the two ends meet at the front */
function shirt(g, w, h, L) {
  const a = HEX[L.s1], b = HEX[L.s2], c = HEX[L.s3], d = dark(a, 0.55), W = '#fff6e4', n = HEX[L.n1], D = L.shirt; down(g, w, h, [[0, light(a, 0.08)], [0.55, a], [1, dark(a, 0.42)]]);
  if (D === 'race') for (const cx of [w / 2, 0, w]) for (const s of [-1, 1]) { const X = x => cx + s * x; cut(g, [[X(0), 1024], [X(250), 1024], [X(470), 560], [X(470), 420], [X(210), 900], [X(0), 900]], d); cut(g, [[X(262), 1024], [X(300), 1024], [X(512), 590], [X(512), 500]], b); cut(g, [[X(318), 1024], [X(420), 1024], [X(512), 850], [X(512), 640]], W); cut(g, [[X(150), 0], [X(330), 0], [X(512), 230], [X(512), 330]], W); cut(g, [[X(100), 0], [X(140), 0], [X(512), 362], [X(512), 420]], c); }
  else if (D === 'stripes') for (let y = 60, i = 0; y < h; y += 150, i++) { g.fillStyle = i % 2 ? c : b; g.fillRect(0, y, w, 74); g.fillStyle = W; g.fillRect(0, y - 14, w, 8); g.fillRect(0, y + 80, w, 8); }
  else if (D === 'fade') { down(g, w, h, [[0, a], [0.42, a], [1, b]]); g.fillStyle = c; for (let y = 430; y < h; y += 34) for (let x = (y / 34 % 2) * 20; x < w; x += 40) { g.beginPath(); g.arc(x, y, Math.max(0, (y - 400) / 44), 0, 7); g.fill(); } }
  else if (D === 'plain') { g.fillStyle = b; g.fillRect(0, 330, w, 60); g.fillStyle = c; g.fillRect(0, 402, w, 20); g.fillStyle = b; g.fillRect(0, h - 70, w, 70); }
  else if (D === 'bolt') { for (const cx of [w / 2, 0, w]) for (const [o, col] of [[26, dark(a, 0.6)], [0, b]]) cut(g, [[cx + 210 + o, -10], [cx - 90 + o, 470 + o], [cx + 40 + o, 470 + o], [cx - 260 + o, 1034], [cx + 250 + o, 380 + o], [cx + 90 + o, 380 + o], [cx + 400 + o, -10]], col); for (const cx of [w / 4, w * 3 / 4]) cut(g, [[cx - 40, 0], [cx + 40, 0], [cx + 20, h], [cx - 20, h]], c); }
  else if (D === 'check') { for (let y = 0; y < 300; y += 50) for (let x = 0; x < w; x += 64) { g.fillStyle = (x / 64 + y / 50) % 2 ? b : dark(b, 0.86); g.fillRect(x, y, 64, 50); } g.fillStyle = c; g.fillRect(0, 300, w, 26); for (let y = 880; y < h; y += 48) for (let x = 0; x < w; x += 64) { g.fillStyle = (x / 64 + (y - 880) / 48) % 2 ? b : dark(b, 0.86); g.fillRect(x, y, 64, 48); } }
  else if (D === 'camo') blobs(g, w, h, [b, dark(a, 0.45), c, light(a, 0.25)], 120, 78, 5);
  else if (D === 'flames') { const r = rng(12); for (const [col, k] of [[c, 1], [b, 0.72], [light(b, 0.5), 0.42]]) for (let x = 0; x < w; x += 128) { const T = h - (420 + r() * 330) * k, q = 92 * (0.5 + k * 0.5); for (const o of [0, w, -w]) { g.fillStyle = col; g.beginPath(); g.moveTo(x + o - q, h + 5); g.bezierCurveTo(x + o - q, h - 260 * k, x + o - 14, T + 220 * k, x + o + 34, T); g.bezierCurveTo(x + o + 20, T + 220 * k, x + o + q, h - 240 * k, x + o + q, h + 5); g.fill(); } } }
  g.globalAlpha = 0.14; g.fillStyle = '#0a1450'; for (let y = 0; y < h; y += 26) for (let x = (y / 26 % 2) * 15; x < w; x += 30) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } g.globalAlpha = 1;
  if (L.top === 'hoodie') for (const x of [0, w]) { cut(g, [[x - 230, 980], [x + 230, 980], [x + 190, 700], [x - 190, 700]], dark(a, 0.3)); g.strokeStyle = edge(a); g.lineWidth = 7; g.strokeRect(x - 4, 0, 8, 700); }
  const e = edge(n); word(g, 'RIDE', w / 2, 330, 120, b === a ? n : b, edge(b), 16); word(g, L.num, w / 2, 760, 440, n, e, 34); if (L.top !== 'hoodie') for (const x of [0, w]) { word(g, 'RIDE', x, 400, 150, n, e, 18); word(g, L.num, x, 570, 150, b === a ? n : b, edge(b), 16); }
}
function sleeve(g, w, h, L) {
  const a = HEX[L.s1], b = HEX[L.s2], c = HEX[L.s3], d = dark(a, 0.55), W = '#fff6e4', D = L.shirt, vee = (y, t, col) => cut(g, [[0, y + 60], [w / 2, y], [w, y + 60], [w, y + 60 + t], [w / 2, y + t], [0, y + 60 + t]], col); down(g, w, h, [[0, light(a, 0.06)], [1, dark(a, 0.2)]]);
  if (D === 'race') { vee(150, 70, c); vee(238, 112, W); vee(560, 80, d); } else if (D === 'stripes') for (let y = 60, i = 0; y < h - 120; y += 150, i++) { g.fillStyle = i % 2 ? c : b; g.fillRect(0, y, w, 74); g.fillStyle = W; g.fillRect(0, y - 14, w, 8); g.fillRect(0, y + 80, w, 8); }
  else if (D === 'fade') down(g, w, h, [[0, a], [0.3, a], [1, b]]); else if (D === 'plain') { g.fillStyle = b; g.fillRect(0, 300, w, 50); g.fillStyle = c; g.fillRect(0, 362, w, 16); } else if (D === 'bolt') { for (const o of [w * 0.25, w * 0.75]) cut(g, [[o + 60, 60], [o - 40, 380], [o + 14, 380], [o - 50, 760], [o + 74, 320], [o + 20, 320], [o + 100, 60]], b); }
  else if (D === 'check') { for (let y = 120; y < 420; y += 50) for (let x = 0; x < w; x += 64) { g.fillStyle = (x / 64 + (y - 120) / 50) % 2 ? b : dark(b, 0.86); g.fillRect(x, y, 64, 50); } g.fillStyle = c; g.fillRect(0, 420, w, 22); g.fillRect(0, 98, w, 22); } else if (D === 'camo') blobs(g, w, h, [b, dark(a, 0.45), c, light(a, 0.25)], 50, 62, 8);
  else if (D === 'flames') for (const [col, k] of [[c, 1], [b, 0.65]]) for (let x = 0; x <= w; x += 85) { const T = h - 80 - 430 * k; g.fillStyle = col; g.beginPath(); g.moveTo(x - 55, h); g.bezierCurveTo(x - 50, h - 260 * k, x - 8, T + 160, x + 14, T); g.bezierCurveTo(x + 10, T + 170, x + 55, h - 220 * k, x + 55, h); g.fill(); }
  g.fillStyle = d; g.fillRect(0, h - 70, w, 70); g.fillStyle = b; g.fillRect(0, h - 86, w, 14);
}
/* pants: the middle of the picture is the back of the leg, the edges are the front */
function pants(g, w, h, L) {
  const a = HEX[L.p1], b = HEX[L.p2], W = lum(a) > 0.6 ? '#1b1c26' : '#fff6e4', D = L.pants; g.fillStyle = a; g.fillRect(0, 0, w, h);
  if (D === 'race') for (const x of [128, 384]) { cut(g, [[x - 34, 190], [x + 40, 130], [x + 26, 620], [x - 26, 620]], b); cut(g, [[x - 48, 200], [x - 40, 194], [x - 30, 640], [x - 38, 640]], W); cut(g, [[x + 45, 126], [x + 53, 120], [x + 38, 640], [x + 30, 640]], W); cut(g, [[x - 48, 180], [x + 53, 98], [x + 53, 112], [x - 48, 194]], light(b, 0.35)); }
  else if (D === 'stripe') for (const x of [128, 384]) { g.fillStyle = b; g.fillRect(x - 26, 0, 52, h); g.fillStyle = W; g.fillRect(x - 40, 0, 8, h); g.fillRect(x + 32, 0, 8, h); } else if (D === 'fade') down(g, w, h, [[0, a], [0.35, a], [1, b]]); else if (D === 'camo') blobs(g, w, h, [b, dark(a, 0.5), light(a, 0.22), mix(a, b, 0.5)], 60, 56, 3);
  for (const s of [0, w]) for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? light(a, 0.07) : light(a, 0.14); g.fillRect(s - 96, 560 + i * 34, 192, 24); }
  if (D === 'race' || D === 'stripe') for (const [x, q] of [[128, -1], [384, 1]]) { g.save(); g.translate(x, 470); g.rotate(q * Math.PI / 2); g.font = `italic 800 74px ${font}`; g.textAlign = 'center'; g.fillStyle = lum(b) > 0.55 ? '#1b1c26' : '#fff6e4'; g.fillText('RIDE', 0, 26); g.restore(); }
}
/* helmet paint: a picture that wraps around the shell. The middle is the back */
function shell(g, w, h, L) { const a = HEX[L.h1], b = HEX[L.h2], c = HEX[L.h3], k = lum(a) < 0.12 ? '#fff6e4' : '#1b1c28'; g.fillStyle = a; g.fillRect(0, 0, w, h); for (const s of [-1, 1]) { const X = x => w / 2 + s * x; cut(g, [[X(0), 40], [X(60), 60], [X(300), 250], [X(420), 330], [X(300), 300], [X(90), 190], [X(0), 170]], dark(b, 0.12)); cut(g, [[X(0), 196], [X(100), 214], [X(330), 330], [X(440), 372], [X(300), 350], [X(80), 262], [X(0), 246]], c); cut(g, [[X(110), 330], [X(350), 410], [X(470), 420], [X(330), 452], [X(90), 400]], k); } g.font = `italic 800 74px ${font}`; g.textAlign = 'center'; g.fillStyle = k; g.fillText(L.num, w / 2, 330); }

/* pictures that can be painted again when he changes something. half: a smaller picture for the plain parts */
export function wardrobe() {
  const pic = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return { t, paint(L) { const g = c.getContext('2d'); g.globalAlpha = 1; g.clearRect(0, 0, w, h); f(g, w, h, L); t.needsUpdate = true; } }; };
  const P = { shirt: pic(2048, 1024, shirt), sleeve: pic(512, 1024, sleeve), pants: pic(512, 1024, pants), shell: pic(1024, 512, shell) }; let was = '';
  return { P, HEX, paint(L) { const q = JSON.stringify(L); if (q === was) return false; const o = was ? JSON.parse(was) : {}, d = (...k) => k.some(z => o[z] !== L[z]); was = q; if (d('shirt', 's1', 's2', 's3', 'num', 'n1', 'top')) P.shirt.paint(L); if (d('shirt', 's1', 's2', 's3')) P.sleeve.paint(L); if (d('pants', 'p1', 'p2')) P.pants.paint(L); if (d('h1', 'h2', 'h3', 'num')) P.shell.paint(L); return true; } };
}
export { HEX, dark, light, lum };
