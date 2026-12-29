/* The places he rides through. Every shape, texture and sign is made here in code. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALF } from './core.js';

export const C = { ink: 0x1b1a2b, lime: 0xc8f032, blue: 0x2747d9, cream: 0xfff3dc, coral: 0xff5a3c, cyan: 0x4df0ff };
export const LANE = 3.3;

const THEMES = {
  canyon: { sky: ['#2a6aa6', '#f0b88c', '#ffe2b4'], sunDir: [-0.55, 0.2, -0.8], glow: [1, 0.62, 0.3], sun: 0xffdca6, sunI: 3.1, hemi: [0xcfe4ff, 0xc9713f, 1.25], fog: 0xf0c69c, near: 90, far: 520, exp: 1.02, cloud: 0xffe9d0, cloudA: 0.85,
    a: '#cc7a45', b: '#e6a363', rock: ['#8c3f38', '#b4553a', '#d9794a'], far1: 0xd99a86, far2: 0xc97a62, dirt: ['#d79c63', '#9a5a38', '#eebb82'], pave: '#4a4652' },
  coast: { sky: ['#1f7fd0', '#8fd0ee', '#e6f5f3'], sunDir: [0.55, 0.5, -0.65], glow: [1, 0.9, 0.7], sun: 0xfff2d8, sunI: 3.0, hemi: [0xd6efff, 0x7ea05c, 1.35], fog: 0xcfe8ee, near: 110, far: 620, exp: 1.0, cloud: 0xffffff, cloudA: 0.95,
    a: '#6fa14b', b: '#93bd5c', rock: ['#8d8576', '#a79d8a', '#c4bba4'], far1: 0xa9cbd6, far2: 0x86b0b4, dirt: ['#d9bd8a', '#a98a5c', '#efd9ae'], pave: '#565b66' },
  city: { sky: ['#0b0a2a', '#3b1f63', '#b2447d'], sunDir: [0.3, 0.55, -0.6], glow: [0.35, 0.3, 0.6], sun: 0xa9b6ff, sunI: 1.25, hemi: [0x7f86e8, 0x4a2c5c, 1.35], fog: 0x4a2a66, near: 70, far: 430, exp: 1.18, cloud: 0x5a3a78, cloudA: 0.5, night: true,
    a: '#3f3b56', b: '#4b4665', rock: ['#3a3650', '#46415e', '#544e70'], far1: 0x2a1d4e, far2: 0x20173f, dirt: ['#4c4761', '#3d3852', '#5d5776'], pave: '#2d2b3f' }
};

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function noise1(seed) { const r = rng(seed), v = Array.from({ length: 512 }, r); return x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), a = v[((i % 512) + 512) % 512], b = v[(((i + 1) % 512) + 512) % 512]; return a + (b - a) * u; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };

export function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function speckle(g, w, h, n, cols, seed, max = 3) { const r = rng(seed); for (let i = 0; i < n; i++) { g.fillStyle = cols[r() * cols.length | 0]; const q = 0.6 + r() * max; g.beginPath(); g.ellipse(r() * w, r() * h, q * 0.55, q * (0.6 + r()), 0, 0, 7); g.fill(); } }

let shared; // small textures every place uses
function common() {
  if (shared) return shared; const o = {};
  o.grain = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, w, h); speckle(g, w, h, 2600, ['#f6f6f6', '#cfcfcf', '#ffffff', '#c2c2c2'], 21, 3.2); const r = rng(4); for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, q = 18 + r() * 34, gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, `rgba(${r() < 0.5 ? '255,255,255' : '160,160,160'},.22)`); gr.addColorStop(1, 'rgba(200,200,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } }, true);
  o.glow = canvasTex(64, 64, (g, w) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  o.cloud = canvasTex(256, 128, (g, w, h) => { const r = rng(6); for (let i = 0; i < 26; i++) { const x = 45 + r() * 166, y = 84 - Math.sin((x - 45) / 166 * 3.14) * 40 * r(), q = 14 + r() * 24, gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, 'rgba(255,255,255,.62)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  o.tuft = canvasTex(64, 64, (g, w, h) => { const r = rng(12); g.lineCap = 'round'; for (let i = 0; i < 20; i++) { const x = 8 + r() * 48; g.strokeStyle = ['#ffffff', '#d8d8d8', '#b9b9b9'][i % 3]; g.lineWidth = 2.4; g.beginPath(); g.moveTo(32 + (x - 32) * 0.5, h); g.quadraticCurveTo(x, 34, x + (r() - 0.5) * 16, 6 + r() * 26); g.stroke(); } });
  shared = o; return o;
}

export function placer(T) { const o = new THREE.Vector3(); return (s, lat, up = 0, out = o) => { const th = T.theta(s); return out.set(T.x(s) + Math.cos(th) * lat, T.elev(s) + up, T.z(s) + Math.sin(th) * lat); }; }

export function buildWorld(T, renderer, themeName) {
  const H = THEMES[themeName], tx = common(), scene = new THREE.Scene(), P = placer(T), n = T.n, world = new THREE.Group(), trash = []; scene.add(world);
  scene.fog = new THREE.Fog(H.fog, H.near, H.far); scene.background = new THREE.Color(H.fog); renderer.toneMappingExposure = H.exp;
  const nA = noise1(11), nB = noise1(29), nC = noise1(47), nD = noise1(83), v = new THREE.Vector3(), city = themeName === 'city', coast = themeName === 'coast', canyon = themeName === 'canyon';
  const std = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.7, metalness: 0 }, o)), lam = (color, o) => new THREE.MeshLambertMaterial(Object.assign({ color }, o)), glowM = (color, o) => new THREE.MeshBasicMaterial(Object.assign({ color, toneMapped: false }, o));
  const add = (g, m, cast) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.castShadow = !!cast; world.add(q); return q; };

  /* ---- sky, light and reflections ---- */
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { a: { value: new THREE.Color(H.sky[0]) }, b: { value: new THREE.Color(H.sky[1]) }, c: { value: new THREE.Color(H.sky[2]) }, sun: { value: new THREE.Vector3(...H.sunDir).normalize() }, gl: { value: new THREE.Vector3(...H.glow) }, night: { value: H.night ? 1 : 0 } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 a,b,c,sun,gl; uniform float night;
      float h3(vec3 p){ return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5453); }
      void main(){ vec3 n=normalize(d); float h=n.y; vec3 k=mix(c,b,smoothstep(0.0,0.17,h)); k=mix(k,a,smoothstep(0.1,0.6,h));
      float s=dot(n,sun); k=mix(k,night>0.5?vec3(0.93,0.95,1.0):vec3(1.0,0.96,0.84),smoothstep(0.9970,0.9977,s)); k+=gl*(pow(max(s,0.0),9.0)*0.3+pow(max(s,0.0),90.0)*0.35);
      if(night>0.5){ vec3 q=floor(n*150.0); float r=h3(q); vec3 f=fract(n*150.0)-0.5; k+=step(0.9935,r)*smoothstep(0.32,0.0,length(f))*smoothstep(0.08,0.35,h); }
      gl_FragColor=vec4(k,1.0);
      #include <colorspace_fragment>
      }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(950, 32, 18), skyMat); sky.renderOrder = -10; scene.add(sky);
  { const es = new THREE.Scene(), s2 = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 14), skyMat); es.add(s2); const gr = new THREE.Mesh(new THREE.CircleGeometry(40, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(H.a).multiplyScalar(0.7) })); gr.rotation.x = -Math.PI / 2; gr.position.y = -2; es.add(gr);
    if (city) for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 9), new THREE.MeshBasicMaterial({ color: [0xff3fa4, 0x35e0ff, 0xffb13d, 0x9a6bff][i % 4], side: 2 })); const q = i / 10 * 6.283; m.position.set(Math.cos(q) * 16, 4, Math.sin(q) * 16); m.lookAt(0, 3, 0); es.add(m); }
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(es, 0.03); scene.environment = rt.texture; scene.environmentIntensity = city ? 0.95 : 0.75; trash.push(rt); pm.dispose(); }
  scene.add(new THREE.HemisphereLight(...H.hemi));
  const sun = new THREE.DirectionalLight(H.sun, H.sunI); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035; scene.add(sun, sun.target);
  const sunOff = new THREE.Vector3(...H.sunDir).normalize().multiplyScalar(60); if (canyon) sunOff.set(-26, 36, 20); if (coast) sunOff.set(30, 44, 12); if (city) sunOff.set(18, 50, 14);

  /* clouds and far hills travel with the camera */
  const far = new THREE.Group(); scene.add(far);
  { const r = rng(31); for (let i = 0; i < 16; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx.cloud, color: H.cloud, opacity: H.cloudA * (0.6 + r() * 0.4), fog: false, depthWrite: false })); const q = r() * 6.283, d = 640 + r() * 160; m.position.set(Math.cos(q) * d, 120 + r() * 210, Math.sin(q) * d); const k = 170 + r() * 230; m.scale.set(k, k * 0.42, 1); m.renderOrder = -9; far.add(m); } }
  for (const [rad, hgt, col, seed] of [[800, city ? 170 : 120, H.far1, 5], [620, city ? 130 : 78, H.far2, 9]]) {
    const r = rng(seed), pos = [], seg = city ? 150 : 120, hs = []; let level = 0.4, left = 0;
    for (let i = 0; i < seg; i++) { if (city) { hs.push((0.2 + Math.pow(r(), 2) * 0.8) * hgt); continue; } if (coast) { hs.push((0.18 + 0.5 * nA(i / 7 + seed) + 0.2 * nB(i / 3)) * hgt); continue; } if (left-- <= 0) { level = r() < 0.35 ? 0.12 + r() * 0.15 : 0.45 + r() * 0.55; left = 2 + r() * 9; } hs.push(level * hgt * (0.94 + r() * 0.08)); }
    for (let i = 0; i < seg; i++) { const a = i / seg * 6.2832, b = (i + 1) / seg * 6.2832, h1 = hs[i], h2 = city ? h1 : hs[(i + 1) % seg], X = q => Math.cos(q) * rad, Z = q => Math.sin(q) * rad; pos.push(X(a), -90, Z(a), X(b), -90, Z(b), X(b), h2, Z(b), X(a), -90, Z(a), X(b), h2, Z(b), X(a), h1, Z(a)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, side: 2, fog: false })); m.renderOrder = -8; far.add(m);
  }

  /* ---- shape of the land ---- */
  let low = 1e9; for (let s = 0; s < n; s += 5) low = Math.min(low, T.elev(s)); const SEA = low - 5.5;
  const pads = [...T.pits.map(q => q.s), T.finish + 34];                                   // flat ground for buildings on the right
  const flatAt = (s, o) => { let k = 0; if (o > 0) for (const c of pads) k = Math.max(k, smooth((44 - Math.abs(s - c)) / 14) * smooth((34 - o) / 8)); return k; };
  const wall = s => { let k = 0; for (const c of T.curves) k = Math.max(k, clamp(Math.min((s - c.a + 30) / 40, (c.b + 30 - s) / 40), 0, 1)); return k; };
  const other = []; for (let s = 0; s < n; s += 9) other.push([s, T.x(s), T.z(s), T.elev(s)]);
  const nearOther = (s, x, z) => { let d = 1e9, y = 0; for (const q of other) if (Math.abs(q[0] - s) > 150) { const e = (q[1] - x) ** 2 + (q[2] - z) ** 2; if (e < d) { d = e; y = q[3]; } } return [Math.sqrt(d), y]; };
  const landH = (s, o) => {
    const a = Math.abs(o), side = o < 0 ? 0 : 200; if (a < 7) return a > 5.6 ? -0.05 : -0.03; const q = a - 7; let h;
    if (city) h = 0.02;
    else if (coast) {
      const roll = nA(s / 44 + side) * 0.7 + nB(s / 15 + side + a * 0.1) * 0.3;
      if (o > 0) { const e = SEA - 2.5 - T.elev(s); h = (roll - 0.4) * Math.min(1.2, q * 0.12); h += (e - h) * smooth((a - 13 - nB(s / 24) * 7) / 26); }
      else h = Math.pow(q / 100, 1.1) * 62 * (0.3 + roll) + smooth((q - 4) / 14) * 2.4 * nB(s / 17);
    } else {
      const w = wall(s), roll = nA(s / 38 + side) * 0.7 + nB(s / 13 + side + a * 0.11) * 0.3;
      h = Math.pow(q / 100, 1.15) * 46 * (0.25 + roll) + q * 0.03 * nC(s / 6 + a); h += w * smooth((q - 4 - nB(s / 21 + side) * 5) / 9) * (8 + 13 * nA(s / 27 + 90 + side)); h += w * smooth((q - 23) / 13) * 10 * nD(s / 19 + side);
    }
    return h * (1 - flatAt(s, o));
  };
  const inside = (s, o) => { const k = T.k(s); if (k * o <= 0) return o; const lim = 0.8 / Math.abs(k); return Math.abs(o) > lim ? Math.sign(o) * (lim + (Math.abs(o) - lim) * 0.02) : o; };
  const spot = (s, o, out) => { const cs = clamp(s, 0, n - 1), oo = inside(cs, o), h = landH(cs, o); P(cs, oo, h, out); if (s !== cs) { const th = T.theta(cs), d = s - cs; out.x += Math.sin(th) * d; out.z -= Math.cos(th) * d; } if (Math.abs(o) > 24) { const [d, y] = nearOther(cs, out.x, out.z), q = Math.max(0, d - 20) * 0.55; out.y = clamp(out.y, y - 0.4 - q * 0.8, y - 0.4 + q); } return out; };

  { /* ---- ground ---- */
    const offs = [-150, -112, -84, -62, -46, -35, -27, -21, -16.5, -13, -10.4, -8.4, -6.6, -5.05, 5.05, 6.6, 8.4, 10.4, 13, 16.5, 21, 27, 35, 46, 62, 84, 112, 150], W = offs.length, ca = new THREE.Color(H.a), cb = new THREE.Color(H.b), cr = H.rock.map(c => new THREE.Color(c)), t = new THREE.Color(), sand = new THREE.Color('#ecd9a6'), walk = new THREE.Color('#8b86a3');
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: tx.grain }), STEP = 4, CH = 120;
    for (let s0 = -48; s0 < n + 40; s0 += CH) {
      const rows = CH / STEP + 1, pos = [], col = [], uv = [], idx = [];
      for (let i = 0; i < rows; i++) { const s = s0 + i * STEP; for (const o of offs) {
        spot(s, o, v); pos.push(v.x, v.y, v.z); uv.push(v.x / 7, v.z / 7); const h = v.y - T.elev(clamp(s, 0, n - 1)), a = Math.abs(o);
        t.copy(ca).lerp(cb, clamp(nB(s / 11 + o * 0.7) * 1.2 - 0.1, 0, 1));
        if (canyon && h > 1.4) { const st = nC(v.y * 0.4 + 40); t.lerp(st > 0.6 ? cr[2] : st < 0.32 ? cr[0] : cr[1], Math.min(1, (h - 1.4) / 3)); }
        if (coast) { if (v.y < SEA + 2.2) t.lerp(sand, smooth((SEA + 2.4 - v.y) / 1.2)); else if (h > 7) t.lerp(cr[1], smooth((nD(s / 9 + o) - 0.5) * 3)); }
        if (city && a < 13) t.copy(walk);
        t.offsetHSL(0, 0, (nD(s / 4 + o * 3) - 0.5) * 0.045); col.push(t.r, t.g, t.b); } }
      for (let i = 0; i < rows - 1; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; if ((i + j) & 1) idx.push(a, b, c, b, d, c); else idx.push(a, b, d, a, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); add(g, mat);
    }
  }

  /* ---- sea ---- */
  let water = null;
  if (coast) {
    const wn = canvasTex(256, 256, (g, w, h) => { const im = g.createImageData(w, h), f = (x, y) => { let s = 0; for (const [a, b, q] of [[3, 1, 0], [-2, 4, 1.7], [5, -3, 4.1], [1, 6, 2.2], [-6, -5, 0.6]]) s += Math.sin((x * a + y * b) / 256 * 6.2832 + q) / Math.hypot(a, b) * 2.4; return s; }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; im.data[i] = 128 + (f(x + 1, y) - f(x - 1, y)) * 520; im.data[i + 1] = 128 + (f(x, y + 1) - f(x, y - 1)) * 520; im.data[i + 2] = 255; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); }, true); wn.colorSpace = THREE.NoColorSpace; wn.repeat.set(90, 90);
    water = new THREE.Mesh(new THREE.PlaneGeometry(1900, 1900), std(0x1c7f9f, { roughness: 0.16, metalness: 0.1, normalMap: wn, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 1.5 })); water.rotation.x = -Math.PI / 2; water.position.y = SEA; water.receiveShadow = false; world.add(water);
  }

  { /* ---- road ---- */
    const pave = canvasTex(512, 1024, (g, w, h) => { g.fillStyle = H.pave; g.fillRect(0, 0, w, h); speckle(g, w, h, 5200, ['rgba(255,255,255,.10)', 'rgba(0,0,0,.16)', 'rgba(255,255,255,.06)'], 3, 2.4); for (const x of [0.27, 0.73]) { const q = g.createLinearGradient((x - 0.1) * w, 0, (x + 0.1) * w, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.5, 'rgba(0,0,0,.16)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect((x - 0.1) * w, 0, 0.2 * w, h); } g.fillStyle = city ? '#dcd8ff' : '#f7ead0'; g.fillRect(22, 0, 11, h); g.fillRect(w - 33, 0, 11, h); g.fillStyle = city ? '#ff5fb0' : '#ffc24a'; g.fillRect(w / 2 - 7, 90, 14, h * 0.42); }, true);
    const dirt = canvasTex(512, 1024, (g, w, h) => { g.fillStyle = H.dirt[0]; g.fillRect(0, 0, w, h); for (const x of [0.3, 0.62]) { const q = g.createLinearGradient((x - 0.09) * w, 0, (x + 0.09) * w, 0); q.addColorStop(0, 'rgba(110,62,36,0)'); q.addColorStop(0.5, 'rgba(110,62,36,.42)'); q.addColorStop(1, 'rgba(110,62,36,0)'); g.fillStyle = q; g.fillRect((x - 0.09) * w, 0, 0.18 * w, h); } speckle(g, w, h, 3600, [H.dirt[1], H.dirt[2], 'rgba(255,255,255,.18)', 'rgba(70,35,20,.25)'], 8, 4.2); for (const x of [0, 1]) { const q = g.createLinearGradient(x * w, 0, x ? w - 60 : 60, 0); q.addColorStop(0, H.a); q.addColorStop(1, 'rgba(200,120,70,0)'); g.fillStyle = q; g.fillRect(x ? w - 60 : 0, 0, 60, h); } }, true);
    const mats = [lam(0xffffff, { map: dirt }), std(0xffffff, { map: pave, roughness: city ? 0.34 : 0.82, metalness: city ? 0.25 : 0, envMapIntensity: city ? 1.5 : 0.5 })];
    const strip = (s1, s2, mat) => { const pos = [], uv = [], idx = []; let q = 0; for (let s = s1; ; s = Math.min(s2, s + 2)) { for (const [o, u] of [[-HALF - 0.15, 0], [0, 0.5], [HALF + 0.15, 1]]) { P(s, o, 0.03, v); pos.push(v.x, v.y, v.z); uv.push(u, s / 13); } if (q) for (const j of [0, 1]) { const b = (q - 1) * 3 + j; idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } q++; if (s >= s2) break; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); add(g, mat); };
    let a = 0; for (let s = 1; s <= n; s++) if (s === n || T.surf[s] !== T.surf[a] || s - a >= 140) { strip(a, s, mats[T.surf[a]]); a = s; }
    if (city) for (const o of [-5.4, 5.4]) { const pos = [], idx = []; let q = 0; for (let s = 0; s <= n; s += 4) { for (const [d, y] of [[-0.2, 0.02], [-0.2, 0.17], [0.2, 0.17], [0.2, 0.02]]) { P(Math.min(s, n - 1), o + d, y, v); pos.push(v.x, v.y, v.z); } if (q) for (let j = 0; j < 3; j++) { const b = (q - 1) * 4 + j; idx.push(b, b + 1, b + 4, b + 1, b + 5, b + 4); } q++; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(g, lam(0xa7a1c4, { side: 2 })); }
  }

  /* ---- ramps ---- */
  const inkM = std(C.ink, { roughness: 0.5, side: 2 }), limeG = glowM(H.night ? 0xff5fd2 : C.lime);
  { const plank = canvasTex(512, 512, (g, w, h) => { g.fillStyle = city ? '#4d4870' : '#ecd4a8'; g.fillRect(0, 0, w, h); const r = rng(5); for (let y = 0; y < h; y += 64) { g.fillStyle = `rgba(${city ? '20,15,50' : '130,84,48'},${0.05 + r() * 0.2})`; g.fillRect(0, y, w, 61); for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(90,55,30,.12)'; g.fillRect(r() * w, y + r() * 58, 60 + r() * 160, 1.6); } g.fillStyle = 'rgba(40,20,20,.6)'; g.fillRect(0, y + 61, w, 3); } g.strokeStyle = city ? '#ff5fd2' : '#ff5a3c'; g.lineWidth = 42; for (const y of [192, 448]) { g.beginPath(); g.moveTo(116, y + 60); g.lineTo(256, y - 80); g.lineTo(396, y + 60); g.stroke(); } }, true);
    const top = std(0xffffff, { map: plank, roughness: 0.75 });
    for (const r of T.ramps) {
      const N = 18, tp = [], uv = [], ti = [], sd = [], w = HALF + 0.05, h = u => r.h * Math.pow(u, 1.7) + 0.05;
      for (let i = 0; i <= N; i++) { const u = i / N, s = r.s0 + u * r.len; for (const [o, uu] of [[-w, 0], [w, 1]]) { P(s, o, h(u), v); tp.push(v.x, v.y, v.z); uv.push(uu, u * r.len / 9); } if (i) { const b = (i - 1) * 2; ti.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
      const q = (s, o, y) => { P(s, o, y, v); sd.push(v.x, v.y, v.z); }, e = r.s0 + r.len;
      for (let i = 0; i < N; i++) { const u1 = i / N, u2 = (i + 1) / N, s1 = r.s0 + u1 * r.len, s2 = r.s0 + u2 * r.len; for (const o of [-w, w]) { q(s1, o, 0); q(s2, o, 0); q(s2, o, h(u2)); q(s1, o, 0); q(s2, o, h(u2)); q(s1, o, h(u1)); } }
      q(e, -w, 0); q(e, w, 0); q(e, w, h(1)); q(e, -w, 0); q(e, w, h(1)); q(e, -w, h(1));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ti); g.computeVertexNormals(); add(g, top);
      const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.Float32BufferAttribute(sd, 3)); gs.computeVertexNormals(); add(gs, inkM, true);
      const lip = add(new THREE.BoxGeometry(w * 2, 0.16, 0.22), limeG); lip.position.copy(P(e, 0, r.h, v)); lip.rotation.y = -T.theta(e);
      for (const o of [-w - 0.7, w + 0.7]) { const hh = r.h + 3.4, f = add(new THREE.CylinderGeometry(0.06, 0.06, hh, 8), inkM, true), fl = add(new THREE.PlaneGeometry(0.8, 2.3), glowM(H.night ? 0xff5fd2 : C.lime, { side: 2 })); f.position.copy(P(e, o, hh / 2, v)); fl.position.copy(P(e, o + Math.sign(o) * 0.45, hh - 1.2, v)); fl.rotation.y = -T.theta(e); }
    } }

  /* ---- signs and buildings ---- */
  const sign = (text, w, h, bg, fg, o = {}) => { const px = 128 / h, t = canvasTex(Math.round(w * px * 1.6), Math.round(h * px * 1.6), (c, cw, ch) => { c.fillStyle = bg; c.fillRect(0, 0, cw, ch); if (o.edge) { c.strokeStyle = o.edge; c.lineWidth = ch * 0.06; c.strokeRect(ch * 0.08, ch * 0.08, cw - ch * 0.16, ch * 0.84); } c.font = `italic 800 ${ch * (o.size || 0.7)}px Ride, "Arial Narrow", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fg; const mw = cw - ch * 0.4; c.fillText(text, cw / 2, ch * 0.545, mw); }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowM(0xffffff, { map: t, side: o.side || 0 })); };
  const glow = (color, size, op = 0.8) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx.glow, color, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); s.scale.setScalar(size); return s; };
  const box = (G, w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; G.add(q); return q; };
  const put = (G, s, o) => { P(s, o, 0, v); G.position.copy(v); G.rotation.y = -T.theta(s); world.add(G); return G; };   // local: +x right of the road, -z forward
  { const arch = (s, text, bg, fg) => { const G = new THREE.Group(); for (const o of [-6.7, 6.7]) box(G, 0.5, 6.7, 0.5, o, 3.35, 0, inkM); box(G, 13.9, 1.8, 0.35, 0, 6.3, 0, inkM); const q = sign(text, 13.4, 1.5, bg, fg); q.position.set(0, 6.3, 0.19); G.add(q); put(G, s, 0); }; arch(16, 'RIDE', '#c8f032', '#1b1a2b'); arch(T.finish, 'YOU MADE IT', '#ff5a3c', '#fff3dc'); }

  /* charging stations with a garage */
  const chargers = [];
  { const white = std(0xf3efe6, { roughness: 0.4 }), dark = std(0x26243a, { roughness: 0.4, metalness: 0.3 }), pad = std(city ? 0x3a3752 : 0x76717c, { roughness: 0.85 }), cy = glowM(C.cyan), glass = std(0x9fd8e8, { roughness: 0.08, metalness: 0.5, emissive: 0xffc56b, emissiveIntensity: H.night ? 0.7 : 0.22 }), door = std(C.coral, { roughness: 0.5 });
    for (const q of T.pits) { const G = new THREE.Group();
      const base = box(G, 17, 0.12, 34, 8.2, 0.0, 0, pad); base.castShadow = false;
      box(G, 8.4, 0.34, 11, 4.6, 4.7, 0, white); box(G, 8.6, 0.16, 11.2, 4.6, 4.47, 0, cy); for (const z of [-4.2, 4.2]) box(G, 0.3, 4.6, 0.3, 7.2, 2.3, z, dark);
      const top = sign('CHARGE', 7, 1.3, '#1b1a2b', '#4df0ff', { edge: '#4df0ff' }); top.position.set(4.6, 5.65, 5.6); G.add(top); const t2 = top.clone(); t2.position.set(0.33, 5.65, 0); t2.rotation.y = -Math.PI / 2; t2.scale.setScalar(1.15); G.add(t2); box(G, 0.12, 1.55, 8.2, 0.42, 5.65, 0, dark); box(G, 7.2, 1.45, 0.12, 4.6, 5.65, 5.5, dark);
      for (const z of [-2.6, 1.4]) { const b = box(G, 0.62, 1.75, 0.5, 3.2, 0.94, z, white); box(G, 0.04, 0.5, 0.34, 2.88, 1.35, z, cy); box(G, 0.66, 0.12, 0.54, 3.2, 1.84, z, dark); const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(2.9, 1.0, z + 0.2), new THREE.Vector3(2.4, 0.35, z + 0.5), new THREE.Vector3(1.9, 0.5, z + 0.7), new THREE.Vector3(1.5, 0.75, z + 0.7)]), 16, 0.035, 7), dark); if (z > 0) G.add(c); }
      box(G, 7.5, 4.6, 13, 14.2, 2.3, 0, city ? dark : std(0xefe3cc, { roughness: 0.8 })); box(G, 7.9, 0.4, 13.4, 14.2, 4.75, 0, dark); for (let i = 0; i < 7; i++) box(G, 0.1, 0.42, 4.6, 10.42, 0.45 + i * 0.47, 3, door); box(G, 0.12, 2.1, 5, 10.42, 1.9, -3.2, glass); box(G, 0.16, 0.14, 5.3, 10.4, 3.02, -3.2, dark);
      const gs = sign('GARAGE', 5.6, 1.0, '#ff5a3c', '#fff3dc'); gs.rotation.y = -Math.PI / 2; gs.position.set(10.3, 4.02, 3); G.add(gs);
      if (H.night) { const g1 = glow(C.cyan, 13, 0.32); g1.position.set(3.4, 4, 0); G.add(g1); }
      chargers.push(put(G, q.s, 5.4)); } }

  /* the place at the end */
  { const G = new THREE.Group(), dark = std(0x26243a, { roughness: 0.4 }), steel = std(0xdfe4ea, { roughness: 0.22, metalness: 0.85 }), warm = glowM(0xffd58a), s = T.finish + 34;
    if (canyon) { box(G, 13, 0.2, 40, 9, 0, 0, std(0x7c6a62)); box(G, 8, 3.7, 19, 12, 1.95, 0, steel); for (const y of [0.7, 3.2]) box(G, 8.15, 0.16, 19.15, 12, y, 0, std(C.coral)); box(G, 8.06, 1.35, 17, 11.99, 2.05, 0, warm); for (let i = -4; i <= 4; i++) box(G, 8.12, 1.4, 0.14, 12, 2.05, i * 2.1, dark); box(G, 9, 0.35, 20, 12, 3.95, 0, std(C.coral)); const q = sign('MESA DINER', 12, 2.3, '#1b1a2b', '#ff8a5c', { edge: '#ffd23d' }); q.position.set(7.7, 5.4, 0); q.rotation.y = -Math.PI / 2 + 0.25; G.add(q); const f = sign('EAT', 2.6, 2.6, '#ffd23d', '#1b1a2b', { side: 2, size: 0.5 }); f.position.set(6.2, 8.6, 12); G.add(f); box(G, 0.25, 7.6, 0.25, 6.2, 3.8, 12, dark); }
    if (coast) { const wood = std(0xe0b67a, { roughness: 0.8 }), teal = std(0x2aa7a0); box(G, 14, 0.25, 22, 10, 0.1, 0, std(0xc49a63)); box(G, 7, 3.6, 12, 12.5, 2, 0, wood); for (const d of [-1, 1]) { const r = box(G, 4.7, 0.25, 13.4, 12.5 + d * 2.05, 4.75, 0, teal); r.rotation.z = -d * 0.5; } box(G, 0.1, 1.5, 5, 8.95, 2, 1.5, warm); const q = sign('SURF SHACK', 9.5, 1.7, '#fff3dc', '#1f7fd0', { edge: '#ff5a3c' }); q.position.set(8.4, 4.9, 0); q.rotation.y = -Math.PI / 2 + 0.2; G.add(q); for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.7, 6, 14), std([0xff5a3c, 0xffd23d, 0x4df0ff, 0x2747d9, 0xff5fd2][i], { roughness: 0.25 })); b.scale.z = 0.16; b.position.set(8.4, 1.5, -5.4 - i * 0.85); b.rotation.set(0, Math.PI / 2, -0.16); b.castShadow = true; G.add(b); }
      const L = new THREE.Group(); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(2.5 - i * 0.3 - 0.3, 2.5 - i * 0.3, 4, 20), std(i % 2 ? C.coral : 0xfffaf0)); m.position.y = 2 + i * 4; m.castShadow = true; L.add(m); } const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.8, 14), warm); lamp.position.y = 20.9; const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.4, 16), std(C.coral)); cap.position.y = 22.5; L.add(lamp, cap); const g1 = glow(0xfff0b0, 12, 0.6); g1.position.y = 21; L.add(g1); L.position.set(27, -1.5, -30); G.add(L); }
    if (city) { box(G, 12, 15, 26, 13.5, 7.5, 0, std(0x2b2745, { roughness: 0.5 })); box(G, 0.15, 3, 22, 7.45, 1.9, 0, glowM(0xffb86b)); for (let i = -5; i <= 5; i++) box(G, 0.2, 3.1, 0.25, 7.42, 1.9, i * 2, dark); for (const y of [3.7, 14.8]) box(G, 12.2, 0.22, 26.2, 13.5, y, 0, glowM(0xff5fd2)); const q = sign('ARCADE', 15, 4, '#14122a', '#4df0ff', { edge: '#ff5fd2' }); q.position.set(7.2, 8.2, 0); q.rotation.y = -Math.PI / 2 + 0.22; G.add(q); const g1 = glow(0xff5fd2, 26, 0.4); g1.position.set(6, 8, 0); G.add(g1); }
    put(G, s, 5.2); }

  /* ---- plants, rocks and posts, drawn many at a time ---- */
  const paint = (g, hex, hex2) => { const a = new THREE.Color(hex), b = new THREE.Color(hex2 || hex), p = g.attributes.position, arr = new Float32Array(p.count * 3), t = new THREE.Color(); g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y - y0 || 1; for (let i = 0; i < p.count; i++) { t.copy(a).lerp(b, (p.getY(i) - y0) / y1).toArray(arr, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g; };
  const mv = (g, x, y, z) => g.translate(x, y, z), clean = g => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; };
  const rough = (g, k, seed) => { const p = g.attributes.position, m = new Map(), r = rng(seed); for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map(q => q.toFixed(2)).join(); if (!m.has(key)) m.set(key, [1 + (r() - 0.5) * k, 1 + (r() - 0.5) * k * 0.7, 1 + (r() - 0.5) * k]); const q = m.get(key); p.setXYZ(i, p.getX(i) * q[0], p.getY(i) * q[1], p.getZ(i) * q[2]); } g.computeVertexNormals(); return g; };
  const LF = canyon ? ['#24513f', '#4f8a5e', '#7aa35a'] : ['#1f5a3a', '#3f8f4c', '#8fc25a'];
  const pine = mergeGeometries([paint(clean(mv(new THREE.CylinderGeometry(0.13, 0.26, 1.7, 8), 0, 0.85, 0)), '#4a2f27', '#6d4a3a'), ...[[1.75, 2.0, 2.2], [1.45, 1.9, 3.2], [1.12, 1.75, 4.2], [0.78, 1.6, 5.15], [0.42, 1.3, 6.0]].map(([r, h, y], i) => paint(rough(clean(mv(new THREE.ConeGeometry(r, h, i < 3 ? 9 : 7, 1, false), 0, y, 0)), 0.22, i + 2), LF[0], LF[1]))]);
  const bush = mergeGeometries([[0.55, 0, 0.34, 0, 1], [0.42, 0.52, 0.25, 0.2, 0], [0.38, -0.44, 0.24, -0.15, 0]].map(([r, x, y, z, q], i) => paint(rough(clean(mv(new THREE.IcosahedronGeometry(r, q), x, y, z)), 0.2, i + 9), LF[0], LF[2])));
  const rock = paint(rough(clean(new THREE.IcosahedronGeometry(1, 1)), 0.42, 44), H.rock[0], H.rock[2]);
  const post = mergeGeometries([paint(clean(mv(new THREE.CylinderGeometry(0.07, 0.08, 1.0, 8), 0, 0.5, 0)), '#fff3dc'), paint(clean(mv(new THREE.CylinderGeometry(0.085, 0.085, 0.2, 8), 0, 0.82, 0)), city ? '#4df0ff' : '#ff5a3c')]);
  const leafQ = (len, w, rx, ry) => { const g = new THREE.PlaneGeometry(w, len, 1, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + len / 2) / len; p.setXYZ(i, p.getX(i) * (1 - t * 0.85) * (0.4 + Math.sin(Math.min(1, t * 1.3) * 2) * 0.8), t * len * 0.35 - t * t * len * 0.62, t * len * 0.92); } g.rotateX(rx); g.rotateY(ry); return g; };
  const palm = mergeGeometries([...[0, 1, 2, 3, 4].map(i => paint(clean(mv(new THREE.CylinderGeometry(0.15 - i * 0.012, 0.19 - i * 0.012, 1.45, 8), Math.pow(i / 4, 2) * 0.8, 0.7 + i * 1.32, 0)), '#8a6a48', '#b08a60')), ...Array.from({ length: 10 }, (_, i) => paint(clean(mv(leafQ(2.9 + (i % 3) * 0.35, 0.8, 0, i * 0.628), 0.85, 6.55, 0)), '#6fae4a', '#2f7a3f'))]);
  const lampG = mergeGeometries([paint(clean(mv(new THREE.CylinderGeometry(0.08, 0.13, 7, 8), 0, 3.5, 0)), '#2b2844'), paint(clean(mv(new THREE.BoxGeometry(2.2, 0.12, 0.16), 1.05, 6.95, 0)), '#2b2844'), paint(clean(mv(new THREE.BoxGeometry(0.9, 0.08, 0.26), 1.75, 6.86, 0)), '#fff1c4')]);
  const cactus = mergeGeometries([[0, 1.7, 0, 0.3, 2.8, 0], [0.62, 2.1, 0, 0.19, 1.2, 0], [-0.58, 1.75, 0, 0.18, 1.0, 0]].map(([x, y, z, r, l]) => paint(clean(mv(new THREE.CapsuleGeometry(r, l, 2, 7), x, y, z)), '#3a7350', '#6fa663')).concat([[0.32, 1.55], [-0.3, 1.3]].map(([x, y]) => paint(clean(mv(new THREE.CapsuleGeometry(0.15, 0.4, 2, 6).rotateZ(1.57), x, y, 0)), '#3a7350'))));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: 2 }), r = rng(77), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const scatter = (geo, list, cast, m = mat, rgb) => { const G = new Map(); for (const it of list) { const k = it.s / 170 | 0; if (!G.has(k)) G.set(k, []); G.get(k).push(it); } for (const arr of G.values()) { const im = new THREE.InstancedMesh(geo, m, arr.length); arr.forEach((it, i) => { spot(it.s, it.o, v); v.y += it.h || 0; Q.setFromAxisAngle(Y, it.r); S.set(it.k * (it.sx || 1), it.k * (it.sy || 1), it.k); im.setMatrixAt(i, M.compose(v, Q, S)); if (rgb) im.setColorAt(i, rgb(it)); }); im.castShadow = !!cast; im.receiveShadow = false; im.computeBoundingSphere(); world.add(im); } };
  const okIn = (s, o) => { const k = T.k(s); return !(k * o > 0 && Math.abs(o) > 0.7 / Math.abs(k)); };
  const clear = (s, o) => okIn(s, o) && flatAt(s, o) < 0.05 && (Math.abs(o) < 26 || nearOther(s, ...(spot(s, o, v), [v.x, v.z]))[0] > 24);
  const many = (N, near, wide, pow, fn) => { const L = []; for (let i = 0; i < N; i++) { const s = r() * (n - 4) + 2, o = (r() < 0.5 ? -1 : 1) * (near + Math.pow(r(), pow) * wide); if (clear(s, o)) { const q = fn(s, o); if (q) L.push(Object.assign({ s, o, r: r() * 6.3, k: 1 }, q)); } } return L; };
  const land = (s, o) => spot(s, o, v).y > SEA + 1;
  if (!city) {
    scatter(pine, many(coast ? 1250 : 800, 12, 90, 1.4, (s, o) => (coast && o > 0) || (canyon && wall(s) > 0.3 && Math.abs(o) < 30) ? null : { h: -0.25, k: 0.75 + r() * 0.95 }), true);
    scatter(bush, many(1000, 7.4, 30, 2, (s, o) => land(s, o) ? { h: -0.05, k: 0.5 + r() * 0.8 } : null));
    scatter(rock, many(coast ? 420 : 620, 9.8, 48, 1.7, () => ({ h: -0.1, k: 0.35 + Math.pow(r(), 2.6) * 2.7, sy: 0.6 + r() * 0.7, sx: 0.8 + r() * 0.7 })), true);
    if (canyon) scatter(cactus, many(260, 9, 40, 1.6, s => wall(s) > 0.3 ? null : { h: -0.1, k: 0.7 + r() * 0.8 }), true);
    if (coast) scatter(palm, many(420, 9, 20, 1.3, (s, o) => o > 0 && land(s, o) ? { h: -0.2, k: 0.85 + r() * 0.5 } : null), true);
    const tg = mergeGeometries([0, 1.05, 2.1].map(q => new THREE.PlaneGeometry(0.95, 0.7).translate(0, 0.33, 0).rotateY(q))), c1 = new THREE.Color(coast ? '#7fb84c' : '#d9b45f'), c2 = new THREE.Color(coast ? '#a8d068' : '#a9a552'), tc = new THREE.Color();
    scatter(tg, many(coast ? 4400 : 3200, 5.7, 20, 1.7, (s, o) => land(s, o) ? { h: -0.04, k: 0.6 + r() * 0.8 } : null), false, new THREE.MeshLambertMaterial({ map: tx.tuft, alphaTest: 0.45, side: 2 }), () => tc.copy(c1).lerp(c2, r()));
  }
  const free = s => !T.ramps.some(q => s > q.s0 - 4 && s < q.s0 + q.len + 3) && !T.pits.some(q => Math.abs(s - q.s) < 20), posts = [], lamps = [];
  for (let s = 24; s < n - 4; s += city ? 12 : 9) if (free(s)) for (const o of [-6.15, 6.15]) posts.push({ s, o, r: 0, k: 1 }); scatter(post, posts);
  if (city) {
    for (let s = 40; s < n - 20; s += 34) for (const o of [-7.4, 7.4]) if (flatAt(s, o) < 0.05) lamps.push({ s, o, r: -T.theta(s) + (o > 0 ? Math.PI : 0), k: 1 }); scatter(lampG, lamps);
    const gp = []; for (const q of lamps) { const th = T.theta(q.s); P(q.s, q.o - Math.sign(q.o) * 1.75, 6.8, v); gp.push(v.x, v.y, v.z); } const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); world.add(new THREE.Points(pg, new THREE.PointsMaterial({ map: tx.glow, color: 0xffdf9e, size: 5, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
    /* pools of light on the street */
    const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tx.glow, color: 0xffc98a, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }), lamps.length); lamps.forEach((q, i) => { P(q.s, q.o - Math.sign(q.o) * 2.6, 0.06, v); pool.setMatrixAt(i, M.makeTranslation(v.x, v.y, v.z)); }); pool.frustumCulled = false; world.add(pool);
    /* buildings: windows line up because the picture is measured in meters */
    const win = (seed, base, lit) => { const L = canvasTex(256, 256, (g, w, h) => { const q = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const on = q() < 0.46; g.fillStyle = on ? lit[q() * lit.length | 0] : 'rgba(10,10,34,.85)'; g.globalAlpha = on ? 0.55 + q() * 0.45 : 1; g.fillRect(x * 32 + 6, y * 32 + 7, 20, 19); g.globalAlpha = 1; } }, true); return new THREE.MeshLambertMaterial({ map: L, emissiveMap: L, emissive: 0xffffff, emissiveIntensity: 0.62 }); };
    const wm = [win(1, '#2c2750', ['#ffd58a', '#ffe9b8', '#8fd8ff']), win(2, '#3a2450', ['#ffb36b', '#ff8fcf', '#ffe2a0']), win(3, '#1f2c52', ['#a8e6ff', '#fff0c4', '#7ab4ff'])], roof = lam(0x231f3d), geos = [[], [], []], roofs = [];
    const tower = (s, o, w, h, d, k) => { const th = T.theta(clamp(s, 0, n - 1)); spot(s, o, v); const base = v.clone(), g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, nn = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const side = Math.abs(nn.getX(i)) > 0.5; u.setXY(i, Math.abs(nn.getY(i)) > 0.5 ? 0.01 : (side ? p.getZ(i) : p.getX(i)) / 17 + k * 0.37, (p.getY(i) + h / 2) / 17); } g.rotateY(-th); g.translate(base.x, base.y + h / 2 - 0.3, base.z); geos[k % 3].push(Object.assign(g, { s })); };
    for (const sd of [-1, 1]) for (let s = -20; s < n + 20;) { const w = 12 + r() * 12, c = s + w / 2, o = sd * (17 + r() * 3); if (flatAt(clamp(c, 0, n), Math.abs(o)) < 0.02 || sd < 0) { if (okIn(clamp(c, 0, n - 1), o * 1.3)) tower(c, o, 13, 9 + Math.pow(r(), 1.7) * 38, w - 0.8, r() * 9 | 0); } if (r() < 0.75) { const o2 = sd * (42 + r() * 16); if (clear(clamp(c, 2, n - 2), o2) && okIn(clamp(c, 0, n - 1), o2 * 1.2)) tower(c, o2, 18, 26 + r() * 62, w + 4, r() * 9 | 0); } s += w; }
    geos.forEach((L, i) => { const by = new Map(); for (const g of L) { const k = Math.floor(g.s / 260); if (!by.has(k)) by.set(k, []); by.get(k).push(g); } for (const a of by.values()) add(mergeGeometries(a), wm[i]); });
    const names = ['PIZZA', 'TACOS', 'SKATE', 'RECORDS', 'NOODLES', 'CINEMA', 'COMICS', 'BURGERS', 'MUSIC', 'BIKES'], cols = [['#ff5fd2', '#1a0f2e'], ['#4df0ff', '#0e1b33'], ['#ffd23d', '#2a1433'], ['#5dff7a', '#10221f'], ['#ff7a4d', '#2a1022']];
    for (let s = 60, i = 0; s < n - 60; s += 46, i++) for (const sd of [-1, 1]) { if (sd > 0 && flatAt(s, 12) > 0) continue; if (r() < 0.25) continue; const c = cols[r() * cols.length | 0], q = sign(names[(i * 3 + (sd > 0 ? 1 : 0)) % names.length], 5.4, 1.5, c[1], c[0], { edge: c[0], side: 2 }); P(s, sd * (9.6), 4.2 + r() * 3.5, v); q.position.copy(v); q.rotation.y = -T.theta(s); world.add(q); }
  }

  /* arrow boards on the outside of each curve */
  { const mk = f => canvasTex(256, 128, (g, w, h) => { if (f) { g.translate(w, 0); g.scale(-1, 1); } g.fillStyle = '#1b1a2b'; g.fillRect(0, 0, w, h); g.strokeStyle = H.night ? '#ff5fd2' : '#c8f032'; g.lineWidth = 26; for (const x of [58, 148]) { g.beginPath(); g.moveTo(x, 18); g.lineTo(x + 46, 64); g.lineTo(x, 110); g.stroke(); } }), mr = glowM(0xffffff, { map: mk(false), side: 2 }), ml = glowM(0xffffff, { map: mk(true), side: 2 }), g1 = new THREE.PlaneGeometry(2.5, 1.25), g2 = new THREE.BoxGeometry(0.12, 1.3, 0.12);
    for (const c of T.curves) for (let s = c.a + 6; s < c.b; s += 18) { const o = -c.dir * 8; if (flatAt(s, o) > 0.05) continue; const m = add(g1, c.dir > 0 ? mr : ml); m.position.copy(P(s, o, 1.8, v)); m.rotation.y = -T.theta(s) - c.dir * 0.5; const l = add(g2, inkM); l.position.copy(P(s, o, 0.55, v)); } }

  return {
    scene, P, theme: H, sun, water, quality(q) { scene.fog.far = H.far * [1, 0.88, 0.72, 0.55][q]; sun.castShadow = q < 2; },
    update(cam, at, dt) { sky.position.copy(cam.position); far.position.set(cam.position.x, cam.position.y * 0.6, cam.position.z); sun.position.copy(at).add(sunOff); sun.target.position.copy(at); if (water) { water.position.x = cam.position.x; water.position.z = cam.position.z; const m = water.material.normalMap; m.offset.set(cam.position.x / 1900 * 90 + performance.now() * 0.00004, -cam.position.z / 1900 * 90 + performance.now() * 0.00003); } },
    dispose() { scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.userData.keep) for (const m of [].concat(o.material)) { if (m.map && !Object.values(shared).includes(m.map)) m.map.dispose(); m.dispose(); } }); trash.forEach(t => t.dispose()); }
  };
}

/* ---- the three doors for a question on the road ---- */
export const LANE_COL = ['#4df0ff', '#c8f032', '#ff7a4d'];
export function makeDoors() {
  const G = new THREE.Group(), ink = new THREE.MeshStandardMaterial({ color: C.ink, roughness: 0.45, metalness: 0.4 }), doors = [];
  for (const x of [-LANE * 1.5, -LANE / 2, LANE / 2, LANE * 1.5]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.6, 0.3), ink); m.position.set(x, 2.8, 0); m.castShadow = true; G.add(m); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(LANE * 3 + 0.25, 0.22, 0.36), ink); beam.position.y = 5.6; G.add(beam);
  LANE_COL.forEach((col, i) => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 176; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const x = (i - 1) * LANE, board = new THREE.Mesh(new THREE.PlaneGeometry(LANE - 0.3, 2.05), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); board.position.set(x, 4.45, 0.17);
    const film = new THREE.Mesh(new THREE.PlaneGeometry(LANE - 0.24, 3.35), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.2, side: 2, depthWrite: false, toneMapped: false })); film.position.set(x, 1.7, 0);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(LANE - 0.3, 34).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.1, depthWrite: false, toneMapped: false })); mat.position.set(x, 0.07, 17.2); G.add(board, film, mat); doors.push({ board, film, mat, cv, tex, col });
  });
  G.visible = false; G.traverse(o => { o.userData.keep = true; });
  return {
    G, show(T, P, s, nums) { P(s, 0, 0, G.position); G.rotation.y = -T.theta(s); G.visible = true; doors.forEach((d, i) => { const g = d.cv.getContext('2d'); g.fillStyle = '#1b1a2b'; g.fillRect(0, 0, 256, 176); g.strokeStyle = d.col; g.lineWidth = 12; g.strokeRect(6, 6, 244, 164); g.fillStyle = '#fff3dc'; g.font = 'italic 800 142px Ride, "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nums[i], 124, 96); d.tex.needsUpdate = true; d.film.visible = true; d.film.scale.set(1, 1, 1); }); this.pick(-1); },
    pick(i, right) { doors.forEach((d, j) => { d.film.material.opacity = right === j ? 0 : j === i ? 0.42 : 0.16; d.mat.material.opacity = right === j ? 0.55 : j === i ? 0.42 : 0.08; d.board.material.color.setScalar(i >= 0 && j !== i && right !== j ? 0.45 : 1); }); },
    hide() { G.visible = false; }
  };
}
