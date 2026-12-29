/* Four original rides and one rider. Shapes are drawn in code, then posed every frame. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTex } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), d = new THREE.Vector3();
function setLimb(m, a, b) { d.subVectors(b, a); const L = d.length() || 0.001; m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.divideScalar(L)); m.scale.y = L; }
const n1 = new THREE.Vector3(), n2 = new THREE.Vector3();
function joint(a, b, l1, l2, pole, out) { n1.subVectors(b, a); let L = Math.min(n1.length(), (l1 + l2) * 0.999); n1.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); n2.copy(pole).addScaledVector(n1, -pole.dot(n1)).normalize(); return out.copy(a).addScaledVector(n1, x).addScaledVector(n2, h); }

/* ---- shape helpers. Everything is collected by material, then joined, so a whole bike is only a few draws ---- */
class Kit {
  constructor() { this.b = new Map(); }
  put(mat, g) { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!this.b.has(mat)) this.b.set(mat, []); this.b.get(mat).push(g); return this; }
  tube(mat, a, b, r, r2 = r, seg = 14) { const v = b.clone().sub(a), L = v.length(), g = new THREE.CylinderGeometry(r2, r, L, seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, v.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return this.put(mat, g); }
  pipe(mat, pts, r, seg = 26) { return this.put(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 10)); }
  ball(mat, p, r, s) { const g = new THREE.SphereGeometry(r, 16, 12); if (s) g.scale(...s); g.translate(p.x, p.y, p.z); return this.put(mat, g); }
  box(mat, w, h, l, p, rx = 0) { const g = new THREE.BoxGeometry(w, h, l); if (rx) g.rotateX(rx); g.translate(p.x, p.y, p.z); return this.put(mat, g); }
  disc(mat, x, y, z, r, w, seg = 26) { const g = new THREE.CylinderGeometry(r, r, w, seg); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return this.put(mat, g); }
  /* a flat side view [z, y] made thick, with soft edges. sharp: straight corners instead of curves */
  plate(mat, pts, w, x = 0, bev = 0.018, sharp) {
    const s = new THREE.Shape(); if (sharp) pts.forEach((q, i) => i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1])); else { const c = new THREE.SplineCurve([...pts, pts[0]].map(q => new THREE.Vector2(q[0], q[1]))).getPoints(pts.length * 5); c.forEach((q, i) => i ? s.lineTo(q.x, q.y) : s.moveTo(q.x, q.y)); }
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, w - bev * 2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 2, curveSegments: 6 });
    g.applyMatrix4(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0))); g.translate(x + w / 2 - bev, 0, 0); return this.put(mat, g);
  }
  coil(mat, a, b, r, turns, t = 0.011) { const pts = [], ax = b.clone().sub(a), L = ax.length(), q = new THREE.Quaternion().setFromUnitVectors(UP, ax.normalize()); for (let i = 0; i <= turns * 12; i++) { const u = i / (turns * 12); pts.push(V(Math.cos(u * turns * 6.283) * r, u * L, Math.sin(u * turns * 6.283) * r).applyQuaternion(q).add(a)); } return this.put(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 12, t, 6)); }
  into(G) { for (const [m, L] of this.b) { const q = new THREE.Mesh(mergeGeometries(L), m); q.castShadow = true; G.add(q); } return G; }
}

