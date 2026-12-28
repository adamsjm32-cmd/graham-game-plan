/* The place he rides through: road, canyon, ramps, arches, plants, sky. All shapes are made here in code. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALF } from './core.js';

export const C = {
  skyTop: 0x2f6f9e, skyMid: 0xf4b483, skyLow: 0xffe6b8, fog: 0xf2c79a,
  dirt: 0xcf7f48, dirtHi: 0xe5a05f, rock: 0xb4553a, rockHi: 0xd9794a, rockLo: 0x8c3f38,
  leaf: 0x3d7058, leafHi: 0x6f9a55, trunk: 0x5a3a30, ink: 0x1b1a2b, lime: 0xd6ff3d, blue: 0x2747d9, cream: 0xfff3dc, coral: 0xff5a3c
};

/* repeatable random numbers, so the trail looks the same every day */
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function noise1(seed) { const r = rng(seed), v = Array.from({ length: 512 }, r); return x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), a = v[((i % 512) + 512) % 512], b = v[(((i + 1) % 512) + 512) % 512]; return a + (b - a) * u; }; }

export function placer(T) {
  const o = new THREE.Vector3();
  return (s, lat, up = 0, out = o) => { const th = T.theta(s); return out.set(T.x(s) + Math.cos(th) * lat, T.elev(s) + up, T.z(s) + Math.sin(th) * lat); };
}

function canvasTex(w, h, draw, repeatY) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeatY) t.wrapT = THREE.RepeatWrapping;
  return t;
}
function speckle(g, w, h, n, cols, seed, max = 3) { const r = rng(seed); for (let i = 0; i < n; i++) { g.fillStyle = cols[r() * cols.length | 0]; const q = 1 + r() * max; g.fillRect(r() * w, r() * h, q, q * (1 + r() * 3)); } }

