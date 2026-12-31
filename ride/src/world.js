/* The places he rides through. Every shape, texture and sign is made here in code. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALF, EDGE } from './core.js';
import { TIERS, mirrorUniforms, shiny } from './fx.js';
import { rng, noise1, clamp, smooth, canvasTex, speckle, common } from './tex.js';
import { themeOf } from './themes.js';
import { makeSky } from './sky.js';
import { makeBursts } from './props.js';
import { plant, paint, bare } from './nature.js';
import { buildStunts, roadM, litM, neonOf } from './stunts.js';
import { buildCity } from './city.js';
import { addLandmarks } from './landmarks.js';
import { addSights } from './sights.js';
import { addZones } from './zones.js';
import { makeWeather } from './weather.js';

export const C = { ink: 0x1b1a2b, lime: 0xc8f032, blue: 0x2747d9, cream: 0xfff3dc, coral: 0xff5a3c, cyan: 0x4df0ff };
export const LANE = 3.3;

/* P: a spot beside the road. PL: the same, but it also follows a loop up and around. */
export function placer(T) { const o = new THREE.Vector3(); return (s, lat, up = 0, out = o) => { const th = T.theta(s); return out.set(T.x(s) + Math.cos(th) * lat, T.elev(s) + up, T.z(s) + Math.sin(th) * lat); }; }
export function looper(T, P) { const o = new THREE.Vector3(); return (s, lat, up = 0, out = o) => { const L = T.loopAt(s); if (!L) return P(s, lat, up, out); const a = T.phi(s), th = T.theta(s), f = L.R * Math.sin(a) - up * Math.sin(a); P(s, lat, L.R * (1 - Math.cos(a)) + up * Math.cos(a), out); out.x += Math.sin(th) * f; out.z -= Math.cos(th) * f; return out; }; }

