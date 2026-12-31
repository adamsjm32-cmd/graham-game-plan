/* The gate he opens by spelling. Lamps along the top light up with every letter he types, and the wall of light lets go when the word is right. */
import * as THREE from 'three';
export function makeSpellGate() {
  const G = new THREE.Group(), ink = new THREE.MeshStandardMaterial({ color: 0x1b1a2b, roughness: 0.4, metalness: 0.5 }), W = 5.5, N = 13, add = (g, m, x, y, z) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); G.add(q); return q; };
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.5, 6.4, 0.6), ink, s * W, 3.2, 0).castShadow = true; add(new THREE.BoxGeometry(0.9, 0.5, 1), ink, s * W, 0.25, 0); }
  add(new THREE.BoxGeometry(W * 2 + 0.9, 0.9, 0.7), ink, 0, 6.5, 0).castShadow = true;
  const glow = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), edge = [glow('#ffd23d'), glow('#ffd23d')]; for (const [i, s] of [-1, 1].entries()) add(new THREE.BoxGeometry(0.12, 6, 0.1), edge[i], s * (W - 0.3), 3.1, 0.3);
  const off = new THREE.Color('#3a3850'), on = new THREE.Color('#ffd23d').multiplyScalar(1.7), right = new THREE.Color('#d6ff3d').multiplyScalar(1.7), lamps = Array.from({ length: N }, (_, i) => add(new THREE.BoxGeometry(0.56, 0.5, 0.2), glow('#3a3850'), (i - (N - 1) / 2) * 0.76, 6.5, 0.36));
  const U = { t: { value: 0 }, k: { value: 1 }, c: { value: new THREE.Color('#ffb01f') } }, wall = add(new THREE.PlaneGeometry(W * 2 - 0.6, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, toneMapped: false, fog: false, uniforms: U, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 u; uniform float t,k; uniform vec3 c; void main(){ vec2 g=vec2(u.x*22.0,u.y*13.0); vec2 f=abs(fract(g)-0.5); float ln=smoothstep(0.44,0.5,max(f.x,f.y)); float w=0.5+0.5*sin(u.y*16.0-t*3.0+sin(u.x*7.0+t)); float op=step(1.0-k,abs(u.x-0.5)*2.0+0.0001); gl_FragColor=vec4(c*(1.3+ln),(0.12+0.16*w+0.4*ln)*op*smoothstep(0.0,0.06,k)); }' }), 0, 3.05, 0);
  G.visible = false; G.traverse(o => { o.userData.keep = true; }); let open = false, n = 0;
  return {
    G, show(T, P, s) { P(s, 0, 0, G.position); G.rotation.y = -T.theta(s); G.visible = true; open = false; U.k.value = 1; U.c.value.set('#ffb01f'); this.count(0); },
    count(v) { n = v; lamps.forEach((l, i) => l.material.color.copy(open ? right : i < n ? on : off)); for (const e of edge) e.color.copy(open ? right : on); },
    release() { open = true; U.c.value.set('#d6ff3d'); this.count(N); }, hide() { G.visible = false; },
    update(dt) { if (!G.visible) return; U.t.value += dt; if (open) U.k.value = Math.max(0, U.k.value - dt * 2.2); }
  };
}
