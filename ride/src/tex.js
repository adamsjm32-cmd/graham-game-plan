/* Pictures and patterns made in code, plus repeatable random numbers. */
import * as THREE from 'three';
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function noise1(seed) { const r = rng(seed), v = Array.from({ length: 512 }, r); return x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), a = v[((i % 512) + 512) % 512], b = v[(((i + 1) % 512) + 512) % 512]; return a + (b - a) * u; }; }
export function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export function speckle(g, w, h, n, cols, seed, max = 3) { const r = rng(seed); for (let i = 0; i < n; i++) { g.fillStyle = cols[r() * cols.length | 0]; const q = 0.6 + r() * max; g.beginPath(); g.ellipse(r() * w, r() * h, q * 0.55, q * (0.6 + r()), 0, 0, 7); g.fill(); } }
/* smooth noise that repeats without a seam. n: cells across */
function tileNoise(seed, n) { const r = rng(seed), g = Float32Array.from({ length: n * n }, r); return (x, y) => { x *= n; y *= n; const i = Math.floor(x), j = Math.floor(y), f = x - i, k = y - j, u = f * f * (3 - 2 * f), v = k * k * (3 - 2 * k), G = (a, b) => g[((b % n) + n) % n * n + ((a % n) + n) % n]; const a = G(i, j), b = G(i + 1, j), c = G(i, j + 1), d = G(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; }
export function fbmTex(size, seed, oct, fn) {
  const N = oct.map((n, i) => tileNoise(seed + i * 17, n)), c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size), D = im.data; let k = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = clamp(fn(N, x / size, y / size), 0, 1) * 255; D[k++] = D[k++] = D[k++] = v; D[k++] = 255; } g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
let shared;
export function common() {
  if (shared) return shared; const o = {};
  o.ground = fbmTex(512, 3, [6, 14, 34, 90, 200], (N, x, y) => { const a = N[0](x, y) * 0.3 + N[1](x, y) * 0.26 + N[2](x, y) * 0.2 + N[3](x, y) * 0.16 + N[4](x, y) * 0.12, p = N[3](y, x); return 0.36 + a * 0.62 + (p > 0.86 ? 0.16 : p < 0.1 ? -0.14 : 0); });
  o.rock = fbmTex(512, 41, [4, 10, 24, 60, 140], (N, x, y) => { const w = N[0](x, y) * 0.5 + N[1](x, y) * 0.28 + N[2](x, y) * 0.22, crack = Math.abs(N[1](x * 1, y * 0.5 + 0.3) - 0.5), ledge = Math.abs(((y * 9 + w * 1.6) % 1) - 0.5) * 2; return 0.2 + w * 0.5 + N[3](x, y) * 0.16 + N[4](x, y) * 0.08 + ledge * 0.2 - (crack < 0.035 ? 0.3 * (1 - crack / 0.035) : 0); });
  o.cloud = fbmTex(512, 71, [4, 8, 16, 32, 64, 128], (N, x, y) => { let s = 0, a = 0.5; for (const f of N) { s += f(x, y) * a; a *= 0.55; } return (s / 1.08 - 0.5) * 1.75 + 0.5; });
  o.puff = canvasTex(128, 128, (g, w) => { const r = rng(6); for (let i = 0; i < 34; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 34, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, q = 12 + r() * 16, G = g.createRadialGradient(x, y, 0, x, y, q), c = 215 + r() * 40 | 0; G.addColorStop(0, `rgba(${c},${c},${c},.34)`); G.addColorStop(1, `rgba(${c},${c},${c},0)`); g.fillStyle = G; g.fillRect(0, 0, w, w); } });
  o.glow = canvasTex(64, 64, (g, w) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.25, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
  o.tuft = canvasTex(128, 128, (g, w, h) => { const r = rng(12); for (let i = 0; i < 26; i++) { const b = 64 + (r() - 0.5) * 34, x = b + (b - 64) * 1.3 + (r() - 0.5) * 34, y = 6 + r() * 62, k = 2.4 + r() * 2.2, m = (b + x) / 2 + (x - b) * 0.05, G = g.createLinearGradient(0, h, 0, y); G.addColorStop(0, '#8f8f8f'); G.addColorStop(0.5, '#d6d6d6'); G.addColorStop(1, '#ffffff'); g.fillStyle = G; g.beginPath(); g.moveTo(b - k, h); g.quadraticCurveTo(m - k * 0.6, h * 0.55, x, y); g.quadraticCurveTo(m + k * 0.6, h * 0.55, b + k, h); g.fill(); } });
  { const W = 256, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'), im = g.createImageData(W, W), f = (x, y) => { let s = 0; for (const [a, b, q] of [[3, 1, 0], [-2, 4, 1.7], [5, -3, 4.1], [1, 6, 2.2], [-6, -5, 0.6], [9, 4, 1.1], [-7, 10, 3.3]]) s += Math.sin((x * a + y * b) / W * 6.2832 + q) / Math.hypot(a, b) * 2.2; return s; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; im.data[i] = 128 + (f(x + 1, y) - f(x - 1, y)) * 440; im.data[i + 1] = 128 + (f(x, y + 1) - f(x, y - 1)) * 440; im.data[i + 2] = 255; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); o.wave = new THREE.CanvasTexture(c); o.wave.colorSpace = THREE.NoColorSpace; o.wave.wrapS = o.wave.wrapT = THREE.RepeatWrapping; o.wave.anisotropy = 4; }
  shared = o; return o;
}