export function buildWorld(T, renderer, themeName, look) {
  const H = themeOf(themeName, look), tx = common(), scene = new THREE.Scene(), P = placer(T), PL = looper(T, P), n = T.n, world = new THREE.Group(), trash = []; scene.add(world);
  scene.fog = new THREE.Fog(H.fog, H.near * 1.45, H.far * 1.1); scene.background = new THREE.Color(H.fog);
  const nA = noise1(11), nB = noise1(29), nC = noise1(47), nD = noise1(83), v = new THREE.Vector3(), city = themeName === 'city', coast = themeName === 'coast', canyon = themeName === 'canyon', frost = themeName === 'frost', moon = themeName === 'moon', air = !!H.air, uT = { value: 0 }, NC = neonOf(H);
  const std = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.7, metalness: 0 }, o)), lam = (color, o) => new THREE.MeshLambertMaterial(Object.assign({ color }, o)), glowM = (color, o, k = H.lit) => { const m = new THREE.MeshBasicMaterial(Object.assign({ color, toneMapped: false }, o)); m.color.multiplyScalar(k); return m; };
  const add = (g, m, cast) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.castShadow = !!cast; world.add(q); return q; };
  const live = [], bolt = { value: 0 }, mirU = mirrorUniforms(), sunDir = new THREE.Vector3(...H.sunDir).normalize(), sunCol = new THREE.Color(H.sun).multiplyScalar(H.sunI * 0.22);
  const X = { T, H, P, PL, tx, scene, world, renderer, uT, trash, bolt, std, lam, glowM, add, live, mirU, sunDir, sunCol, NC, nA, nB, nC, nD, rail: null, grass: [] };
  const heavens = makeSky(X);

  /* ---- shape of the land ---- */
  let low = 1e9; for (let s = 0; s < n; s += 5) low = Math.min(low, T.elev(s)); const surf = T.zones.find(z => z.kind === 'surf'), snow = T.zones.find(z => z.kind === 'snow'), SEA = surf ? T.elev(surf.a) - 0.08 : low - 5.5;      // with a wave to ride, the road comes right down to the water
  const pads = [...T.pits.map(q => q.s), T.finish + 34];                                   // flat ground for buildings on the right
  const flatAt = (s, o) => { let k = 0; if (o > 0) for (const c of pads) k = Math.max(k, smooth((44 - Math.abs(s - c)) / 14) * smooth((34 - o) / 8)); return k; };
  const wall = s => { let k = 0; for (const c of T.curves) k = Math.max(k, clamp(Math.min((s - c.a + 30) / 40, (c.b + 30 - s) / 40), 0, 1)); return k; };
  const br = T.marks.bridge && coast ? [T.marks.bridge[0] + 16, T.marks.bridge[1] - 16] : null, bay = (s, a) => { if (!br) return 0; const w = 22 + Math.max(0, a - 20) * 0.55; return smooth((s - br[0]) / w) * smooth((br[1] - s) / w); }, nearBay = s => br ? smooth((s - br[0] + 90) / 90) * smooth((br[1] + 90 - s) / 90) : 0;
  const lake = T.marks.lake, cave = T.marks.cave, lakeK = (s, a) => lake ? smooth((s - lake[0] + a * 0.12) / 24) * smooth((lake[1] + a * 0.12 - s) / 24) : 0, lakeY = lake ? T.elev((lake[0] + lake[1]) / 2) - 0.55 : 0;
  /* the deep gaps he jumps over */
  const DEEP = air ? 0 : { canyon: 34, frost: 42, city: 30, moon: 36, coast: 0 }[themeName] || 0, gapK = (s, a) => { let k = 0; for (const g of T.gaps) { const w = Math.max(0, a - 9) * 0.22 + nB(s / 9 + a * 0.06) * 5 * clamp((a - 6) / 10, 0, 1), c = k; k = Math.max(c, smooth((s - g[0] + w) / 5) * smooth((g[1] + w - s) / 5)); } return k; };
  const inGap = (s, m = 0) => T.gaps.some(g => s > g[0] - m && s < g[1] + m) || T.zones.some(z => s > z.s0 - 6 - m && s < z.s1 + m), bayK = (s, o) => surf ? smooth((s - surf.s0 + 4 - Math.max(0, Math.abs(o) - 10) * 0.2) / 13) * smooth((surf.b + 12 + Math.max(0, Math.abs(o) - 10) * 0.2 - s) / 15) * (o < 0 ? smooth((112 + o) / 34) : 1) : 0, runK = s => snow ? smooth((s - snow.a) / 38) * smooth((snow.b - s) / 34) : 0, inLoop = (s, m = 0) => T.loops.some(l => s > l.s0 - m && s < l.s0 + l.len + m);
  /* bowls blasted out of the moon */
  const bowls = []; if (moon) { const r = rng(404); for (let s = 20; s < n; s += 21) { const R = 7 + Math.pow(r(), 2) * 26, o = (r() < 0.5 ? -1 : 1) * (R * 1.35 + 11 + r() * 110); bowls.push([s, o, R]); } }
  const other = []; for (let s = 0; s < n; s += 9) other.push([s, T.x(s), T.z(s), T.elev(s)]);
  const nearOther = (s, x, z) => { let d = 1e9, y = 0; for (const q of other) if (Math.abs(q[0] - s) > 150) { const e = (q[1] - x) ** 2 + (q[2] - z) ** 2; if (e < d) { d = e; y = q[3]; } } return [Math.sqrt(d), y]; };
  const landH = (s, o) => {
    if (air) return 0;
    const a = Math.abs(o), side = o < 0 ? 0 : 200, bk = bay(s, a), gk = DEEP || coast ? gapK(s, a) : 0; let h;
    if (a < 7) h = a > 5.6 ? -0.05 : -0.03;
    else {
      const q = a - 7;
      if (city) h = 0.02;
      else if (coast) {
        const roll = nA(s / 44 + side) * 0.7 + nB(s / 15 + side + a * 0.1) * 0.3;
        if (o > 0) { const e = SEA - 2.5 - T.elev(s); h = (roll - 0.4) * Math.min(1.2, q * 0.12); h += (e - h) * smooth((a - 10.6 - nB(s / 24) * 4) / 19); }
        else h = (Math.pow(q / 100, 1.1) * 62 * (0.3 + roll) + smooth((q - 4) / 14) * 2.4 * nB(s / 17)) * (1 - 0.72 * nearBay(s));
      } else if (frost) {
        const roll = nA(s / 46 + side) * 0.65 + nB(s / 16 + side + a * 0.08) * 0.35, rid = 1 - Math.abs(nC(s / 33 + a * 0.021 + side) * 2 - 1);
        h = o < 0 ? Math.pow(q / 100, 1.18) * 88 * (0.3 + roll * 0.7 + rid * 0.5) + smooth((q - 3) / 12) * 2.6 * nB(s / 17) : -Math.pow(q / 100, 1.1) * 46 * (0.35 + roll) + smooth((q - 3) / 10) * 1.8 * nB(s / 13 + 50) + smooth((q - 60) / 80) * 34 * rid;
        const lk = lakeK(s, a); if (lk) h += (lakeY - 1.6 - T.elev(s) + smooth((a - 74) / 60) * 30 * roll - h) * lk * smooth((a - 7) / 5);
        if (cave) h += smooth((s - cave[0] - 14) / 16) * smooth((cave[1] - 14 - s) / 16) * smooth((a - 9.3) / 5) * smooth((64 - a) / 34) * (15 + 5 * roll);
      } else if (moon) {
        h = (nA(s / 40 + side) - 0.45) * Math.min(7, q * 0.1) + (nB(s / 15 + side + a * 0.09) - 0.5) * Math.min(1.6, q * 0.09) + Math.pow(q / 100, 1.6) * 20 * nA(s / 60 + side + 9);
        for (const [cs, co, R] of bowls) { if (Math.abs(cs - s) > R * 1.7 || Math.abs(co - o) > R * 1.7) continue; const d = Math.hypot(cs - s, co - o) / R; if (d < 1.6) h += d < 0.92 ? -R * 0.24 * (1 - Math.pow(d / 0.92, 2.6)) + R * 0.075 * smooth((d - 0.5) / 0.42) : R * 0.075 * smooth((1.6 - d) / 0.68); }
      } else {
        const w = wall(s), roll = nA(s / 38 + side) * 0.7 + nB(s / 13 + side + a * 0.11) * 0.3;
        h = Math.pow(q / 100, 1.15) * 46 * (0.25 + roll) + q * 0.03 * nC(s / 6 + a); h += w * smooth((q - 4.6 - nB(s / 21 + side) * 5) / 8) * (8 + 13 * nA(s / 27 + 90 + side)); h += w * smooth((q - 23) / 11) * 11 * nD(s / 19 + side);
      }
      const kk = T.k(s); if (kk * o > 0) h *= 1 - smooth((a * Math.abs(kk) / 0.8 - 0.3) / 0.7) * (coast || frost || moon ? 0.8 : 0.3);      // no needles where a curve folds the land
      h *= 1 - flatAt(s, o);
    }
    const zk = bayK(s, o); if (zk) h += (SEA - 3.4 - T.elev(s) - h) * zk; const rk = snow && a > 7 ? runK(s) : 0; if (rk) h = a < 10 ? h * (1 - rk) + 4.3 * smooth((a - 8.3) / 1.65) * rk : h + (Math.max(h, 4.3) - h) * rk * smooth((40 - a) / 22);
    if (bk) h += (SEA - 3.2 - T.elev(s) - h) * bk; if (gk) h += ((coast ? SEA - 5 - T.elev(s) : -DEEP + 3 * nB(s / 7 + a * 0.2)) - h) * gk; return h;
  };
  const bends = []; { let c = null; for (let s = 0; s <= n; s++) { const k = T.k(s), d = Math.abs(k) > 1 / 420 ? Math.sign(k) : 0; if (c && c.d !== d) { bends.push(c); c = null; } if (d && !c) c = { a: s, d }; if (c) c.b = s; } if (c) bends.push(c); for (const c of bends) c.m = (c.a + c.b) / 2; }
  const inside = (s, o) => { const k = T.k(s); if (k * o <= 0) return o; const lim = 0.8 / Math.abs(k); return Math.abs(o) > lim ? Math.sign(o) * (lim + (Math.abs(o) - lim) * 0.02) : o; };
  const spot = (s, o, out) => { const cs = clamp(s, 0, n - 1), oo = inside(cs, o), h = landH(cs, o); P(cs, oo, h, out); if (!air && oo !== o) { const k = Math.abs(T.k(cs)), c = bends.find(q => cs >= q.a && cs <= q.b), f = smooth((Math.abs(o) * k / 0.8 - 1) / 0.5); if (c && f) out.y += (T.elev(c.m) + landH(c.m, Math.sign(o) * 0.8 / Math.abs(T.k(c.m))) - out.y) * f; } if (s !== cs) { const th = T.theta(cs), d = s - cs; out.x += Math.sin(th) * d; out.z -= Math.cos(th) * d; } if (!air && Math.abs(o) > 24) { const [d, y] = nearOther(cs, out.x, out.z), q = Math.max(0, d - 20) * 0.55; out.y = clamp(out.y, y - DEEP - 6 - q * 0.8, y - 0.4 + q); } return out; };

  /* one material for all ground and rock: sand, grass or snow where it is flat, layered stone where it is steep, wet sand and foam by the sea */
  const bands = canvasTex(4, 512, (g, w, h) => { const r = rng(coast ? 8 : 19); let y = 0, last = -1; while (y < h) { let i = r() * H.rock.length | 0; if (i === last) i = (i + 1) % H.rock.length; last = i; const q = 8 + r() * 44; g.fillStyle = H.rock[i]; g.fillRect(0, y, w, q); if (r() < 0.6) { g.fillStyle = r() < 0.5 ? 'rgba(60,20,20,.28)' : 'rgba(255,235,205,.3)'; g.fillRect(0, y + q * 0.6, w, 2 + r() * 4); } y += q; } }, true); trash.push(bands);
  const land = new THREE.MeshLambertMaterial({ vertexColors: true }), md = coast ? 1 : frost ? 2 : moon ? 3 : 0; land.defines = { MODE: md };
  land.onBeforeCompile = q => {
    Object.assign(q.uniforms, { uT, gT: { value: moon ? tx.crater : tx.ground }, g2T: { value: tx.ground }, rT: { value: tx.rock }, bT: { value: bands }, sea: { value: coast ? SEA : -9999 }, dust: { value: new THREE.Color(H.dust) }, sD: { value: sunDir }, sl: { value: canyon ? new THREE.Vector2(0.16, 0.34) : frost ? new THREE.Vector2(0.3, 0.44) : moon ? new THREE.Vector2(0.34, 0.6) : new THREE.Vector2(0.24, 0.42) } });
    q.vertexShader = 'varying vec3 wP,wN;\n' + q.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      { vec4 lp=vec4(transformed,1.0); vec3 ln=objectNormal;
      #ifdef USE_INSTANCING
      lp=instanceMatrix*lp; mat3 im=mat3(instanceMatrix); ln/=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])); ln=im*ln;
      #endif
      wP=(modelMatrix*lp).xyz; wN=mat3(modelMatrix)*ln; }`);
    q.fragmentShader = 'varying vec3 wP,wN; uniform sampler2D gT,g2T,rT,bT; uniform float uT,sea; uniform vec3 dust,sD; uniform vec2 sl; vec3 nP; float spk;\n' + q.fragmentShader.replace('#include <color_fragment>', `
      vec3 nW=normalize(wN); float dist=length(vViewPosition), nr=clamp(1.0-dist/90.0,0.0,1.0), isR=step(2.97,vColor.r+vColor.g+vColor.b), up=1.0-nW.y; spk=0.0;
      #if MODE==3
      vec3 q1=texture2D(gT,wP.xz*0.062).rgb, q2=texture2D(gT,wP.xz*0.0117+0.3).rgb, q3=texture2D(g2T,wP.xz*0.31).rgb;
      #else
      vec3 q1=texture2D(gT,wP.xz*0.14).rgb, q2=texture2D(gT,wP.xz*0.019+0.3).rgb, q3=texture2D(gT,wP.zx*0.47+0.17).rgb;
      #endif
      float g1=q1.r, g2=q2.r; vec2 rx=vec2(wP.z,wP.y), rz=vec2(wP.x,wP.y); float wx=nW.x*nW.x, wz=nW.z*nW.z, wk=wz/(wx+wz+0.001); wk=smoothstep(0.25,0.75,wk);
      vec3 ax=texture2D(rT,rx*0.085).rgb, az=texture2D(rT,rz*0.085).rgb, bx=texture2D(rT,rx*0.021).rgb, bz=texture2D(rT,rz*0.021).rgb; float r1=mix(ax.r,az.r,wk), r2=mix(bx.r,bz.r,wk);
      float rk=smoothstep(sl.x,sl.y,up+(g1-0.55)*0.16+(r2-0.5)*0.12); 
      #if MODE==2
      rk=max(rk*step(isR,0.5),isR*smoothstep(0.10,0.42,up+(g1-0.5)*0.3));
      #else
      rk=max(rk,isR*smoothstep(0.05,0.2,up));
      #endif
      #if MODE==3
      rk=isR*0.6;
      #endif
      vec3 base=mix(vColor.rgb,dust,isR)*(0.60+g1*0.50+(q3.r-0.5)*0.36*nr)*(0.72+g2*0.5);
      vec3 stone=texture2D(bT,vec2(0.5,wP.y*0.026+(r2-0.5)*0.055)).rgb*(0.42+r1*0.72+r2*0.36);
      #if MODE==2
      stone=mix(stone,mix(vec3(0.045,0.065,0.12),vec3(0.22,0.27,0.38),r1*0.55+r2*0.6),0.72);
      #endif
      vec3 gn=vec3(q1.g-0.5,0.0,q1.b-0.5)*0.9+vec3(q2.g-0.5,0.0,q2.b-0.5)*1.3+vec3(q3.b-0.5,0.0,q3.g-0.5)*0.7*nr;
      vec3 rn=mix(vec3(0.0,ax.b-0.5,ax.g-0.5),vec3(az.g-0.5,az.b-0.5,0.0),wk)*1.5+mix(vec3(0.0,bx.b-0.5,bx.g-0.5),vec3(bz.g-0.5,bz.b-0.5,0.0),wk)*1.9;
      #if MODE==2
      base=mix(vec3(0.70,0.80,0.95),vec3(0.98,1.0,1.02),clamp(0.35+g1*0.55+g2*0.35,0.0,1.0)); gn*=0.55; { vec2 c=floor(wP.xz*26.0); float h=fract(sin(dot(c,vec2(12.98,78.23)))*43758.5); vec3 V=normalize(cameraPosition-wP); vec3 rnd=normalize(vec3(fract(h*91.7)-0.5,0.7,fract(h*37.3)-0.5)); spk=step(0.80,h)*pow(max(dot(rnd,normalize(V+sD)),0.0),60.0)*nr*3.0*(1.0-rk); }
      #endif
      #if MODE==3
      base=mix(vColor.rgb,dust,isR)*(0.42+g1*0.74)*(0.62+g2*0.66)*(0.88+q3.r*0.24); gn=vec3(q1.g-0.5,0.0,q1.b-0.5)*1.5*clamp(1.0-dist/260.0,0.0,1.0)+vec3(q2.g-0.5,0.0,q2.b-0.5)*1.7+vec3(q3.g-0.5,0.0,q3.b-0.5)*0.9*nr;
      #endif
      nP=normalize(nW-mix(gn,rn,rk));
      if(sea>-9000.0){ float e=wP.y-sea, wv=0.16+0.3*(0.5+0.5*sin(uT*0.75+g2*11.0+wP.x*0.02)); float wet=1.0-smoothstep(wv,wv+0.55,e); base*=mix(1.0,0.6,wet); float fo=smoothstep(0.17,0.0,abs(e-wv))*(0.45+g1*0.8)+smoothstep(0.1,0.0,abs(e-wv*0.35))*0.35*g1; base=mix(base,vec3(0.95,0.98,1.0),clamp(fo,0.0,1.0)*(1.0-rk)); if(e<0.0){ vec3 dp=mix(vec3(0.17,0.62,0.56),vec3(0.015,0.2,0.33),smoothstep(0.0,2.1,-e)); base=mix(base,dp,0.86); stone=mix(stone,dp,0.7*smoothstep(0.0,0.8,-e)); } }
      diffuseColor.rgb*=mix(base,stone,rk);`).replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(nP,0.0)).xyz);').replace('#include <opaque_fragment>', 'outgoingLight+=spk*directLight0();\n#include <opaque_fragment>').replace('void main() {', 'vec3 directLight0(){ return vec3(1.0,1.05,1.15); }\nvoid main() {');
  };
  Object.assign(X, { land, landH, spot, flatAt, wall, SEA, br, lake, cave, lakeY, inGap, inLoop, DEEP, smooth, clamp });

  /* the city's plaza is polished tile that shows reflections */
  const CITYG = `float a=abs(x); vec2 g=abs(fract(vec2(x/1.6,s/1.6))-0.5); float ln=smoothstep(0.475,0.5,max(g.x,g.y))*clamp(1.2-fw*2.5,0.0,1.0); diffuseColor.rgb*=1.0-0.55*ln; diffuseColor.rgb*=0.8+0.4*texture2D(nT,vec2(x,s)*0.03).r; float l1=smoothstep(0.10+fw,0.03,abs(a-5.55)); em+=cB*l1*1.5; float l2=smoothstep(0.07+fw,0.02,abs(a-9.9)); float run=pow(fract(s*0.02-t*0.5*sign(x)),8.0); em+=cA*l2*(0.35+run*2.2); float cr=smoothstep(0.05+fw,0.015,abs(fract(s/24.0)-0.5)*24.0)*step(5.6,a)*step(a,9.9); em+=mix(cA,cC,0.5)*cr*0.8;`;
  const wetP = (o) => { const f = {}; shiny(f, mirU, tx.wave, o); return f; };
  const groundM = city ? litM(X, CITYG, { width: 1, first: wetP({ rough: 1.6, amt: 0.74, bump: 0.011, scale: 0.08, base: 0.26 }).onBeforeCompile, mat: { color: 0x1b1930, roughness: 0.32, metalness: 0.3 } }, 'cityground') : land;
  const mirrorHide = [];

  const offs = [-280, -205, -150, -112, -84, -62, -46, -35, -27, -21, -17, -14, -11.6, -10, -8.4, -6.6, -5.05, 5.05, 6.6, 8.4, 10, 11.6, 14, 17, 21, 27, 35, 46, 62, 84, 112, 150, 205, 280], W = offs.length, STEP = moon || frost ? 3 : 4, S0 = -48, rowsN = Math.ceil((n + 40 - S0) / STEP) + 1, lift = new Float32Array(rowsN * W);
  if (!air) { /* ---- ground ---- */
    const ca = new THREE.Color(H.a), cb = new THREE.Color(H.b), t = new THREE.Color(), sand = new THREE.Color('#efdcab'), walk = new THREE.Color('#8b86a3'), pos = new Float32Array(rowsN * W * 3), col = new Float32Array(rowsN * W * 3), nor = new Float32Array(rowsN * W * 3), uv = new Float32Array(rowsN * W * 2); void walk;
    for (let i = 0, k = 0; i < rowsN; i++) { const s = S0 + i * STEP; for (let j = 0; j < W; j++, k++) { const o = offs[j];
      spot(s, o, v); pos[k * 3] = v.x; pos[k * 3 + 1] = v.y; pos[k * 3 + 2] = v.z; lift[k] = v.y - T.elev(clamp(s, 0, n - 1)); uv[k * 2] = o + 0.5; uv[k * 2 + 1] = s;
      t.copy(ca).lerp(cb, clamp(nB(s / 11 + o * 0.7) * 1.2 - 0.1, 0, 1)); if (coast && v.y < SEA + 2.8) t.lerp(sand, smooth((SEA + 3 - v.y) / 1.4));
      t.offsetHSL((nA(s / 60 + o * 0.02) - 0.5) * 0.02, 0, (nD(s / 4 + o * 3) - 0.5) * 0.03); t.toArray(col, k * 3); } }
    /* smooth light across the whole land, so no seams show where pieces meet */
    const a = new THREE.Vector3(), b = new THREE.Vector3(), g3 = (i, j, o) => { const k = (clamp(i, 0, rowsN - 1) * W + clamp(j, 0, W - 1)) * 3; return o.set(pos[k], pos[k + 1], pos[k + 2]); }, c = new THREE.Vector3();
    for (let i = 0, k = 0; i < rowsN; i++) for (let j = 0; j < W; j++, k++) { g3(i + 1, j, a).sub(g3(i - 1, j, c)); g3(i, j + 1, b).sub(g3(i, j - 1, c)); b.cross(a).normalize(); if (b.y < 0) b.negate(); if (b.lengthSq() < 0.5) b.set(0, 1, 0); b.toArray(nor, k * 3); }
    const CH = 30; for (let r0 = 0; r0 < rowsN - 1; r0 += CH) { const r1 = Math.min(rowsN - 1, r0 + CH), idx = []; for (let i = 0; i < r1 - r0; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; if ((i + r0 + j) & 1) idx.push(a, b, c, b, d, c); else idx.push(a, b, d, a, d, c); }
      const g = new THREE.BufferGeometry(), cut = (A, z) => new THREE.BufferAttribute(A.slice(r0 * W * z, (r1 + 1) * W * z), z); g.setAttribute('position', cut(pos, 3)); g.setAttribute('color', cut(col, 3)); g.setAttribute('normal', cut(nor, 3)); g.setAttribute('uv', cut(uv, 2)); g.setIndex(idx); const M = add(g, groundM, !city); if (city) mirrorHide.push(M); }
    /* the same shape, for the bike's wheels */
    T.side = (s, x) => { const a = Math.abs(x); if (a <= 6.6) return 0; let j = 0; while (j < W - 2 && offs[j + 1] < x) j++; const f = clamp((x - offs[j]) / (offs[j + 1] - offs[j]), 0, 1), q = clamp((s - S0) / STEP, 0, rowsN - 1.001), i = q | 0, u = q - i, k = i * W + j, h1 = lift[k] + (lift[k + 1] - lift[k]) * f, h2 = lift[k + W] + (lift[k + W + 1] - lift[k + W]) * f; return (h1 + (h2 - h1) * u) * smooth((a - 6.6) / 0.8); };
  }
  if (br) { T.narrow.push([br[0] - 4, br[1] + 14, 4.75]); T.quiet.push([br[0] - 30, br[1] + 24]); } if (cave) { T.narrow.push([cave[0] + 14, cave[1] - 10, 6.4]); } if (lake) T.narrow.push([lake[0] + 6, lake[1] - 6, 6.4]);

  /* ---- sea ---- */
  if (coast) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2200, 2200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.13, 0.22) })); fl.position.y = SEA - 5.6; fl.frustumCulled = false; scene.add(fl); X.follow = [fl];
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { t: uT, wv: { value: tx.wave }, sunD: { value: new THREE.Vector3(...H.sunDir).normalize() }, skyA: { value: new THREE.Color(H.sky[0]) }, skyB: { value: new THREE.Color(H.sky[2]) }, dA: { value: new THREE.Color(H.sea ? H.sea[0] : '#08506a') }, dB: { value: new THREE.Color(H.sea ? H.sea[1] : '#2fa8ac') }, sC: { value: new THREE.Color(H.sun) }, fogC: { value: new THREE.Color(H.fog) }, nf: { value: new THREE.Vector2(H.near, H.far) } },
      vertexShader: 'varying vec3 w; varying float fd; void main(){ vec4 p=modelMatrix*vec4(position,1.0); w=p.xyz; vec4 m=viewMatrix*p; fd=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying vec3 w; varying float fd; uniform sampler2D wv; uniform float t; uniform vec3 sunD,skyA,skyB,fogC,dA,dB,sC; uniform vec2 nf; void main(){
        vec2 a=texture2D(wv,w.xz*0.047+vec2(t*0.013,t*0.008)).xy-0.502, b=texture2D(wv,mat2(0.8,0.6,-0.6,0.8)*w.xz*0.0137+vec2(-t*0.006,t*0.009)).xy-0.502, e=texture2D(wv,mat2(0.6,-0.8,0.8,0.6)*w.xz*0.0041+vec2(t*0.002,-t*0.003)).xy-0.502; vec3 V=cameraPosition-w; float D=length(V); V/=D; float am=mix(0.95,0.2,smoothstep(20.0,300.0,D)), nr=1.0-smoothstep(14.0,70.0,D); /* small ripples up close, so the water never looks like big smears */ vec2 g1=texture2D(wv,w.xz*0.21+vec2(t*0.05,-t*0.035)).xy-0.502, g2=texture2D(wv,mat2(0.3,0.95,-0.95,0.3)*w.xz*0.52+vec2(-t*0.08,t*0.06)).xy-0.502; vec2 rp=(a+b+e*0.7)*am*(1.0-0.62*nr)+(g1*0.55+g2*0.4)*nr; vec3 N=normalize(vec3(rp.x,1.0,rp.y));
        float fr=0.03+0.97*pow(1.0-max(dot(N,V),0.0),5.0); vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 sk=mix(skyB,skyA,smoothstep(0.02,0.55,R.y)); float sd=max(dot(R,sunD),0.0); vec3 deep=mix(dA,dB,clamp((a.x*0.5+b.y+e.x*1.3)*0.9+0.42,0.0,1.0));
        vec3 c=mix(deep,sk*0.92,min(fr,0.8))+sC*(pow(sd,420.0)*9.0+pow(sd,60.0)*0.55+pow(sd,14.0)*0.16); float cap=smoothstep(0.42,0.6,a.x*0.9+b.x+e.y*0.8+(g1.x+g2.y)*0.8*nr)*0.45*(1.0-smoothstep(120.0,300.0,D)); c+=cap; float al=mix(0.6,0.98,max(fr,smoothstep(30.0,190.0,D))); float fg=smoothstep(nf.x,nf.y,fd); c=mix(c,fogC,fg); gl_FragColor=vec4(c,max(max(al,cap),fg)); }` });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(2200, 2200).rotateX(-Math.PI / 2), m); water.position.y = SEA; water.renderOrder = 1; water.frustumCulled = false; X.follow.push(water); scene.add(water);
  }
  { /* ---- road ---- */
    /* o0: draw order. mode 1: the picture is measured in meters. */
    const strip = X.strip = (s1, s2, m, w, y, o0, at = P, mode = 0, st = 2) => { const pos = [], uv = [], idx = []; let q = 0; const N = Math.max(1, Math.ceil((s2 - s1) / st)); for (let i = 0; i <= N; i++) { const s = s1 + (s2 - s1) * i / N; for (const [o, u] of [[-w, 0], [0, 0.5], [w, 1]]) { at(s, o, y, v); pos.push(v.x, v.y, v.z); uv.push(u, mode ? s : s / 13); } if (q) for (const j of [0, 1]) { const b = (q - 1) * 3 + j; idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } q++; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const M = add(g, m); M.renderOrder = o0; return M; };
    /* pieces of road, without the gaps and loops */
    const cuts = [...T.gaps, ...T.zones.map(z => [z.s0 - 4, z.s1 - 6]), ...T.loops.map(l => [l.s0, l.s0 + l.len])].sort((a, b) => a[0] - b[0]), spans = (a, b, fn, max = 140) => { let p = a; for (const c of [...cuts, [b, b]]) { const e = Math.min(b, c[0]); for (; p < e - 0.01; p = Math.min(e, p + max)) fn(p, Math.min(e, p + max)); p = Math.max(p, c[1]); if (p >= b) break; } };
    if (city || air || moon) {
      const kind = city ? 'city' : moon ? 'moon' : H.kind, m = roadM(X, kind, city ? { first: wetP({ rough: 0.9, amt: 0.92, bump: 0.006, scale: 0.06, base: 0.38 }).onBeforeCompile, mat: { color: 0x0b0a16, roughness: 0.16, metalness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 } } : moon ? { mat: { color: 0x343a4c, roughness: 0.82, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 } } : { mat: { color: H.pave, roughness: 0.12, metalness: 0.2, transparent: true, side: 2, envMapIntensity: 1.3 } });
      if (moon) { const reg = canvasTex(512, 1024, (g, w, h) => { g.fillStyle = '#9a9ca6'; g.fillRect(0, 0, w, h); const r = rng(33); speckle(g, w, h, 5200, ['rgba(60,62,72,.35)', 'rgba(220,222,230,.3)', 'rgba(40,42,52,.3)'], 8, 3.2); for (const x of [0.3, 0.66]) { const q = g.createLinearGradient((x - 0.09) * w, 0, (x + 0.09) * w, 0); q.addColorStop(0, 'rgba(50,52,62,0)'); q.addColorStop(0.5, 'rgba(50,52,62,.55)'); q.addColorStop(1, 'rgba(50,52,62,0)'); g.fillStyle = q; g.fillRect((x - 0.09) * w, 0, 0.18 * w, h); g.fillStyle = 'rgba(30,32,42,.5)'; for (let y = 0; y < h; y += 22) { g.beginPath(); g.moveTo((x - 0.05) * w, y); g.lineTo(x * w, y + 11); g.lineTo((x + 0.05) * w, y); g.lineTo((x + 0.05) * w, y + 7); g.lineTo(x * w, y + 18); g.lineTo((x - 0.05) * w, y + 7); g.fill(); } } void r; g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.16, 'rgba(0,0,0,1)'); q.addColorStop(0.84, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }, true), rm = lam(0xffffff, { map: reg, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); spans(0, n, (a, b) => strip(a, b, rm, HALF + 1.5, 0.012, -2)); let a = 0; for (let s = 1; s <= n; s++) if (s === n || T.surf[s] !== T.surf[a]) { if (T.surf[a]) spans(a, s, (p, q) => strip(p, q, m, HALF, 0.03, -1, P, 1)); a = s; } }
      else spans(0, n, (a, b) => { const M = strip(a, b, m, air ? HALF : HALF + 0.05, 0.03, air ? 3 : -1, P, 1); if (city) mirrorHide.push(M); });
      if (air) { /* a road in the sky: glass on top, a beam underneath, light rails on both sides */
        const metal = std(H.kind === 'ice' ? 0x9fd8e8 : 0x4a4468, { roughness: 0.25, metalness: 0.8, side: 2 }), rA = glowM(new THREE.Color(NC[0]).getHex(), {}, 1.5), rB = glowM(new THREE.Color(NC[1]).getHex(), {}, 1.4);
        const prof = (a, b, pts, m, closed) => { const pos = [], idx = [], N = Math.max(1, Math.ceil((b - a) / 3)), K = pts.length; for (let i = 0; i <= N; i++) { const s = a + (b - a) * i / N; for (const [o, y] of pts) { P(s, o, y, v); pos.push(v.x, v.y, v.z); } if (i) for (let j = 0; j < (closed ? K : K - 1); j++) { const p = (i - 1) * K + j, p2 = (i - 1) * K + (j + 1) % K; idx.push(p, p2, p + K, p2, p2 + K, p + K); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return add(g, m); };
        spans(0, n, (a, b) => { prof(a, b, [[-1.5, -0.12], [1.5, -0.12], [0.8, -1.0], [-0.8, -1.0]], metal, true); for (const d of [-1, 1]) { prof(a, b, [[d * 4.9, -0.2], [d * 5.35, -0.2], [d * 5.45, 0.18], [d * 5.15, 0.26], [d * 4.95, 0.1]], metal, true); prof(a, b, [[d * 5.12, 0.27], [d * 5.4, 0.2], [d * 5.4, 0.26], [d * 5.12, 0.33]], rA, true); prof(a, b, [[d * 0.5, -1.02], [d * 0.7, -1.02], [d * 0.7, -1.1], [d * 0.5, -1.1]], rB, true); } });
        const rib = []; for (let s = 3; s < n; s += 6) if (!inGap(s) && !inLoop(s, 2)) rib.push(s); const im = new THREE.InstancedMesh(new THREE.BoxGeometry(10, 0.14, 0.3), metal, rib.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0); rib.forEach((s, i) => { P(s, 0, -0.16, v); Q.setFromAxisAngle(Y, -T.theta(s)); im.setMatrixAt(i, M.compose(v, Q, S)); }); im.computeBoundingSphere(); im.frustumCulled = false; world.add(im); }
    } else {
      const fr = frost, crack = (g, w, h, r) => { g.lineWidth = 2.4; g.strokeStyle = 'rgba(12,10,20,.5)'; for (let i = 0; i < 11; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7; j++) { x += (r() - 0.5) * 60; y += 8 + r() * 26; g.lineTo(x, y); } g.stroke(); } };
      const pave = canvasTex(1024, 2048, (g, w, h) => { g.scale(2, 2); w /= 2; h /= 2; g.fillStyle = H.pave; g.fillRect(0, 0, w, h); const r = rng(16); speckle(g, w, h, 26000, ['rgba(255,255,255,.13)', 'rgba(0,0,0,.24)', 'rgba(255,255,255,.07)', 'rgba(255,220,190,.08)'], 3, 1.3); for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.09})`; g.fillRect(r() * w * 0.8, r() * h, 60 + r() * 150, 50 + r() * 200); } for (const x of [0.27, 0.73]) { const q = g.createLinearGradient((x - 0.1) * w, 0, (x + 0.1) * w, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.5, 'rgba(0,0,0,.22)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect((x - 0.1) * w, 0, 0.2 * w, h); } crack(g, w, h, r); g.fillStyle = H.edge; g.fillRect(22, 0, 11, h); g.fillRect(w - 33, 0, 11, h); g.fillStyle = H.mid; g.fillRect(w / 2 - 7, 90, 14, h * 0.42); for (let i = 0; i < 700; i++) { g.fillStyle = H.pave; g.globalAlpha = 0.5; const x = [27, w - 27, w / 2][i % 3] + (r() - 0.5) * 16; g.fillRect(x, r() * h, 1 + r() * 3, 1 + r() * 4); } g.globalAlpha = 1; }, true);
      const D = fr ? ['rgba(190,212,236,.35)', 'rgba(120,150,190,.3)', 'rgba(110,140,180,', 'rgba(90,120,165,.35)'] : ['rgba(255,226,180,.2)', 'rgba(110,60,34,.2)', 'rgba(96,52,30,', 'rgba(70,36,20,.3)'];
      const dirt = canvasTex(1024, 2048, (g, w, h) => { g.scale(2, 2); w /= 2; h /= 2; g.fillStyle = H.dirt[0]; g.fillRect(0, 0, w, h); const r = rng(33); for (let i = 0; i < 40; i++) { const x = r() * w, y = 80 + r() * (h - 160), q = 30 + r() * 70, G = g.createRadialGradient(x, y, 0, x, y, q); G.addColorStop(0, r() < 0.5 ? D[0] : D[1]); G.addColorStop(1, 'rgba(150,120,110,0)'); g.fillStyle = G; g.fillRect(x - q, y - q, q * 2, q * 2); } for (const x of [0.32, 0.6]) { const q = g.createLinearGradient((x - 0.08) * w, 0, (x + 0.08) * w, 0); q.addColorStop(0, D[2] + '0)'); q.addColorStop(0.5, D[2] + '.5)'); q.addColorStop(1, D[2] + '0)'); g.fillStyle = q; g.fillRect((x - 0.08) * w, 0, 0.16 * w, h); g.fillStyle = D[3]; for (let y = 0; y < h; y += 16) { g.fillRect((x - 0.03) * w, y, 0.026 * w, 6); g.fillRect((x + 0.006) * w, y + 8, 0.026 * w, 6); } } speckle(g, w, h, 11000, [H.dirt[1], H.dirt[2], 'rgba(255,255,255,.2)', D[3]], 8, 2.6); for (let i = 0; i < (fr ? 0 : 260); i++) { const x = r() * w, y = r() * h, q = 1.5 + r() * 3.6; g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x + 1.4, y + 1.6, q, q * 0.8, 0, 0, 7); g.fill(); g.fillStyle = H.rock[r() * H.rock.length | 0]; g.beginPath(); g.ellipse(x, y, q, q * 0.8, 0, 0, 7); g.fill(); } g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.14, 'rgba(0,0,0,1)'); q.addColorStop(0.86, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }, true);
      /* small bumps that catch the light */
      const bumpy = (m, k, sc, drift = 0) => { m.onBeforeCompile = q => { q.uniforms.gT = { value: tx.ground }; q.uniforms.cT = { value: tx.cloud }; q.uniforms.dC = { value: new THREE.Color(fr ? '#eef5ff' : H.dust) }; q.vertexShader = 'varying vec3 wP;\n' + q.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n wP=(modelMatrix*vec4(transformed,1.0)).xyz;'); q.fragmentShader = 'varying vec3 wP; uniform sampler2D gT,cT; uniform vec3 dC; float dK;\n' + q.fragmentShader.replace('#include <color_fragment>', drift ? `{ float ed=abs(vMapUv.x-0.5)*2.0; float a=texture2D(cT,wP.xz*0.028).r*0.6+texture2D(cT,wP.xz*0.11).r*0.3+texture2D(gT,wP.xz*0.33).r*0.35; dK=smoothstep(0.74,1.02,a*${drift.toFixed(2)}+pow(ed,5.0)*0.62-0.05); diffuseColor.rgb=mix(diffuseColor.rgb,dC*(0.72+0.42*texture2D(gT,wP.xz*0.2).r),dK*0.94); }` : 'dK=0.0;').replace('#include <normal_fragment_maps>', `{ vec3 a=texture2D(gT,wP.xz*${sc}).rgb, b=texture2D(gT,wP.zx*${(sc * 0.23).toFixed(3)}).rgb; float nr=clamp(1.2-length(vViewPosition)/70.0,0.0,1.0); normal=normalize(normal-(viewMatrix*vec4(vec3(a.g-0.5,0.0,a.b-0.5)*${k}*nr+vec3(b.b-0.5,0.0,b.g-0.5)*${k}*0.7,0.0)).xyz); }`); }; m.customProgramCacheKey = () => 'bumpy' + k + sc + drift; return m; };
      const dirtM = bumpy(lam(0xffffff, { map: dirt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), 0.9, 0.42), paveM = bumpy(std(0xffffff, { map: pave, roughness: fr ? 0.45 : 0.72, metalness: 0, envMapIntensity: fr ? 1.1 : 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 0.45, 0.8, fr ? 1.0 : coast ? 0.5 : 0.78);
      const plan = br ? [[0, br[0]], [br[1], n]] : [[0, n]]; for (const [a, b] of plan) spans(a, b, (p, q) => strip(p, q, dirtM, HALF + 1.45, 0.012, -2));
      let a = 0; for (let s = 1; s <= n; s++) if (s === n || T.surf[s] !== T.surf[a]) { if (T.surf[a] === 1) spans(a, s, (p, q) => strip(p, q, paveM, HALF + 0.15, 0.03, -1)); a = s; }
      /* dirt drifts over the ends of the pavement, so the two run together */
      { const fade = canvasTex(256, 256, (g, w, h) => { const r = rng(61); g.clearRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const y = r(), a = Math.pow(1 - Math.abs(y - 0.5) * 2, 1.4); g.globalAlpha = a * (0.25 + r() * 0.6); g.fillStyle = H.dirt[r() * 3 | 0]; g.beginPath(); g.ellipse(r() * w, y * h, 3 + r() * 10, 4 + r() * 12, 0, 0, 7); g.fill(); } }), fm = lam(0xffffff, { map: fade, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); for (let s = 2; s < n; s++) if (T.surf[s] !== T.surf[s - 1] && !inGap(s, 5) && !inLoop(s, 5)) { const g = new THREE.BufferGeometry(), pos = [], w = HALF + 0.2; for (const d of [-4, 4]) for (const o of [-w, w]) { P(clamp(s + d, 0, n - 1), o, 0.04, v); pos.push(v.x, v.y, v.z); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 1, 2, 1, 3, 2]); g.computeVertexNormals(); add(g, fm).renderOrder = 0; } }
    }
  }

  const inkM = X.inkM = std(C.ink, { roughness: 0.42, metalness: 0.45, side: 2 });
  const sign = (text, w, h, bg, fg, o = {}) => { const px = 128 / h, t = canvasTex(Math.round(w * px * 1.6), Math.round(h * px * 1.6), (c, cw, ch) => { c.fillStyle = bg; c.fillRect(0, 0, cw, ch); if (o.edge) { c.strokeStyle = o.edge; c.lineWidth = ch * 0.06; c.strokeRect(ch * 0.08, ch * 0.08, cw - ch * 0.16, ch * 0.84); } c.font = `italic 800 ${ch * (o.size || 0.7)}px Ride, "Arial Narrow", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fg; const mw = cw - ch * 0.4; c.fillText(text, cw / 2, ch * 0.545, mw); }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowM(0xffffff, { map: t, side: o.side || 0 }, H.night ? 1.25 : 1)); };
  const glow = (color, size, op = 0.8) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx.glow, color, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); s.scale.setScalar(size); return s; };
  const box = (G, w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; G.add(q); return q; };
  const put = (G, s, o) => { P(s, o, 0, v); G.position.copy(v); G.rotation.y = -T.theta(s); world.add(G); return G; };   // local: +x right of the road, -z forward
  { const hex = c => '#' + new THREE.Color(c).getHexString(), arch = (s, text, bg, fg) => { const G = new THREE.Group(), bar = glowM(new THREE.Color(fg).getHex(), {}, H.night ? 1.15 : 1.0); for (const o of [-6.7, 6.7]) { box(G, 0.6, 6.9, 0.6, o, 3.45, 0, inkM); box(G, 0.1, 6.2, 0.64, o - Math.sign(o) * 0.3, 3.3, 0, bar); } box(G, 14, 1.9, 0.45, 0, 6.3, 0, inkM); for (const y of [5.3, 7.3]) box(G, 14.1, 0.1, 0.5, 0, y, 0, bar); const q = sign(text, 13.4, 1.5, bg, fg); q.position.set(0, 6.3, 0.24); G.add(q); put(G, s, 0); }; arch(16, look ? 'SECRET ROAD' : 'RIDE', '#1b1a2b', look ? hex(NC[1]) : '#c8f032'); arch(T.finish, 'YOU MADE IT', '#1b1a2b', '#ff8a5c'); }
  Object.assign(X, { sign, glow, box, put });
  buildStunts(X);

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
    if (canyon && !look) { box(G, 13, 0.2, 40, 9, 0, 0, std(0x7c6a62)); box(G, 8, 3.7, 19, 12, 1.95, 0, steel); for (const y of [0.7, 3.2]) box(G, 8.15, 0.16, 19.15, 12, y, 0, std(C.coral)); box(G, 8.06, 1.35, 17, 11.99, 2.05, 0, warm); for (let i = -4; i <= 4; i++) box(G, 8.12, 1.4, 0.14, 12, 2.05, i * 2.1, dark); box(G, 9, 0.35, 20, 12, 3.95, 0, std(C.coral)); const q = sign('MESA DINER', 12, 2.3, '#1b1a2b', '#ff8a5c', { edge: '#ffd23d' }); q.position.set(7.7, 5.4, 0); q.rotation.y = -Math.PI / 2 + 0.25; G.add(q); const f = sign('EAT', 2.6, 2.6, '#ffd23d', '#1b1a2b', { side: 2, size: 0.5 }); f.position.set(6.2, 8.6, 12); G.add(f); box(G, 0.25, 7.6, 0.25, 6.2, 3.8, 12, dark); }
    if (coast && !look) { const wood = std(0xe0b67a, { roughness: 0.8 }), teal = std(0x2aa7a0); box(G, 14, 0.25, 22, 10, 0.1, 0, std(0xc49a63)); box(G, 7, 3.6, 12, 12.5, 2, 0, wood); for (const d of [-1, 1]) { const r = box(G, 4.7, 0.25, 13.4, 12.5 + d * 2.05, 4.75, 0, teal); r.rotation.z = -d * 0.5; } box(G, 0.1, 1.5, 5, 8.95, 2, 1.5, warm); const q = sign('SURF SHACK', 9.5, 1.7, '#fff3dc', '#1f7fd0', { edge: '#ff5a3c' }); q.position.set(8.4, 4.9, 0); q.rotation.y = -Math.PI / 2 + 0.2; G.add(q); for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.7, 6, 14), std([0xff5a3c, 0xffd23d, 0x4df0ff, 0x2747d9, 0xff5fd2][i], { roughness: 0.25 })); b.scale.z = 0.16; b.position.set(8.4, 1.5, -5.4 - i * 0.85); b.rotation.set(0, Math.PI / 2, -0.16); b.castShadow = true; G.add(b); }
      const L = new THREE.Group(); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(2.5 - i * 0.3 - 0.3, 2.5 - i * 0.3, 4, 20), std(i % 2 ? C.coral : 0xfffaf0)); m.position.y = 2 + i * 4; m.castShadow = true; L.add(m); } const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.8, 14), warm); lamp.position.y = 20.9; const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.4, 16), std(C.coral)); cap.position.y = 22.5; L.add(lamp, cap); const g1 = glow(0xfff0b0, 12, 0.6); g1.position.y = 21; L.add(g1); L.position.set(27, -1.5, -30); G.add(L); }
    put(G, s, 5.2); }

  /* ---- places to keep clear of trees, so the big sights are easy to see ---- */
  const zones = X.zones = []; { const f = T.finish, z = (s, r, o0, o1) => zones.push([s - r, s + r, o0, o1]); for (const g of T.gaps) zones.push([g[0] - 30, g[1] + 34, -60, 60]);
    if (canyon && !look) { z(T.pits[0].s + 165, 17, -27, -6); z(f + 6, 7, -23, -11); z(f + 78, 8, -28, -14); z(T.pits[1].s + 180, 16, -46, -10); z(T.marks.arch[0] + 88, 11, -30, 30); const c = T.curves.filter(q => q.b - q.a > 70); z((c[0].b + c[1].a) / 2, 9, -95, 95); }
    if (coast && !look) z(f + 6, 24, 22, 130); if (lake) zones.push([lake[0] - 6, lake[1] + 6, -110, 110]); if (cave) zones.push([cave[0] - 8, cave[1] + 8, -24, 24]); if (T.marks.domes) zones.push([T.marks.domes[0] - 10, T.marks.domes[1] + 10, -120, 120]); }
  const inZone = (s, o) => zones.some(q => s > q[0] && s < q[1] && o > q[2] && o < q[3]) || (br && s > br[0] - 6 && s < br[1] + 6) || inLoop(s, 8);
  const rail = X.rail = city && T.marks.rail ? [T.marks.rail[0] - 104, T.marks.rail[1] + 104] : null, rings = city && T.marks.rings;
  const things = [], wayOut = (s, o) => rings && s > rings[0] + 6 && s < rings[1] - 4;

  /* ---- plants, rocks and posts, drawn many at a time ---- */
  const r = rng(77), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: 2 });
  const scatter = (geo, list, cast, m = mat, rgb, size = 170) => { const G = new Map(), made = []; for (const it of list) { const k = it.s / size | 0; if (!G.has(k)) G.set(k, []); G.get(k).push(it); } for (const arr of G.values()) { const im = new THREE.InstancedMesh(geo, m, arr.length); arr.forEach((it, i) => { spot(it.s, it.o, v); v.y += it.h || 0; Q.setFromAxisAngle(Y, it.r); S.set(it.k * (it.sx || 1), it.k * (it.sy || 1), it.k); im.setMatrixAt(i, M.compose(v, Q, S)); it.im = im; it.i = i; if (rgb) im.setColorAt(i, rgb(it)); }); im.castShadow = !!cast; im.receiveShadow = true; im.computeBoundingSphere(); im.userData.n = arr.length; world.add(im); made.push(im); } list.meshes = made; return list; };
  const okIn = (s, o) => { const k = T.k(s); return !(k * o > 0 && Math.abs(o) > 0.7 / Math.abs(k)); };
  const clear = (s, o) => okIn(s, o) && bayK(s, o) < 0.02 && !(Math.abs(o) < 15 && T.zones.some(z => s > z.s0 - 8 && s < z.s1 + 4)) && !inZone(s, o) && flatAt(s, o) < 0.05 && gapK(s, Math.abs(o)) < 0.02 && (Math.abs(o) < 26 || nearOther(s, ...(spot(s, o, v), [v.x, v.z]))[0] > 24);
  const many = (N, near, wide, pow, fn) => { const L = []; for (let i = 0; i < N; i++) { const s = r() * (n - 4) + 2, o = (r() < 0.5 ? -1 : 1) * (near + Math.pow(r(), pow) * wide); if (clear(s, o)) { const q = fn(s, o); if (q) L.push(Object.assign({ s, o, r: r() * 6.3, k: 1 }, q)); } } return L; };
  Object.assign(X, { scatter, many, clear, okIn, things, r, v, wayOut, nearOther });
  if (!city && !air) plant(X);
  const freeS = s => !T.ramps.some(q => s > q.s0 - (q.min ? 82 : 4) && s < q.s0 + q.len + 3) && !T.landers.some(q => s > q.s0 - 30 && s < q.s0 + q.len + 4) && !T.pits.some(q => Math.abs(s - q.s) < 20) && !(br && s > br[0] - 34 && s < br[1] + 34) && !(cave && s > cave[0] + 8 && s < cave[1] - 8) && Math.abs(s - T.finish) > 3 && !wayOut(s) && !inGap(s, 6) && !T.loops.some(l => s > l.s0 - 84 && s < l.s0 + l.len + 12);
  if (!air) { const cy = (a, b, h, y, c1, c2) => paint(bare(new THREE.CylinderGeometry(b, a, h, 10).translate(0, y, 0)), c1, c2), post = mergeGeometries(frost ? [cy(0.05, 0.045, 1.9, 0.95, '#ff7a2c'), cy(0.06, 0.06, 0.22, 1.5, '#ffffff'), cy(0.2, 0.05, 0.22, 0.1, '#eef5ff')] : moon ? [cy(0.09, 0.07, 0.8, 0.4, '#c8ccd8'), cy(0.11, 0.11, 0.1, 0.84, '#20222c')] : [cy(0.075, 0.065, 1.0, 0.5, city ? '#3a3560' : '#fff3dc'), cy(0.08, 0.08, 0.2, 0.82, city ? '#4df0ff' : '#ff5a3c')]), posts = [], tips = []; for (let s = 24; s < n - 4; s += city ? 12 : 9) if (freeS(s)) for (const o of [-6.15, 6.15]) posts.push({ s, o, r: 0, k: 1 });
    for (const q of scatter(post, posts)) { things.push({ kind: 'post', s: q.s, x: q.o, w: 0.09, d: 0.09, h: 0.95, plain: true, im: q.im, i: q.i }); if (city || moon) { P(q.s, q.o, 0.93, v); tips.push(v.x, v.y, v.z); } }
    if (tips.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tips, 3)); const q = new THREE.Points(g, new THREE.PointsMaterial({ map: tx.glow, color: new THREE.Color(NC[city ? 0 : 0]).multiplyScalar(1.6), size: 0.9, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); world.add(q); } }
  if (city) buildCity(X);

  /* arrow boards on the outside of each curve. They fall over if he hits one. */
  { const mk = f => canvasTex(256, 128, (g, w, h) => { if (f) { g.translate(w, 0); g.scale(-1, 1); } g.fillStyle = '#1b1a2b'; g.fillRect(0, 0, w, h); g.strokeStyle = NC[1]; g.lineWidth = 26; for (const x of [58, 148]) { g.beginPath(); g.moveTo(x, 18); g.lineTo(x + 46, 64); g.lineTo(x, 110); g.stroke(); } }), mr = glowM(0xffffff, { map: mk(false), side: 2 }), ml = glowM(0xffffff, { map: mk(true), side: 2 }), g1 = new THREE.PlaneGeometry(2.5, 1.25).translate(0, 1.8, 0), g2 = new THREE.BoxGeometry(0.12, 1.3, 0.12).translate(0, 0.55, -0.05);
    for (const c of T.curves) for (let s = c.a + 6; s < c.b; s += 18) { const o = -c.dir * (air ? 6.3 : 8.1); if (inGap(s, 8) || inLoop(s, 8) || flatAt(s, o) > 0.05 || (br && s > br[0] - 12 && s < br[1] + 12) || (rail && Math.abs((s - rail[0] - 10) % 32) < 3)) continue; const G = new THREE.Group(); G.add(new THREE.Mesh(g1, c.dir > 0 ? mr : ml), new THREE.Mesh(g2, inkM)); spot(s, o, v); G.position.copy(v); G.rotation.y = -T.theta(s) - c.dir * 0.5; world.add(G); things.push({ kind: 'board', s, x: o, w: 1.0, d: 0.35, h: 2.2, plain: true, mesh: G }); } }
  T.things = things.sort((a, b) => a.s - b.s); T.fixed = T.things;

  /* ---- the big sights ---- */
  const bursts = makeBursts(tx.glow); scene.add(bursts.o); const own = new THREE.Vector3(); Object.assign(X, { bursts, landY: (s, o) => spot(s, o, own).y, smoke: p => bursts.add(p, 0x8a7a72, 3, 0.7, -1.2, 2.6, 2.4, 1.6), sound: null });
  /* everything so far stands still. Anything lost in the haze is skipped, which is most of a long road. */
  world.updateMatrixWorld(true); const still = [], bb = new THREE.Box3(), keep = o => { bb.setFromObject(o); const q = new THREE.Sphere(); bb.getBoundingSphere(q); if (q.radius > 0 && q.radius < 400) still.push({ o, c: q.center, r: q.radius }); }; for (const o of world.children) { keep(o); if (o.userData.moves) continue; o.traverse(z => { z.matrixAutoUpdate = false; }); } for (const q of things) if (q.mesh) q.mesh.traverse(z => { z.matrixAutoUpdate = true; });
  addZones(X); X.keep = keep; const old = !look || look === 'sunset' && 0 ? addLandmarks(themeName, X) : null; if (old) live.push(old); addSights(X); const weather = makeWeather(X);

  /* fireworks at the end of a ride */
  let time = 0, hz = 0; const ahead = new THREE.Vector3(), mirN = new THREE.Vector3(), mirAt = new THREE.Vector3(), lastC = new THREE.Vector3(1e6, 0, 0); X.ahead = ahead;
  if (city || lake) scene.userData.mirror = { n: mirN, at: mirAt, uniforms: mirU, hide: mirrorHide, on: true }; if (X.mirrorHide) mirrorHide.push(...X.mirrorHide);
  return {
    scene, P, PL, theme: H, land, bursts, X, things, spot, uT, heavens, get flash() { return bolt.value * 0.05; },
    quality(q) { const Q = TIERS[q]; scene.fog.far = H.far * 1.1 * Q.far; heavens.quality(Q); for (const m of X.grass) m.count = Math.max(1, Math.round(m.userData.n * Q.grass)); weather.quality(q); },
    /* ph: how many dots tall one meter is at one meter away. s: how far along the road he is */
    update(cam, at, dt, s = 0, ph = 700) {
      time += dt; uT.value = time; if (hz-- <= 0 || lastC.distanceToSquared(cam.position) > 900) { hz = 6; lastC.copy(cam.position); const F = scene.fog.far + 14; for (const q of still) q.o.visible = q.c.distanceTo(cam.position) - q.r < F; }
      P(clamp(s + 105, 0, n - 1), 0, 0, ahead); heavens.update(cam, at, time); if (X.follow) for (const q of X.follow) { q.position.x = cam.position.x; q.position.z = cam.position.z; }
      if (city) { const th = T.theta(s), g = T.slope(s); mirN.set(-Math.sin(th) * g, 1, Math.cos(th) * g).normalize(); P(s, 0, 0.02, mirAt); } else if (lake) { scene.userData.mirror.on = s > lake[0] - 240 && s < lake[1] + 20; mirN.set(0, 1, 0); mirAt.set(0, lakeY, 0); }
      for (const f of live) f(time, dt, at, s, cam); bursts.step(dt, ph); weather.step(cam, dt, ph, time);
    },
    dispose() { scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.userData.keep) for (const m of [].concat(o.material)) { for (const k of ['map', 'emissiveMap']) if (m[k] && !Object.values(tx).includes(m[k])) m[k].dispose(); m.dispose(); } }); for (const L of [heavens.sun, heavens.wide]) if (L.shadow.map) L.shadow.map.dispose(); trash.forEach(t => t.dispose()); }
  };
}