export function buildRides() {
  const S = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.4, metalness: 0.1 }, o));
  const M = {
    paint: new THREE.MeshPhysicalMaterial({ color: '#c8f032', roughness: 0.28, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 }), dark: S(0x1c1b27, { roughness: 0.55, metalness: 0.35 }), soft: S(0x17161f, { roughness: 0.9 }), tire: S(0x1a191f, { roughness: 0.95, metalness: 0 }), metal: S(0xc9ced8, { roughness: 0.22, metalness: 0.95 }), gold: S(0xd9a441, { roughness: 0.25, metalness: 0.9 }), coral: S(0xff5a3c, { roughness: 0.4 }),
    glow: new THREE.MeshBasicMaterial({ color: '#4df0ff', toneMapped: false }), head: new THREE.MeshBasicMaterial({ color: 0xfffbe8, toneMapped: false }), tail: new THREE.MeshBasicMaterial({ color: 0xc92a22, toneMapped: false }), bat: new THREE.MeshBasicMaterial({ color: '#4df0ff', toneMapped: false })
  };
  const wheel = (r, t, spokes, knob, rimMat) => {
    const G = new THREE.Group(), k = new Kit(), tor = (m, R, q, a, b) => { const g = new THREE.TorusGeometry(R, q, a, b); g.rotateY(Math.PI / 2); return k.put(m, g); };
    tor(M.tire, r - t, t, 14, 44);
    if (knob) { const N = Math.round(r * 74); for (let i = 0; i < N; i++) for (const x of i % 2 ? [-t * 0.5, t * 0.5] : [0]) { const g = new THREE.BoxGeometry(t * 0.55, t * 0.34, r * 0.055), a = i / N * 6.283; g.translate(x, r - t * (x ? 0.12 : 0.02), 0); g.rotateX(a); k.put(M.tire, g); } }
    const R = r - t * 1.75; tor(rimMat, R, t * 0.27, 8, 40); if (spokes === 'mag') { for (let i = 0; i < 5; i++) { const g = new THREE.BoxGeometry(0.03, R * 0.98, 0.045); g.translate(0, R / 2, 0); g.rotateX(i / 5 * 6.283); k.put(rimMat, g); } } else for (let i = 0; i < spokes; i++) { const a = i / spokes * 6.283, sd = i % 2 ? 0.032 : -0.032; k.tube(M.metal, V(sd, 0, 0), V(0, Math.cos(a) * R, Math.sin(a) * R), 0.0045, 0.0045, 5); }
    k.disc(M.dark, 0, 0, 0, Math.min(0.05, r * 0.24), 0.1); k.disc(M.metal, 0.055, 0, 0, r * 0.36, 0.006); k.into(G); return G;
  };
  /* a ride = rear part + front part (turns with the bars) + wheels + where the rider's hands, feet and hips go */
  const make = (id, o, back, frontFn) => {
    const G = new THREE.Group(), HEAD = V(...o.head), rear = new THREE.Group(), rearIn = new THREE.Group(), front = new THREE.Group(), frontIn = new THREE.Group(); rear.position.copy(HEAD); rearIn.position.copy(HEAD).negate(); front.position.copy(HEAD); frontIn.position.copy(HEAD).negate(); rear.add(rearIn); front.add(frontIn); G.add(rear, front);
    const kb = new Kit(), kf = new Kit(); back(kb); frontFn(kf); kb.into(rearIn); kf.into(frontIn); const wr = o.wheel(true), wf = o.wheel(false); wr.position.set(0, o.r, o.zr); wf.position.set(0, o.r, o.zf); rearIn.add(wr); frontIn.add(wf);
    const bars = o.bars.map(q => { const m = new THREE.Mesh(new THREE.BoxGeometry(q[3], 0.028, 1), M.bat); m.userData.a = V(q[0], q[1], q[2]); m.userData.b = V(q[0], q[4], q[5]); rearIn.add(m); return m; });
    G.visible = false; return Object.assign({ id, G, rear, front, rearIn, wr, wf, batBars: bars }, o);
  };
  const forkAt = (hy, hz, ay, az, y) => hz + (az - hz) * (hy - y) / (hy - ay);

  /* Fang: electric dirt bike */
  const fang = make('fang', { head: [0, 1.0, -0.45], r: 0.36, zr: 0.68, zf: -0.7, axle: [0.36, 0.68], com: 1.0, foot: [0.2, 0.46, 0.13, 0.13, 0], hip: [1.2, 0.42], sh: [1.55, -0.02], hand: [0.35, 1.2, -0.34], stance: 1,
    wheel: rear => wheel(0.36, rear ? 0.062 : 0.052, 24, true, M.paint), bars: [[-0.108, 0.55, 0.1, 0.012, 0.76, -0.3], [0.108, 0.55, 0.1, 0.012, 0.76, -0.3]] },
    k => {
      k.plate(M.dark, [[-0.36, 0.86], [-0.33, 0.6], [-0.16, 0.46], [0.12, 0.42], [0.22, 0.56], [0.17, 0.8], [-0.1, 0.9]], 0.2);
      for (const x of [-0.105, 0.105]) { k.plate(M.paint, [[-0.48, 1.06], [-0.44, 0.95], [-0.26, 0.86], [0.02, 0.79], [0.2, 0.68], [0.27, 0.7], [0.22, 0.83], [0.02, 0.93], [-0.24, 1.03]], 0.05, x); k.plate(M.paint, [[-0.5, 1.02], [-0.56, 0.88], [-0.44, 0.74], [-0.25, 0.68], [-0.2, 0.78], [-0.3, 0.92]], 0.035, x * 1.5); k.plate(M.dark, [[-0.28, 0.62], [-0.05, 0.48], [0.12, 0.47], [0.1, 0.54], [-0.08, 0.59]], 0.03, x * 1.05); k.box(M.glow, 0.012, 0.018, 0.3, V(x * 1.32, 0.9, -0.12), 0.32); }
      k.plate(M.soft, [[-0.2, 1.0], [0.05, 0.95], [0.34, 0.98], [0.62, 1.07], [0.7, 1.1], [0.66, 1.02], [0.34, 0.9], [0.04, 0.87], [-0.17, 0.93]], 0.2, 0, 0.035); k.plate(M.paint, [[0.3, 0.95], [0.62, 1.03], [0.95, 1.13], [0.97, 1.1], [0.66, 0.97], [0.34, 0.87]], 0.13, 0, 0.012); k.box(M.tail, 0.12, 0.03, 0.03, V(0, 1.115, 0.95));
      for (const x of [-0.095, 0.095]) { k.plate(M.metal, [[0.14, 0.5], [0.36, 0.5], [0.72, 0.4], [0.73, 0.33], [0.36, 0.39], [0.14, 0.42]], 0.04, x, 0.01); k.tube(M.metal, V(x * 1.1, 0.4, 0.1), V(x * 2.15, 0.415, 0.1), 0.018); k.box(M.dark, 0.1, 0.025, 0.08, V(x * 2.1, 0.43, 0.1)); }
      k.tube(M.metal, V(0, 0.5, 0.3), V(0, 0.86, 0.16), 0.022); k.coil(M.coral, V(0, 0.54, 0.285), V(0, 0.82, 0.178), 0.045, 7); k.disc(M.metal, 0, 0.44, 0.08, 0.105, 0.24); k.disc(M.dark, 0, 0.44, 0.08, 0.07, 0.262); for (let i = 0; i < 5; i++) k.disc(M.dark, 0, 0.44, 0.08, 0.115, 0.018).b.get(M.dark).at(-1).translate(-0.08 + i * 0.04, 0, 0);
      k.pipe(M.dark, [V(0.12, 0.44, 0.08), V(0.125, 0.5, 0.35), V(0.11, 0.41, 0.68)], 0.012); k.tube(M.dark, V(0, 1.08, -0.42), V(0, 0.9, -0.47), 0.045);
    },
    k => {
      const z = y => forkAt(1.1, -0.4, 0.36, -0.7, y); for (const x of [-0.105, 0.105]) { k.tube(M.gold, V(x, 1.12, z(1.12)), V(x, 0.62, z(0.62)), 0.034); k.tube(M.metal, V(x, 0.64, z(0.64)), V(x, 0.36, -0.7), 0.024); k.tube(M.dark, V(x, 0.42, z(0.42)), V(x, 0.33, z(0.33)), 0.036); }
      for (const y of [1.1, 0.92]) k.box(M.dark, 0.3, 0.035, 0.09, V(0, y, z(y))); k.pipe(M.dark, [V(-0.4, 1.21, -0.3), V(-0.24, 1.2, -0.35), V(-0.1, 1.15, -0.38), V(0.1, 1.15, -0.38), V(0.24, 1.2, -0.35), V(0.4, 1.21, -0.3)], 0.014); for (const x of [-1, 1]) { k.tube(M.soft, V(x * 0.29, 1.21, -0.335), V(x * 0.42, 1.212, -0.3), 0.022); k.tube(M.metal, V(x * 0.25, 1.2, -0.38), V(x * 0.38, 1.2, -0.39), 0.006); } k.box(M.paint, 0.16, 0.055, 0.05, V(0, 1.185, -0.37));
      k.plate(M.paint, [[-0.98, 0.79], [-0.8, 0.83], [-0.55, 0.8], [-0.42, 0.74], [-0.55, 0.77], [-0.8, 0.79]], 0.12, 0, 0.01); k.plate(M.paint, [[-0.52, 1.17], [-0.6, 1.06], [-0.6, 0.93], [-0.54, 0.9], [-0.5, 1.0], [-0.47, 1.14]], 0.19, 0, 0.02); k.disc(M.head, 0, 0, 0, 0.052, 0.02).b.get(M.head).at(-1).rotateY(Math.PI / 2).translate(0, 1.04, -0.625); k.box(M.glow, 0.13, 0.014, 0.012, V(0, 0.955, -0.62));
    });

  /* Boulder: fat-tire cruiser with a long seat */
  const boulder = make('boulder', { head: [0, 0.96, -0.42], r: 0.35, zr: 0.62, zf: -0.68, axle: [0.35, 0.62], com: 0.98, foot: [0.17, 0.42, -0.08, 0.12, 0], hip: [1.06, 0.3], sh: [1.5, 0.1], hand: [0.36, 1.2, -0.2], stance: 0,
    wheel: () => wheel(0.35, 0.098, 'mag', true, M.dark), bars: [[-0.112, 0.6, 0.05, 0.012, 0.76, -0.2], [0.112, 0.6, 0.05, 0.012, 0.76, -0.2]] },
    k => {
      k.pipe(M.paint, [V(0, 0.93, -0.4), V(0, 0.9, -0.1), V(0, 0.84, 0.25), V(0, 0.84, 0.62)], 0.032); k.pipe(M.paint, [V(0, 0.82, -0.43), V(0, 0.6, -0.28), V(0, 0.42, 0.0), V(0, 0.4, 0.16)], 0.036); for (const x of [-0.1, 0.1]) { k.tube(M.paint, V(x * 0.3, 0.42, 0.15), V(x * 1.25, 0.35, 0.62), 0.02); k.tube(M.paint, V(x * 0.5, 0.84, 0.36), V(x * 1.25, 0.35, 0.62), 0.018); }
      k.plate(M.dark, [[-0.3, 0.8], [-0.22, 0.62], [0.0, 0.52], [0.16, 0.56], [0.2, 0.78], [0.0, 0.82]], 0.2, 0, 0.03); k.plate(M.soft, [[-0.08, 0.93], [-0.02, 1.0], [0.2, 0.96], [0.55, 0.98], [0.8, 1.03], [0.82, 0.95], [0.55, 0.88], [0.1, 0.87]], 0.23, 0, 0.045); k.plate(M.paint, [[0.3, 0.8], [0.62, 0.79], [0.9, 0.66], [0.93, 0.68], [0.64, 0.83], [0.3, 0.83]], 0.2, 0, 0.008); k.box(M.tail, 0.14, 0.05, 0.03, V(0, 0.9, 0.83)); k.disc(M.metal, 0, 0.4, 0.12, 0.09, 0.2); for (const x of [-1, 1]) { k.tube(M.metal, V(x * 0.08, 0.38, -0.08), V(x * 0.22, 0.38, -0.08), 0.018); k.box(M.dark, 0.1, 0.024, 0.1, V(x * 0.19, 0.4, -0.08)); k.box(M.glow, 0.014, 0.014, 0.5, V(x * 0.07, 0.815, 0.42)); }
    },
    k => {
      const z = y => forkAt(1.0, -0.42, 0.35, -0.68, y); for (const x of [-0.13, 0.13]) { k.tube(M.dark, V(x, 0.98, z(0.98)), V(x, 0.62, z(0.62)), 0.03); k.tube(M.metal, V(x, 0.64, z(0.64)), V(x, 0.35, -0.68), 0.022); } for (const y of [0.98, 0.82]) k.box(M.dark, 0.34, 0.035, 0.08, V(0, y, z(y)));
      k.pipe(M.dark, [V(-0.42, 1.2, -0.12), V(-0.3, 1.22, -0.2), V(-0.12, 1.03, -0.4), V(0.12, 1.03, -0.4), V(0.3, 1.22, -0.2), V(0.42, 1.2, -0.12)], 0.015); for (const x of [-1, 1]) k.tube(M.coral, V(x * 0.31, 1.22, -0.2), V(x * 0.44, 1.195, -0.105), 0.022); k.disc(M.dark, 0, 0, 0, 0.1, 0.1).b.get(M.dark).at(-1).rotateY(Math.PI / 2).translate(0, 0.96, -0.55); k.disc(M.head, 0, 0, 0, 0.078, 0.02).b.get(M.head).at(-1).rotateY(Math.PI / 2).translate(0, 0.96, -0.605); { const g = new THREE.TorusGeometry(0.092, 0.01, 8, 28); g.translate(0, 0.96, -0.6); k.put(M.glow, g); } k.plate(M.paint, [[-1.0, 0.66], [-0.86, 0.76], [-0.62, 0.77], [-0.42, 0.66], [-0.62, 0.74], [-0.86, 0.73]], 0.2, 0, 0.008);
    });

  /* Zip: electric scooter */
  const zip = make('zip', { head: [0, 0.4, -0.46], r: 0.155, zr: 0.52, zf: -0.56, axle: [0.155, 0.52], com: 0.86, foot: [0.045, 0.285, -0.12, 0.05, 0.36], hip: [1.02, 0.16], sh: [1.45, -0.02], hand: [0.25, 1.13, -0.33], stance: 2,
    wheel: () => wheel(0.155, 0.045, 'mag', false, M.paint), bars: [[-0.098, 0.2, 0.3, 0.012, 0.2, -0.26], [0.098, 0.2, 0.3, 0.012, 0.2, -0.26]] },
    k => { k.plate(M.dark, [[-0.38, 0.27], [-0.34, 0.17], [0.3, 0.15], [0.42, 0.19], [0.4, 0.25], [0.0, 0.245]], 0.18, 0, 0.02); k.box(M.soft, 0.165, 0.012, 0.62, V(0, 0.262, 0.0)); k.plate(M.paint, [[-0.36, 0.3], [-0.5, 0.46], [-0.47, 0.5], [-0.3, 0.27]], 0.09, 0, 0.012, true); for (const x of [-0.075, 0.075]) k.plate(M.paint, [[0.36, 0.25], [0.56, 0.17], [0.55, 0.13], [0.34, 0.18]], 0.025, x, 0.006, true); k.plate(M.paint, [[0.36, 0.27], [0.5, 0.345], [0.66, 0.3], [0.7, 0.25], [0.67, 0.31], [0.5, 0.365], [0.36, 0.29]], 0.1, 0, 0.006); k.box(M.tail, 0.08, 0.035, 0.02, V(0, 0.3, 0.7)); k.box(M.glow, 0.13, 0.012, 0.56, V(0, 0.142, -0.02)); },
    k => { k.tube(M.paint, V(0, 0.44, -0.475), V(0, 1.08, -0.35), 0.03, 0.026); k.tube(M.dark, V(0, 0.36, -0.49), V(0, 0.5, -0.462), 0.042); for (const x of [-0.06, 0.06]) k.tube(M.dark, V(x, 0.37, -0.49), V(x, 0.155, -0.56), 0.018); k.box(M.dark, 0.16, 0.035, 0.07, V(0, 0.375, -0.49)); k.tube(M.dark, V(-0.27, 1.13, -0.335), V(0.27, 1.13, -0.335), 0.015); for (const x of [-1, 1]) k.tube(M.coral, V(x * 0.18, 1.13, -0.335), V(x * 0.29, 1.13, -0.335), 0.021); k.box(M.dark, 0.11, 0.1, 0.05, V(0, 1.1, -0.355)); k.box(M.glow, 0.075, 0.05, 0.01, V(0, 1.115, -0.327)); k.box(M.head, 0.055, 0.045, 0.02, V(0, 0.99, -0.4)); k.plate(M.paint, [[-0.74, 0.25], [-0.62, 0.345], [-0.48, 0.34], [-0.62, 0.33]], 0.09, 0, 0.005); });

  /* Switchback: pedal e-bike */
  const sb = make('switchback', { head: [0, 0.82, -0.44], r: 0.37, zr: 0.58, zf: -0.64, axle: [0.37, 0.58], com: 0.98, pedal: true, foot: [0.15, 0.435, 0.08, 0.08, 0], hip: [1.09, 0.3], sh: [1.5, -0.1], hand: [0.32, 1.055, -0.38], stance: 1,
    wheel: () => wheel(0.37, 0.054, 28, true, M.dark), bars: [[-0.056, 0.48, -0.03, 0.012, 0.7, -0.36], [0.056, 0.48, -0.03, 0.012, 0.7, -0.36]] },
    k => {
      k.pipe(M.paint, [V(0, 0.9, -0.42), V(0, 0.82, -0.1), V(0, 0.76, 0.2)], 0.028); k.plate(M.paint, [[-0.47, 0.84], [-0.4, 0.86], [-0.02, 0.5], [0.12, 0.44], [0.12, 0.32], [-0.02, 0.36], [-0.12, 0.44], [-0.46, 0.72]], 0.105, 0, 0.025); k.tube(M.paint, V(0, 0.4, 0.07), V(0, 0.8, 0.22), 0.026); k.tube(M.dark, V(0, 0.8, 0.22), V(0, 0.95, 0.275), 0.016); k.tube(M.paint, V(0, 0.93, -0.41), V(0, 0.72, -0.475), 0.045);
      for (const x of [-0.07, 0.07]) { k.tube(M.paint, V(x * 0.6, 0.41, 0.14), V(x, 0.37, 0.58), 0.018); k.tube(M.paint, V(x * 0.5, 0.7, 0.2), V(x, 0.37, 0.58), 0.015); } k.coil(M.coral, V(0, 0.52, 0.08), V(0, 0.72, 0.02), 0.032, 6, 0.008); k.tube(M.metal, V(0, 0.48, 0.09), V(0, 0.76, 0.01), 0.014); k.plate(M.soft, [[0.13, 0.97], [0.3, 0.985], [0.42, 1.0], [0.41, 0.95], [0.28, 0.94], [0.14, 0.945]], 0.13, 0, 0.02); k.disc(M.dark, 0, 0.38, 0.08, 0.1, 0.14); k.disc(M.metal, 0.085, 0.38, 0.08, 0.085, 0.008); k.disc(M.dark, 0, 0.37, 0.58, 0.085, 0.09); k.box(M.tail, 0.05, 0.035, 0.02, V(0, 0.93, 0.44)); k.box(M.glow, 0.11, 0.014, 0.1, V(0, 0.32, 0.03));
    },
    k => { const z = y => forkAt(0.9, -0.42, 0.37, -0.64, y); for (const x of [-0.075, 0.075]) { k.tube(M.metal, V(x, 0.76, z(0.76)), V(x, 0.58, z(0.58)), 0.02); k.tube(M.dark, V(x, 0.6, z(0.6)), V(x, 0.37, -0.64), 0.027); } k.box(M.dark, 0.2, 0.05, 0.07, V(0, 0.76, z(0.76))); k.tube(M.dark, V(0, 0.9, -0.42), V(0, 1.0, -0.41), 0.026); k.pipe(M.dark, [V(-0.37, 1.045, -0.35), V(-0.15, 1.03, -0.4), V(0.15, 1.03, -0.4), V(0.37, 1.045, -0.35)], 0.014); for (const x of [-1, 1]) k.tube(M.coral, V(x * 0.26, 1.04, -0.375), V(x * 0.385, 1.047, -0.345), 0.021); k.box(M.head, 0.07, 0.04, 0.03, V(0, 0.99, -0.47)); });
  { const cr = new THREE.Group(); cr.position.set(0, 0.38, 0.08); const k = new Kit(); for (const s of [-1, 1]) { k.tube(M.metal, V(s * 0.09, 0, 0), V(s * 0.1, -s * 0.165, 0), 0.013); k.box(M.dark, 0.1, 0.022, 0.09, V(s * 0.15, -s * 0.165, 0)); } k.into(cr); sb.rearIn.add(cr); sb.cranks = cr; }

  const all = { fang, boulder, zip, switchback: sb }, root = new THREE.Group(); root.rotation.order = 'YXZ';
  const wheelie = new THREE.Group(), com = new THREE.Group(), body = new THREE.Group(); com.rotation.order = 'YXZ'; root.add(wheelie); wheelie.add(com); com.add(body); for (const k in all) body.add(all[k].G);

  /* ---- rider ---- */
  const jersey = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#2747d9'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff3dc'; g.save(); g.transform(1, 0, -0.5, 1, 60, 0); for (const x of [40, 168]) g.fillRect(x, 0, 30, h); g.fillStyle = '#ff5a3c'; for (const x of [76, 204]) g.fillRect(x, 0, 12, h); g.restore(); });
  const R = { shirt: S(0xffffff, { map: jersey, roughness: 0.8, metalness: 0 }), sleeve: S(0x2747d9, { roughness: 0.8, metalness: 0 }), cuff: S(0xfff3dc, { roughness: 0.8, metalness: 0 }), pants: S(0x232234, { roughness: 0.85, metalness: 0 }), pad: S(0x3b3a4e, { roughness: 0.5 }), glove: S(0xff5a3c, { roughness: 0.7, metalness: 0 }), helmet: new THREE.MeshPhysicalMaterial({ color: '#fff3dc', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }), visor: S(0x20304a, { roughness: 0.06, metalness: 0.9 }), shoe: S(0xf4efe2, { roughness: 0.6, metalness: 0 }) };
  const rider = new THREE.Group(); body.add(rider); const limb = (r, r2, m, s = 14) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, 1, s), m); rider.add(q); return q; }, ball = (r, m, sc) => { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m); if (sc) q.scale.set(...sc); rider.add(q); return q; };
  const torso = limb(0.118, 0.165, R.shirt, 18), chest = ball(0.168, R.sleeve, [1.06, 0.82, 0.82]), hips = ball(0.142, R.pants, [1.05, 0.9, 1]); torso.scale.z = torso.scale.x = 1;
  const legs = [-1, 1].map(sd => ({ sd, a: limb(0.06, 0.086, R.pants), b: limb(0.045, 0.062, R.pants), k: ball(0.066, R.pad, [1, 1.15, 1.05]), foot: new THREE.Mesh(new THREE.CapsuleGeometry(0.047, 0.15, 5, 12).rotateX(Math.PI / 2).scale(0.95, 0.85, 1), R.shoe), knee: V(0, 0, 0) })), arms = [-1, 1].map(sd => ({ sd, a: limb(0.048, 0.062, R.sleeve), b: limb(0.036, 0.047, R.cuff), k: ball(0.05, R.sleeve), s: ball(0.066, R.sleeve), hand: ball(0.053, R.glove, [1, 0.85, 1.1]), el: V(0, 0, 0) })); legs.forEach(l => rider.add(l.foot));
  const head = new THREE.Group(); { const k = new Kit(); k.ball(R.helmet, V(0, 0.02, 0.01), 0.158, [0.92, 1, 1.12]); k.ball(R.helmet, V(0, -0.072, -0.082), 0.12, [0.92, 0.58, 1.08]); k.ball(R.pad, V(0, -0.02, -0.07), 0.128, [0.98, 0.42, 0.95]); k.plate(R.glove, [[0.02, 0.155], [-0.14, 0.15], [-0.31, 0.105], [-0.3, 0.09], [-0.14, 0.12], [0.02, 0.13]], 0.23, 0, 0.008); k.ball(R.visor, V(0, 0.03, -0.082), 0.122, [1.0, 0.5, 0.86]); k.ball(R.pad, V(0, 0.03, 0.012), 0.161, [0.935, 0.17, 1.12]); k.box(R.glove, 0.05, 0.012, 0.24, V(0, 0.172, 0.04), -0.1); for (const x of [-0.035, 0, 0.035]) k.box(R.pad, 0.018, 0.026, 0.03, V(x, -0.082, -0.2)); k.into(head); } rider.add(head);
  const pack = new THREE.Group(); { const k = new Kit(), g = new THREE.CapsuleGeometry(0.085, 0.2, 6, 14); g.scale(1.15, 1, 0.55); k.put(R.pad, g); k.box(M.glow, 0.09, 0.014, 0.012, V(0, 0.02, 0.05)); k.into(pack); } rider.add(pack);
  root.traverse(o => { if (o.isMesh) { o.castShadow = o.material !== M.glow; o.userData.keep = true; } });

  /* headlight on the road at night */
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: 0xfff0c8, map: canvasTex(128, 256, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = 1 - y / h, s = Math.abs(x / w - 0.5) * 2 / (0.25 + t * 0.7), a = Math.max(0, 1 - s * s) * Math.pow(1 - t, 0.9) * Math.min(1, t * 3), i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255 * a; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); }) })); beam.position.set(0, 0.07, -7.4); beam.visible = false; root.add(beam);

  const hip = V(0, 0, 0), sh = V(0, 0, 0), t1 = V(0, 0, 0), t2 = V(0, 0, 0), poleK = V(0, 0.35, -1), poleE = V(0, -0.35, 0.5), t3 = V(0, 0, 0); let cur = fang;
  const api = {
    root, com, mats: M, all, beam, tailAt: V(0, 0.9, 0.9),
    use(id) { cur = all[id] || fang; for (const k in all) all[k].G.visible = all[k] === cur; const [ay, az] = cur.axle; wheelie.position.set(0, ay, az); com.position.set(0, cur.com - ay, -az); body.position.set(0, -cur.com, 0); api.id = cur.id; api.r = cur.r; api.tailAt.set(0, cur.stance === 2 ? 0.3 : 0.95, cur.zr + 0.25); },
    look(paint, light, helmet) { M.paint.color.set(paint); const ch = paint === '#dfe4ea'; M.paint.metalness = ch ? 1 : 0.25; M.paint.roughness = ch ? 0.08 : 0.28; M.glow.color.set(light); M.bat.color.set(light); R.helmet.color.set(helmet); },
    pose(p) {
      const c = cur; wheelie.rotation.x = p.wheelie; if (c.cranks) c.cranks.rotation.x = -p.crank; c.wr.rotation.x = c.wf.rotation.x = -p.wheelSpin; c.front.rotation.y = -p.steer * 0.35 + (p.wobble || 0); c.rear.rotation.y = p.whip * Math.PI * 2;
      M.bat.color.setHex(p.bat < 0.2 ? 0xff3b52 : M.glow.color.getHex()); for (const b of c.batBars) { t1.copy(b.userData.a); t2.copy(b.userData.b); t2.lerpVectors(t1, t2, Math.max(0.03, p.bat)); b.position.addVectors(t1, t2).multiplyScalar(0.5); b.scale.z = t1.distanceTo(t2); b.lookAt(0, 0, 0); b.rotation.set(Math.atan2(t2.y - t1.y, -(t2.z - t1.z)), 0, 0); }
      const w = Math.min(1, p.wheelie / 0.6), tk = p.tuck, wp = Math.sin(Math.min(1, p.whip) * Math.PI), sit = c.stance === 0 ? 0.45 : 1, g = p.gain || 0;
      hip.set(p.shift * 0.13, c.hip[0] - tk * 0.12 * sit + p.bob + wp * 0.12 + (p.air || 0) * (c.stance === 0 ? 0.1 : 0), c.hip[1] + w * 0.15 + tk * 0.04); sh.set(p.shift * 0.22, c.sh[0] - tk * 0.15 + p.bob * 0.6 - p.fast * 0.09 + w * 0.02 + wp * 0.08, c.sh[1] + w * 0.2 - p.fast * 0.07);
      if (g > 0) { hip.lerp(t3.set(0, c.hip[0] + 0.34, 0.62), g); sh.lerp(t3.set(0, c.sh[0] + 0.02, 0.12), g); }
      hips.position.copy(hip); chest.position.copy(sh); setLimb(torso, hip, sh); t1.subVectors(sh, hip).normalize(); pack.quaternion.setFromUnitVectors(UP, t1); t3.set(0, -t1.z, t1.y); pack.position.copy(hip).lerp(sh, 0.62).addScaledVector(t3, 0.165);
      head.position.set(sh.x * 1.05, sh.y + 0.235, sh.z - 0.095); head.rotation.set(-w * 0.45 + p.fast * 0.05, -p.steer * 0.35, -p.shift * 0.1);
      for (const l of legs) {
        if (c.pedal) { const an = p.crank + (l.sd > 0 ? 0 : Math.PI); t2.set(l.sd * 0.15, 0.38 - Math.cos(an) * 0.165 + 0.055, 0.08 + Math.sin(an) * 0.165); } else t2.set(l.sd * c.foot[0], c.foot[1], c.foot[2] + (l.sd > 0 ? c.foot[4] : 0));
        if (wp > 0) t2.lerp(t3.set(l.sd * 0.2, 0.76, -0.02), wp); if (g > 0) t2.lerp(t3.set(l.sd * 0.17, c.hip[0] + 0.42, 1.42), g);
        l.foot.position.copy(t2); l.foot.position.z -= 0.035; l.foot.rotation.set(g * 1.1, -l.sd * 0.12, 0); t2.y += 0.035; t1.set(hip.x + l.sd * 0.085, hip.y - 0.02, hip.z); poleK.set(l.sd * (0.28 + tk * 0.3), 0.35, -1); joint(t1, t2, 0.44, 0.43, poleK, l.knee); setLimb(l.a, l.knee, t1); setLimb(l.b, t2, l.knee); l.k.position.copy(l.knee);
      }
      for (const a of arms) {
        t1.set(sh.x + a.sd * 0.165, sh.y + 0.025, sh.z); a.s.position.copy(t1); t2.set(a.sd * c.hand[0], c.hand[1] + 0.015, c.hand[2]); t2.z += a.sd * p.steer * 0.1; if (p.hands > 0) t2.lerp(t3.set(a.sd * 0.76, sh.y + 0.3, sh.z + 0.06), p.hands);
        poleE.set(a.sd * 0.95, -0.35, 0.5); joint(t1, t2, 0.3, 0.29, poleE, a.el); setLimb(a.a, a.el, t1); setLimb(a.b, t2, a.el); a.hand.position.copy(t2); a.k.position.copy(a.el);
      }
    }
  };
  api.use('fang'); return api;
}
