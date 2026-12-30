/* Building blocks for bikes and landmarks. Pieces are collected by material, then joined, so a whole model is only a few draws. */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), d = new THREE.Vector3();
export function setLimb(m, a, b) { d.subVectors(b, a); const L = d.length() || 0.001; m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.divideScalar(L)); m.scale.y = L; }
const n1 = new THREE.Vector3(), n2 = new THREE.Vector3();
export function joint(a, b, l1, l2, pole, out) { n1.subVectors(b, a); let L = Math.min(n1.length(), (l1 + l2) * 0.999); n1.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); n2.copy(pole).addScaledVector(n1, -pole.dot(n1)).normalize(); return out.copy(a).addScaledVector(n1, x).addScaledVector(n2, h); }

/* a smooth line through rows of numbers. u: 0 to 1 */
export function curve(P, u) { const n = P.length - 1, x = Math.max(0, Math.min(0.99999, u)) * n, i = x | 0, t = x - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(n, i + 2)], o = new Array(b.length); for (let k = 0; k < b.length; k++) { const m0 = (c[k] - a[k]) / 2, m1 = (e[k] - b[k]) / 2, t2 = t * t, t3 = t2 * t; o[k] = (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1; } return o; }

/* ---- shape helpers. Everything is collected by material, then joined, so a whole bike is only a few draws ---- */
export class Kit {
  constructor() { this.b = new Map(); }
  put(mat, g) { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!this.b.has(mat)) this.b.set(mat, []); this.b.get(mat).push(g); return this; }
  tube(mat, a, b, r, r2 = r, seg = 14) { const v = b.clone().sub(a), L = v.length(), g = new THREE.CylinderGeometry(r2, r, L, seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, v.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return this.put(mat, g); }
  pipe(mat, pts, r, seg = 26) { return this.put(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.round(seg * 0.75), r, r < 0.006 ? 5 : 9)); }
  ball(mat, p, r, s) { const g = new THREE.SphereGeometry(r, 16, 12); if (s) g.scale(...s); g.translate(p.x, p.y, p.z); return this.put(mat, g); }
  box(mat, w, h, l, p, rx = 0) { const g = new THREE.BoxGeometry(w, h, l); if (rx) g.rotateX(rx); g.translate(p.x, p.y, p.z); return this.put(mat, g); }
  disc(mat, x, y, z, r, w, seg = 26) { const g = new THREE.CylinderGeometry(r, r, w, seg); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return this.put(mat, g); }
  /* a flat side view [z, y] made thick, with soft edges. sharp: straight corners instead of curves */
  plate(mat, pts, w, x = 0, bev = 0.018, sharp) {
    const s = new THREE.Shape(); if (sharp) pts.forEach((q, i) => i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1])); else { const c = new THREE.SplineCurve([...pts, pts[0]].map(q => new THREE.Vector2(q[0], q[1]))).getPoints(pts.length * 5); c.forEach((q, i) => i ? s.lineTo(q.x, q.y) : s.moveTo(q.x, q.y)); }
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, w - bev * 2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 2, curveSegments: 6 });
    g.applyMatrix4(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0))); g.translate(x + w / 2 - bev, 0, 0); return this.put(mat, sharp ? g : toCreasedNormals(g, 0.75));
  }
  coil(mat, a, b, r, turns, t = 0.011) { const pts = [], ax = b.clone().sub(a), L = ax.length(), q = new THREE.Quaternion().setFromUnitVectors(UP, ax.normalize()); for (let i = 0; i <= turns * 12; i++) { const u = i / (turns * 12); pts.push(V(Math.cos(u * turns * 6.283) * r, u * L, Math.sin(u * turns * 6.283) * r).applyQuaternion(q).add(a)); } return this.put(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 10, t, 6)); }
  /* ---- molded shapes: smooth surfaces for bodywork, seats and tires ---- */
  /* a sheet from a rule f(u, v) that gives a point. Closed: the last column meets the first. out: a direction, or a middle point, that the outside faces away from */
  sheet(mat, f, nu, nv, o = {}) {
    const P = new Float32Array((nu + 1) * (nv + 1) * 3), T = new Float32Array((nu + 1) * (nv + 1) * 2), ix = [], p = V(0, 0, 0); let q = 0;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { f(i / nu, j / nv, p); P[q * 3] = p.x; P[q * 3 + 1] = p.y; P[q * 3 + 2] = p.z; if (o.turnUV) { T[q * 2] = j / nv; T[q * 2 + 1] = i / nu; } else { T[q * 2] = o.flipU ? 1 - i / nu : i / nu; T[q * 2 + 1] = j / nv; } q++; if (i && j) { const a = (i - 1) * (nv + 1) + j - 1, b = a + nv + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal, join = (a, b) => { n1.fromBufferAttribute(N, a).add(n2.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, n1.x, n1.y, n1.z); N.setXYZ(b, n1.x, n1.y, n1.z); };
    if (o.closed) for (let i = 0; i <= nu; i++) join(i * (nv + 1), i * (nv + 1) + nv); if (o.closedU) for (let j = 0; j <= nv; j++) join(j, nu * (nv + 1) + j);
    let s = 0; const c = o.mid; for (let i = 0; i < q; i += 3) { n1.fromBufferAttribute(N, i); if (c) { n2.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(typeof c === 'function' ? c((i / (nv + 1) | 0) / nu) : c); s += n1.dot(n2); } else s += n1.dot(o.out || UP); }
    if (s < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.setIndex(ix); for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; } return this.put(mat, g);
  }
  /* a rounded body along z. sections: [z, y, half width, up, down, squareness] */
  loft(mat, S, o = {}) {
    const per = o.per || 5, n = (S.length - 1) * per, seg = o.seg || 20, R = u => curve(S, u), r0 = [], pow = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), e); for (let i = 0; i <= n; i++) r0.push(R(i / n)); const cap = o.open ? 0 : 3, N = n + cap * 2, k = [0, 0.72, 0.94];
    return this.sheet(mat, (u, v, p) => { const i = Math.round(u * N), j = Math.max(0, Math.min(n, i - cap)), q = r0[j], m = i < cap ? k[i] : i > n + cap ? k[N - i] : 1, e = 2 / q[5], a = v * 6.28318 - 1.5708, c = Math.cos(a), s = Math.sin(a), dz = i < cap ? -(1 - m) * 0.0 : 0; p.set(q[2] * m * pow(c, e) + (o.x || 0), q[1] + (s > 0 ? q[3] : q[4]) * m * pow(s, e), q[0] + dz); }, N, seg, { closed: true, mid: u => { const q = r0[Math.max(0, Math.min(n, Math.round(u * N) - cap))]; return V(o.x || 0, q[1], q[0]); } });
  }
  /* a rounded bar that follows a path. pts: [x, y, z, width, height] */
  bar(mat, pts, o = {}) {
    const n = (pts.length - 1) * (o.per || 5), sq = 2 / (o.sq || 2.6), seg = o.seg || 10, Q = [], t = V(0, 0, 0), b = V(0, 0, 0), up = V(0, 0, 0), pow = c => Math.sign(c) * Math.pow(Math.abs(c), sq); for (let i = 0; i <= n; i++) Q.push(curve(pts, i / n)); const F = Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], c = Q[Math.min(n, i + 1)]; t.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(); b.crossVectors(t, o.up || UP).normalize(); up.crossVectors(b, t).normalize(); return [b.clone(), up.clone()]; }), N = n + 4;
    return this.sheet(mat, (u, v, p) => { const i = Math.round(u * N), j = Math.max(0, Math.min(n, i - 2)), q = Q[j], m = i === 0 || i === N ? 0 : i === 1 || i === N - 1 ? 0.9 : 1, a = v * 6.28318, c = pow(Math.cos(a)) * q[3] * m, s = pow(Math.sin(a)) * q[4] * m; p.set(q[0], q[1], q[2]).addScaledVector(F[j][0], c).addScaledVector(F[j][1], s); }, N, seg, { closed: true, mid: u => { const q = Q[Math.max(0, Math.min(n, Math.round(u * N) - 2))]; return V(q[0], q[1], q[2]); } });
  }
  /* a sheet with thickness and closed edges. f: outside, g: inside. decal: a printed layer just above the outside */
  solid(mat, f, g, nu, nv, out, decal, flipU, back) {
    this.sheet(mat, f, nu, nv, { out }); this.sheet(back || mat, g, nu, nv, { out: out.clone().negate() }); const E = []; for (let i = 0; i <= nu; i++) E.push([i / nu, 0]); for (let j = 1; j <= nv; j++) E.push([1, j / nv]); for (let i = nu - 1; i >= 0; i--) E.push([i / nu, 1]); for (let j = nv - 1; j >= 0; j--) E.push([0, j / nv]); const m = V(0, 0, 0), t = V(0, 0, 0); f(0.5, 0.5, m);
    this.sheet(back || mat, (u, v, p) => { const e = E[Math.round(u * (E.length - 1))]; f(e[0], e[1], p); g(e[0], e[1], t); p.lerp(t, v); }, E.length - 1, 1, { mid: m });
    if (decal) this.sheet(decal, (u, v, p) => { f(u, v, p); p.addScaledVector(out, 0.0022); }, nu, nv, { out, flipU }); return this;
  }
  /* a body panel on one side (sd: -1 left, 1 right). top and bot: edges as [z, y] from front to back. x: how far out along the way. bulge: how much it swells */
  panel(mat, sd, o) {
    const x = [].concat(o.x), bu = [].concat(o.bulge || 0), th = o.th || 0.009, one = (L, u) => L.length < 2 ? L[0] : curve(L.map(q => [q]), u)[0], F = d => (u, v, p) => { const a = curve(o.bot, u), b = curve(o.top, u), e = Math.max(0, Math.abs(u - 0.5) * 2 - 0.86) / 0.14, w = Math.max(0, Math.abs(v - 0.5) * 2 - 0.78) / 0.22; let X = one(x, u) + one(bu, u) * (1 - Math.pow(Math.abs(2 * v - 1), 2.2)) - (e * e + w * w) * (o.roll === undefined ? 0.008 : o.roll); if (o.crease) for (const [cv, dp, wd] of o.crease) X += dp * Math.max(0, 1 - Math.abs(v - cv - (o.slant || 0) * (u - 0.5)) / wd); p.set(sd * (X - d), a[1] + (b[1] - a[1]) * v, a[0] + (b[0] - a[0]) * v); };
    return this.solid(mat, F(0), F(th), o.nu || 26, o.nv || 12, V(sd, 0, 0), o.decal, sd > 0, o.back);
  }
  /* a fender or a peak: an arched strip along a path [z, y], front to back. w: half width, arch: how much the sides drop */
  fender(mat, path, o) {
    const W = [].concat(o.w), A = [].concat(o.arch || 0.02), one = (L, u) => L.length < 2 ? L[0] : curve(L.map(q => [q]), u)[0], th = o.th || 0.006, F = d => (u, v, p) => { const q = curve(path, u), a = curve(path, Math.max(0, u - 0.01)), b = curve(path, Math.min(1, u + 0.01)), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nz = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, t = v * 2 - 1, tip = o.tip === undefined ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, Math.abs(u - 0.5) * 2 - (1 - o.tip)) / o.tip, 2.4))), w = one(W, u) * Math.max(0.12, tip), h = -one(A, u) * tip * (Math.pow(Math.abs(t), 2.2)) - (o.lip || 0) * tip * Math.pow(Math.max(0, Math.abs(t) - 0.8) / 0.2, 2) + (o.rib || 0) * tip * Math.max(0, 1 - Math.abs(t) / 0.22) - d; p.set(t * w + (o.x || 0), q[1] + ny * h, q[0] + nz * h); };
    return this.solid(mat, F(0), F(th), o.nu || 30, o.nv || 14, V(0, 1, 0), o.decal, false, o.back);
  }
  /* a turned part around the x axis. pts: [radius, x] */
  turn(mat, x, y, z, pts, seg = 32) { const g = new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), seg); g.rotateZ(-Math.PI / 2); g.translate(x, y, z); return this.put(mat, toCreasedNormals(g, 0.6)); }
  bolt(mat, x, y, z, r = 0.008, h = 0.008) { const g = new THREE.CylinderGeometry(r, r * 1.06, h, 6); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return this.put(mat, g); }
  /* a brake disc with holes, on the x axis */
  rotor(mat, x, y, z, r, w = 0.004) { const s = new THREE.Shape(); for (let i = 0; i <= 72; i++) { const a = i / 72 * 6.28318, q = r * (1 + 0.022 * Math.sin(a * 12)); i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(q, 0); } const hole = (cx, cy, q, n = 8) => { const h = new THREE.Path(); for (let i = 0; i <= n; i++) { const a = -i / n * 6.28318; i ? h.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q) : h.moveTo(cx + q, cy); } s.holes.push(h); }; hole(0, 0, r * 0.66, 40); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28318, q = r * (i % 2 ? 0.78 : 0.88); hole(Math.cos(a) * q, Math.sin(a) * q, r * 0.036, 6); } const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); g.translate(x, y, z); this.put(mat, g); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28318; this.tube(mat, V(x, y + Math.cos(a) * r * 0.2, z + Math.sin(a) * r * 0.2), V(x, y + Math.cos(a + 0.5) * r * 0.7, z + Math.sin(a + 0.5) * r * 0.7), 0.004, 0.004, 6); } return this; }
  /* a toothed wheel for the chain */
  cog(mat, x, y, z, r, teeth, w = 0.006, holes = 5) { const s = new THREE.Shape(), n = teeth * 4; for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, q = r * (i % 4 < 2 ? 1.05 : 0.96); i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(q, 0); } for (let i = 0; i < holes; i++) { const a = i / holes * 6.28318, h = new THREE.Path(), R = r * 0.17; for (let j = 0; j <= 12; j++) { const b = -j / 12 * 6.28318; const px = Math.cos(a) * r * 0.62 + Math.cos(b) * R, py = Math.sin(a) * r * 0.62 + Math.sin(b) * R; j ? h.lineTo(px, py) : h.moveTo(px, py); } s.holes.push(h); } const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); g.translate(x, y, z); return this.put(mat, g); }
  /* a chain around two toothed wheels: [z, y, r] */
  chain(mat, x, A, B) { const dz = B[0] - A[0], dy = B[1] - A[1], D = Math.hypot(dz, dy), th = Math.atan2(dy, dz), al = Math.acos((A[2] - B[2]) / D), P = [], add = (z, y) => P.push([z, y]), arc = (C, a, b) => { const n = Math.max(3, Math.round(Math.abs(b - a) * C[2] / 0.012)); for (let i = 0; i <= n; i++) { const q = a + (b - a) * i / n; add(C[0] + Math.cos(q) * C[2], C[1] + Math.sin(q) * C[2]); } }; arc(B, th - al, th + al); arc(A, th + al, th + 6.28318 - al); P.push(P[0]); let left = 0, i = 0; for (let k = 1; k < P.length; k++) { const a = P[k - 1], b = P[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = left; while (t < L) { const u = t / L, g = new THREE.BoxGeometry(i % 2 ? 0.010 : 0.006, 0.0095, 0.0135); g.rotateX(-Math.atan2(b[1] - a[1], b[0] - a[0])); g.translate(x, a[1] + (b[1] - a[1]) * u, a[0] + (b[0] - a[0]) * u); this.put(mat, g); t += 0.0125; i++; } left = t - L; } return this; }
  into(G) { for (const [m, L] of this.b) { const q = new THREE.Mesh(mergeGeometries(L), m); q.castShadow = true; G.add(q); } return G; }
}