/* ---- the three doors for a question on the road ---- */
export const LANE_COL = ['#4df0ff', '#c8f032', '#ff7a4d'];
export function makeDoors() {
  const G = new THREE.Group(), ink = new THREE.MeshStandardMaterial({ color: C.ink, roughness: 0.45, metalness: 0.4 }), doors = [];
  for (const x of [-LANE * 1.5, -LANE / 2, LANE / 2, LANE * 1.5]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.6, 0.3), ink); m.position.set(x, 2.8, 0); m.castShadow = true; G.add(m); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(LANE * 3 + 0.25, 0.22, 0.36), ink); beam.position.y = 5.6; G.add(beam);
  /* The boards with the answers. They are drawn after everything else, at the full sharpness of the screen, with no haze or glow on them.
     Far away they are drawn larger, so he can read them from the moment the question starts. They shrink into the gate as he gets close. */
  const U = { dt: { value: null }, hasZ: { value: 0 }, nf: { value: new THREE.Vector2(0.35, 1400) }, inv: { value: new THREE.Vector2() } }, S = new THREE.Group(), BW = LANE - 0.16, BH = 2.16, geo = new THREE.PlaneGeometry(BW, BH); S.userData.U = U; S.visible = false; let words = false;
  LANE_COL.forEach((col, i) => {
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 528; cv.getContext('2d').scale(3, 3); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 16;
    const x = (i - 1) * LANE, back = new THREE.Mesh(new THREE.PlaneGeometry(LANE - 0.3, 2.05), new THREE.MeshBasicMaterial({ color: 0x12111f, toneMapped: false })); back.position.set(x, 4.45, 0.17);
    const board = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, uniforms: Object.assign({ map: { value: tex }, dim: { value: 1 } }, U), vertexShader: 'varying vec2 u; varying float vz; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.0); vz=-p.z; gl_Position=projectionMatrix*p; }',
      /* only the rider, close to the camera, can pass in front */
      fragmentShader: 'varying vec2 u; varying float vz; uniform sampler2D map; uniform highp sampler2D dt; uniform float hasZ,dim; uniform vec2 nf,inv; void main(){ if(hasZ>0.5){ float d=texture2D(dt,gl_FragCoord.xy*inv).r, z=nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); if(z<11.0&&z<vz-1.5) discard; } vec4 c=texture2D(map,u,-0.4); gl_FragColor=vec4(c.rgb*dim,c.a); }' })); board.frustumCulled = false; S.add(board);
    const film = new THREE.Mesh(new THREE.PlaneGeometry(LANE - 0.24, 3.35), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.2, side: 2, depthWrite: false, toneMapped: false })); film.position.set(x, 1.7, 0);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(LANE - 0.3, 34).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.1, depthWrite: false, toneMapped: false })); mat.position.set(x, 0.07, 17.2); G.add(back, film, mat); doors.push({ board, film, mat, cv, tex, col });
  });
  G.visible = false; G.traverse(o => { o.userData.keep = true; }); const at = new THREE.Vector3();
  const paint = (d, w, long) => { const g = d.cv.getContext('2d'), R = (x, y, a, b, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + a, y, x + a, y + b, r); g.arcTo(x + a, y + b, x, y + b, r); g.arcTo(x, y + b, x, y, r); g.arcTo(x, y, x + a, y, r); g.closePath(); }, n = /^[−\d.]+$/.test(w); g.clearRect(0, 0, 256, 176);
    R(2, 2, 252, 172, 15); g.fillStyle = '#0d0c18'; g.fill(); R(6, 6, 244, 164, 12); g.fillStyle = d.col; g.fill(); R(16, 16, 224, 144, 6); g.fillStyle = '#12111f'; g.fill(); g.fillStyle = '#ffffff'; let z = n ? 150 : 112; const face = () => { g.font = n ? `italic 800 ${z}px Ride, "Arial Narrow", sans-serif` : `700 ${z}px "Avenir Next", "Segoe UI", Verdana, sans-serif`; }; face(); while (z > 24 && Math.max(...long.map(q => g.measureText(q).width)) > 210) { z -= 2; face(); }      // all three the same size
   
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = g.measureText(n ? '0' : 'x'), up = m.actualBoundingBoxAscent || z * 0.7; g.fillText(w, n ? 126 : 128, 88 + up / 2); d.tex.needsUpdate = true; };
  return {
    G, S, show(T, P, s, nums) { P(s, 0, 0, G.position); G.rotation.y = -T.theta(s); S.position.copy(G.position); S.rotation.copy(G.rotation); G.visible = S.visible = true; words = !/^[−\d.]+$/.test(String(nums[0])); doors.forEach((d, i) => { paint(d, String(nums[i]), nums.map(String)); d.film.visible = true; d.film.scale.set(1, 1, 1); }); this.pick(-1); },
    /* keep the boards a size he can read, and clear of the question box. w, h: the page. top: where the box ends */
    face(cam, w, h, top = 0) { if (!S.visible) return; at.copy(S.position); at.y += 3.4; at.applyMatrix4(cam.matrixWorldInverse); const z = Math.max(1, -at.z), m = h / (z * 2 * Math.tan(cam.fov * 0.00872665)), px = BH * m, room = h / 2 - at.y * m - top - 8; let want = Math.min(Math.max(h * (words ? 0.125 : 0.105), 46), w * 0.9 / (LANE * 3 / BH)); if (room > 24) want = Math.min(want, room); const f = Math.min(7, Math.pow(1 + Math.pow(want / px, 5), 0.2)); doors.forEach((d, i) => { d.board.scale.setScalar(f); d.board.position.set((i - 1) * LANE * f, 3.4 + BH / 2 * f, 0.2); }); },
    pick(i, right) { doors.forEach((d, j) => { d.film.material.opacity = right === j ? 0 : j === i ? 0.42 : 0.16; d.mat.material.opacity = right === j ? 0.55 : j === i ? 0.42 : 0.08; d.board.material.uniforms.dim.value = i >= 0 && j !== i && right !== j ? 0.45 : 1; }); },
    hide() { G.visible = S.visible = false; }
  };
}
