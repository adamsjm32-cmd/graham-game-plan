/* The light behind him: a soft ribbon that always faces the camera, and two jets at the back wheel. His light color for Turbo, gold for a super burst. */
import * as THREE from 'three';
const N = 30, V3 = () => new THREE.Vector3();
export function makeTrail(keep) {
  const C = Array.from({ length: N }, V3), pos = new Float32Array(N * 6), uv = new Float32Array(N * 4), ix = []; for (let i = 0; i < N; i++) { uv.set([-1, i / (N - 1), 1, i / (N - 1)], i * 4); if (i) { const b = i * 2 - 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
  const U = () => ({ t: { value: 0 }, k: { value: 0 }, g: { value: 0 }, c: { value: new THREE.Color() } }), noise = 'float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float no(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }', o = { transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, fog: false, toneMapped: false };
  const m = new THREE.ShaderMaterial(Object.assign({ uniforms: U(), vertexShader: 'varying vec2 u; varying float dz; void main(){ u=uv; vec4 q=modelViewMatrix*vec4(position,1.0); dz=-q.z; gl_Position=projectionMatrix*q; }',
    fragmentShader: 'varying vec2 u; varying float dz; uniform float t,k,g; uniform vec3 c; ' + noise + ' void main(){ float n=no(vec2(u.x*2.2,u.y*9.0-t*9.0))*0.6+no(vec2(u.x*5.0,u.y*22.0-t*17.0))*0.4; float w=1.0-abs(u.x), edge=smoothstep(0.0,0.9,w-(0.55*n*g*(0.4+u.y))); float core=pow(w,5.0)*(1.0-u.y*0.7); vec3 hot=mix(vec3(1.0),vec3(1.0,0.93,0.7),g), tail=mix(c,vec3(1.0,0.25,0.05),g*min(1.0,u.y*1.5)); float a=k*pow(1.0-u.y,1.4)*smoothstep(0.0,0.05,u.y)*smoothstep(1.2,4.5,dz); gl_FragColor=vec4((tail*edge*(0.5+0.9*n*g+0.3*g)+hot*core*(0.7+0.5*g))*a,1.0); }' }, o));
  const mesh = keep(new THREE.Mesh(g, m)); mesh.frustumCulled = false; mesh.renderOrder = 4;
  /* jets */
  const jm = new THREE.ShaderMaterial(Object.assign({ uniforms: U(), vertexShader: 'varying vec2 u; varying float f,dz; uniform float t,g; void main(){ u=uv; vec3 p=position; float a=1.0-uv.y; p.xy*=1.0+0.18*sin(t*46.0+a*9.0)*a; vec4 q=modelViewMatrix*vec4(p,1.0); dz=-q.z; vec3 n=normalize(normalMatrix*normal); f=abs(dot(n,normalize(-q.xyz))); gl_Position=projectionMatrix*q; }',
    fragmentShader: 'varying vec2 u; varying float f,dz; uniform float t,k,g; uniform vec3 c; ' + noise + ' void main(){ float a=1.0-u.y, n=no(vec2(u.x*9.0,a*5.0-t*14.0)); vec3 q=mix(mix(vec3(1.0),vec3(1.0,0.95,0.75),g),mix(c,vec3(1.0,0.35,0.05),g*0.8),smoothstep(0.0,0.5,a)); gl_FragColor=vec4(q*pow(f,1.6)*(1.0-a)*(0.75+0.7*n)*k*1.5,1.0); }' }, o));
  const jg = new THREE.ConeGeometry(0.085, 1, 18, 6, true); jg.translate(0, 0.5, 0); jg.rotateX(Math.PI / 2); const jets = new THREE.Group(); for (const x of [-1, 1]) { const j = new THREE.Mesh(jg, jm); j.position.x = x; j.renderOrder = 4; j.castShadow = false; jets.add(j); }
  // the wide end of the cone is at the bike: turn the picture so 1 is the nozzle
  { const q = jg.attributes.uv; for (let i = 0; i < q.count; i++) q.setY(i, 1 - q.getY(i)); }
  const s = V3(), v = V3(), d = V3(); let tick = 0, first = true;
  return {
    mesh, jets, snap() { first = true; },
    update(dt, clock, head, cam, k, gold, color, wide) {
      if (first) { for (const c of C) c.copy(head); first = false; } tick += dt; if (tick > 0.016) { tick = 0; for (let i = N - 1; i > 0; i--) C[i].copy(C[i - 1]); } C[0].copy(head); mesh.visible = k > 0.03; jets.visible = k > 0.03; if (!mesh.visible) return;
      const w0 = 0.13 + gold * 0.36; for (let i = 0; i < N; i++) { d.subVectors(C[Math.max(0, i - 1)], C[Math.min(N - 1, i + 1)]); v.subVectors(cam, C[i]); s.crossVectors(d, v); const L = s.length(); if (L > 1e-5) s.divideScalar(L); else s.set(1, 0, 0); const w = w0 * (0.55 + Math.min(1, i / 6) * 0.6 + gold * i / N * 0.8); pos[i * 6] = C[i].x - s.x * w; pos[i * 6 + 1] = C[i].y - s.y * w; pos[i * 6 + 2] = C[i].z - s.z * w; pos[i * 6 + 3] = C[i].x + s.x * w; pos[i * 6 + 4] = C[i].y + s.y * w; pos[i * 6 + 5] = C[i].z + s.z * w; } g.attributes.position.needsUpdate = true;
      for (const q of [m, jm]) { const U2 = q.uniforms; U2.t.value = clock % 60; U2.k.value = k; U2.g.value = gold; U2.c.value.copy(color); } for (const j of jets.children) { j.position.x = Math.sign(j.position.x) * wide; const l = (0.42 + gold * 0.85) * k * (0.92 + Math.sin(clock * 53 + j.position.x * 9) * 0.08); j.scale.set(0.8 + gold * 0.55, 0.8 + gold * 0.55, l); }
    }
  };
}
