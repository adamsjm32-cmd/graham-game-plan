/* Building blocks for bikes and landmarks. Pieces are collected by material, then joined, so a whole model is only a few draws. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), d = new THREE.Vector3();
export function setLimb(m, a, b) { d.subVectors(b, a); const L = d.length() || 0.001; m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.divideScalar(L)); m.scale.y = L; }
const n1 = new THREE.Vector3(), n2 = new THREE.Vector3();
export function joint(a, b, l1, l2, pole, out) { n1.subVectors(b, a); let L = Math.min(n1.length(), (l1 + l2) * 0.999); n1.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); n2.copy(pole).addScaledVector(n1, -pole.dot(n1)).normalize(); return out.copy(a).addScaledVector(n1, x).addScaledVector(n2, h); }

/* ---- shape helpers. Everything is collected by material, then joined, so a whole bike is only a few draws ---- */
export class Kit {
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

