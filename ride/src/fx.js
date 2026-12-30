/* The drawing pipeline. The scene is drawn to a picture first, then finished: contact shadows, light shafts, a little mist and glow, sharpening and color.
   Signs he has to read are drawn last, straight onto the screen, so nothing can soften them.
   Sharpness comes first: a slower computer gives up light and shadow effects before it gives up a clear picture. There is no speed blur. */
import * as THREE from 'three';

/* quality steps, best first. px: most pixels drawn per frame. ao: contact shadows. mirror: size of the reflection. wide: shadows across the whole landscape. */
export const TIERS = [
  { px: 7.4e6, dpr: 2, aa: 4, glow: 5, shadow: 2048, wide: 2048, far: 1, ao: 1, rays: 1, mirror: 0.5, grass: 1 },
  { px: 5.2e6, dpr: 2, aa: 4, glow: 5, shadow: 1536, wide: 1024, far: 1, ao: 1, rays: 1, mirror: 0.38, grass: 0.7 },
  { px: 4.2e6, dpr: 2, aa: 4, glow: 4, shadow: 1024, wide: 0, far: 0.95, ao: 0, rays: 1, mirror: 0, grass: 0.4 },
  { px: 2.8e6, dpr: 1.6, aa: 4, glow: 0, shadow: 0, wide: 0, far: 0.82, ao: 0, rays: 0, mirror: 0, grass: 0.2 }
];
const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
const DEPTH = 'uniform highp sampler2D dt; uniform vec2 nf; float Z(vec2 p){ float d=texture2D(dt,p).r; return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); } ';

/* ---- shadows in two layers: a sharp one near the bike, and a wide one that covers the landscape ---- */
{ const C = THREE.ShaderChunk, near = 'getShadow( directionalShadowMap[ i ]', at = C.lights_fragment_begin.indexOf(near); if (at > 0) { const a = C.lights_fragment_begin.lastIndexOf('directLight.color *=', at), b = C.lights_fragment_begin.indexOf(';', at) + 1, line = C.lights_fragment_begin.slice(a, b);
  const one = i => `getShadow( directionalShadowMap[ ${i} ], directionalLightShadows[ ${i} ].shadowMapSize, directionalLightShadows[ ${i} ].shadowIntensity, directionalLightShadows[ ${i} ].shadowBias, directionalLightShadows[ ${i} ].shadowRadius, vDirectionalShadowCoord[ ${i} ] )`;
  C.lights_fragment_begin = C.lights_fragment_begin.slice(0, a) + `
		#if ( UNROLLED_LOOP_INDEX == 0 ) && ( NUM_DIR_LIGHT_SHADOWS > 1 )
		if ( directLight.visible && receiveShadow ) { vec3 nc = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w - 0.5; float ek = smoothstep( 0.40, 0.49, max( abs( nc.x ), abs( nc.y ) ) ); float s1 = ek < 1.0 ? ${one(0)} : 1.0; float s2 = ek > 0.0 ? ${one(1)} : 1.0; directLight.color *= mix( s1, s2, ek ); }
		#elif ( UNROLLED_LOOP_INDEX == 0 )
		${line}
		#endif` + C.lights_fragment_begin.slice(b); } }

