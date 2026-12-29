/* Snow, sparks, rain, dust and stardust that hang in the air around him. The graphics chip moves every bit. */
import * as THREE from 'three';
import { rng } from './tex.js';

const KIND = { //  count, size, color, fall, drift x z, swirl, box, bright, streak
  frost: [2600, 0.075, '#ffffff', -2.6, 2.2, 0.6, 0.9, 34, 1.0], storm: [900, 0.06, '#ff9a4d', 1.6, 2.4, -0.8, 1.2, 40, 2.6], canyon: [420, 0.05, '#ffe2b0', 0.12, 0.8, 0.3, 0.7, 34, 0.7], coast: [320, 0.05, '#fff6d8', 0.1, 0.9, 0.5, 0.8, 34, 0.6], sunset: [420, 0.06, '#ffd9a0', 0.25, 0.7, 0.4, 0.9, 36, 1.2],
  city: [420, 0.05, '#8fd8ff', 0.5, 0.4, 0.3, 0.8, 40, 1.5], moon: [260, 0.04, '#cfd8ff', 0.04, 0.1, 0.1, 0.3, 40, 0.8], aurora: [900, 0.07, '#9dffe6', 0.5, 0.6, 0.3, 1.2, 44, 1.7], neon: [700, 0.07, '#ff9ae6', 0.6, 0.5, 0.3, 1.0, 44, 1.6], space: [900, 0.07, '#cfd4ff', 0.1, 0.4, 0.2, 0.8, 54, 1.9]
};
export function makeWeather(X) {
  const { H, tx, scene } = X, [N, size, color, fall, dx, dz, sw, B, br] = KIND[H.look] || KIND[H.theme], r = rng(9), g = new THREE.BufferGeometry(), p = new Float32Array(N * 3), a = new Float32Array(N * 2); for (let i = 0; i < N; i++) { p.set([r(), r(), r()], i * 3); a.set([r(), 0.5 + r()], i * 2); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(a, 2));
  const U = { t: { value: 0 }, c: { value: new THREE.Vector3() }, map: { value: tx.glow }, ph: { value: 700 }, col: { value: new THREE.Color(color).multiplyScalar(br) } }, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: U,
    vertexShader: `attribute vec2 k; uniform float t,ph; uniform vec3 c; varying float a; void main(){ float B=${B.toFixed(1)}; vec3 q=position*B+vec3(${dx.toFixed(2)},${fall.toFixed(2)},${dz.toFixed(2)})*t*k.y; q.x+=sin(t*(0.6+k.x)+k.x*40.0)*${sw.toFixed(2)}; q.z+=cos(t*(0.5+k.y*0.6)+k.x*70.0)*${sw.toFixed(2)}; q=c+mod(q-c+B*0.5,B)-B*0.5; vec4 w=viewMatrix*vec4(q,1.0); gl_Position=projectionMatrix*w; float d=-w.z; a=smoothstep(0.6,2.2,d)*smoothstep(B*0.5,B*0.32,d); a*=0.65+0.35*sin(t*2.0+k.x*90.0); gl_PointSize=clamp(${size.toFixed(3)}*k.y*ph*2.0/max(0.5,d),1.0,26.0); }`,
    fragmentShader: 'uniform sampler2D map; uniform vec3 col; varying float a; void main(){ float q=texture2D(map,gl_PointCoord).a*a; gl_FragColor=vec4(col*q,q*0.8); }' }), o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; scene.add(o); const d = new THREE.Vector3();
  return { quality(q) { g.setDrawRange(0, Math.round(N * [1, 0.8, 0.5, 0.25][q])); }, step(cam, dt, ph, t) { U.t.value = t; U.ph.value = ph; cam.getWorldDirection(d); U.c.value.copy(cam.position).addScaledVector(d, B * 0.36); } };
}
