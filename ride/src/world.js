/* The places he rides through. Every shape, texture and sign is made here in code. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALF, EDGE } from './core.js';
import { TIERS } from './fx.js';
import { rng, noise1, clamp, smooth, canvasTex, speckle, common } from './tex.js';
import { makeBursts } from './props.js';
import { addLandmarks } from './landmarks.js';

export const C = { ink: 0x1b1a2b, lime: 0xc8f032, blue: 0x2747d9, cream: 0xfff3dc, coral: 0xff5a3c, cyan: 0x4df0ff };
export const LANE = 3.3;

const THEMES = {
  canyon: { sky: ['#2563a8', '#f2ae7d', '#ffd9a0'], sunDir: [-0.42, 0.2, -0.88], glow: [1, 0.56, 0.24], sun: 0xffd29a, sunI: 3.6, hemi: [0xc9deff, 0xc9713f, 1.15], fog: 0xefbd92, near: 110, far: 620, exp: 1.0, bloom: 0.55, cut: 1.05, tint: '#ffe9e4', cl: ['#fff0d8', '#d98a86'], cover: 0.5, lit: 1.35,
    a: '#c48058', b: '#dfac7c', rock: ['#8d4740', '#b46048', '#d58a62', '#ecbb90', '#c47556'], dust: '#dba679', far1: 0xcf8f80, far2: 0xbb6a55, dirt: ['#cd9a6c', '#94604a', '#e6bd90'], pave: '#4a4652' },
  coast: { sky: ['#1668c4', '#7cc6ec', '#dff3f5'], sunDir: [0.5, 0.42, -0.72], glow: [1, 0.9, 0.7], sun: 0xfff0d2, sunI: 3.4, hemi: [0xcfe9ff, 0x86a860, 1.25], fog: 0xcbe6ee, near: 130, far: 760, exp: 0.98, bloom: 0.5, cut: 1.08, tint: '#eef6ff', cl: ['#ffffff', '#a9c3d8'], cover: 0.53, lit: 1.25,
    a: '#5d8d4c', b: '#9dbb6a', rock: ['#8d8069', '#b3a285', '#cdbd9c', '#9a9078', '#dccfae'], dust: '#a9b96a', far1: 0x9fc4d4, far2: 0x74a79b, dirt: ['#d9bd8a', '#a98a5c', '#efd9ae'], pave: '#565b66' },
  city: { sky: ['#090824', '#371b63', '#b8407f'], sunDir: [0.3, 0.42, -0.8], glow: [0.35, 0.3, 0.6], sun: 0xa9b6ff, sunI: 1.35, hemi: [0x7f86e8, 0x4a2c5c, 1.2], fog: 0x452763, near: 80, far: 480, exp: 1.15, bloom: 0.95, cut: 0.62, tint: '#e6e2ff', cl: ['#8a4a98', '#2a1c52'], cover: 0.52, lit: 1.75, night: true,
    a: '#3f3b56', b: '#4b4665', rock: ['#3a3650', '#46415e', '#544e70', '#4b4665', '#403b58'], dust: '#4b4665', far1: 0x2c1c52, far2: 0x1d1440, dirt: ['#4c4761', '#3d3852', '#5d5776'], pave: '#2a283b' }
};

export function placer(T) { const o = new THREE.Vector3(); return (s, lat, up = 0, out = o) => { const th = T.theta(s); return out.set(T.x(s) + Math.cos(th) * lat, T.elev(s) + up, T.z(s) + Math.sin(th) * lat); }; }

export function buildWorld(T, renderer, themeName) {
  const H = THEMES[themeName], tx = common(), scene = new THREE.Scene(), P = placer(T), n = T.n, world = new THREE.Group(), trash = []; scene.add(world); H.theme = themeName;
  scene.fog = new THREE.Fog(H.fog, H.near, H.far); scene.background = new THREE.Color(H.fog);
  const nA = noise1(11), nB = noise1(29), nC = noise1(47), nD = noise1(83), v = new THREE.Vector3(), city = themeName === 'city', coast = themeName === 'coast', canyon = themeName === 'canyon', uT = { value: 0 };
  const std = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.7, metalness: 0 }, o)), lam = (color, o) => new THREE.MeshLambertMaterial(Object.assign({ color }, o)), glowM = (color, o, k = H.lit) => { const m = new THREE.MeshBasicMaterial(Object.assign({ color, toneMapped: false }, o)); m.color.multiplyScalar(k); return m; };
  const add = (g, m, cast) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.castShadow = !!cast; world.add(q); return q; };

  /* ---- sky, light and reflections ---- */
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { a: { value: new THREE.Color(H.sky[0]) }, b: { value: new THREE.Color(H.sky[1]) }, c: { value: new THREE.Color(H.sky[2]) }, c1: { value: new THREE.Color(H.cl[0]) }, c2: { value: new THREE.Color(H.cl[1]) }, cover: { value: H.cover }, map: { value: tx.cloud }, t: uT, sun: { value: new THREE.Vector3(...H.sunDir).normalize() }, gl: { value: new THREE.Vector3(...H.glow) }, night: { value: H.night ? 1 : 0 } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 a,b,c,sun,gl,c1,c2; uniform float night,cover,t; uniform sampler2D map;
      float h3(vec3 p){ return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5453); }
      float cl(vec2 p){ return texture2D(map,p).r*0.62+texture2D(map,p*2.7+0.31).r*0.38; }
      void main(){ vec3 n=normalize(d); float h=n.y; vec3 k=mix(c,b,smoothstep(0.0,0.19,h)); k=mix(k,a,smoothstep(0.08,0.62,h));
      float s=dot(n,sun); float g=max(s,0.0); k+=gl*(pow(g,7.0)*0.32+pow(g,60.0)*0.5);
      if(night>0.5){ vec3 q=floor(n*150.0); float r=h3(q); vec3 f=fract(n*150.0)-0.5; k+=step(0.992,r)*smoothstep(0.34,0.0,length(f))*smoothstep(0.08,0.35,h)*1.4; float m=smoothstep(0.9964,0.9970,s); vec2 mq=(n.xz-sun.xz)*42.0; k=mix(k,vec3(1.15,1.2,1.35)*(0.72+0.4*texture2D(map,mq*0.06+0.2).r),m); }
      else k=mix(k,vec3(2.6,2.2,1.6),smoothstep(0.9968,0.9984,s));
      if(h>0.012){ vec2 p=n.xz/(h+0.16)*0.17+vec2(t*0.0016,t*0.0007); float q=cl(p), q2=cl(p+sun.xz*0.022); float al=smoothstep(cover,cover+0.2,q)*smoothstep(0.012,0.12,h); float li=clamp(0.62+(q-q2)*3.4-(q-cover)*0.9,0.0,1.0); vec3 cc=mix(c2,c1,li)+gl*pow(g,10.0)*(1.0-al*0.55)*0.8; k=mix(k,cc,al*0.93); }
      gl_FragColor=vec4(k,1.0);
      #include <colorspace_fragment>
      }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 40, 24), skyMat); sky.renderOrder = -10; scene.add(sky);
  { const es = new THREE.Scene(), s2 = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 14), skyMat); es.add(s2); const gr = new THREE.Mesh(new THREE.CircleGeometry(40, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(H.a).multiplyScalar(0.7) })); gr.rotation.x = -Math.PI / 2; gr.position.y = -2; es.add(gr);
    if (city) for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 10), new THREE.MeshBasicMaterial({ color: [0xff3fa4, 0x35e0ff, 0xffb13d, 0x9a6bff][i % 4], side: 2 })); m.material.color.multiplyScalar(1.8); const q = i / 12 * 6.283; m.position.set(Math.cos(q) * 16, 4, Math.sin(q) * 16); m.lookAt(0, 3, 0); es.add(m); }
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(es, 0.03); scene.environment = rt.texture; scene.environmentIntensity = city ? 0.95 : 0.75; trash.push(rt); pm.dispose(); }
  scene.add(new THREE.HemisphereLight(...H.hemi));
  const sun = new THREE.DirectionalLight(H.sun, H.sunI), SH = 34; sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 170 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun, sun.target);
  const sunOff = canyon ? new THREE.Vector3(-34, 34, -22) : coast ? new THREE.Vector3(30, 42, -20) : new THREE.Vector3(18, 50, -14), sR = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), sunOff).normalize(), sU = new THREE.Vector3().crossVectors(sunOff, sR).normalize(), sP = new THREE.Vector3();

  /* far hills travel with the camera and fade into the haze at their feet */
  const far = new THREE.Group(); scene.add(far);
  [[840, city ? 190 : 135, H.far1, 5], [640, city ? 140 : 84, H.far2, 9]].forEach(([rad, hgt, col, seed], ring) => {
    const r = rng(seed), pos = [], cc = [], uv = [], seg = city ? 150 : 180, hs = [], A = new THREE.Color(H.fog), B = new THREE.Color(col).lerp(A, ring ? 0.06 : 0.3); let level = 0.4, left = 0;
    for (let i = 0; i < seg; i++) { if (city) { hs.push((0.2 + Math.pow(r(), 2) * 0.8) * hgt); continue; } if (coast) { hs.push((0.16 + 0.5 * nA(i / 9 + seed) + 0.24 * nB(i / 4) + 0.06 * nD(i * 1.3)) * hgt); continue; } if (left-- <= 0) { level = r() < 0.35 ? 0.12 + r() * 0.15 : 0.45 + r() * 0.55; left = 3 + r() * 12; } hs.push(level * hgt * (0.94 + r() * 0.08)); }
    for (let i = 0; i < seg; i++) { const a = i / seg * 6.2832, b = (i + 1) / seg * 6.2832, h1 = hs[i], h2 = city ? h1 : hs[(i + 1) % seg], X = q => Math.cos(q) * rad, Z = q => Math.sin(q) * rad; pos.push(X(a), -120, Z(a), X(b), -120, Z(b), X(b), h2, Z(b), X(a), -120, Z(a), X(b), h2, Z(b), X(a), h1, Z(a)); for (const y of [-120, -120, h2, -120, h2, h1]) uv.push(0, y); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: 2, fog: false, toneMapped: false, depthWrite: false, uniforms: { A: { value: A }, B: { value: B }, hg: { value: hgt }, city: { value: city ? 1 : 0 }, st: { value: canyon ? 1 : 0 }, rk: { value: tx.rock } }, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec3 p; uniform vec3 A,B; uniform float hg,city,st; uniform sampler2D rk; float h(vec2 q){ return fract(sin(dot(q,vec2(12.98,78.23)))*43758.54); } void main(){ float y=p.y/hg; vec3 c=mix(A,B,smoothstep(-0.12,0.55,y)); float a=atan(p.z,p.x); float tq=texture2D(rk,vec2(a*3.0,p.y*0.006)).r; c*=1.0+st*(0.08*sin(p.y*0.3+tq*3.0)+(tq-0.5)*0.42)+(1.0-st)*(1.0-city)*(tq-0.5)*0.12; if(city>0.5){ vec2 q=vec2(a*300.0,p.y*0.42); vec2 f=fract(q); float o=step(0.72,h(floor(q)))*step(0.3,f.x)*step(0.35,f.y); c+=o*mix(vec3(1.0,0.75,0.42),vec3(0.45,0.8,1.0),h(floor(q)+7.0))*0.85*smoothstep(0.0,0.3,y); } gl_FragColor=vec4(c,1.0); }' })); m.renderOrder = -8 + ring; far.add(m);
  });

  /* ---- shape of the land ---- */
  let low = 1e9; for (let s = 0; s < n; s += 5) low = Math.min(low, T.elev(s)); const SEA = low - 5.5;
  const pads = [...T.pits.map(q => q.s), T.finish + 34];                                   // flat ground for buildings on the right
  const flatAt = (s, o) => { let k = 0; if (o > 0) for (const c of pads) k = Math.max(k, smooth((44 - Math.abs(s - c)) / 14) * smooth((34 - o) / 8)); return k; };
  const wall = s => { let k = 0; for (const c of T.curves) k = Math.max(k, clamp(Math.min((s - c.a + 30) / 40, (c.b + 30 - s) / 40), 0, 1)); return k; };
  const br = T.marks.bridge && coast ? [T.marks.bridge[0] + 16, T.marks.bridge[1] - 16] : null, bay = (s, a) => { if (!br) return 0; const w = 22 + Math.max(0, a - 20) * 0.55; return smooth((s - br[0]) / w) * smooth((br[1] - s) / w); }, nearBay = s => br ? smooth((s - br[0] + 90) / 90) * smooth((br[1] + 90 - s) / 90) : 0;
  const other = []; for (let s = 0; s < n; s += 9) other.push([s, T.x(s), T.z(s), T.elev(s)]);
  const nearOther = (s, x, z) => { let d = 1e9, y = 0; for (const q of other) if (Math.abs(q[0] - s) > 150) { const e = (q[1] - x) ** 2 + (q[2] - z) ** 2; if (e < d) { d = e; y = q[3]; } } return [Math.sqrt(d), y]; };
  const landH = (s, o) => {
    const a = Math.abs(o), side = o < 0 ? 0 : 200, bk = bay(s, a); let h;
    if (a < 7) h = a > 5.6 ? -0.05 : -0.03;
    else {
      const q = a - 7;
      if (city) h = 0.02;
      else if (coast) {
        const roll = nA(s / 44 + side) * 0.7 + nB(s / 15 + side + a * 0.1) * 0.3;
        if (o > 0) { const e = SEA - 2.5 - T.elev(s); h = (roll - 0.4) * Math.min(1.2, q * 0.12); h += (e - h) * smooth((a - 10.6 - nB(s / 24) * 4) / 19); }
        else h = (Math.pow(q / 100, 1.1) * 62 * (0.3 + roll) + smooth((q - 4) / 14) * 2.4 * nB(s / 17)) * (1 - 0.72 * nearBay(s));
      } else {
        const w = wall(s), roll = nA(s / 38 + side) * 0.7 + nB(s / 13 + side + a * 0.11) * 0.3;
        h = Math.pow(q / 100, 1.15) * 46 * (0.25 + roll) + q * 0.03 * nC(s / 6 + a); h += w * smooth((q - 4.6 - nB(s / 21 + side) * 5) / 8) * (8 + 13 * nA(s / 27 + 90 + side)); h += w * smooth((q - 23) / 11) * 11 * nD(s / 19 + side);
      }
      const kk = T.k(s); if (kk * o > 0) h *= 1 - smooth((a * Math.abs(kk) / 0.8 - 0.3) / 0.7) * (coast ? 0.8 : 0.3);      // no needles where a curve folds the land
      h *= 1 - flatAt(s, o);
    }
    return bk ? h + (SEA - 3.2 - T.elev(s) - h) * bk : h;
  };
  const inside = (s, o) => { const k = T.k(s); if (k * o <= 0) return o; const lim = 0.8 / Math.abs(k); return Math.abs(o) > lim ? Math.sign(o) * (lim + (Math.abs(o) - lim) * 0.02) : o; };
  const spot = (s, o, out) => { const cs = clamp(s, 0, n - 1), oo = inside(cs, o), h = landH(cs, o); P(cs, oo, h, out); if (s !== cs) { const th = T.theta(cs), d = s - cs; out.x += Math.sin(th) * d; out.z -= Math.cos(th) * d; } if (Math.abs(o) > 24) { const [d, y] = nearOther(cs, out.x, out.z), q = Math.max(0, d - 20) * 0.55; out.y = clamp(out.y, y - 0.4 - q * 0.8, y - 0.4 + q); } return out; };

  /* one material for all ground and rock: sand or grass where it is flat, layered stone where it is steep, wet sand and foam by the sea */
  const bands = canvasTex(4, 512, (g, w, h) => { const r = rng(coast ? 8 : 19); let y = 0, last = -1; while (y < h) { let i = r() * H.rock.length | 0; if (i === last) i = (i + 1) % H.rock.length; last = i; const q = 8 + r() * 44; g.fillStyle = H.rock[i]; g.fillRect(0, y, w, q); if (r() < 0.6) { g.fillStyle = r() < 0.5 ? 'rgba(60,20,20,.28)' : 'rgba(255,235,205,.3)'; g.fillRect(0, y + q * 0.6, w, 2 + r() * 4); } y += q; } }, true);
  const land = new THREE.MeshLambertMaterial({ vertexColors: true });
  land.onBeforeCompile = q => {
    Object.assign(q.uniforms, { uT, gT: { value: tx.ground }, rT: { value: tx.rock }, bT: { value: bands }, sea: { value: coast ? SEA : -9999 }, dust: { value: new THREE.Color(H.dust) }, sl: { value: canyon ? new THREE.Vector2(0.16, 0.34) : new THREE.Vector2(0.24, 0.42) } });
    q.vertexShader = 'varying vec3 wP,wN;\n' + q.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n wP=(modelMatrix*vec4(transformed,1.0)).xyz; wN=mat3(modelMatrix)*objectNormal;');
    q.fragmentShader = 'varying vec3 wP,wN; uniform sampler2D gT,rT,bT; uniform float uT,sea; uniform vec3 dust; uniform vec2 sl;\n' + q.fragmentShader.replace('#include <color_fragment>', `
      vec3 nW=normalize(wN); float isR=step(2.97,vColor.r+vColor.g+vColor.b), up=1.0-nW.y;
      float g1=texture2D(gT,wP.xz*0.14).r, g2=texture2D(gT,wP.xz*0.019+0.3).r; vec2 rx=vec2(wP.z,wP.y), rz=vec2(wP.x,wP.y); float wx=nW.x*nW.x, wz=nW.z*nW.z, wk=wz/(wx+wz+0.001);
      float r1=mix(texture2D(rT,rx*0.085).r,texture2D(rT,rz*0.085).r,wk), r2=mix(texture2D(rT,rx*0.021).r,texture2D(rT,rz*0.021).r,wk);
      float rk=smoothstep(sl.x,sl.y,up+(g1-0.55)*0.16); rk=max(rk,isR*smoothstep(0.05,0.2,up));
      vec3 base=mix(vColor.rgb,dust,isR)*(0.62+g1*0.62)*(0.74+g2*0.46);
      vec3 stone=texture2D(bT,vec2(0.5,wP.y*0.026+(r2-0.5)*0.055)).rgb*(0.5+r1*0.62+r2*0.32);
      float hB=mix(g1*0.05,r1*0.55+r2*1.3,rk);
      if(sea>-9000.0){ float e=wP.y-sea, wv=0.16+0.3*(0.5+0.5*sin(uT*0.75+g2*11.0+wP.x*0.02)); float wet=1.0-smoothstep(wv,wv+0.55,e); base*=mix(1.0,0.6,wet); float fo=smoothstep(0.17,0.0,abs(e-wv))*(0.45+g1*0.8)+smoothstep(0.1,0.0,abs(e-wv*0.35))*0.35*g1; base=mix(base,vec3(0.95,0.98,1.0),clamp(fo,0.0,1.0)*(1.0-rk)); if(e<0.0){ vec3 dp=mix(vec3(0.17,0.62,0.56),vec3(0.015,0.2,0.33),smoothstep(0.0,2.1,-e)); base=mix(base,dp,0.86); stone=mix(stone,dp,0.7*smoothstep(0.0,0.8,-e)); } }
      diffuseColor.rgb*=mix(base,stone,rk);`).replace('#include <normal_fragment_maps>', `
      { float fd=clamp(1.0-length(vViewPosition)/150.0,0.0,1.0); if(fd>0.0){ vec3 sX=dFdx(-vViewPosition), sY=dFdy(-vViewPosition); vec3 R1=cross(sY,normal), R2=cross(normal,sX); float dt=dot(sX,R1); vec3 gr=sign(dt)*(dFdx(hB)*R1+dFdy(hB)*R2)*fd; normal=normalize(abs(dt)*normal-gr*0.8); } }`);
  };

  const offs = [-150, -112, -84, -62, -46, -35, -27, -21, -17, -14, -11.6, -10, -8.4, -6.6, -5.05, 5.05, 6.6, 8.4, 10, 11.6, 14, 17, 21, 27, 35, 46, 62, 84, 112, 150], W = offs.length, STEP = 4, S0 = -48, rowsN = Math.ceil((n + 40 - S0) / STEP) + 1, lift = new Float32Array(rowsN * W);
  { /* ---- ground ---- */
    const ca = new THREE.Color(H.a), cb = new THREE.Color(H.b), t = new THREE.Color(), sand = new THREE.Color('#efdcab'), walk = new THREE.Color('#8b86a3'), pos = new Float32Array(rowsN * W * 3), col = new Float32Array(rowsN * W * 3), nor = new Float32Array(rowsN * W * 3);
    for (let i = 0, k = 0; i < rowsN; i++) { const s = S0 + i * STEP; for (let j = 0; j < W; j++, k++) { const o = offs[j];
      spot(s, o, v); pos[k * 3] = v.x; pos[k * 3 + 1] = v.y; pos[k * 3 + 2] = v.z; lift[k] = v.y - T.elev(clamp(s, 0, n - 1));
      t.copy(ca).lerp(cb, clamp(nB(s / 11 + o * 0.7) * 1.2 - 0.1, 0, 1)); if (coast && v.y < SEA + 2.8) t.lerp(sand, smooth((SEA + 3 - v.y) / 1.4)); if (city && Math.abs(o) < 14) t.copy(walk);
      t.offsetHSL((nA(s / 60 + o * 0.02) - 0.5) * 0.02, 0, (nD(s / 4 + o * 3) - 0.5) * 0.03); t.toArray(col, k * 3); } }
    /* smooth light across the whole land, so no seams show where pieces meet */
    const a = new THREE.Vector3(), b = new THREE.Vector3(), g3 = (i, j, o) => { const k = (clamp(i, 0, rowsN - 1) * W + clamp(j, 0, W - 1)) * 3; return o.set(pos[k], pos[k + 1], pos[k + 2]); }, c = new THREE.Vector3();
    for (let i = 0, k = 0; i < rowsN; i++) for (let j = 0; j < W; j++, k++) { g3(i + 1, j, a).sub(g3(i - 1, j, c)); g3(i, j + 1, b).sub(g3(i, j - 1, c)); b.cross(a).normalize(); if (b.y < 0) b.negate(); if (b.lengthSq() < 0.5) b.set(0, 1, 0); b.toArray(nor, k * 3); }
    const CH = 30; for (let r0 = 0; r0 < rowsN - 1; r0 += CH) { const r1 = Math.min(rowsN - 1, r0 + CH), idx = []; for (let i = 0; i < r1 - r0; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; if ((i + r0 + j) & 1) idx.push(a, b, c, b, d, c); else idx.push(a, b, d, a, d, c); }
      const g = new THREE.BufferGeometry(), cut = A => new THREE.BufferAttribute(A.slice(r0 * W * 3, (r1 + 1) * W * 3), 3); g.setAttribute('position', cut(pos)); g.setAttribute('color', cut(col)); g.setAttribute('normal', cut(nor)); g.setIndex(idx); add(g, land); }
  }
  /* the same shape, for the bike's wheels */
  T.side = (s, x) => { const a = Math.abs(x); if (a <= 6.6) return 0; let j = 0; while (j < W - 2 && offs[j + 1] < x) j++; const f = clamp((x - offs[j]) / (offs[j + 1] - offs[j]), 0, 1), q = clamp((s - S0) / STEP, 0, rowsN - 1.001), i = q | 0, u = q - i, k = i * W + j, h1 = lift[k] + (lift[k + 1] - lift[k]) * f, h2 = lift[k + W] + (lift[k + W + 1] - lift[k + W]) * f; return (h1 + (h2 - h1) * u) * smooth((a - 6.6) / 0.8); };
  if (br) { T.edge = s => { const k = Math.max(0, Math.min(1, (s - br[0] + 44) / 40)) * Math.max(0, Math.min(1, (br[1] + 44 - s) / 40)); return EDGE + (4.75 - EDGE) * k; }; T.quiet = [[br[0] - 30, br[1] + 24]]; } else { T.edge = () => EDGE; T.quiet = []; }

  /* ---- sea ---- */
  if (coast) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2200, 2200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.13, 0.22) })); fl.position.y = SEA - 3.6; far.userData.floor = fl; scene.add(fl);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { t: uT, wv: { value: tx.wave }, sunD: { value: new THREE.Vector3(...H.sunDir).normalize() }, skyA: { value: new THREE.Color(H.sky[0]) }, skyB: { value: new THREE.Color(H.sky[2]) }, fogC: { value: new THREE.Color(H.fog) }, nf: { value: new THREE.Vector2(H.near, H.far) } },
      vertexShader: 'varying vec3 w; varying float fd; void main(){ vec4 p=modelMatrix*vec4(position,1.0); w=p.xyz; vec4 m=viewMatrix*p; fd=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying vec3 w; varying float fd; uniform sampler2D wv; uniform float t; uniform vec3 sunD,skyA,skyB,fogC; uniform vec2 nf; void main(){
        vec2 a=texture2D(wv,w.xz*0.047+vec2(t*0.013,t*0.008)).xy-0.502, b=texture2D(wv,mat2(0.8,0.6,-0.6,0.8)*w.xz*0.0137+vec2(-t*0.006,t*0.009)).xy-0.502, e=texture2D(wv,mat2(0.6,-0.8,0.8,0.6)*w.xz*0.0041+vec2(t*0.002,-t*0.003)).xy-0.502; vec3 V=cameraPosition-w; float D=length(V); V/=D; float am=mix(0.95,0.2,smoothstep(20.0,300.0,D)); vec3 N=normalize(vec3((a.x+b.x+e.x*0.7)*am,1.0,(a.y+b.y+e.y*0.7)*am));
        float fr=0.03+0.97*pow(1.0-max(dot(N,V),0.0),5.0); vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 sk=mix(skyB,skyA,smoothstep(0.02,0.55,R.y)); float sd=max(dot(R,sunD),0.0); vec3 deep=mix(vec3(0.02,0.24,0.32),vec3(0.05,0.42,0.46),clamp((a.x*0.5+b.y+e.x*1.3)*0.9+0.42,0.0,1.0));
        vec3 c=mix(deep,sk*0.92,min(fr,0.8))+vec3(1.0,0.92,0.75)*(pow(sd,300.0)*7.0+pow(sd,28.0)*0.22); float cap=smoothstep(0.42,0.6,a.x*0.9+b.x+e.y*0.8)*0.45*(1.0-smoothstep(120.0,300.0,D)); c+=cap; float al=mix(0.6,0.98,max(fr,smoothstep(30.0,190.0,D))); float fg=smoothstep(nf.x,nf.y,fd); c=mix(c,fogC,fg); gl_FragColor=vec4(c,max(max(al,cap),fg)); }` });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(2200, 2200).rotateX(-Math.PI / 2), m); water.position.y = SEA; water.renderOrder = 1; far.userData.water = water; scene.add(water);
  }

  { /* ---- road ---- */
    const crack = (g, w, h, r) => { g.lineWidth = 2.4; g.strokeStyle = 'rgba(12,10,20,.5)'; for (let i = 0; i < 11; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7; j++) { x += (r() - 0.5) * 60; y += 8 + r() * 26; g.lineTo(x, y); } g.stroke(); } };
    const pave = canvasTex(512, 1024, (g, w, h) => { g.fillStyle = H.pave; g.fillRect(0, 0, w, h); const r = rng(16); speckle(g, w, h, 9000, ['rgba(255,255,255,.12)', 'rgba(0,0,0,.2)', 'rgba(255,255,255,.07)'], 3, 2.1); for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.07})`; g.fillRect(r() * w * 0.8, r() * h, 60 + r() * 150, 50 + r() * 200); } for (const x of [0.27, 0.73]) { const q = g.createLinearGradient((x - 0.1) * w, 0, (x + 0.1) * w, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.5, 'rgba(0,0,0,.2)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect((x - 0.1) * w, 0, 0.2 * w, h); } if (!city) crack(g, w, h, r); g.fillStyle = city ? '#e6e2ff' : '#f7ead0'; g.fillRect(22, 0, 11, h); g.fillRect(w - 33, 0, 11, h); g.fillStyle = city ? '#ff5fb0' : '#ffc24a'; g.fillRect(w / 2 - 7, 90, 14, h * 0.42); }, true);
    const dirt = canvasTex(512, 1024, (g, w, h) => { g.fillStyle = H.dirt[0]; g.fillRect(0, 0, w, h); const r = rng(33); for (let i = 0; i < 40; i++) { const x = r() * w, y = 80 + r() * (h - 160), q = 30 + r() * 70, G = g.createRadialGradient(x, y, 0, x, y, q); G.addColorStop(0, r() < 0.5 ? 'rgba(255,226,180,.2)' : 'rgba(110,60,34,.2)'); G.addColorStop(1, 'rgba(150,90,50,0)'); g.fillStyle = G; g.fillRect(x - q, y - q, q * 2, q * 2); } for (const x of [0.32, 0.6]) { const q = g.createLinearGradient((x - 0.08) * w, 0, (x + 0.08) * w, 0); q.addColorStop(0, 'rgba(96,52,30,0)'); q.addColorStop(0.5, 'rgba(96,52,30,.5)'); q.addColorStop(1, 'rgba(96,52,30,0)'); g.fillStyle = q; g.fillRect((x - 0.08) * w, 0, 0.16 * w, h); g.fillStyle = 'rgba(70,36,20,.3)'; for (let y = 0; y < h; y += 16) { g.fillRect((x - 0.03) * w, y, 0.026 * w, 6); g.fillRect((x + 0.006) * w, y + 8, 0.026 * w, 6); } } speckle(g, w, h, 4600, [H.dirt[1], H.dirt[2], 'rgba(255,255,255,.2)', 'rgba(70,35,20,.3)'], 8, 3.6); g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.14, 'rgba(0,0,0,1)'); q.addColorStop(0.86, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }, true);
    const dirtM = lam(0xffffff, { map: dirt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), paveM = std(0xffffff, { map: pave, roughness: city ? 0.3 : 0.82, metalness: city ? 0.3 : 0, envMapIntensity: city ? 1.6 : 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const strip = (s1, s2, m, w, y, o0) => { const pos = [], uv = [], idx = []; let q = 0; for (let s = s1; ; s = Math.min(s2, s + 2)) { for (const [o, u] of [[-w, 0], [0, 0.5], [w, 1]]) { P(s, o, y, v); pos.push(v.x, v.y, v.z); uv.push(u, s / 13); } if (q) for (const j of [0, 1]) { const b = (q - 1) * 3 + j; idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } q++; if (s >= s2) break; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const M = add(g, m); M.renderOrder = o0; };
    if (!city) for (const [q0, q1] of br ? [[0, br[0]], [br[1], n]] : [[0, n]]) for (let s = q0; s < q1; s += 140) strip(s, Math.min(q1, s + 140), dirtM, HALF + 1.45, 0.012, -2);
    let a = 0; for (let s = 1; s <= n; s++) if (s === n || T.surf[s] !== T.surf[a] || s - a >= 140) { if (T.surf[a] === 1) strip(a, s, paveM, HALF + 0.15, 0.03, -1); a = s; }
    /* dirt drifts over the ends of the pavement, so the two run together */
    if (!city) { const fade = canvasTex(256, 256, (g, w, h) => { const r = rng(61); g.clearRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const y = r(), a = Math.pow(1 - Math.abs(y - 0.5) * 2, 1.4); g.globalAlpha = a * (0.25 + r() * 0.6); g.fillStyle = H.dirt[r() * 3 | 0]; g.beginPath(); g.ellipse(r() * w, y * h, 3 + r() * 10, 4 + r() * 12, 0, 0, 7); g.fill(); } }), fm = lam(0xffffff, { map: fade, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); for (let s = 2; s < n; s++) if (T.surf[s] !== T.surf[s - 1]) { const g = new THREE.BufferGeometry(), pos = [], w = HALF + 0.2; for (const d of [-4, 4]) for (const o of [-w, w]) { P(clamp(s + d, 0, n - 1), o, 0.04, v); pos.push(v.x, v.y, v.z); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 1, 2, 1, 3, 2]); g.computeVertexNormals(); add(g, fm).renderOrder = 0; } }
    if (city) { const curb = []; for (const o of [-5.4, 5.4]) { const pos = [], idx = []; let q = 0; for (let s = 0; s <= n; s += 4) { for (const [d, y] of [[-0.2, 0.02], [-0.2, 0.17], [0.2, 0.17], [0.2, 0.02]]) { P(Math.min(s, n - 1), o + d, y, v); pos.push(v.x, v.y, v.z); } if (q) for (let j = 0; j < 3; j++) { const b = (q - 1) * 4 + j; idx.push(b, b + 1, b + 4, b + 1, b + 5, b + 4); } q++; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); curb.push(g); } add(mergeGeometries(curb), lam(0xa7a1c4, { side: 2 })); }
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
  const sign = (text, w, h, bg, fg, o = {}) => { const px = 128 / h, t = canvasTex(Math.round(w * px * 1.6), Math.round(h * px * 1.6), (c, cw, ch) => { c.fillStyle = bg; c.fillRect(0, 0, cw, ch); if (o.edge) { c.strokeStyle = o.edge; c.lineWidth = ch * 0.06; c.strokeRect(ch * 0.08, ch * 0.08, cw - ch * 0.16, ch * 0.84); } c.font = `italic 800 ${ch * (o.size || 0.7)}px Ride, "Arial Narrow", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fg; const mw = cw - ch * 0.4; c.fillText(text, cw / 2, ch * 0.545, mw); }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowM(0xffffff, { map: t, side: o.side || 0 }, H.night ? 1.25 : 1)); };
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

  /* ---- places to keep clear of trees, so the big sights are easy to see ---- */
  const zones = []; { const f = T.finish, z = (s, r, o0, o1) => zones.push([s - r, s + r, o0, o1]);
    if (canyon) { z(T.pits[0].s + 165, 17, -27, -6); z(f + 6, 7, -23, -11); z(f + 78, 8, -28, -14); z(T.pits[1].s + 180, 16, -46, -10); z(T.marks.arch[0] + 88, 11, -30, 30); const c = T.curves.filter(q => q.b - q.a > 70); z((c[0].b + c[1].a) / 2, 9, -95, 95); }
    if (coast) z(f + 6, 24, 22, 130); }
  const inZone = (s, o) => zones.some(q => s > q[0] && s < q[1] && o > q[2] && o < q[3]) || (br && s > br[0] - 6 && s < br[1] + 6);
  const rail = city && T.marks.rail ? [T.marks.rail[0] - 104, T.marks.rail[1] + 104] : null, rings = city && T.marks.rings;
  const things = [], wayOut = (s, o) => rings && s > rings[0] + 6 && s < rings[1] - 4;

  /* ---- plants, rocks and posts, drawn many at a time ---- */
  const paint = (g, hex, hex2) => { const a = new THREE.Color(hex), b = new THREE.Color(hex2 || hex), p = g.attributes.position, arr = new Float32Array(p.count * 3), t = new THREE.Color(); g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y - y0 || 1; for (let i = 0; i < p.count; i++) { t.copy(a).lerp(b, (p.getY(i) - y0) / y1).toArray(arr, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g; };
  const mv = (g, x, y, z) => g.translate(x, y, z), clean = g => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; };
  const rough = (g, k, seed) => { const p = g.attributes.position, m = new Map(), r = rng(seed); for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map(q => q.toFixed(2)).join(); if (!m.has(key)) m.set(key, [1 + (r() - 0.5) * k, 1 + (r() - 0.5) * k * 0.7, 1 + (r() - 0.5) * k]); const q = m.get(key); p.setXYZ(i, p.getX(i) * q[0], p.getY(i) * q[1], p.getZ(i) * q[2]); } g.computeVertexNormals(); return g; };
  const LF = canyon ? ['#1f4a3a', '#4d8a5a', '#83a858'] : ['#1c5636', '#43984e', '#9bcf62'];
  const pine = mergeGeometries([paint(clean(mv(new THREE.CylinderGeometry(0.12, 0.26, 1.9, 7), 0, 0.95, 0)), '#402820', '#6d4a3a'), ...[[1.8, 1.7, 1.95], [1.6, 1.6, 2.75], [1.36, 1.5, 3.5], [1.12, 1.4, 4.25], [0.86, 1.3, 4.95], [0.58, 1.2, 5.6], [0.32, 1.1, 6.25]].map(([r, h, y], i) => { const g = new THREE.ConeGeometry(r, h, 10, 1, true), p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) { const e = k % 2 ? 1.14 : 0.78; p.setXYZ(k, p.getX(k) * e, p.getY(k) - (k % 2 ? 0.24 : 0), p.getZ(k) * e); } g.rotateY(i * 0.9); return paint(clean(mv((g.computeVertexNormals(), g), 0, y, 0)), LF[0], LF[1]); })]);
  /* a broad leafy tree */
  const oak = mergeGeometries([paint(clean(mv(new THREE.CylinderGeometry(0.16, 0.3, 2.6, 7), 0, 1.3, 0)), '#4a3326', '#7a5a42'), ...[[1.35, 0, 3.7, 0], [1.05, 1.05, 3.2, 0.35], [1.0, -0.95, 3.35, -0.3], [0.95, 0.2, 3.1, -1.05], [0.9, -0.2, 3.25, 1.05], [0.85, 0.35, 4.55, 0.2]].map(([r, x, y, z], i) => paint(rough(clean(mv(new THREE.IcosahedronGeometry(r, 1), x, y, z)), 0.18, i + 60), LF[0], LF[2]))]);
  const bush = mergeGeometries([[0.55, 0, 0.34, 0, 1], [0.42, 0.52, 0.25, 0.2, 1], [0.38, -0.44, 0.24, -0.15, 0]].map(([r, x, y, z, q], i) => paint(rough(clean(mv(new THREE.IcosahedronGeometry(r, q), x, y, z)), 0.24, i + 9), LF[0], LF[2])));
  const rock = rough(clean(new THREE.IcosahedronGeometry(1, 2)), 0.2, 44); { const p = rock.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 3.1 + 1) * Math.sin(z * 2.7) + 0.12 * Math.sin(y * 4 + x); p.setXYZ(i, x * k, y * k, z * k); } rock.computeVertexNormals(); rock.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); }
  const post = mergeGeometries([paint(clean(mv(new THREE.CylinderGeometry(0.07, 0.08, 1.0, 8), 0, 0.5, 0)), '#fff3dc'), paint(clean(mv(new THREE.CylinderGeometry(0.085, 0.085, 0.2, 8), 0, 0.82, 0)), city ? '#4df0ff' : '#ff5a3c')]);
  const leafQ = (len, w, rx, ry) => { const g = new THREE.PlaneGeometry(w, len, 2, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + len / 2) / len, x = p.getX(i); p.setXYZ(i, x * (1 - t * 0.85) * (0.4 + Math.sin(Math.min(1, t * 1.3) * 2) * 0.8), t * len * 0.35 - t * t * len * 0.66 - Math.abs(x) * 0.45, t * len * 0.92); } g.rotateX(rx); g.rotateY(ry); g.computeVertexNormals(); return g; };
  const palm = mergeGeometries([...[0, 1, 2, 3, 4, 5].map(i => paint(clean(mv(new THREE.CylinderGeometry(0.14 - i * 0.01, 0.19 - i * 0.01, 1.2, 8), Math.pow(i / 5, 2) * 0.8, 0.55 + i * 1.12, 0)), '#7d5f42', '#b8946a')), ...Array.from({ length: 13 }, (_, i) => paint(clean(mv(leafQ(2.8 + (i % 3) * 0.45, 0.95, (i % 2) * 0.2, i * 0.4833), 0.85, 6.5 + (i % 2) * 0.12, 0)), '#86c258', '#2a7440')), ...[0, 1, 2].map(i => paint(clean(mv(new THREE.SphereGeometry(0.15, 7, 6), 0.85 + Math.cos(i * 2.1) * 0.24, 6.32, Math.sin(i * 2.1) * 0.24)), '#6a4a2e'))]);
  const lampG = mergeGeometries([paint(clean(mv(new THREE.CylinderGeometry(0.08, 0.13, 7, 8), 0, 3.5, 0)), '#2b2844'), paint(clean(mv(new THREE.BoxGeometry(2.2, 0.12, 0.16), 1.05, 6.95, 0)), '#2b2844'), paint(clean(mv(new THREE.BoxGeometry(0.9, 0.08, 0.26), 1.75, 6.86, 0)), '#fff1c4')]);
  const cactus = mergeGeometries([[0, 1.7, 0, 0.3, 2.8, 0], [0.62, 2.1, 0, 0.19, 1.2, 0], [-0.58, 1.75, 0, 0.18, 1.0, 0]].map(([x, y, z, r, l]) => { const g = new THREE.CapsuleGeometry(r, l, 3, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.cos(a * 8) * 0.13; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return paint(clean(mv(g, x, y, z)), '#2f6a48', '#79ae68'); }).concat([[0.32, 1.55], [-0.3, 1.3]].map(([x, y]) => paint(clean(mv(new THREE.CapsuleGeometry(0.15, 0.4, 2, 7).rotateZ(1.57), x, y, 0)), '#3a7350'))));
  const sway = (m, k, up) => { if (up) m.customProgramCacheKey = () => 'grass'; m.onBeforeCompile = q => { q.uniforms.uT = uT; if (up) q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); q.vertexShader = 'uniform float uT;\n' + q.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { vec2 wq=instanceMatrix[3].xz; float yy=max(0.0,position.y); float sw=sin(uT*1.5+wq.x*0.13+wq.y*0.17)+0.45*sin(uT*3.7+wq.x*0.5+position.x*2.0); transformed.x+=sw*yy*yy*${k.toFixed(4)}; transformed.z+=sw*yy*yy*${(k * 0.6).toFixed(4)}; }
      #endif`); }; return m; };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: 2 }), tree = sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: 2 }), 0.0032), low1 = sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: 2 }), 0.05);
  const r = rng(77), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), tint = new THREE.Color(), leaf = () => tint.setRGB(0.78 + r() * 0.42, 0.82 + r() * 0.34, 0.72 + r() * 0.4);
  const scatter = (geo, list, cast, m = mat, rgb) => { const G = new Map(); for (const it of list) { const k = it.s / 170 | 0; if (!G.has(k)) G.set(k, []); G.get(k).push(it); } for (const arr of G.values()) { const im = new THREE.InstancedMesh(geo, m, arr.length); arr.forEach((it, i) => { spot(it.s, it.o, v); v.y += it.h || 0; Q.setFromAxisAngle(Y, it.r); S.set(it.k * (it.sx || 1), it.k * (it.sy || 1), it.k); im.setMatrixAt(i, M.compose(v, Q, S)); it.im = im; it.i = i; if (rgb) im.setColorAt(i, rgb(it)); }); im.castShadow = !!cast; im.receiveShadow = false; im.computeBoundingSphere(); world.add(im); } return list; };
  const okIn = (s, o) => { const k = T.k(s); return !(k * o > 0 && Math.abs(o) > 0.7 / Math.abs(k)); };
  const clear = (s, o) => okIn(s, o) && !inZone(s, o) && flatAt(s, o) < 0.05 && (Math.abs(o) < 26 || nearOther(s, ...(spot(s, o, v), [v.x, v.z]))[0] > 24);
  const many = (N, near, wide, pow, fn) => { const L = []; for (let i = 0; i < N; i++) { const s = r() * (n - 4) + 2, o = (r() < 0.5 ? -1 : 1) * (near + Math.pow(r(), pow) * wide); if (clear(s, o)) { const q = fn(s, o); if (q) L.push(Object.assign({ s, o, r: r() * 6.3, k: 1 }, q)); } } return L; };
  const dry = (s, o) => !coast || spot(s, o, v).y > SEA + 1;
  if (!city) {
    /* trees stand in groves with open ground between */
    const grove = (s, o) => nB(s / 30 + (o > 0 ? 50 : 0)) * 0.6 + nA(s / 70 + o * 0.03) * 0.4 > 0.42;
    scatter(pine, many(coast ? 900 : 950, 13.6, 88, 1.35, (s, o) => (coast && o > 0) || (canyon && wall(s) > 0.3 && Math.abs(o) < 30) || !grove(s, o) ? null : { h: -0.3, k: 0.75 + r() * 1.0 }), true, tree, leaf);
    if (coast) scatter(oak, many(620, 13.4, 60, 1.5, (s, o) => o > 0 || !grove(s + 40, o) ? null : { h: -0.3, k: 0.8 + r() * 0.8 }), true, tree, leaf);
    const B = scatter(bush, many(1100, 7.5, 30, 1.8, (s, o) => dry(s, o) ? { h: -0.05, k: 0.55 + r() * 0.8 } : null), false, low1, leaf); for (const b of B) if (Math.abs(b.o) < 10.2) things.push({ kind: 'bush', s: b.s, x: b.o, w: 0.42 * b.k, d: 0.42 * b.k, h: 0.62 * b.k, plain: true });
    scatter(rock, many(coast ? 420 : 640, 11.8, 48, 1.6, (s, o) => { const k = 0.3 + Math.pow(r(), 2.4) * 2.8; return Math.abs(o) - k * 1.3 < 10.3 ? null : { h: -0.15, k, sy: 0.55 + r() * 0.6, sx: 0.8 + r() * 0.6 }; }), true, land);
    if (canyon) scatter(cactus, many(330, 11, 42, 1.5, s => wall(s) > 0.3 ? null : { h: -0.1, k: 0.7 + r() * 0.9 }), true, mat, leaf);
    if (coast) scatter(palm, many(460, 11.4, 18, 1.3, (s, o) => o > 0 && dry(s, o) ? { h: -0.2, k: 0.85 + r() * 0.55 } : null), true, tree, leaf);
    const tg = mergeGeometries([0, 1.05, 2.1].map(q => new THREE.PlaneGeometry(0.95, 0.75).translate(0, 0.35, 0).rotateY(q))), c1 = new THREE.Color(coast ? '#7fae5a' : '#e0c07c'), c2 = new THREE.Color(coast ? '#b8d080' : '#b4b06a'), c3 = new THREE.Color(coast ? '#ffe07a' : '#e08a5a'), tc = new THREE.Color();
    { const nn = tg.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); }
    scatter(tg, many(coast ? 6400 : 4200, 6.3, 22, 1.8, (s, o) => dry(s, o) ? { h: -0.04, k: 0.6 + r() * 0.85 } : null), false, sway(new THREE.MeshLambertMaterial({ map: tx.tuft, alphaTest: 0.35, side: 2 }), 0.12, true), () => tc.copy(c1).lerp(r() < 0.07 ? c3 : c2, 0.2 + r() * 0.8));
  }
  const freeS = s => !T.ramps.some(q => s > q.s0 - 4 && s < q.s0 + q.len + 3) && !T.pits.some(q => Math.abs(s - q.s) < 20) && !(br && s > br[0] - 34 && s < br[1] + 34) && Math.abs(s - T.finish) > 3 && !wayOut(s), posts = [], lamps = [];
  for (let s = 24; s < n - 4; s += city ? 12 : 9) if (freeS(s)) for (const o of [-6.15, 6.15]) posts.push({ s, o, r: 0, k: 1 });
  for (const q of scatter(post, posts)) things.push({ kind: 'post', s: q.s, x: q.o, w: 0.09, d: 0.09, h: 0.95, plain: true, im: q.im, i: q.i });
  if (city) {
    for (let s = 40; s < n - 20; s += 34) for (const o of [-7.4, 7.4]) if (flatAt(s, o) < 0.05 && !wayOut(s) && !(rail && s > rail[0] && s < rail[1])) lamps.push({ s, o, r: -T.theta(s) + (o > 0 ? Math.PI : 0), k: 1 });
    for (const q of scatter(lampG, lamps)) things.push({ kind: 'pole', s: q.s, x: q.o, w: 0.14, d: 0.14, h: 6, hard: true, plain: true });
    if (rail) for (let s = rail[0] + 10; s < rail[1] - 4; s += 32) for (const x of [-7.1, 7.1]) things.push({ kind: 'pole', s, x, w: 0.3, d: 0.3, h: 6, hard: true, plain: true });
    const gp = []; for (const q of lamps) { P(q.s, q.o - Math.sign(q.o) * 1.75, 6.8, v); gp.push(v.x, v.y, v.z); } const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); world.add(new THREE.Points(pg, new THREE.PointsMaterial({ map: tx.glow, color: 0xffdf9e, size: 4, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
    /* pools of light on the street */
    const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tx.glow, color: 0xffc98a, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }), lamps.length); lamps.forEach((q, i) => { P(q.s, q.o - Math.sign(q.o) * 2.6, 0.08, v); pool.setMatrixAt(i, M.makeTranslation(v.x, v.y, v.z)); }); pool.frustumCulled = false; world.add(pool);
    /* buildings: windows line up because the picture is measured in meters */
    const win = (seed, base, lit, style) => { const q = rng(seed), on = Array.from({ length: 256 }, () => q() < 0.44 ? lit[q() * lit.length | 0] : null), al = on.map(() => 0.5 + q() * 0.5), dr = lights => canvasTex(512, 512, (g, w, h) => { g.fillStyle = lights ? '#000' : base; g.fillRect(0, 0, w, h); if (!lights) { const k = rng(seed + 5); for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(255,255,255,${k() * 0.05})`; g.fillRect(0, i * 32, w, 2); if (style === 1) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(i * 32, 0, 3, h); } } } for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const i = y * 16 + x, X = x * 32, Z = y * 32, ww = style === 2 ? 30 : 20, wx = style === 2 ? 1 : 6; if (on[i]) { g.globalAlpha = al[i]; g.fillStyle = on[i]; g.fillRect(X + wx, Z + 6, ww, 20); g.fillStyle = 'rgba(20,10,30,.5)'; if (i % 3 === 0) g.fillRect(X + wx, Z + 6, ww, 7); if (i % 7 === 0) g.fillRect(X + wx + 4, Z + 14, 6, 12); g.globalAlpha = 1; } else if (!lights) { g.fillStyle = 'rgba(12,12,40,.9)'; g.fillRect(X + wx, Z + 6, ww, 20); g.fillStyle = 'rgba(140,150,255,.12)'; g.fillRect(X + wx, Z + 6, ww * 0.4, 20); } } }, true); return std(0xffffff, { map: dr(false), emissiveMap: dr(true), emissive: 0xffffff, emissiveIntensity: 1.15, roughness: 0.45, metalness: 0.25, envMapIntensity: 0.7 }); };
    const wm = [win(1, '#2c2750', ['#ffd58a', '#ffe9b8', '#8fd8ff'], 0), win(2, '#3a2450', ['#ffb36b', '#ff8fcf', '#ffe2a0'], 1), win(3, '#1f2c52', ['#a8e6ff', '#fff0c4', '#7ab4ff'], 2)], geos = [[], [], []], shops = [], edges = [[], [], []], tips = [], roofs = [];
    const shopT = l => canvasTex(1024, 128, (g, w, h) => { const q = rng(55), c = ['#ff5fd2', '#4df0ff', '#ffd23d', '#ff7a4d', '#7dff9a', '#9a8bff']; g.fillStyle = l ? '#000' : '#1a1630'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { const X = i * 128, k = c[(i * 5 + 1) % 6]; const G = g.createLinearGradient(0, 40, 0, h); G.addColorStop(0, l ? '#ffd9a0' : '#ffe2b0'); G.addColorStop(1, l ? '#a06a3c' : '#c98a55'); g.fillStyle = G; g.fillRect(X + 8, 40, 74, 78); g.fillRect(X + 90, 36, 28, 90); g.fillStyle = 'rgba(24,14,34,.75)'; for (let j = 0; j < 4; j++) { const hh = 14 + q() * 30; g.fillRect(X + 12 + j * 17, 118 - hh, 9 + q() * 6, hh); } g.fillRect(X + 44, 40, 3, 78); g.fillStyle = k; for (let j = 0; j < 9; j++) { g.globalAlpha = j % 2 ? 0.55 : 1; g.fillRect(X + 4 + j * 9, 16, 9, 20); } g.globalAlpha = 1; g.fillRect(X + 4, 34, 82, 3); } }, true);
    const shopM = std(0xffffff, { map: shopT(false), emissiveMap: shopT(true), emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.4 });
    const tower = (s, o, w, h, d, k, front) => { const th = T.theta(clamp(s, 0, n - 1)); spot(s, o, v); const base = v.clone(), bx = (g, m, dy = 0) => { g.rotateY(-th); g.translate(base.x, base.y + dy, base.z); m.push(Object.assign(g, { s })); return g; }, uvw = (g, sc, k) => { const p = g.attributes.position, nn = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const side = Math.abs(nn.getX(i)) > 0.5; u.setXY(i, Math.abs(nn.getY(i)) > 0.5 ? 0.012 : (side ? p.getZ(i) : p.getX(i)) / sc + k * 0.37, (p.getY(i) + h / 2) / sc); } return g; };
      bx(uvw(new THREE.BoxGeometry(w, h, d), 34, k), geos[k % 3], h / 2 - 0.3); let top = h; if (h > 30 && k % 2) { const h2 = h * 0.3, g = new THREE.BoxGeometry(w * 0.66, h2, d * 0.66), p = g.attributes.position, nn = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, Math.abs(nn.getY(i)) > 0.5 ? 0.012 : (Math.abs(nn.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)) / 34, p.getY(i) / 34); bx(g, geos[k % 3], h + h2 / 2 - 0.3); top += h2; }
      if (front) { const g = new THREE.BoxGeometry(0.4, 4.3, d - 0.6), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getZ(i) / 34 + k * 0.125, (p.getY(i) + 2.15) / 4.3); g.translate(-Math.sign(o) * w / 2, 0, 0); bx(g, shops, 2.15); }
      if (k % 3 === 0 || !front) for (const z of [-d / 2, d / 2]) { const g = new THREE.BoxGeometry(0.26, h - (front ? 5 : 0), 0.26); g.translate(-Math.sign(o) * w / 2, 0, z); bx(g, edges[k % 3], h / 2 + (front ? 2.5 : 0)); } if (k % 4 === 1) { const g = new THREE.BoxGeometry(w + 0.3, 0.3, d + 0.3); bx(g, edges[(k + 1) % 3], h - 0.2); }
      if (h > 26) { const g = new THREE.CylinderGeometry(0.08, 0.2, 9, 5); bx(g, roofs, top + 4.2); tips.push(base.x, base.y + top + 8.8, base.z); } for (let i = 0; i < 2; i++) { const g = new THREE.BoxGeometry(2.4, 1.8, 2.4); g.translate((i - 0.5) * w * 0.4, 0, (i ? 1 : -1) * d * 0.18); if (top === h) bx(g, roofs, h + 0.6); } };
    for (const sd of [-1, 1]) for (let s = -20; s < n + 20;) { const w = 12 + r() * 12, c = s + w / 2, o = sd * (17 + r() * 3); if (flatAt(clamp(c, 0, n), Math.abs(o)) < 0.02 || sd < 0) { if (okIn(clamp(c, 0, n - 1), o * 1.3)) tower(c, o, 13, 9 + Math.pow(r(), 1.7) * 38, w - 0.8, r() * 12 | 0, true); } if (r() < 0.75) { const o2 = sd * (42 + r() * 16); if (clear(clamp(c, 2, n - 2), o2) && okIn(clamp(c, 0, n - 1), o2 * 1.2)) tower(c, o2, 18, 30 + r() * 78, w + 4, r() * 12 | 0, false); } s += w; }
    const join = (L, m) => { const by = new Map(); for (const g of L) { const k = Math.floor(g.s / 260); if (!by.has(k)) by.set(k, []); by.get(k).push(g); } for (const a of by.values()) add(mergeGeometries(a), m); };
    geos.forEach((L, i) => join(L, wm[i])); join(shops, shopM); join(roofs, lam(0x2a2548)); edges.forEach((L, i) => join(L, glowM([0xff5fd2, 0x4df0ff, 0x9a6bff][i], {}, 1.5)));
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tips, 3)); const m = new THREE.PointsMaterial({ map: tx.glow, color: 0xff3b4d, size: 5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); const q = new THREE.Points(g, m); q.onBeforeRender = () => { m.opacity = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(uT.value * 2.4), 3); }; world.add(q); }
    const names = ['PIZZA', 'TACOS', 'SKATE', 'RECORDS', 'NOODLES', 'CINEMA', 'COMICS', 'BURGERS', 'MUSIC', 'BIKES'], cols = [['#ff5fd2', '#1a0f2e'], ['#4df0ff', '#0e1b33'], ['#ffd23d', '#2a1433'], ['#5dff7a', '#10221f'], ['#ff7a4d', '#2a1022']];
    for (let s = 60, i = 0; s < n - 60; s += 46, i++) for (const sd of [-1, 1]) { if ((sd > 0 && flatAt(s, 12) > 0) || wayOut(s)) continue; if (r() < 0.25) continue; const c = cols[r() * cols.length | 0], q = sign(names[(i * 3 + (sd > 0 ? 1 : 0)) % names.length], 5.4, 1.5, c[1], c[0], { edge: c[0], side: 2 }); P(s, sd * 9.6, 5 + r() * 3.5, v); q.position.copy(v); q.rotation.y = -T.theta(s); world.add(q); }
  }

  /* arrow boards on the outside of each curve. They fall over if he hits one. */
  { const mk = f => canvasTex(256, 128, (g, w, h) => { if (f) { g.translate(w, 0); g.scale(-1, 1); } g.fillStyle = '#1b1a2b'; g.fillRect(0, 0, w, h); g.strokeStyle = H.night ? '#ff5fd2' : '#c8f032'; g.lineWidth = 26; for (const x of [58, 148]) { g.beginPath(); g.moveTo(x, 18); g.lineTo(x + 46, 64); g.lineTo(x, 110); g.stroke(); } }), mr = glowM(0xffffff, { map: mk(false), side: 2 }), ml = glowM(0xffffff, { map: mk(true), side: 2 }), g1 = new THREE.PlaneGeometry(2.5, 1.25).translate(0, 1.8, 0), g2 = new THREE.BoxGeometry(0.12, 1.3, 0.12).translate(0, 0.55, -0.05);
    for (const c of T.curves) for (let s = c.a + 6; s < c.b; s += 18) { const o = -c.dir * 8.1; if (flatAt(s, o) > 0.05 || (br && s > br[0] - 12 && s < br[1] + 12) || (rail && Math.abs((s - rail[0] - 10) % 32) < 3)) continue; const G = new THREE.Group(); G.add(new THREE.Mesh(g1, c.dir > 0 ? mr : ml), new THREE.Mesh(g2, inkM)); spot(s, o, v); G.position.copy(v); G.rotation.y = -T.theta(s) - c.dir * 0.5; world.add(G); things.push({ kind: 'board', s, x: o, w: 1.0, d: 0.35, h: 2.2, plain: true, mesh: G }); } }
  T.things = things.sort((a, b) => a.s - b.s); T.fixed = T.things;

  /* everything so far stands still. Anything lost in the haze is skipped, which is most of a long road. */
  world.updateMatrixWorld(true); const still = [], bb = new THREE.Box3(); for (const o of world.children) { bb.setFromObject(o); const q = new THREE.Sphere(); bb.getBoundingSphere(q); if (q.radius > 0 && q.radius < 400) still.push({ o, c: q.center, r: q.radius }); o.traverse(z => { z.matrixAutoUpdate = false; }); } for (const q of things) if (q.mesh) q.mesh.traverse(z => { z.matrixAutoUpdate = true; });

  /* ---- the big sights ---- */
  const bursts = makeBursts(tx.glow); scene.add(bursts.o); const own = new THREE.Vector3(), X = { T, P, put, std, glowM, sign, glow, box, spot, tx, world, land, SEA, H, bursts, flatAt, clear: (s, o) => clear(s, o), landY: (s, o) => spot(s, o, own).y, smoke: p => bursts.add(p, 0x8a7a72, 3, 0.7, -1.2, 2.6, 2.4, 1.6), sound: null };
  const live = addLandmarks(themeName, X);

  /* fireworks at the end of a ride */
  let party = 0, pw = 0; const FW = ['#ff5a3c', '#ffd23d', '#4df0ff', '#c8f032', '#ff5fd2', '#fff3dc', '#8f7bff'];
  const show = dt => { if (party <= 0) return; party -= dt; pw -= dt; if (pw > 0) return; pw = 0.24 + Math.random() * 0.35; P(clamp(T.finish + 40 + Math.random() * 55, 0, n - 1), (Math.random() - 0.5) * 44, 11 + Math.random() * 13, v); const c = FW[Math.random() * FW.length | 0]; bursts.add(v, c, 80, 12 + Math.random() * 5, 3.4, 0.85, 1.8); bursts.add(v, '#ffffff', 16, 5, 3, 0.8, 0.7); if (X.sound) X.sound('pop'); };
  let time = 0, hz = 0;
  return {
    scene, P, theme: H, sun, land, bursts, X, things, spot, uT, sway,
    party(on) { party = on ? 7 : 0; pw = 0.2; },
    quality(q) { const Q = TIERS[q]; scene.fog.far = H.far * Q.far; const on = Q.shadow > 0; if (sun.castShadow !== on || sun.shadow.mapSize.x !== (Q.shadow || 1024)) { sun.castShadow = on; sun.shadow.mapSize.setScalar(Q.shadow || 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } },
    /* ph: how many dots tall one meter is at one meter away. s: how far along the road he is */
    update(cam, at, dt, s = 0, ph = 700) {
      time += dt; uT.value = time; if (hz-- <= 0) { hz = 6; const F = scene.fog.far + 14; for (const q of still) q.o.visible = q.c.distanceTo(cam.position) - q.r < F; } sky.position.copy(cam.position); far.position.set(cam.position.x, cam.position.y * 0.6, cam.position.z); if (coast) for (const q of [far.userData.floor, far.userData.water]) { q.position.x = cam.position.x; q.position.z = cam.position.z; }
      /* move the shadow window in whole steps, so shadow edges don't shimmer */
      const st = SH * 2 / sun.shadow.mapSize.x, a = at.dot(sR), b = at.dot(sU); sP.copy(at).addScaledVector(sR, Math.round(a / st) * st - a).addScaledVector(sU, Math.round(b / st) * st - b); sun.position.copy(sP).add(sunOff).addScaledVector(sunOff, 0.4); sun.target.position.copy(sP);
      live(time, dt, at, s); show(dt); bursts.step(dt, ph);
    },
    dispose() { scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.userData.keep) for (const m of [].concat(o.material)) { for (const k of ['map', 'emissiveMap']) if (m[k] && !Object.values(tx).includes(m[k])) m[k].dispose(); m.dispose(); } }); bands.dispose(); if (sun.shadow.map) sun.shadow.map.dispose(); trash.forEach(t => t.dispose()); }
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
