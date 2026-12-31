/* The rider: cloth sleeves and pants that bend at the elbow and knee, boots, gloves and a motocross helmet. Posed every frame. */
import * as THREE from 'three';
import { rng } from './tex.js';
import { wardrobe, LOOK0, WIDE, HEX, dark } from './gear.js';
import { Kit, V, setLimb, joint, curve } from './kit.js';

/* a picture of bumps turned into light and shade */
export function bumpTex(size, h, k, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size), H = new Float32Array(size * size), D = im.data; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = h(x / size, y / size);
  for (let y = 0, q = 0; y < size; y++) for (let x = 0; x < size; x++) { const a = (H[y * size + (x + size - 1) % size] - H[y * size + (x + 1) % size]) * k, b = (H[((y + 1) % size) * size + x] - H[((y + size - 1) % size) * size + x]) * k, L = Math.hypot(a, b, 1); D[q++] = (a / L * 0.5 + 0.5) * 255; D[q++] = (b / L * 0.5 + 0.5) * 255; D[q++] = (1 / L * 0.5 + 0.5) * 255; D[q++] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}
const waves = seed => { const r = rng(seed), W = Array.from({ length: 26 }, () => [Math.round((r() - 0.5) * 9), Math.round((r() - 0.5) * 12), r() * 6.283, 0.4 + r()]); return (x, y) => { let s = 0; for (const [a, b, q, k] of W) s += Math.sin((x * a + y * b) * 6.28318 + q) * k / Math.max(1.5, Math.hypot(a, b)); return s; }; };

