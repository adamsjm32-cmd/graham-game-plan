/* The e-bike and rider. An original design, built from simple shapes and posed every frame. */
import * as THREE from 'three';
import { C } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const d = new THREE.Vector3(), q = new THREE.Quaternion();
function setLimb(m, a, b) { d.subVectors(b, a); const L = d.length() || 0.001; m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.divideScalar(L)); m.scale.y = L; }
function tube(a, b, r, mat, r2) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r2 || r, r, 1, 7), mat); setLimb(m, a, b); return m; }
/* where the knee or elbow goes */
const n1 = new THREE.Vector3(), n2 = new THREE.Vector3();
function joint(a, b, l1, l2, pole, out) { n1.subVectors(b, a); let L = n1.length(); L = Math.min(L, (l1 + l2) * 0.999); n1.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); n2.copy(pole).addScaledVector(n1, -pole.dot(n1)).normalize(); return out.copy(a).addScaledVector(n1, x).addScaledVector(n2, h); }

export function buildBike() {
  const phong = (color, o) => new THREE.MeshPhongMaterial(Object.assign({ color, shininess: 60, specular: 0x555555 }, o));
  const M = { frame: phong(C.lime), dark: phong(0x1d1c2c, { shininess: 30 }), tire: new THREE.MeshLambertMaterial({ color: 0x23222e }), rim: phong(C.coral), metal: phong(0xb9bccb), glow: new THREE.MeshBasicMaterial({ color: 0x4df0ff }), tail: new THREE.MeshBasicMaterial({ color: 0xff3b30 }), head: new THREE.MeshBasicMaterial({ color: 0xfffbe0 }),
    jersey: new THREE.MeshLambertMaterial({ color: C.blue }), sleeve: new THREE.MeshLambertMaterial({ color: C.cream }), pants: new THREE.MeshLambertMaterial({ color: 0x2b2a3d }), glove: new THREE.MeshLambertMaterial({ color: C.coral }), helmet: phong(C.cream), visor: phong(0x15141f, { shininess: 120 }), shoe: new THREE.MeshLambertMaterial({ color: C.cream }) };
  const root = new THREE.Group(); root.rotation.order = 'YXZ';
  const wheelie = new THREE.Group(); wheelie.position.set(0, 0.36, 0.58);
  const com = new THREE.Group(); com.position.set(0, 0.62, -0.58); com.rotation.order = 'YXZ';
  const body = new THREE.Group(); body.position.set(0, -0.98, 0);
  root.add(wheelie); wheelie.add(com); com.add(body);

  const HEAD = V(0, 0.8, -0.44);
  const rear = new THREE.Group(); rear.position.copy(HEAD); const rearIn = new THREE.Group(); rearIn.position.copy(HEAD).negate(); rear.add(rearIn);
  const front = new THREE.Group(); front.position.copy(HEAD); const frontIn = new THREE.Group(); frontIn.position.copy(HEAD).negate(); front.add(frontIn);
  body.add(rear, front);

  const wheel = () => {
    const g = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.062, 8, 22), M.tire); t.rotation.y = Math.PI / 2; g.add(t);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.018, 5, 22), M.rim); rim.rotation.y = Math.PI / 2; g.add(rim);
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.49, 0.022), M.metal); s.rotation.x = i / 5 * Math.PI; g.add(s); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), M.dark); hub.rotation.z = Math.PI / 2; g.add(hub); return g;
  };
  const wr = wheel(), wf = wheel(); wr.position.set(0, 0.372, 0.58); wf.position.set(0, 0.372, -0.62);
  const hubMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.09, 12), M.dark); hubMotor.rotation.z = Math.PI / 2; wr.add(hubMotor);
  rearIn.add(wr); frontIn.add(wf);

  const BB = V(0, 0.38, 0.08), SEAT = V(0, 0.8, 0.27), H1 = V(0, 0.88, -0.41), H2 = V(0, 0.7, -0.47), AX = V(0, 0.372, 0.58);
  rearIn.add(tube(H1, V(0, 0.74, 0.25), 0.032, M.frame), tube(BB, V(0, 0.93, 0.31), 0.024, M.frame), tube(H1, H2, 0.045, M.frame));
  for (const x of [-0.075, 0.075]) rearIn.add(tube(V(x * 0.5, 0.4, 0.12), V(x, AX.y, AX.z), 0.018, M.frame), tube(V(x * 0.4, 0.72, 0.25), V(x, AX.y, AX.z), 0.016, M.frame));
  // battery: the fat lower tube, with a light bar that shows the charge
  const down = new THREE.Group(); { const m = new THREE.Mesh(new THREE.BoxGeometry(0.095, 1, 0.125), M.dark); setLimb(m, V(0, 0.43, 0.03), V(0, 0.73, -0.42)); down.add(m); }
  const bars = []; for (const x of [-0.052, 0.052]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.012, 1, 0.05), M.glow); setLimb(b, V(x, 0.475, -0.03), V(x, 0.69, -0.36)); b.userData.full = b.scale.y; bars.push(b); down.add(b); }
  rearIn.add(down);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.13, 12), M.dark); motor.rotation.z = Math.PI / 2; motor.position.copy(BB); rearIn.add(motor);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 0.27), M.dark); saddle.position.set(0, 0.95, 0.31); rearIn.add(saddle);
  const fender = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.015, 0.3), M.dark); fender.position.set(0, 0.83, 0.62); fender.rotation.x = 0.25; rearIn.add(fender);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.03), M.tail); tail.position.set(0, 0.85, 0.78); rearIn.add(tail);
  const cranks = new THREE.Group(); cranks.position.copy(BB); rearIn.add(cranks);
  const pedals = [-1, 1].map(sd => { const arm = tube(V(sd * 0.085, 0, 0), V(sd * 0.095, -sd * 0.165, 0), 0.014, M.metal), p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.022, 0.085), M.dark); p.position.set(sd * 0.15, -sd * 0.165, 0); cranks.add(arm, p); return p; });
  // fork and handlebar
  for (const x of [-0.075, 0.075]) frontIn.add(tube(V(x, 0.372, -0.62), V(x, 0.56, -0.545), 0.024, M.dark), tube(V(x, 0.54, -0.55), V(x, 0.74, -0.47), 0.028, M.frame));
  frontIn.add(tube(V(-0.09, 0.73, -0.47), V(0.09, 0.73, -0.47), 0.028, M.frame), tube(H1, V(0, 0.985, -0.43), 0.024, M.dark), tube(V(-0.34, 1.02, -0.39), V(0.34, 1.02, -0.39), 0.016, M.dark));
  for (const x of [-0.31, 0.31]) frontIn.add(tube(V(x - 0.06, 1.02, -0.39), V(x + 0.06, 1.02, -0.39), 0.022, M.rim));
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10), M.head); lamp.rotation.x = Math.PI / 2; lamp.position.set(0, 0.93, -0.5); frontIn.add(lamp);

  /* rider */
  const rider = new THREE.Group(); body.add(rider);
  const limb = (r, r2, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, 1, 7), mat); rider.add(m); return m; };
  const torso = limb(0.125, 0.165, M.jersey), chest = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), M.jersey), hips = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), M.pants); rider.add(chest, hips);
  const legs = [-1, 1].map(sd => ({ sd, a: limb(0.058, 0.082, M.pants), b: limb(0.042, 0.058, M.pants), foot: new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.23), M.shoe), knee: V(0, 0, 0), k: new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), M.pants) }));
  const arms = [-1, 1].map(sd => ({ sd, a: limb(0.045, 0.055, M.jersey), b: limb(0.036, 0.045, M.sleeve), hand: new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), M.glove), el: V(0, 0, 0), k: new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 6), M.sleeve) }));
  legs.forEach(l => rider.add(l.foot, l.k)); arms.forEach(l => rider.add(l.hand, l.k));
  const head = new THREE.Group(); { const s = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 10), M.helmet); s.scale.set(0.92, 1, 1.12); const st = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.34), M.rim); st.position.set(0, 0.145, 0.01); const vz = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.08), M.visor); vz.position.set(0, 0.0, -0.145); const pk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.15), M.rim); pk.position.set(0, 0.095, -0.2); pk.rotation.x = 0.25; const ch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.12), M.helmet); ch.position.set(0, -0.1, -0.13); head.add(s, st, vz, pk, ch); } rider.add(head);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.09), M.glove); rider.add(pack);
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });

  const hip = V(0, 0, 0), sh = V(0, 0, 0), t1 = V(0, 0, 0), t2 = V(0, 0, 0), poleK = V(0, 0.35, -1), poleE = V(0, -0.45, 0.5), ax = V(1, 0, 0);
  const st = { hands: 0, whip: 0, tuck: 0, wh: 0, crank: 0, spin: 0, lean: 0 };
  return {
    root, wheelie, com, front, mats: M, tail, st,
    /* p: crank, wheelSpin, steer, wheelie(rad), tuck 0..1, hands 0..1, whip 0..1 (turn), bat 0..1, bob, wobble */
    pose(p) {
      wheelie.rotation.x = p.wheelie;
      cranks.rotation.x = -p.crank; wr.rotation.x = wf.rotation.x = -p.wheelSpin;
      front.rotation.y = -p.steer * 0.35 + (p.wobble || 0); rear.rotation.y = p.whip * Math.PI * 2;
      for (const b of bars) b.scale.y = Math.max(0.02, b.userData.full * p.bat);
      const w = Math.min(1, p.wheelie / 0.6), tk = p.tuck, wp = Math.sin(Math.min(1, p.whip) * Math.PI);
      hip.set(p.shift * 0.12, 1.09 - tk * 0.1 + p.bob + wp * 0.12, 0.3 + w * 0.16 + tk * 0.03);
      sh.set(p.shift * 0.2, 1.5 - tk * 0.13 + p.bob * 0.6 - p.fast * 0.07 + w * 0.02 + wp * 0.08, -0.1 + w * 0.2 - p.fast * 0.05);
      hips.position.copy(hip); chest.position.copy(sh); setLimb(torso, hip, sh);
      t1.subVectors(sh, hip).normalize(); pack.position.copy(hip).lerp(sh, 0.62).addScaledVector(V(0, 0.8, 0.6), 0.15); pack.quaternion.setFromUnitVectors(UP, t1);
      head.position.set(sh.x * 1.05, sh.y + 0.235, sh.z - 0.1); head.rotation.set(-w * 0.45 + p.fast * 0.05, -p.steer * 0.3, 0);
      for (const l of legs) {
        const an = p.crank + (l.sd > 0 ? 0 : Math.PI); // foot on the pedal
        t2.set(l.sd * 0.15, BB.y - Math.cos(an) * 0.165 + 0.055, BB.z + Math.sin(an) * 0.165);
        if (wp > 0) t2.lerp(V(l.sd * 0.2, 0.74, -0.02), wp);
        l.foot.position.copy(t2); l.foot.position.z -= 0.03; t2.y += 0.03;
        t1.set(hip.x + l.sd * 0.085, hip.y - 0.02, hip.z); poleK.x = l.sd * (0.25 + tk * 0.3); joint(t1, t2, 0.43, 0.42, poleK, l.knee); setLimb(l.a, l.knee, t1); setLimb(l.b, t2, l.knee); l.k.position.copy(l.knee);
      }
      for (const a of arms) {
        t1.set(sh.x + a.sd * 0.16, sh.y + 0.02, sh.z);
        t2.set(a.sd * 0.3, 1.035, -0.39).applyAxisAngle(ax, 0); t2.z += -a.sd * p.steer * 0.1;
        if (p.hands > 0) t2.lerp(V(a.sd * 0.72, 1.78, 0.02), p.hands);
        poleE.x = a.sd * 0.9; joint(t1, t2, 0.29, 0.28, poleE, a.el); setLimb(a.a, a.el, t1); setLimb(a.b, t2, a.el); a.hand.position.copy(t2); a.k.position.copy(a.el);
      }
    }
  };
}