export class Pipeline {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scale = 1; this.tier = 0; this.hit = 0; this.dt = 1 / 60; this.w = this.h = 4; this.flashK = 0; this.lite = false; this.liteK = 0; this.odd = 0; this.over = new THREE.Scene();
    const half = { type: THREE.HalfFloatType, depthBuffer: false }, rt = () => new THREE.WebGLRenderTarget(4, 4, half), byte = () => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.dn = [0, 1, 2, 3, 4].map(rt); this.up = [0, 1, 2, 3].map(rt); this.ra = [rt(), rt()]; this.aoT = [byte(), byte()]; this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.black.needsUpdate = this.white.needsUpdate = true;
    const mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }), v = value => ({ value });
    this.mCut = mat('varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float cut; vec3 g(vec2 o){ vec3 c=min(texture2D(t,u+px*o).rgb,vec3(9.0)); float m=max(c.r,max(c.g,c.b)); c*=smoothstep(cut,cut+0.5,m); return c/(1.0+m*0.35); } void main(){ gl_FragColor=vec4((g(vec2(-1.0,-1.0))+g(vec2(1.0,-1.0))+g(vec2(-1.0,1.0))+g(vec2(1.0,1.0)))*0.25,1.0); }', { t: v(null), px: v(new THREE.Vector2()), cut: v(0.8) });
    this.mDown = mat('varying vec2 u; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=texture2D(t,u).rgb*4.0; c+=texture2D(t,u+px*vec2(-1.0,-1.0)).rgb+texture2D(t,u+px*vec2(1.0,-1.0)).rgb+texture2D(t,u+px*vec2(-1.0,1.0)).rgb+texture2D(t,u+px).rgb; gl_FragColor=vec4(c*0.125,1.0); }', { t: v(null), px: v(new THREE.Vector2()) });
    this.mUp = mat('varying vec2 u; uniform sampler2D t,s; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.0); c+=texture2D(t,u+px*vec2(-1.0,0.0)).rgb+texture2D(t,u+px*vec2(1.0,0.0)).rgb+texture2D(t,u+px*vec2(0.0,1.0)).rgb+texture2D(t,u+px*vec2(0.0,-1.0)).rgb; c*=2.0; c+=texture2D(t,u+px*vec2(-1.0,-1.0)).rgb+texture2D(t,u+px*vec2(1.0,-1.0)).rgb+texture2D(t,u+px*vec2(-1.0,1.0)).rgb+texture2D(t,u+px).rgb; gl_FragColor=vec4(c/12.0*k+texture2D(s,u).rgb,1.0); }', { t: v(null), s: v(null), px: v(new THREE.Vector2()), k: v(1) });
    /* contact shadows: how much of the sky each spot can see */
    this.mAO = mat(DEPTH + `varying vec2 u; uniform vec2 px,inv; vec3 pos(vec2 p){ float z=Z(p); return vec3((p*2.0-1.0)*inv*z,-z); }
      void main(){ float z=Z(u); if(z>210.0){ gl_FragColor=vec4(1.0); return; } vec3 P=pos(u); vec3 l=P-pos(u-vec2(px.x,0.0)), r=pos(u+vec2(px.x,0.0))-P, d=P-pos(u-vec2(0.0,px.y)), t=pos(u+vec2(0.0,px.y))-P; vec3 N=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(t.z)?d:t));
        float R=0.75+z*0.035, sr=min(R/(z*inv.y*2.0),0.16), a0=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), o=0.0; float asp=inv.y/inv.x;
        for(int i=0;i<11;i++){ float f=(float(i)+0.6)/11.0; float a=a0+float(i)*2.39996; vec2 q=u+vec2(cos(a)*asp,sin(a))*sr*f; vec3 v=pos(q)-P; float e=dot(v,v); o+=max(0.0,dot(N,v)-0.012*z*0.35-0.02)/(e+0.02*R)*max(0.0,1.0-e/(R*R))*R; }
        o=clamp(1.0-o*0.30,0.0,1.0); gl_FragColor=vec4(mix(o,1.0,smoothstep(120.0,210.0,z)),fract(z/64.0),0.0,1.0); }`, { dt: v(null), nf: v(new THREE.Vector2()), px: v(new THREE.Vector2()), inv: v(new THREE.Vector2()) });
    this.mAOb = mat(DEPTH + 'varying vec2 u; uniform sampler2D t; uniform vec2 d; void main(){ float z=Z(u), s=0.0, w=0.0; for(int i=-3;i<=3;i++){ vec2 q=u+d*float(i); float k=exp(-abs(Z(q)-z)*6.0/(0.2+z*0.05))*(1.0-abs(float(i))*0.18); s+=texture2D(t,q).r*k; w+=k; } gl_FragColor=vec4(vec3(s/w),1.0); }', { dt: v(null), nf: v(new THREE.Vector2()), t: v(null), d: v(new THREE.Vector2()) });
    /* light shafts: bright sky, smeared away from the sun */
    this.mRayA = mat('varying vec2 u; uniform sampler2D t; uniform highp sampler2D dt; uniform vec2 sun; uniform float asp; void main(){ float sky=step(0.99999,texture2D(dt,u).r); vec3 c=min(texture2D(t,u).rgb,vec3(5.0)); float l=max(c.r,max(c.g,c.b)); vec2 q=(u-sun)*vec2(asp,1.0); gl_FragColor=vec4(c*sky*smoothstep(0.35,1.5,l)*smoothstep(0.75,0.0,length(q)),1.0); }', { t: v(null), dt: v(null), sun: v(new THREE.Vector2()), asp: v(1) });
    this.mRayB = mat('varying vec2 u; uniform sampler2D t; uniform vec2 sun; uniform float len; void main(){ vec2 d=(sun-u)*len/10.0; float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))); vec3 c=vec3(0.0); float w=0.0; for(int i=0;i<10;i++){ float k=1.0-float(i)*0.06; c+=texture2D(t,u+d*(float(i)+j)).rgb*k; w+=k; } gl_FragColor=vec4(c/w,1.0); }', { t: v(null), sun: v(new THREE.Vector2()), len: v(0.5) });
    this.mOut = mat(DEPTH + `varying vec2 u; uniform sampler2D t,b1,ao,ry; uniform float bloom,ex,time,sharp,up,hit,aoK,rayK,hasZ,sat,con,mistK,white; uniform vec2 px,inv; uniform float nite; uniform vec3 tint,sunC,sunD,mistC,cp,mistY; uniform mat4 cw; uniform vec2 fogR;
      vec3 neutral(vec3 c){ float s=0.76; float d=0.15; float x=min(c.r,min(c.g,c.b)); float o=x<0.08?x-6.25*x*x:0.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<s) return c; float q=1.0-s; float np=1.0-q*q/(p+q-s); c*=np/p; float g=1.0-1.0/(d*(p-np)+1.0); return mix(c,vec3(np),g); }
      vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(0.0)),vec3(0.41666))-0.055,step(0.0031308,c)); }
      float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      /* a clear picture: read with a sharp curve when it was drawn smaller than the screen, then crisp up the edges without halos */
      vec3 en(vec3 c){ c=clamp(c,0.0,60.0); return sqrt(c/(1.0+max(c.r,max(c.g,c.b)))); }
      vec3 de(vec3 g){ g=clamp(g,0.0,0.9917); g*=g; return g/(1.0-max(g.r,max(g.g,g.b))); }
      vec3 T(vec2 p){ return en(texture2D(t,p).rgb); }
      vec3 pic(vec2 p){ vec3 e; if(up>0.5){ vec2 s=p/px, m=floor(s-0.5)+0.5, f=s-m; vec2 w0=f*(-0.5+f*(1.0-0.5*f)), w1=1.0+f*f*(-2.5+1.5*f), w2=f*(0.5+f*(2.0-1.5*f)), w3=f*f*(-0.5+0.5*f), w=w1+w2; vec2 a=(m-1.0)*px, b=(m+w2/w)*px, c=(m+2.0)*px;
          float k0=w.x*w0.y, k1=w0.x*w.y, k2=w.x*w.y, k3=w3.x*w.y, k4=w.x*w3.y; e=(T(vec2(b.x,a.y))*k0+T(vec2(a.x,b.y))*k1+T(b)*k2+T(vec2(c.x,b.y))*k3+T(vec2(b.x,c.y))*k4)/(k0+k1+k2+k3+k4); } else e=T(p);
        vec3 n=T(p+vec2(0.0,px.y)), s=T(p-vec2(0.0,px.y)), r=T(p+vec2(px.x,0.0)), l=T(p-vec2(px.x,0.0)), lo=min(min(n,s),min(r,l)), hi=max(max(n,s),max(r,l)); vec3 h0=min(lo,e)/max(4.0*hi,vec3(0.0004)), h1=(1.0-max(hi,e))/(4.0*lo-4.0), L=max(-h0,h1);
        float k=max(-0.1875,min(max(L.r,max(L.g,L.b)),0.0))*sharp; return de((k*(n+s+r+l)+e)/(4.0*k+1.0)); }
      void main(){ vec2 q=u-0.5; vec3 c=pic(u); float z=1000.0; vec3 ray=vec3(0.0,0.0,-1.0); vec3 W=vec3(0.0); float sky=1.0;
        if(hasZ>0.5){ float d=texture2D(dt,u).r; sky=step(0.99999,d); z=nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); vec3 vr=vec3((u*2.0-1.0)*inv,-1.0); ray=mat3(cw)*vr; W=cp+ray*z; }
        if(aoK>0.0){ float o=texture2D(ao,u).r; float lm=dot(c,vec3(0.3,0.6,0.1)); float fd=smoothstep(fogR.x,fogR.y,z); o=mix(1.0,o,aoK*(1.0-fd)*(1.0-smoothstep(0.75,1.7,lm))); c*=mix(vec3(o),vec3(pow(o,0.82),pow(o,0.92),o),0.6); }
        if(hasZ>0.5&&sky<0.5&&nite<0.99){ vec3 c0=c; vec3 rd=normalize(ray); float fd=smoothstep(fogR.x*0.5,fogR.y,z); c+=sunC*pow(max(dot(rd,sunD),0.0),7.0)*fd*0.34; if(mistK>0.0){ float y=W.y-mistY.x; float h=exp(-max(y,0.0)*mistY.y); float a=(1.0-exp(-max(0.0,z-mistY.z)*0.012))*h*mistK; c=mix(c,mistC+sunC*0.25*pow(max(dot(rd,sunD),0.0),4.0),a); } c=mix(c,c0,nite); }
        if(rayK>0.0) c+=texture2D(ry,u).rgb*rayK; if(bloom>0.0) c+=texture2D(b1,u).rgb*bloom;
        c*=ex*(1.0-0.22*smoothstep(0.38,0.9,length(q*vec2(0.92,1.0)))); c+=white*vec3(0.75,0.8,1.0); c=neutral(c); float l=dot(c,vec3(0.2126,0.7152,0.0722)); c=mix(vec3(l),c,sat); c=mix(c,c*tint,1.0-smoothstep(0.0,0.5,l)); c=srgb(clamp(c,0.0,1.0)); c=mix(c,c*c*(3.0-2.0*c),con); c=mix(c,vec3(0.84,1.0,0.24),hit*smoothstep(0.3,0.8,length(q))); c+=(n(u*917.0+time)-0.5)/255.0*1.8; gl_FragColor=vec4(c,1.0); }`,
      { t: v(null), b1: v(null), ao: v(null), ry: v(null), dt: v(null), nf: v(new THREE.Vector2(0.35, 1400)), inv: v(new THREE.Vector2(1, 1)), bloom: v(0), ex: v(1), time: v(0), sharp: v(0), up: v(0), hit: v(0), nite: v(0), aoK: v(0), rayK: v(0), hasZ: v(0), sat: v(1.04), con: v(0.18), white: v(0), px: v(new THREE.Vector2()), tint: v(new THREE.Color(1, 1, 1)), sunC: v(new THREE.Color(0, 0, 0)), sunD: v(new THREE.Vector3(0, 1, 0)), mistC: v(new THREE.Color(1, 1, 1)), mistY: v(new THREE.Vector3(0, 0.06, 20)), mistK: v(0), cp: v(new THREE.Vector3()), cw: v(new THREE.Matrix4()), fogR: v(new THREE.Vector2(100, 600)) });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mOut); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.main = null; this.H = {}; this.sunP = new THREE.Vector3(); this.sunV = new THREE.Vector3(0, 1, 0);
    /* reflections */
    this.mir = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.mc = new THREE.PerspectiveCamera(); this.q1 = new THREE.Vector3(); this.q2 = new THREE.Vector3(); this.q3 = new THREE.Vector3(); this.rot = new THREE.Matrix4(); this.pl = new THREE.Plane(); this.p4 = new THREE.Vector4(); this.q4 = new THREE.Vector4();
  }
  /* w, h: size of the page. The finished picture always fills it. */
  size(w, h, tier = this.tier, scale = this.scale) {
    const Q = TIERS[tier], D = window.devicePixelRatio || 1; this.tier = tier; this.scale = scale; this.w = w; this.h = h; const out = Math.min(D, 2); if (this.outW !== w || this.outH !== h || this.outD !== out) { this.outW = w; this.outH = h; this.outD = out; this.r.setPixelRatio(out); this.r.setSize(w, h, false); }
    let k = Math.min(D, Q.dpr); k = Math.min(k, Math.sqrt(Q.px / (w * h))) * scale; const W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k)), wantZ = Q.ao || Q.rays;
    if (!this.main || this.main.samples !== Q.aa || !!this.main.depthTexture !== !!wantZ) { if (this.main) { if (this.main.depthTexture) this.main.depthTexture.dispose(); this.main.dispose(); } this.main = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: Q.aa }); if (wantZ) { this.main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); this.main.depthTexture.minFilter = this.main.depthTexture.magFilter = THREE.NearestFilter; } } else this.main.setSize(W, H);
    const at = (t, d) => t.setSize(Math.max(2, W / d | 0), Math.max(2, H / d | 0)); this.dn.forEach((t, i) => at(t, 2 << i)); this.up.forEach((t, i) => at(t, 2 << i)); this.ra.forEach(t => at(t, 4)); if (Q.ao) this.aoT.forEach(t => at(t, k > 1.45 ? 3 : 2)); if (Q.mirror) this.mir.setSize(Math.max(8, W * Q.mirror | 0), Math.max(8, H * Q.mirror | 0));
    const o = this.mOut.uniforms, full = k > out * 0.985; o.up.value = full ? 0 : 1; o.sharp.value = full ? 0.5 : 0.85; o.px.value.set(1 / W, 1 / H); this.k = k;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.cam); }
  /* draw the scene upside down below a flat surface */
  reflect(scene, cam, M) {
    const { q1, q2, q3, rot, pl, p4, q4, mc } = this, n = M.n, p = M.at; q3.setFromMatrixPosition(cam.matrixWorld); q1.subVectors(p, q3); if (q1.dot(n) > -0.05) return;
    q1.reflect(n).negate().add(p); rot.extractRotation(cam.matrixWorld); q2.set(0, 0, -1).applyMatrix4(rot).add(q3); q2.subVectors(p, q2).reflect(n).negate().add(p); mc.position.copy(q1); mc.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); mc.lookAt(q2); mc.near = cam.near; mc.far = cam.far; mc.updateMatrixWorld(); mc.projectionMatrix.copy(cam.projectionMatrix);
    M.uniforms.mirM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    pl.setFromNormalAndCoplanarPoint(n, p).applyMatrix4(mc.matrixWorldInverse); p4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant + 0.05); const e = mc.projectionMatrix.elements; q4.set((Math.sign(p4.x) + e[8]) / e[0], (Math.sign(p4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); p4.multiplyScalar(2 / p4.dot(q4)); e[2] = p4.x; e[6] = p4.y; e[10] = p4.z + 1; e[14] = p4.w; mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
    const off = []; for (const o of M.hide) if (o.visible) { o.visible = false; off.push(o); } M.uniforms.mirT.value = null; const r = this.r; r.setRenderTarget(this.mir); r.render(scene, mc); for (const o of off) o.visible = true; M.uniforms.mirT.value = this.mir.texture;
  }
  render(scene, cam) {
    const r = this.r, u = this.mOut.uniforms, Q = TIERS[this.tier], Hh = this.H, W = this.main.width, H = this.main.height, M = scene.userData.mirror, z = this.main.depthTexture; cam.updateMatrixWorld();
    const sm = r.shadowMap.autoUpdate; if (M) { M.uniforms.mirK.value = Q.mirror && M.on ? 1 : 0; if (Q.mirror && M.on && !(this.lite && (this.odd ^= 1))) { r.shadowMap.autoUpdate = false; this.reflect(scene, cam, M); r.shadowMap.autoUpdate = sm; } }
    r.setRenderTarget(this.main); r.render(scene, cam); r.shadowMap.autoUpdate = false;
    const tan = Math.tan(cam.fov * 0.00872665), inv = u.inv.value.set(tan * cam.aspect, tan); u.nf.value.set(cam.near, cam.far); u.dt.value = z || null; const full = !(cam.view && cam.view.enabled); u.hasZ.value = z && full ? 1 : 0; u.cw.value.copy(cam.matrixWorld); u.cp.value.setFromMatrixPosition(cam.matrixWorld);
    this.liteK += ((this.lite ? 1 : 0) - this.liteK) * Math.min(1, this.dt * 2.5); const rich = 1 - this.liteK;
    if (Q.ao && z && rich > 0.03) { const a = this.mAO.uniforms, b = this.mAOb.uniforms, w2 = this.aoT[0].width, h2 = this.aoT[0].height; a.dt.value = b.dt.value = z; a.nf.value.copy(u.nf.value); b.nf.value.copy(u.nf.value); a.inv.value.copy(inv); a.px.value.set(1 / w2, 1 / h2); this.pass(this.mAO, this.aoT[0]); b.t.value = this.aoT[0].texture; b.d.value.set(1.2 / w2, 0); this.pass(this.mAOb, this.aoT[1]); b.t.value = this.aoT[1].texture; b.d.value.set(0, 1.2 / h2); this.pass(this.mAOb, this.aoT[0]); u.ao.value = this.aoT[0].texture; u.aoK.value = 0.92 * rich; } else { u.aoK.value = 0; u.ao.value = this.white; }
    let rk = 0; if (Q.rays && z && Hh.rays) { const s = this.sunP.copy(this.sunV).multiplyScalar(900).add(u.cp.value).project(cam), f = this.q1.set(0, 0, -1).transformDirection(cam.matrixWorld).dot(this.sunV); const ed = Math.max(Math.abs(s.x), Math.abs(s.y)); rk = f > 0.05 ? Hh.rays * rich * (1 - u.nite.value) * Math.max(0, Math.min(1, (1.9 - ed) / 0.8)) : 0; if (rk > 0.01) { const a = this.mRayA.uniforms, b = this.mRayB.uniforms; a.sun.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); b.sun.value.copy(a.sun.value); a.asp.value = cam.aspect; a.t.value = this.main.texture; a.dt.value = z; this.pass(this.mRayA, this.ra[0]); b.t.value = this.ra[0].texture; b.len.value = 0.75; this.pass(this.mRayB, this.ra[1]); b.t.value = this.ra[1].texture; b.len.value = 0.12; this.pass(this.mRayB, this.ra[0]); } }
    u.rayK.value = rk; u.ry.value = rk > 0.01 ? this.ra[0].texture : this.black;
    if (Q.glow) { const c = this.mCut.uniforms, d = this.mDown.uniforms; c.cut.value = this.cut0; const p = this.mUp.uniforms, n = Q.glow; c.t.value = this.main.texture; c.px.value.set(1 / W, 1 / H); this.pass(this.mCut, this.dn[0]); for (let i = 1; i < n; i++) { d.t.value = this.dn[i - 1].texture; d.px.value.set(1 / this.dn[i - 1].width, 1 / this.dn[i - 1].height); this.pass(this.mDown, this.dn[i]); } let last = this.dn[n - 1]; for (let i = n - 2; i >= 0; i--) { p.t.value = last.texture; p.s.value = this.dn[i].texture; p.px.value.set(1 / last.width, 1 / last.height); p.k.value = 0.86; this.pass(this.mUp, this.up[i]); last = this.up[i]; } u.b1.value = last.texture; } else u.b1.value = this.black;
    u.t.value = this.main.texture; u.bloom.value = Q.glow ? (Hh.bloom || 0.5) * 0.3 : 0; u.ex.value = Hh.exp || 1; u.hit.value = this.hit; u.white.value = this.flashK; u.time.value = performance.now() % 1000; this.pass(this.mOut, null);
    if (this.over.children.some(q => q.visible)) { for (const g of this.over.children) if (g.userData.U) { const v = g.userData.U; v.dt.value = z || this.white; v.hasZ.value = z && full ? 1 : 0; v.nf.value.copy(u.nf.value); v.inv.value.set(1 / r.domElement.width, 1 / r.domElement.height); } const ac = r.autoClear; r.autoClear = false; r.render(this.over, cam); r.autoClear = ac; }
    r.shadowMap.autoUpdate = sm;
  }
  look(H, fog) { this.H = H; const u = this.mOut.uniforms; this.mCut.uniforms.cut.value = this.cut0 = H.cut || 0.85; u.tint.value.set(H.tint || '#ffffff'); u.sat.value = H.sat || 1.05; u.con.value = H.con === undefined ? 0.2 : H.con; this.sunV.set(...H.sunDir).normalize(); u.sunD.value.copy(this.sunV); u.sunC.value.setRGB(...H.glow).multiplyScalar(H.scat === undefined ? 1 : H.scat); u.mistC.value.set(H.mist ? H.mist[0] : '#ffffff'); u.mistK.value = H.mist ? H.mist[1] * 0.5 : 0; u.mistY.value.set(H.mist ? H.mist[2] : 0, H.mist ? H.mist[3] : 0.05, H.mist ? H.mist[4] * 1.4 : 20); if (fog) u.fogR.value.set(fog.near, fog.far); }
  /* wait until the graphics chip has really finished, so a frame can be timed */
  finish() { const p = new Uint8Array(4), gl = this.r.getContext(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); }
}
/* a surface that shows reflections: adds the mirrored picture to any standard material. rough: how blurry, amt: how strong */
export function shiny(m, U, wave, { rough = 1.5, amt = 0.9, bump = 0.02, scale = 0.12, base = 0.25 } = {}) {
  m.onBeforeCompile = q => { Object.assign(q.uniforms, U, { wvT: { value: wave } }); q.vertexShader = 'uniform mat4 mirM; varying vec4 vMir; varying vec3 vWp;\n' + q.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vec4 wpM=modelMatrix*vec4(transformed,1.0); vWp=wpM.xyz; vMir=mirM*wpM;');
    q.fragmentShader = 'uniform sampler2D mirT,wvT; uniform float mirK; varying vec4 vMir; varying vec3 vWp;\n' + q.fragmentShader.replace('#include <opaque_fragment>', `if(mirK>0.5&&vMir.w>0.0){ vec2 w1=texture2D(wvT,vWp.xz*${scale.toFixed(3)}).xy-0.502, w2=texture2D(wvT,vWp.xz*${(scale * 0.21).toFixed(4)}).xy-0.502; vec2 q=vMir.xy/vMir.w+(w1+w2)*${bump.toFixed(4)}; vec3 V=normalize(cameraPosition-vWp); float fr=${base.toFixed(3)}+${(1 - base).toFixed(3)}*pow(1.0-clamp(V.y,0.0,1.0),3.0); float wet=clamp(0.75+(w2.x+w1.y)*1.6,0.35,1.0); vec3 rc=texture2D(mirT,q,${rough.toFixed(2)}+(1.0-wet)*2.5).rgb; outgoingLight=mix(outgoingLight,outgoingLight*0.35+min(rc,vec3(1.7)),fr*wet*${amt.toFixed(2)}); }\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'shiny' + rough + amt + bump + scale + base; return m;
}
export const mirrorUniforms = () => ({ mirT: { value: null }, mirM: { value: new THREE.Matrix4() }, mirK: { value: 0 } });
