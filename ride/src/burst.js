/* Super bursts: a gold strip under three arches of light, on one part of the road. Ride over it and it throws him forward. */
import * as THREE from 'three';

const V3 = () => new THREE.Vector3();
export function makeBursts(X) {
  const { P, T, world, strip } = X, gold = new THREE.Color('#ffb01f'), hot = new THREE.Color('#fff0b8'), red = new THREE.Color('#ff4a12'), v = V3(), list = [], base = { transparent: true, depthWrite: false, side: 2, fog: false, toneMapped: false };
  const U = (len = 10) => ({ t: X.uT, k: { value: 1 }, L: { value: len }, a: { value: gold }, b: { value: hot }, c: { value: red } });
  /* arrows racing forward, white hot in the middle */
  const stripM = () => new THREE.ShaderMaterial(Object.assign({ uniforms: U(), polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 u; uniform float t,k,L; uniform vec3 a,b,c; void main(){ float x=(u.x-0.5)*2.0, y=u.y/L, ax=abs(x), fw=fwidth(u.y)*0.5+0.01; float q=fract((u.y+ax*1.5)*0.5-t*3.2), ch=smoothstep(0.0,fw,q)*(1.0-smoothstep(0.46,0.46+fw,q)); float in1=1.0-smoothstep(0.78,0.80,ax), ed=smoothstep(0.86,0.89,ax)*(1.0-smoothstep(0.97,1.0,ax)); float pulse=0.8+0.2*sin(t*9.0-u.y); vec3 col=mix(c,a,1.0-ax*0.8)*0.75+(mix(a,b,1.0-ax)*1.7-c*0.2)*ch*in1+b*ed*1.8*pulse; float al=(0.62+ch*in1*0.38+ed)*smoothstep(0.0,0.05,y)*(1.0-smoothstep(0.93,1.0,y)); gl_FragColor=vec4(col*k,clamp(al,0.0,1.0)*min(1.0,k)); }' }, base));
  const wallM = () => new THREE.ShaderMaterial(Object.assign({ uniforms: U(), blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; varying float dz; void main(){ u=uv; vec4 q=modelViewMatrix*vec4(position,1.0); dz=-q.z; gl_Position=projectionMatrix*q; }',
    fragmentShader: 'varying vec2 u; varying float dz; uniform float t,k,L; uniform vec3 a,b,c; void main(){ float h=u.y, y=u.x/L; float r=0.55+0.45*sin(u.x*4.0-t*22.0); float f=pow(1.0-h,2.4)*r*smoothstep(0.0,0.12,y)*(1.0-smoothstep(0.75,1.0,y))*smoothstep(1.5,5.0,dz); gl_FragColor=vec4(mix(a,c,h)*f*0.85*k,1.0); }' }, base));
  const archM = () => new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign(U(), { g: { value: 1 } }), vertexShader: 'varying vec3 p,n,vw; varying float dz; void main(){ p=position; n=normalize(normalMatrix*normal); vec4 q=modelViewMatrix*vec4(position,1.0); dz=length(q.xyz); vw=normalize(-q.xyz); gl_Position=projectionMatrix*q; }',
    fragmentShader: 'varying vec3 p,n,vw; varying float dz; uniform float t,k,g; uniform vec3 a,b,c; void main(){ float an=atan(p.y,abs(p.x)); float s=0.5+0.5*sin(an*7.0-t*13.0); float f=0.6+0.7*abs(dot(n,vw)), nr=smoothstep(2.2,6.5,dz); gl_FragColor=vec4(mix(a,b,s)*f*1.5*k*g,min(1.0,k)*nr); }' }, base));
  const iconM = () => new THREE.ShaderMaterial(Object.assign({ uniforms: U(), vertexShader: 'varying vec3 p; varying float dz; void main(){ p=position; vec4 q=modelViewMatrix*vec4(position,1.0); dz=length(q.xyz); gl_Position=projectionMatrix*q; }', fragmentShader: 'varying vec3 p; varying float dz; uniform float t,k; uniform vec3 a,b; void main(){ float s=0.5+0.5*sin(t*8.0-p.y*4.0); gl_FragColor=vec4(mix(a,b,s)*1.35*k,min(1.0,k)*smoothstep(3.0,9.0,dz)); }' }, base));
  const arch = new THREE.TorusGeometry(1.62, 0.07, 10, 56, Math.PI), arch2 = new THREE.TorusGeometry(1.8, 0.028, 8, 56, Math.PI), chev = (() => { const s = []; for (const y of [0, 0.5, 1.0]) { const q = new THREE.Shape(); [[-0.62, 0], [0, 0.46], [0.62, 0], [0.62, 0.26], [0, 0.72], [-0.62, 0.26]].forEach((z, i) => i ? q.lineTo(z[0], z[1] + y) : q.moveTo(z[0], z[1] + y)); s.push(q); } return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }); })();
  const drop = q => { for (const m of q.all) { m.removeFromParent(); if (m.userData.own) m.geometry.dispose(); m.material.dispose(); } };
  function build(b) {
    const sm = stripM(), wm = wallM(), at = (s, o, y, out) => P(s, b.x + o, y, out), q = { b, t: 0, arches: [], mats: [sm, wm], all: [] };
    const S = strip(b.s, b.s + b.len, sm, b.w, 0.075, 2, at, 1, 1), uv = S.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) - b.s); S.castShadow = S.receiveShadow = false; S.userData.own = true; q.all.push(S);
    const pos = [], uvs = [], ix = []; for (const o of [-b.w, b.w]) { const n0 = pos.length / 3; for (let i = 0; i <= 10; i++) for (const h of [0, 1]) { P(b.s + b.len * i / 10, b.x + o, 0.05 + h * 1.15, v); pos.push(v.x, v.y, v.z); uvs.push(b.len * i / 10, h); } for (let i = 0; i < 10; i++) { const a = n0 + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(ix); const W = new THREE.Mesh(g, wm); W.userData.own = true; W.renderOrder = 3; world.add(W); q.all.push(W);
    for (let i = 0; i < 3; i++) { const am = archM(), G = new THREE.Group(), A = new THREE.Mesh(arch, am), B = new THREE.Mesh(arch2, am); am.uniforms.g.value = 1 - i * 0.2; A.scale.y = B.scale.y = 1.5; G.add(A, B); P(b.s + 0.6 + i * 4, b.x, 0.03, G.position); G.rotation.y = -T.theta(b.s + 0.6 + i * 4); world.add(G); q.arches.push(G); q.mats.push(am); q.all.push(A, B); q.all.push(Object.assign(G, { material: am, geometry: arch })); }
    const im = iconM(), I = new THREE.Mesh(chev, im); P(b.s + 0.6, b.x, 3.1, I.position); I.rotation.y = -T.theta(b.s); I.scale.setScalar(0.8); q.icon = I; q.iy = I.position.y; world.add(I); q.mats.push(im); q.all.push(I); for (const m of q.all) m.userData.fx = true; return q;
  }
  return {
    set(L) { for (const q of list) drop(q); list.length = 0; for (const b of L) list.push(build(b)); },
    update(t, dt) {
      for (const q of list) {
        if (q.b.hit || q.t) { q.t = q.b.hit ? q.t + dt : 0; const u = Math.min(1, q.t / 0.38), k = q.t ? (1 - u) * (1.4 + u) : 1; for (const m of q.mats) m.uniforms.k.value = k; q.arches.forEach((G, i) => { G.visible = u < 1; G.scale.setScalar(1 + u * (0.9 + i * 0.3)); }); q.icon.visible = u < 1; q.icon.scale.setScalar(0.8 + u * 1.2); if (u >= 1) for (const m of q.all) m.visible = false; else for (const m of q.all) m.visible = true; }
        q.icon.position.y = q.iy + Math.sin(t * 3 + q.b.s) * 0.14;
      }
    }
  };
}