export function buildWorld(T, scene) {
  const P = placer(T), n = T.n, world = new THREE.Group(); scene.add(world);
  const nA = noise1(11), nB = noise1(29), nC = noise1(47), nD = noise1(83);

  /* ---- sky ---- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 14), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new THREE.Color(C.skyTop) }, b: { value: new THREE.Color(C.skyMid) }, c: { value: new THREE.Color(C.skyLow) }, sun: { value: new THREE.Vector3(-0.55, 0.2, -0.8).normalize() } },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 a,b,c,sun; void main(){ vec3 n=normalize(d); float h=n.y;
      vec3 k=mix(c,b,smoothstep(0.0,0.16,h)); k=mix(k,a,smoothstep(0.1,0.62,h));
      float s=dot(n,sun); k=mix(k,vec3(1.0,0.95,0.78),smoothstep(0.9965,0.9975,s)); k+=vec3(1.0,0.62,0.3)*pow(max(s,0.0),10.0)*0.28;
      gl_FragColor=vec4(k,1.0);
      #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -10; scene.add(sky);

  /* ---- far mesas: two rings that travel with the camera ---- */
  const far = new THREE.Group(); scene.add(far);
  for (const [rad, hgt, col, seed, step] of [[780, 120, 0xd99a86, 5, 26], [600, 78, 0xc97a62, 9, 18]]) {
    const r = rng(seed), pos = [], seg = 120; let level = 0.4, left = 0;
    const hs = []; for (let i = 0; i < seg; i++) { if (left-- <= 0) { level = r() < 0.35 ? 0.12 + r() * 0.15 : 0.45 + r() * 0.55; left = 2 + r() * step * 0.4; } hs.push(level * hgt * (0.94 + r() * 0.08)); }
    for (let i = 0; i < seg; i++) {
      const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2, h1 = hs[i], h2 = hs[(i + 1) % seg];
      const x1 = Math.cos(a) * rad, z1 = Math.sin(a) * rad, x2 = Math.cos(b) * rad, z2 = Math.sin(b) * rad;
      pos.push(x1, -60, z1, x2, -60, z2, x2, h2, z2, x1, -60, z1, x2, h2, z2, x1, h1, z1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    far.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, fog: false })));
  }

  /* ---- ground ---- */
  const offs = [-115, -82, -58, -40, -28, -20, -14, -10, -7.6, -5.1, 5.1, 7.6, 10, 14, 20, 28, 40, 58, 82, 115];
  const wall = s => { // how steep the canyon is here, 0..1
    const b = (a, z, f) => Math.max(0, Math.min(1, (s - a) / f, (z - s) / f)); return Math.max(b(330, 620, 40), b(925, 1130, 40) * 1.25);
  };
  const landH = (s, o) => {
    const a = Math.abs(o); if (a < 8) return -0.04 - (a > 6 ? 0.05 : 0);
    const side = o < 0 ? 0 : 200, q = a - 8, w = wall(s);
    const roll = (nA(s / 38 + side) * 0.7 + nB(s / 13 + side + a * 0.11) * 0.3);
    let h = Math.pow(q / 100, 1.15) * 46 * (0.25 + roll) + q * 0.03 * nC(s / 6 + a);
    const cliff = Math.max(0, Math.min(1, (q - 3 - nB(s / 21 + side) * 5) / 9));
    h += w * cliff * (8 + 12 * nA(s / 27 + 90 + side)); h += w * Math.max(0, Math.min(1, (q - 22) / 14)) * 9 * nD(s / 19 + side);
    return h;
  };
  const inside = (s, o) => { const k = T.k(s); if (k * o <= 0) return o; const lim = 0.8 / Math.abs(k); return Math.abs(o) > lim ? Math.sign(o) * (lim + (Math.abs(o) - lim) * 0.02) : o; };
  const cDirt = new THREE.Color(C.dirt), cHi = new THREE.Color(C.dirtHi), cRock = new THREE.Color(C.rock), cRockHi = new THREE.Color(C.rockHi), cLo = new THREE.Color(C.rockLo), tmp = new THREE.Color();
  const groundMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const STEP = 5, CH = 100, v = new THREE.Vector3();
  for (let s0 = -40; s0 < n; s0 += CH) {
    const rows = CH / STEP + 1, pos = [], col = [], idx = [];
    for (let i = 0; i < rows; i++) {
      const s = s0 + i * STEP, cs = Math.max(0, Math.min(n - 1, s));
      for (const o of offs) {
        const oo = inside(cs, o), h = landH(cs, o); P(cs, oo, h, v); if (s < 0) { v.z += -s; } else if (s > n - 1) { const th = T.theta(cs), d = s - n + 1; v.x += Math.sin(th) * d; v.z -= Math.cos(th) * d; }
        pos.push(v.x, v.y, v.z);
        const steep = Math.min(1, h / 16), stripe = nC(h * 0.42 + 40);
        tmp.copy(cDirt).lerp(cHi, nB(s / 9 + o) * 0.7);
        if (h > 1.6) tmp.lerp(stripe > 0.62 ? cRockHi : stripe < 0.3 ? cLo : cRock, Math.min(1, (h - 1.6) / 3));
        tmp.offsetHSL(0, 0, (nD(s / 4 + o * 3) - 0.5) * 0.05 - steep * 0.02);
        col.push(tmp.r, tmp.g, tmp.b);
      }
    }
    const w = offs.length;
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; if ((i + j) & 1) idx.push(a, b, c, b, d, c); else idx.push(a, b, d, a, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, groundMat); m.receiveShadow = true; world.add(m);
  }

  /* ---- road ---- */
  const paveTex = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#45424f'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, ['#4e4b59', '#3c3a46', '#575464'], 3, 2);
    g.fillStyle = '#f7ead0'; g.fillRect(12, 0, 6, h); g.fillRect(w - 18, 0, 6, h);
    g.fillStyle = '#ffc24a'; g.fillRect(w / 2 - 4, 40, 8, h * 0.45);
  }, true);
  const dirtTex = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#dca269'; g.fillRect(0, 0, w, h);
    for (const [x, ww] of [[70, 34], [152, 34]]) { g.fillStyle = 'rgba(150,84,48,.36)'; g.fillRect(x, 0, ww, h); g.fillStyle = 'rgba(120,66,42,.16)'; for (let y = 0; y < h; y += 16) g.fillRect(x + 4, y, ww - 8, 6); }
    speckle(g, w, h, 1100, ['#c98a55', '#eebb82', '#b8723f'], 8, 3);
    g.fillStyle = 'rgba(160,90,52,.6)'; g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h);
  }, true);
  const roadMats = [new THREE.MeshLambertMaterial({ map: dirtTex }), new THREE.MeshLambertMaterial({ map: paveTex })];
  let a = 0;
  const strip = (s1, s2, mat) => {
    const pos = [], uv = [], idx = []; let q = 0;
    for (let s = s1; ; s = Math.min(s2, s + 2)) { for (const [o, u] of [[-HALF - 0.15, 0], [0, 0.5], [HALF + 0.15, 1]]) { P(s, o, 0.03, v); pos.push(v.x, v.y, v.z); uv.push(u, s / 12); } if (q) for (const j of [0, 1]) { const b = (q - 1) * 3 + j; idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } q++; if (s >= s2) break; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; world.add(m);
  };
  for (let s = 1; s <= n; s++) if (s === n || T.surf[s] !== T.surf[a] || s - a >= 120) { strip(a, s, roadMats[T.surf[a]]); a = s; }

  /* ---- ramps ---- */
  const plank = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f3dfbb'; g.fillRect(0, 0, w, h); const r = rng(5);
    for (let y = 0; y < h; y += 32) { g.fillStyle = `rgba(150,100,60,${0.08 + r() * 0.16})`; g.fillRect(0, y, w, 30); g.fillStyle = 'rgba(80,45,35,.55)'; g.fillRect(0, y + 30, w, 2); }
    g.strokeStyle = '#ff5a3c'; g.lineWidth = 22; g.lineJoin = 'miter'; for (const y of [96, 224]) { g.beginPath(); g.moveTo(58, y + 30); g.lineTo(128, y - 40); g.lineTo(198, y + 30); g.stroke(); }
  }, true);
  const rampTop = new THREE.MeshLambertMaterial({ map: plank }), rampSide = new THREE.MeshLambertMaterial({ color: C.ink, side: THREE.DoubleSide }), edgeMat = new THREE.MeshBasicMaterial({ color: C.lime });
  for (const r of T.ramps) {
    const N = 16, top = [], uv = [], ti = [], side = [], w = HALF + 0.05;
    const h = u => r.h * Math.pow(u, 1.7) + 0.05;
    for (let i = 0; i <= N; i++) { const u = i / N, s = r.s0 + u * r.len; for (const [o, uu] of [[-w, 0], [w, 1]]) { P(s, o, h(u), v); top.push(v.x, v.y, v.z); uv.push(uu, u * r.len / 9); } if (i) { const b = (i - 1) * 2; ti.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const p = (s, o, y) => { P(s, o, y, v); side.push(v.x, v.y, v.z); };
    for (let i = 0; i < N; i++) { const u1 = i / N, u2 = (i + 1) / N, s1 = r.s0 + u1 * r.len, s2 = r.s0 + u2 * r.len; for (const o of [-w, w]) { p(s1, o, 0); p(s2, o, 0); p(s2, o, h(u2)); p(s1, o, 0); p(s2, o, h(u2)); p(s1, o, h(u1)); } }
    const e = r.s0 + r.len; p(e, -w, 0); p(e, w, 0); p(e, w, h(1)); p(e, -w, 0); p(e, w, h(1)); p(e, -w, h(1));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(top, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ti); g.computeVertexNormals();
    const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.Float32BufferAttribute(side, 3)); gs.computeVertexNormals();
    const m1 = new THREE.Mesh(g, rampTop), m2 = new THREE.Mesh(gs, rampSide); m1.receiveShadow = true; m2.castShadow = true; world.add(m1, m2);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(w * 2, 0.16, 0.22), edgeMat); P(e, 0, r.h, v); lip.position.copy(v); lip.rotation.y = -T.theta(e); world.add(lip);
    for (const o of [-w - 0.7, w + 0.7]) { const hh = r.h + 3.2, f = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, hh, 6), rampSide), fl = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 2.1), new THREE.MeshBasicMaterial({ color: C.lime, side: THREE.DoubleSide })); P(e, o, hh / 2, v); f.position.copy(v); P(e, o + Math.sign(o) * 0.42, hh - 1.1, v); fl.position.copy(v); fl.rotation.y = -T.theta(e); world.add(f, fl); }
  }

  /* ---- arches ---- */
  const arch = (s, text, bg, fg) => {
    const g = new THREE.Group(), post = new THREE.MeshLambertMaterial({ color: C.ink });
    for (const o of [-6.6, 6.6]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.6, 0.55), post); m.position.set(o, 3.3, 0); m.castShadow = true; g.add(m); }
    const tex = canvasTex(1024, 128, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.font = 'italic 800 104px Ride, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 6); for (let i = 0; i < 5; i++) for (const d of [0, 1]) { c.save(); c.translate(d ? w - 40 - i * 46 : 40 + i * 46, h / 2); c.transform(1, 0, -0.35, 1, 0, 0); c.fillRect(-10, -34, 20, 68); c.restore(); } });
    const b = new THREE.Mesh(new THREE.BoxGeometry(13.8, 1.72, 0.4), [post, post, post, post, new THREE.MeshBasicMaterial({ map: tex }), post]); b.position.y = 6.2; b.castShadow = true; g.add(b);
    P(s, 0, 0, v); g.position.copy(v); g.rotation.y = -T.theta(s); world.add(g);
  };
  arch(16, 'RIDE', '#d6ff3d', '#1b1a2b'); arch(T.finish, 'FINISH', '#ff5a3c', '#fff3dc');

  /* ---- things beside the road, drawn many at a time ---- */
  const paint = (g, hex) => { const c = new THREE.Color(hex), N = g.attributes.position.count, arr = new Float32Array(N * 3); for (let i = 0; i < N; i++) c.toArray(arr, i * 3); g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g; };
  const move = (g, x, y, z) => { g.translate(x, y, z); return g; };
  const flat = g => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); q.computeVertexNormals(); return q; };
  const tree = mergeGeometries([paint(flat(move(new THREE.CylinderGeometry(0.16, 0.26, 1.6, 5), 0, 0.8, 0)), C.trunk), paint(flat(move(new THREE.ConeGeometry(1.7, 2.6, 6), 0, 2.4, 0)), C.leaf), paint(flat(move(new THREE.ConeGeometry(1.3, 2.3, 6), 0, 3.9, 0)), 0x4b8060), paint(flat(move(new THREE.ConeGeometry(0.85, 1.9, 6), 0, 5.3, 0)), C.leafHi)]);
  const bush = mergeGeometries([paint(flat(move(new THREE.IcosahedronGeometry(0.55, 0), 0, 0.3, 0)), C.leafHi), paint(flat(move(new THREE.IcosahedronGeometry(0.42, 0), 0.5, 0.22, 0.2)), C.leaf), paint(flat(move(new THREE.IcosahedronGeometry(0.36, 0), -0.42, 0.2, -0.15)), 0x8fae5c)]);
  const rock = paint(flat(new THREE.IcosahedronGeometry(1, 0)), 0xb96546);
  const post = mergeGeometries([paint(flat(move(new THREE.BoxGeometry(0.14, 1.0, 0.14), 0, 0.5, 0)), C.cream), paint(flat(move(new THREE.BoxGeometry(0.16, 0.22, 0.16), 0, 0.88, 0)), C.coral)]);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const r = rng(77), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), props = [];
  const scatter = (geo, list, cast) => { // split by distance so far-off groups are skipped
    const G = new Map(); for (const it of list) { const key = it.s / 160 | 0; if (!G.has(key)) G.set(key, []); G.get(key).push(it); }
    for (const arr of G.values()) { const m = new THREE.InstancedMesh(geo, mat, arr.length); arr.forEach((it, i) => { P(it.s, it.o, it.h, v); Q.setFromAxisAngle(Y, it.r); S.set(it.k * (it.sx || 1), it.k * (it.sy || 1), it.k); m.setMatrixAt(i, M.compose(v, Q, S)); }); m.castShadow = !!cast; m.computeBoundingSphere(); world.add(m); props.push(m); }
  };
  const trees = [], bushes = [], rocks = [], posts = [];
  const okIn = (s, o) => { const k = T.k(s); return !(k * o > 0 && Math.abs(o) > 0.75 / Math.abs(k)); };
  for (let i = 0; i < 520; i++) { const s = r() * (n - 4) + 2, sd = r() < 0.5 ? -1 : 1, o = sd * (11 + Math.pow(r(), 1.6) * 62), w = wall(s); if (w > 0.3 && Math.abs(o) < 26) continue; if (okIn(s, o)) trees.push({ s, o, h: landH(s, o) - 0.25, r: r() * 6.3, k: 0.7 + r() * 0.95 }); }
  for (let i = 0; i < 900; i++) { const s = r() * (n - 4) + 2, sd = r() < 0.5 ? -1 : 1, o = sd * (6.9 + Math.pow(r(), 2) * 30); if (okIn(s, o)) bushes.push({ s, o, h: landH(s, o) - 0.05, r: r() * 6.3, k: 0.5 + r() * 0.8 }); }
  for (let i = 0; i < 420; i++) { const s = r() * (n - 4) + 2, sd = r() < 0.5 ? -1 : 1, o = sd * (9.6 + Math.pow(r(), 1.8) * 40); if (okIn(s, o)) rocks.push({ s, o, h: landH(s, o) - 0.1, r: r() * 6.3, k: 0.4 + Math.pow(r(), 2.5) * 2.6, sy: 0.6 + r() * 0.8, sx: 0.8 + r() * 0.7 }); }
  for (let s = 24; s < n - 4; s += 9) if (!T.ramps.some(q => s > q.s0 - 4 && s < q.s0 + q.len + 3)) for (const o of [-6.15, 6.15]) posts.push({ s, o, h: -0.05, r: -T.theta(s), k: 1 });
  scatter(tree, trees, true); scatter(bush, bushes, false); scatter(rock, rocks, true); scatter(post, posts, false);

  /* arrow boards on the outside of each big curve */
  const chev = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#1b1a2b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d6ff3d'; g.lineWidth = 26; for (const x of [58, 148]) { g.beginPath(); g.moveTo(x, 18); g.lineTo(x + 46, 64); g.lineTo(x, 110); g.stroke(); } });
  const chevL = chev.clone(); chevL.wrapS = THREE.RepeatWrapping; chevL.repeat.x = -1; chevL.needsUpdate = true;
  for (const c of T.curves) for (let s = c.a + 6; s < c.b; s += 18) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.25), new THREE.MeshBasicMaterial({ map: c.dir > 0 ? chev : chevL, side: THREE.DoubleSide })); P(s, -c.dir * 8.8, 1.7, v); m.position.copy(v); m.rotation.y = -T.theta(s) - c.dir * 0.5; world.add(m); const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.3, 0.12), rampSide); P(s, -c.dir * 8.8, 0.5, v); l.position.copy(v); world.add(l); }

  return { P, sky, far, props, landH, update(cam) { sky.position.copy(cam.position); far.position.set(cam.position.x, cam.position.y * 0.6, cam.position.z); } };
}