/* A sleeve or a pant leg: a tube through three joints, with a rounded bend and folds on the inside of it. */
class Limb {
  constructor(mat, prof, o = {}) {
    this.N = o.rings || 26; this.M = o.seg || 18; this.prof = prof; this.o = o; const n = (this.N + 1) * (this.M + 1), uv = new Float32Array(n * 2), ix = []; this.k = 1; this.p = new Float32Array(n * 3); this.n = new Float32Array(n * 3); this.r = []; for (let i = 0, q = 0; i <= this.N; i++) { this.r.push(curve(prof, i / this.N)); for (let j = 0; j <= this.M; j++, q++) { uv[q * 2] = 1 - j / this.M; uv[q * 2 + 1] = 1 - i / this.N; if (i && j) { const a = (i - 1) * (this.M + 1) + j - 1, b = a + this.M + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } } }
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.C = Array.from({ length: this.N + 1 }, () => V(0, 0, 0)); this.mid = V(0, 0, 0); this.t = V(0, 0, 0); this.f = V(0, 0, 0); this.s = V(0, 0, 0); this.d1 = V(0, 0, 0); this.d2 = V(0, 0, 0); this.w = V(0, 0, 0);
  }
  /* a, b, c: the three joints. pole: the way the joint points (knee forward, elbow back) */
  set(a, b, c, pole) {
    const { N, M, C, r, p, n, t, f, s, d1, d2, w } = this, L1 = a.distanceTo(b), L2 = b.distanceTo(c), L = L1 + L2, R = Math.min(L1, L2) * 0.26; d1.subVectors(b, a).divideScalar(L1); d2.subVectors(c, b).divideScalar(L2); const bend = Math.acos(Math.max(-1, Math.min(1, d1.dot(d2)))), crush = Math.min(1, bend / 1.5); this.mid.copy(b).addScaledVector(d1, -R / 4).addScaledVector(d2, R / 4);
    for (let i = 0; i <= N; i++) { const x = i / N * L, e = x - L1; if (e < -R) C[i].copy(a).addScaledVector(d1, x); else if (e > R) C[i].copy(b).addScaledVector(d2, e); else { const q = (e + R) / (2 * R); C[i].copy(b).addScaledVector(d1, -R * (1 - q) * (1 - q)).addScaledVector(d2, R * q * q); } }
    for (let i = 0, k = 0; i <= N; i++) {
      t.subVectors(C[Math.min(N, i + 1)], C[Math.max(0, i - 1)]).normalize(); f.copy(pole).addScaledVector(t, -pole.dot(t)).normalize(); s.crossVectors(t, f); const x = i / N * L - L1, near = Math.exp(-Math.pow(x / (R * 1.7), 2)), q = r[i], q1 = r[Math.min(N, i + 1)], q0 = r[Math.max(0, i - 1)], dr = (q1[0] - q0[0]) * N / (2 * L);
      for (let j = 0; j <= M; j++, k++) {
        const A = j / M * 6.28318, c1 = Math.cos(A), s1 = Math.sin(A), inn = Math.max(0, -c1), fold = near * crush * inn * Math.sin(x * 95 + s1 * 1.6), hang = Math.sin(x * 38 + A * 2 + (this.o.ph || 0)) * (1 - near) * 0.5, rr = (this.o.dome && i < 3 ? [0, 0.72, 0.94][i] : 1) + fold * 0.1 + hang * 0.025 - near * crush * inn * 0.12, wd = 1 + (this.k - 1) * Math.sin(Math.min(1, i / N * 1.25) * 3.14159) * (this.k > 1 ? 1.15 : 1), rx = q[1] * rr * wd, rf = (c1 > 0 ? q[0] : q[2] || q[0]) * rr * wd;
        p[k * 3] = C[i].x + s.x * s1 * rx + f.x * c1 * rf; p[k * 3 + 1] = C[i].y + s.y * s1 * rx + f.y * c1 * rf; p[k * 3 + 2] = C[i].z + s.z * s1 * rx + f.z * c1 * rf; const tilt = -dr - near * crush * inn * Math.cos(x * 95 + s1 * 1.6) * 0.5 - (1 - near) * Math.cos(x * 38 + A * 2 + (this.o.ph || 0)) * 0.045; w.set(s.x * s1 + f.x * c1 + t.x * tilt, s.y * s1 + f.y * c1 + t.y * tilt, s.z * s1 + f.z * c1 + t.z * tilt).normalize(); n[k * 3] = w.x; n[k * 3 + 1] = w.y; n[k * 3 + 2] = w.z;
      }
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
}

export function buildRider(M) {
  const S = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.5, metalness: 0 }, o)), font = '"Ride","Arial Narrow",sans-serif';
  const kit = wardrobe(); void font;
  const w1 = waves(4), w2 = waves(9), cloth = bumpTex(256, (x, y) => w1(x, y) * 0.5 + Math.abs(w2(x, y)) * 0.42 + Math.sin(x * 402) * Math.sin(y * 402) * 0.012, 7), clothT = cloth.clone(); clothT.repeat.set(2, 1.5); clothT.needsUpdate = true;
  const cl = (map, n, k = 0.75) => S(0xffffff, { map, roughness: 0.86, normalMap: n, normalScale: new THREE.Vector2(k, k) }), acc = '#ff5a3c';
  const R = { shirt: cl(kit.P.shirt.t, clothT, 0.6), sleeve: cl(kit.P.sleeve.t, cloth, 0.6), pants: cl(kit.P.pants.t, cloth, 0.7), seatP: S(0x17181f, { roughness: 0.88 }), pad: S(0x24252f, { roughness: 0.42, metalness: 0.15 }), glove: S(0x1b1c26, { roughness: 0.75, normalMap: cloth }), knuck: S(acc, { roughness: 0.42 }), cuff: S(0xf4efe2, { roughness: 0.6 }),
    boot: new THREE.MeshPhysicalMaterial({ color: 0xf3efe6, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 }), bootD: S(0x1d1e28, { roughness: 0.55 }), sole: S(0x111218, { roughness: 0.85 }), buckle: S(0xc9ced8, { roughness: 0.25, metalness: 0.9 }) };
  R.helmet = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: kit.P.shell.t, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }); R.shell2 = new THREE.MeshPhysicalMaterial({ color: '#fff3dc', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 });
  R.hood = S(0x2446ee, { roughness: 0.9, normalMap: cloth }); R.armor = new THREE.MeshPhysicalMaterial({ color: 0xc8f032, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15 }); R.mask = S(0xff5a3c, { roughness: 0.9, normalMap: cloth });
  R.lens = new THREE.MeshPhysicalMaterial({ color: 0x1a4a9a, roughness: 0.04, metalness: 0.95, envMapIntensity: 1.8, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [180, 420] }); R.frame = S(0x20212b, { roughness: 0.4 }); R.strap = S(acc, { roughness: 0.7 }); R.peak = new THREE.MeshPhysicalMaterial({ color: '#ff5a3c', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });

  const G = new THREE.Group(), group = f => { const g = new THREE.Group(), k = new Kit(); f(k); k.into(g); G.add(g); return g; };
  /* body: one unit from hips to shoulders */
  const torso = group(k => {
    const T = [[-0.66, 0.150, 0.122, 0.0], [-0.56, 0.156, 0.126, 0.002], [-0.36, 0.150, 0.118, 0.004], [-0.12, 0.158, 0.120, 0.006], [0.12, 0.180, 0.130, 0.004], [0.32, 0.198, 0.132, 0.0], [0.45, 0.190, 0.120, -0.002], [0.54, 0.150, 0.098, -0.006], [0.60, 0.092, 0.074, -0.012], [0.65, 0.068, 0.064, -0.018], [0.69, 0.064, 0.060, -0.02]];
    k.sheet(R.shirt, (u, v, p) => { const q = curve(T, u), a = (v - 0.5) * 6.28318, c = Math.cos(a), s = Math.sin(a), e = 0.86, x = Math.sign(s) * Math.pow(Math.abs(s), e), z = Math.sign(c) * Math.pow(Math.abs(c), e), hang = u < 0.16 ? Math.sin(a * 9) * 0.006 * (1 - u / 0.16) : 0, spine = z > 0 ? -0.010 * Math.exp(-Math.pow(x / 0.16, 2)) * Math.sin(Math.min(1, u * 1.3) * 3.1) : 0; p.set(x * (q[1] + hang), q[0], z * (q[2] + hang + spine) + q[3]); }, 32, 36, { closed: true, mid: V(0, 0.05, 0), turnUV: true });
    k.sheet(R.pad, (u, v, p) => { const a = v * 6.28318, r = 0.068 + Math.sin(u * 3.14) * 0.007; p.set(Math.sin(a) * r, 0.668 + u * 0.05, Math.cos(a) * r * 0.94 - 0.02); }, 4, 28, { closed: true, mid: V(0, 0.69, -0.02) });
  });
  /* a hood and pocket strings, or plates over the chest, back and shoulders. They ride on the body. */
  const tops = {}, extra = (id, f) => { const g = new THREE.Group(), k = new Kit(); f(k); k.into(g); torso.add(g); tops[id] = g; g.visible = false; };
  extra('hoodie', k => { k.sheet(R.hood, (u, v, p) => { const A = (u - 0.5) * 5.4, a = v * 6.28318, c = Math.pow(Math.cos(A / 2.05), 2), rr = 0.026 + 0.040 * c, o = 0.088 + c * 0.018 + Math.cos(a) * rr; p.set(Math.sin(A) * o, 0.585 - 0.05 * (1 - c) + Math.sin(a) * rr * 1.75, Math.cos(A) * o * 0.92 - 0.008); }, 36, 14, { closed: true, mid: u => { const A = (u - 0.5) * 5.4, c = Math.pow(Math.cos(A / 2.05), 2); return V(Math.sin(A) * (0.088 + c * 0.018), 0.585 - 0.05 * (1 - c), Math.cos(A) * (0.088 + c * 0.018) * 0.92 - 0.008); } }); for (const s of [-1, 1]) { k.pipe(R.cuff, [V(s * 0.03, 0.50, -0.128), V(s * 0.036, 0.36, -0.140), V(s * 0.032, 0.20, -0.139)], 0.0045); k.ball(R.knuck, V(s * 0.032, 0.19, -0.139), 0.008, [1, 1.8, 1]); } });
  extra('armor', k => {
    const T = [[-0.30, 0.150, 0.118, 0.004], [-0.12, 0.158, 0.120, 0.006], [0.12, 0.180, 0.130, 0.004], [0.32, 0.198, 0.132, 0.0], [0.45, 0.190, 0.120, -0.002], [0.55, 0.150, 0.098, -0.006]], pt = (u, a, g, p) => { const q = curve(T, u), c = Math.cos(a), s = Math.sin(a), e = 0.86; p.set(Math.sign(s) * Math.pow(Math.abs(s), e) * (q[1] + g), q[0], Math.sign(c) * Math.pow(Math.abs(c), e) * (q[2] + g) + q[3]); }, mid = V(0, 0.1, 0);
    for (const b of [0, 3.14159]) { for (const [u0, u1, w, g] of [[0.56, 0.98, 0.95, 0.020], [0.30, 0.54, 0.84, 0.017], [0.06, 0.28, 0.72, 0.014]]) k.sheet(R.armor, (u, v, p) => { const t = v * 2 - 1, r = Math.pow(1 - Math.pow(Math.abs(t), 6), 0.4), f = Math.min(1, Math.min(u, 1 - u) * 9); pt(u0 + (u1 - u0) * u, b + t * w * (0.86 + 0.14 * u), g * (0.35 + 0.65 * Math.min(r, f)), p); }, 12, 22, { mid }); k.sheet(R.pad, (u, v, p) => pt(0.03 + u * 0.95, b + (v - 0.5) * 2.1, 0.007, p), 18, 22, { mid }); k.sheet(R.knuck, (u, v, p) => pt(0.62 + u * 0.28, b + (v - 0.5) * 0.16, 0.0225, p), 6, 4, { mid }); }
    for (const s of [-1, 1]) { k.sheet(R.armor, (u, v, p) => { const b = u * 1.35, a = v * 6.28318; p.set(s * 0.152 + Math.sin(b) * Math.cos(a) * 0.076, 0.47 + Math.cos(b) * 0.20, Math.sin(b) * Math.sin(a) * 0.092); }, 10, 22, { closed: true, mid: V(s * 0.152, 0.40, 0) }); }
  });
  const hips = group(k => { k.loft(R.seatP, [[-0.105, 0.0, 0.105, 0.09, 0.075, 2.4], [-0.05, 0.0, 0.138, 0.095, 0.095, 2.4], [0.02, 0.0, 0.150, 0.098, 0.108, 2.4], [0.075, -0.004, 0.138, 0.085, 0.1, 2.3], [0.112, -0.008, 0.1, 0.058, 0.07, 2.2], [0.126, -0.01, 0.05, 0.03, 0.035, 2.1]]); });
  hips.scale.set(0.97, 1, 0.88);
  const legs = [-1, 1].map(sd => {
    const L = new Limb(R.pants, [[0.094, 0.090, 0.108], [0.1, 0.094, 0.104], [0.098, 0.09, 0.094], [0.088, 0.082, 0.083], [0.081, 0.076, 0.071], [0.078, 0.073, 0.068], [0.072, 0.068, 0.068], [0.066, 0.063, 0.066], [0.06, 0.058, 0.06]], { ph: sd, dome: true }); G.add(L.mesh);
    const knee = group(k => { k.sheet(R.pad, (u, v, p) => { const a = (v - 0.5) * 2.3, y = (u - 0.5) * 0.19, r = 0.083 + 0.010 * Math.cos(y * 15) - Math.abs(y) * 0.10; p.set(Math.sin(a) * r * 0.9, y, -Math.cos(a) * r); }, 14, 14, { mid: V(0, 0, 0) }); for (let i = 0; i < 3; i++) k.sheet(R.knuck, (u, v, p) => { const a = (v - 0.5) * 1.1, y = -0.045 + i * 0.04 + (u - 0.5) * 0.022, r = 0.0865 + 0.010 * Math.cos(y * 15) - Math.abs(y) * 0.10; p.set(Math.sin(a) * r * 0.9, y - Math.abs(a) * 0.014, -Math.cos(a) * r); }, 2, 10, { mid: V(0, 0, 0) }); });
    /* boot: shaft follows the shin, the foot has its own angle */
    const shaft = group(k => { const P = [[-0.23, 0.052, 0.062], [-0.17, 0.052, 0.062], [-0.08, 0.057, 0.066], [0.03, 0.066, 0.072], [0.1, 0.069, 0.073], [0.135, 0.069, 0.072]]; k.sheet(R.boot, (u, v, p) => { const q = curve(P, u), a = v * 6.28318, c = Math.cos(a), s = Math.sin(a); p.set(Math.sign(s) * Math.pow(Math.abs(s), 0.85) * q[1], q[0], -Math.sign(c) * Math.pow(Math.abs(c), 0.85) * q[2]); }, 20, 26, { closed: true, mid: u => V(0, curve(P, u)[0], 0) });
      k.sheet(R.bootD, (u, v, p) => { const a = v * 6.28318, r = 1.05 + 0.05 * Math.sin(u * 3.14); p.set(Math.sin(a) * 0.069 * r, 0.112 + u * 0.034, -Math.cos(a) * 0.073 * r); }, 4, 26, { closed: true, mid: V(0, 0.13, 0) }); k.sheet(R.bootD, (u, v, p) => { const q = curve(P, 0.12 + u * 0.72), a = (v - 0.5) * 1.5; p.set(Math.sin(a) * (q[1] + 0.006), q[0], -Math.cos(a) * (q[2] + 0.007)); }, 14, 10, { mid: u => V(0, 0, 0) }); k.sheet(R.knuck, (u, v, p) => { const q = curve(P, 0.25 + u * 0.5), a = (v - 0.5) * 0.7; p.set(Math.sin(a) * (q[1] + 0.009), q[0], -Math.cos(a) * (q[2] + 0.010)); }, 8, 6, { mid: V(0, 0, 0) });
      for (const y of [-0.155, -0.075, 0.01]) { const q = curve(P, (y + 0.23) / 0.365); k.sheet(R.bootD, (u, v, p) => { const a = sd * (0.5 + v * 2.2); p.set(Math.sin(a) * (q[1] + 0.006), y + (u - 0.5) * 0.026, -Math.cos(a) * (q[2] + 0.006)); }, 2, 12, { mid: V(0, y, 0) }); k.box(R.buckle, 0.012, 0.022, 0.03, V(sd * (q[1] + 0.008), y, -0.012)); } });
    const foot = group(k => { k.loft(R.boot, [[-0.185, -0.018, 0.036, 0.022, 0.018, 2.6], [-0.15, -0.012, 0.048, 0.032, 0.026, 2.7], [-0.09, -0.004, 0.052, 0.04, 0.034, 2.7], [-0.03, 0.008, 0.048, 0.058, 0.046, 2.6], [0.03, 0.02, 0.05, 0.075, 0.058, 2.6], [0.075, 0.008, 0.046, 0.066, 0.046, 2.6], [0.094, 0.0, 0.034, 0.045, 0.035, 2.5]]); k.loft(R.sole, [[-0.196, -0.040, 0.036, 0.012, 0.012, 4], [-0.14, -0.042, 0.051, 0.013, 0.013, 4], [-0.05, -0.042, 0.047, 0.013, 0.013, 4], [0.03, -0.044, 0.05, 0.015, 0.016, 4], [0.1, -0.04, 0.042, 0.015, 0.018, 4]]); k.loft(R.bootD, [[-0.196, -0.018, 0.03, 0.018, 0.014, 2.6], [-0.17, -0.014, 0.046, 0.03, 0.022, 2.7], [-0.135, -0.010, 0.0515, 0.0365, 0.026, 2.7]]); k.box(R.bootD, 0.108, 0.024, 0.03, V(0, 0.028, -0.055), -0.5); k.box(R.buckle, 0.012, 0.022, 0.03, V(sd * 0.055, 0.02, -0.05)); k.sheet(R.bootD, (u, v, p) => { const a = v * 6.28318, r = 1 + 0.08 * Math.sin(u * 9.4); p.set(Math.sin(a) * 0.053 * r, 0.052 + u * 0.05, 0.03 - Math.cos(a) * 0.063 * r); }, 8, 22, { closed: true, mid: V(0, 0.08, 0.03) }); });
    return { sd, L, knee, shaft, foot, k: V(0, 0, 0), p: V(0, 0, 0) };
  });
  const arms = [-1, 1].map(sd => {
    const L = new Limb(R.sleeve, [[0.058, 0.060, 0.058], [0.081, 0.08, 0.078], [0.078, 0.074, 0.072], [0.068, 0.064, 0.063], [0.063, 0.058, 0.054], [0.06, 0.056, 0.052], [0.055, 0.052, 0.052], [0.047, 0.045, 0.046], [0.039, 0.039, 0.039]], { ph: sd * 2, rings: 24, seg: 16 }); G.add(L.mesh);
    /* a fist around the grip */
    const hand = group(k => { k.loft(R.glove, [[-0.026, 0.004, 0.044, 0.024, 0.018, 2.8], [0.0, 0.006, 0.047, 0.027, 0.02, 2.8], [0.035, 0.004, 0.043, 0.026, 0.022, 2.6], [0.062, 0.0, 0.034, 0.024, 0.024, 2.3]]); for (let i = 0; i < 4; i++) { const x = -0.033 + i * 0.022, l = i === 0 || i === 3 ? 0.9 : 1; k.tube(R.glove, V(x, 0.014, -0.018), V(x, 0.006, -0.040 * l), 0.0125, 0.012, 10); k.ball(R.glove, V(x, 0.006, -0.041 * l), 0.0125, [1, 1, 1]); k.tube(R.glove, V(x, 0.006, -0.041 * l), V(x, -0.022, -0.034), 0.0118, 0.011, 10); k.tube(R.glove, V(x, -0.022, -0.034), V(x, -0.028, -0.012), 0.011, 0.010, 10); k.ball(R.knuck, V(x, 0.021, -0.022), 0.0115, [0.85, 0.7, 1.25]); } k.tube(R.glove, V(-sd * 0.036, 0.0, 0.012), V(-sd * 0.052, -0.012, -0.012), 0.014, 0.012, 10); k.tube(R.glove, V(-sd * 0.052, -0.012, -0.012), V(-sd * 0.046, -0.022, -0.026), 0.012, 0.0105, 10); k.sheet(R.pad, (u, v, p) => { const a = v * 6.28318, r = 0.037 + u * 0.004; p.set(Math.cos(a) * r, Math.sin(a) * r * 0.82, 0.055 + u * 0.04); }, 3, 20, { closed: true, mid: V(0, 0, 0.075) }); k.box(R.knuck, 0.04, 0.006, 0.036, V(0, 0.031, 0.03)); });
    return { sd, L, hand, e: V(0, 0, 0) };
  });
  /* helmet */
  const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  /* five helmets on one head. Only the one he picked is drawn. */
  const head = new THREE.Group(), hats = {}, hat = (id, f) => { const g = new THREE.Group(), k = new Kit(); f(k); k.into(g); head.add(g); hats[id] = g; g.visible = id === 'moto'; }; G.add(head);
  const shell = (grow, port1 = 1) => (u, v, p) => { const b = (u - 0.5) * 3.14159, a = (v - 0.5) * 6.28318, cy = Math.sin(b), cr = Math.cos(b); let x = Math.sin(a) * cr, z = Math.cos(a) * cr, y = cy; x = Math.sign(x) * Math.pow(Math.abs(x), 0.94) * 0.128; y = y > 0 ? y * 0.152 : y * 0.138; z = z > 0 ? z * 0.166 : z * 0.150; if (y < -0.02) { const q = sm(-0.02, -0.138, y); x *= 1 - 0.10 * q; z = z > 0 ? z * (1 - 0.20 * q) : z; } const fr = sm(-0.02, -0.10, z), port = fr * sm(-0.075, -0.05, y) * sm(0.088, 0.058, y) * sm(0.128, 0.098, Math.abs(x)); z += port * 0.045 * port1; const rear = sm(0.07, 0.15, z); z += rear * 0.010 * Math.exp(-Math.pow((y - 0.055) / 0.028, 2)); p.set(x * grow, y * grow, z * grow); };
  /* a spot on the shell: f is how far around from the front, y is how high */
  const on = (S, f, y, p) => S(Math.asin(Math.max(-1, Math.min(1, y / (y > 0 ? 0.152 : 0.138)))) / 3.14159 + 0.5, (1 + f / 6.28318) % 1, p);
  const goggles = k => {
    /* goggles */
    const loop = (rx, ry, z0, wrap) => a => { const c = Math.cos(a), s = Math.sin(a), x = Math.sign(c) * Math.pow(Math.abs(c), 0.62) * rx, y = Math.sign(s) * Math.pow(Math.abs(s), 0.7) * ry * (s < 0 ? 1 - 0.24 * Math.exp(-Math.pow(x / 0.026, 2)) : 1); return V(x, 0.008 + y, z0 + wrap * x * x); };
    { const f = loop(0.097, 0.052, -0.148, 5.2), P = []; for (let i = 0; i <= 40; i++) P.push(f(i / 40 * 6.28318)); k.put(R.frame, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.slice(0, 40), true), 60, 0.011, 8, true)); k.sheet(R.lens, (u, v, p) => { const q = f(v * 6.28318), d = Math.sqrt(u); p.set(q.x * d, 0.008 + (q.y - 0.008) * d, -0.164 + 0.006 * Math.pow(q.x * d / 0.097, 2) + 0.006 * Math.pow((q.y - 0.008) * d / 0.052, 2) + 5.2 * q.x * q.x * u); }, 10, 48, { closed: true, out: V(0, 0, -1) }); const g = k.b.get(R.lens).at(-1), P2 = g.attributes.position, N2 = g.attributes.normal; for (let i = 0; i < P2.count; i++) { const n = V(P2.getX(i) * 11.6, (P2.getY(i) - 0.008) * 4.4, -1).normalize(); N2.setXYZ(i, n.x, n.y, n.z); } }
    k.sheet(R.strap, (u, v, p) => { const a = 0.62 + v * 5.043, y = -0.006 + u * 0.036; p.set(Math.sin(a) * 0.1315, y, -Math.cos(a) * (Math.cos(a) > 0 ? 0.152 : 0.171)); }, 2, 44, { mid: V(0, 0.01, 0) }); for (const s of [-1, 1]) k.box(R.frame, 0.012, 0.042, 0.036, V(s * 0.113, 0.012, -0.085));
  };
  const body = k => {
    k.sheet(R.helmet, shell(1), 36, 56, { closed: true, mid: V(0, 0, 0) });
    /* chin bar, with vents */
    k.bar(R.shell2, [[-0.114, -0.052, 0.0, 0.016, 0.045], [-0.112, -0.066, -0.06, 0.017, 0.042], [-0.09, -0.080, -0.135, 0.020, 0.038], [-0.048, -0.086, -0.192, 0.024, 0.036], [0, -0.088, -0.210, 0.026, 0.037], [0.048, -0.086, -0.192, 0.024, 0.036], [0.09, -0.080, -0.135, 0.020, 0.038], [0.112, -0.066, -0.06, 0.017, 0.042], [0.114, -0.052, 0.0, 0.016, 0.045]], { per: 6, seg: 18, sq: 2.8 });
    k.loft(R.frame, [[-0.241, -0.086, 0.020, 0.010, 0.010, 3], [-0.232, -0.086, 0.040, 0.018, 0.018, 3], [-0.205, -0.086, 0.052, 0.021, 0.021, 3]]); for (const y of [-0.096, -0.086, -0.076]) k.box(R.shell2, 0.06, 0.003, 0.012, V(0, y, -0.238)); for (const s of [-1, 1]) { k.bar(R.frame, [[s * 0.066, -0.080, -0.196, 0.006, 0.010], [s * 0.090, -0.074, -0.158, 0.006, 0.012], [s * 0.106, -0.068, -0.112, 0.005, 0.009]], { sq: 3 }); k.bar(R.peak, [[s * 0.082, -0.106, -0.170, 0.004, 0.006], [s * 0.112, -0.096, -0.088, 0.004, 0.007], [s * 0.121, -0.078, -0.01, 0.004, 0.005]]); }
    goggles(k);
    /* vents, back edge and a light for night */
    for (const s of [-1, 1]) k.bar(R.frame, [[s * 0.03, 0.153, -0.04, 0.008, 0.004], [s * 0.036, 0.155, 0.02, 0.011, 0.005], [s * 0.034, 0.140, 0.075, 0.008, 0.004]]); k.sheet(R.frame, (u, v, p) => { const a = v * 6.28318, q = 0.86 + u * 0.03, c = Math.cos(a); p.set(Math.sin(a) * 0.108 * q, -0.122 - u * 0.016, c * (c > 0 ? 0.128 : 0.142) * q); }, 2, 40, { closed: true, mid: V(0, -0.12, 0) }); k.box(M.glow, 0.07, 0.009, 0.010, V(0, -0.066, 0.152));
  };
  hat('moto', k => { body(k);
    /* peak: long, ribbed and lifted, with screws at the sides */
    k.fender(R.peak, [[-0.315, 0.142], [-0.25, 0.158], [-0.17, 0.166], [-0.09, 0.166], [-0.02, 0.158]], { w: [0.072, 0.098, 0.106, 0.112, 0.112], arch: [0.012, 0.022, 0.034, 0.052, 0.075], lip: 0.006, th: 0.005, tip: 0.16, rib: 0.007, nu: 24, nv: 20 }); for (const x of [-0.05, 0.05]) k.bar(R.frame, [[x * 1.0, 0.1665, -0.24, 0.007, 0.004], [x * 1.1, 0.170, -0.16, 0.009, 0.004], [x * 1.2, 0.163, -0.08, 0.007, 0.004]]); for (const s of [-1, 1]) { k.disc(R.frame, s * 0.121, 0.075, -0.03, 0.015, 0.018, 18); k.disc(M.metal, s * 0.131, 0.075, -0.03, 0.007, 0.004, 12); }
  });
  hat('spikes', k => { body(k); const q = V(0, 0, 0), up = V(0, 0, 0); for (let i = 0; i < 7; i++) { const a = -0.75 + i * 0.42, h = 0.075 - Math.abs(i - 2.5) * 0.007, g = new THREE.ConeGeometry(0.024, h, 5); up.set(0, Math.cos(a), Math.sin(a)); q.set(0, Math.cos(a) * 0.150, Math.sin(a) * 0.162); g.translate(0, h * 0.42, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up)); g.translate(q.x, q.y, q.z); k.put(R.peak, g); } });
  /* a smooth helmet with a wide visor */
  hat('street', k => {
    const S = shell(1, 0); k.sheet(R.helmet, S, 36, 56, { closed: true, mid: V(0, 0, 0) }); k.sheet(R.lens, (u, v, p) => on(shell(1.035, 0), (u - 0.5) * 2.7, -0.05 + v * 0.128, p), 30, 12, { mid: V(0, 0, 0) });
    for (const y of [-0.055, 0.083]) { const P = []; for (let i = 0; i <= 24; i++) { const q = V(0, 0, 0); on(shell(1.03, 0), (i / 24 - 0.5) * 2.75, y, q); P.push(q); } k.pipe(R.frame, P, 0.006, 40); } for (const s of [-1, 1]) { k.disc(R.peak, s * 0.124, 0.02, -0.035, 0.024, 0.016, 20); k.disc(M.metal, s * 0.133, 0.02, -0.035, 0.009, 0.004, 12); }
    k.bar(R.shell2, [[-0.108, -0.080, 0.0, 0.016, 0.040], [-0.106, -0.090, -0.07, 0.020, 0.040], [-0.078, -0.098, -0.135, 0.024, 0.038], [-0.04, -0.102, -0.168, 0.027, 0.036], [0, -0.103, -0.178, 0.028, 0.036], [0.04, -0.102, -0.168, 0.027, 0.036], [0.078, -0.098, -0.135, 0.024, 0.038], [0.106, -0.090, -0.07, 0.020, 0.040], [0.108, -0.080, 0.0, 0.016, 0.040]], { per: 6, seg: 18, sq: 2.8 }); for (const s of [-1, 1]) k.bar(R.frame, [[s * 0.03, -0.098, -0.198, 0.012, 0.007], [s * 0.05, -0.096, -0.188, 0.010, 0.006]]); k.fender(R.peak, [[0.09, 0.132], [0.14, 0.118], [0.19, 0.098]], { w: [0.05, 0.07, 0.06], arch: [0.012, 0.018, 0.016], lip: 0.004, th: 0.006, nu: 10, nv: 14 }); k.box(M.glow, 0.07, 0.009, 0.010, V(0, -0.066, 0.152));
  });
  /* an open helmet with goggles and a face cover */
  hat('open', k => {
    const S = shell(1.02, 0); k.sheet(R.helmet, (u, v, p) => { const b = -0.12 + u * 1.69; S(b / 3.14159 + 0.5, v, p); }, 20, 56, { closed: true, mid: V(0, 0, 0) }); k.sheet(R.frame, (u, v, p) => { S((-0.12 - u * 0.1) / 3.14159 + 0.5, v, p); p.x *= 1.02; p.z *= 1.02; }, 2, 48, { closed: true, mid: V(0, 0, 0) });
    k.sheet(R.mask, (u, v, p) => { const b = (u - 0.5) * 3.14159, a = v * 6.28318, w = Math.sin(a * 6) * 0.0016; p.set(Math.sin(a) * Math.cos(b) * (0.104 + w), -0.035 + Math.sin(b) * 0.115, -Math.cos(a) * Math.cos(b) * (0.128 + w) - 0.004); }, 20, 40, { closed: true, mid: V(0, -0.035, 0) }); goggles(k); k.fender(R.peak, [[-0.235, 0.070], [-0.19, 0.088], [-0.145, 0.098]], { w: [0.062, 0.088, 0.1], arch: [0.010, 0.02, 0.034], lip: 0.004, th: 0.005, nu: 12, nv: 18 });
    for (const s of [-1, 1]) { k.disc(R.peak, s * 0.128, -0.022, 0.015, 0.042, 0.026, 26); k.disc(R.frame, s * 0.143, -0.022, 0.015, 0.024, 0.006, 20); } for (const x of [-0.05, 0, 0.05]) k.bar(R.frame, [[x, 0.147 - Math.abs(x) * 0.25, -0.06, 0.008, 0.004], [x * 1.1, 0.156 - Math.abs(x) * 0.25, 0.0, 0.010, 0.005], [x, 0.146 - Math.abs(x) * 0.25, 0.06, 0.008, 0.004]]);
  });
  /* a round helmet with a big gold-style visor */
  hat('space', k => {
    const S = r => (u, v, p) => { const b = (u - 0.5) * 3.14159, a = (v - 0.5) * 6.28318; p.set(Math.sin(a) * Math.cos(b) * r, Math.sin(b) * r * 0.98 + 0.008, Math.cos(a) * Math.cos(b) * r); }, at = (r, f, y, p) => S(r)(Math.asin(y / r) / 3.14159 + 0.5, (1 + f / 6.28318) % 1, p); k.sheet(R.helmet, S(0.172), 32, 52, { closed: true, mid: V(0, 0.008, 0) }); k.sheet(R.lens, (u, v, p) => { const t = (u - 0.5) * 2, e = Math.pow(1 - Math.pow(Math.abs(t), 4), 0.25); at(0.178, t * 1.12, 0.012 + (v - 0.5) * 0.2 * Math.max(0.05, e), p); }, 30, 16, { mid: V(0, 0.008, 0) });
    { const P = []; for (let i = 0; i < 44; i++) { const a = i / 44 * 6.28318, c = Math.cos(a), s = Math.sin(a), q = V(0, 0, 0); at(0.176, Math.sign(c) * Math.pow(Math.abs(c), 0.55) * 1.14, 0.012 + Math.sign(s) * Math.pow(Math.abs(s), 0.6) * 0.103, q); P.push(q); } k.put(R.peak, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, true), 88, 0.0085, 8, true)); }
    for (const s of [-1, 1]) { k.disc(R.peak, s * 0.170, 0.0, 0.03, 0.046, 0.030, 28); k.disc(R.frame, s * 0.187, 0.0, 0.03, 0.028, 0.008, 22); } k.tube(M.metal, V(0.172, 0.03, 0.045), V(0.178, 0.19, 0.075), 0.004, 0.003, 8); k.ball(M.glow, V(0.178, 0.196, 0.076), 0.012); k.sheet(R.frame, (u, v, p) => { const a = v * 6.28318, r = 0.118 + 0.012 * Math.sin(u * 3.14); p.set(Math.sin(a) * r, -0.150 - u * 0.034, Math.cos(a) * r); }, 5, 36, { closed: true, mid: V(0, -0.165, 0) }); k.box(M.glow, 0.07, 0.009, 0.010, V(0, -0.066, 0.162));
  });

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.060, 1, 18, 1), R.pad); G.add(neck);

  const hip = V(0, 0, 0), sh = V(0, 0, 0), t1 = V(0, 0, 0), t2 = V(0, 0, 0), t3 = V(0, 0, 0), pk = V(0, 0, 0), pe = V(0, 0, 0), d = V(0, 0, 0), wr = V(0, 0, 0);
  /* c: the ride he is on. p: what he is doing. */
  function pose(p, c) {
    const w = Math.min(1, p.wheelie / 0.6), tk = p.tuck, wp = Math.sin(Math.min(1, p.whip) * Math.PI), sit = c.stance === 0 ? 0.45 : 1, g = p.gain || 0, su = p.sup || 0;
    hip.set(p.shift * 0.13, c.hip[0] - tk * 0.12 * sit + p.bob + wp * 0.12 + (p.air || 0) * (c.stance === 0 ? 0.1 : 0), c.hip[1] + w * 0.15 + tk * 0.04); sh.set(p.shift * 0.22, c.sh[0] - tk * 0.15 + p.bob * 0.6 - p.fast * 0.09 + w * 0.02 + wp * 0.08, c.sh[1] + w * 0.2 - p.fast * 0.07);
    if (g > 0) { hip.lerp(t3.set(0, c.hip[0] + 0.34, 0.62), g); sh.lerp(t3.set(0, c.sh[0] + 0.02, 0.12), g); } if (su > 0) { hip.lerp(t3.set(0, c.sh[0] + 0.08, 0.64), su); sh.lerp(t3.set(0, c.sh[0] + 0.12, 0.08), su); }
    hips.position.copy(hip); setLimb(torso, hip, sh); hips.quaternion.copy(torso.quaternion); d.subVectors(sh, hip).normalize(); head.position.set(sh.x * 1.02 + d.x * 0.1, sh.y + 0.215 + (d.y - 1) * 0.06, sh.z - 0.045 + d.z * 0.09); head.rotation.set(-w * 0.45 + p.fast * 0.05 - su * 0.5, -p.steer * 0.35, -p.shift * 0.1);
    setLimb(neck, t1.copy(sh).addScaledVector(d, 0.02), t2.copy(head.position).setY(head.position.y - 0.05));
    for (const l of legs) {
      if (c.pedal) { const an = p.crank + (l.sd > 0 ? 0 : Math.PI); t2.set(l.sd * 0.15, 0.38 - Math.cos(an) * 0.165 + 0.055, 0.08 + Math.sin(an) * 0.165); } else t2.set(l.sd * c.foot[0], c.foot[1], c.foot[2] + (l.sd > 0 ? c.foot[4] : 0));
      if (wp > 0) t2.lerp(t3.set(l.sd * 0.2, 0.76, -0.02), wp); if (g > 0) t2.lerp(t3.set(l.sd * 0.17, c.hip[0] + 0.42, 1.42), g); if (su > 0) t2.lerp(t3.set(l.sd * 0.11, c.sh[0] + 0.14 + l.sd * 0.05, 1.48), su);
      l.foot.position.copy(t2); l.foot.position.z -= 0.01; l.foot.position.y += 0.012; l.foot.rotation.set(g * 1.1 + su * 1.5, -l.sd * 0.14, 0); t2.y += 0.055; t2.z += 0.022; t1.set(hip.x + l.sd * 0.088, hip.y - 0.015, hip.z); pk.set(l.sd * (0.26 + tk * 0.3), 0.35, -1); joint(t1, t2, 0.44, 0.43, pk, l.k);
      d.subVectors(l.k, t2).normalize(); t3.copy(t2).addScaledVector(d, 0.27); wr.subVectors(t1, l.k).normalize(); t1.addScaledVector(wr, 0.055); l.L.set(t1, l.k, t3, pk); t1.addScaledVector(wr, -0.055); l.shaft.position.copy(t2).addScaledVector(d, 0.185); l.shaft.quaternion.setFromUnitVectors(UPV, d); l.p.subVectors(t1, l.k).normalize().add(d.negate()).normalize(); l.knee.position.copy(l.L.mid); l.knee.quaternion.setFromUnitVectors(UPV, l.p.set((t1.x - t2.x) * 0.5, (t1.y - t2.y), (t1.z - t2.z)).normalize());
    }
    for (const a of arms) {
      t1.set(sh.x + a.sd * 0.158, sh.y - 0.005, sh.z); t2.set(a.sd * c.hand[0], c.hand[1] + 0.012, c.hand[2]); t2.z += a.sd * p.steer * 0.1; if (p.hands > 0) t2.lerp(t3.set(a.sd * 0.76, sh.y + 0.3, sh.z + 0.06), p.hands); pe.set(a.sd * 0.95, -0.30 + tk * 0.15, 0.5); wr.subVectors(t1, t2).normalize(); wr.multiplyScalar(0.075).add(t2); wr.y += 0.008;
      joint(t1, wr, 0.30, 0.255, pe, a.e); d.subVectors(t1, sh).normalize(); t1.addScaledVector(d, -0.05); a.L.set(t1, a.e, wr, pe); a.hand.position.copy(t2); d.subVectors(a.e, t2).normalize(); a.hand.rotation.set(0, 0, 0); a.hand.lookAt(0, 0, 0); a.hand.quaternion.setFromUnitVectors(ZV, t3.set(d.x * 0.55, Math.min(0.55, d.y * 0.7), Math.max(0.35, d.z)).normalize());
    }
  }
  const UPV = V(0, 1, 0), ZV = V(0, 0, 1);
  /* put on what he picked */
  function wear(L) {
    if (!kit.paint(L)) return; const C = k => HEX[L[k]], black = L.boots === 'Black'; for (const k in hats) hats[k].visible = k === L.helmet; for (const k in tops) tops[k].visible = k === L.top; R.shell2.color.set(C('h1')); R.peak.color.set(C('h3')); R.strap.color.set(C('h3')); R.mask.color.set(C('h2')); R.lens.color.set(dark(C('lens'), 0.35)); R.knuck.color.set(C('s3')); R.armor.color.set(C('s2')); R.hood.color.set(dark(C('s1'), 0.18));
    R.glove.color.set(L.gloves === 'Black' ? '#1b1c26' : dark(C('gloves'), 0.12)); R.boot.color.set(L.boots === 'White' ? '#f3efe6' : C('boots')); R.bootD.color.set(black ? '#3a3c4a' : '#1d1e28'); R.seatP.color.set(dark(C('p1'), 0.12)); const f = WIDE[L.fit]; torso.scale.x = torso.scale.z = 1 + (f - 1) * 0.55; for (const a of arms) a.L.k = f; for (const l of legs) l.L.k = WIDE[L.legs];
  }
  wear(LOOK0); return { G, R, pose, wear };
}
