/* The drawing pipeline. The scene is drawn to a picture first, then finished: glow, color, soft edges and a speed blur.
   The first picture can be drawn smaller when a computer is slow, so the ride stays smooth. */
import * as THREE from 'three';

/* quality steps, best first. px: most pixels drawn per frame. */
export const TIERS = [
  { px: 3.6e6, dpr: 2, aa: 4, bloom: 1, shadow: 2048, far: 1 },
  { px: 2.3e6, dpr: 1.75, aa: 4, bloom: 1, shadow: 1024, far: 0.95 },
  { px: 1.5e6, dpr: 1.5, aa: 4, bloom: 0, shadow: 1024, far: 0.82 },
  { px: 1.0e6, dpr: 1.25, aa: 2, bloom: 0, shadow: 0, far: 0.66 }
];
const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.0,1.0); }';

export class Pipeline {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scale = 1; this.tier = 0; this.boost = 0; this.exposure = 1; this.hit = 0; this.w = this.h = 4;
    const half = { type: THREE.HalfFloatType, depthBuffer: false }; this.b = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, half));
    const mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
    this.mBright = mat('varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float cut; void main(){ vec3 c=vec3(0.0); c+=min(texture2D(t,u+px*vec2(-1.0,-1.0)).rgb,vec3(6.0)); c+=min(texture2D(t,u+px*vec2(1.0,-1.0)).rgb,vec3(6.0)); c+=min(texture2D(t,u+px*vec2(-1.0,1.0)).rgb,vec3(6.0)); c+=min(texture2D(t,u+px*vec2(1.0,1.0)).rgb,vec3(6.0)); c*=0.25; float m=max(c.r,max(c.g,c.b)); c*=smoothstep(cut,cut+0.45,m); gl_FragColor=vec4(c,1.0); }', { t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0.8 } });
    this.mBlur = mat('varying vec2 u; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,u).rgb*0.2270; c+=(texture2D(t,u+d*1.3846).rgb+texture2D(t,u-d*1.3846).rgb)*0.3162; c+=(texture2D(t,u+d*3.2308).rgb+texture2D(t,u-d*3.2308).rgb)*0.0703; gl_FragColor=vec4(c,1.0); }', { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.mOut = mat(`varying vec2 u; uniform sampler2D t,b1,b2; uniform float bloom,ex,boost,time,sharp,hit; uniform vec2 px; uniform vec3 tint;
      vec3 neutral(vec3 c){ float s=0.76; float d=0.15; float x=min(c.r,min(c.g,c.b)); float o=x<0.08?x-6.25*x*x:0.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<s) return c; float q=1.0-s; float np=1.0-q*q/(p+q-s); c*=np/p; float g=1.0-1.0/(d*(p-np)+1.0); return mix(c,vec3(np),g); }
      vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(0.0)),vec3(0.41666))-0.055,step(0.0031308,c)); }
      float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 q=u-0.5; vec3 c=texture2D(t,u).rgb;
        if(boost>0.01){ float k=boost*0.05*smoothstep(0.16,0.62,length(q)); vec3 a=c; for(int i=1;i<6;i++) a+=texture2D(t,u-q*k*float(i)).rgb; c=a/6.0; }
        else if(sharp>0.0){ vec3 a=texture2D(t,u+vec2(px.x,0.0)).rgb+texture2D(t,u-vec2(px.x,0.0)).rgb+texture2D(t,u+vec2(0.0,px.y)).rgb+texture2D(t,u-vec2(0.0,px.y)).rgb; c=max(vec3(0.0),c+(c-a*0.25)*sharp); }
        if(bloom>0.0) c+=(texture2D(b1,u).rgb*0.55+texture2D(b2,u).rgb*0.75)*bloom;
        c*=ex*(1.0-0.34*smoothstep(0.36,0.86,length(q*vec2(0.92,1.0)))); c=neutral(c); float l=dot(c,vec3(0.2126,0.7152,0.0722)); c=mix(vec3(l),c,1.04); c=mix(c,c*tint,1.0-smoothstep(0.0,0.5,l)); c=srgb(clamp(c,0.0,1.0)); c=mix(c,c*c*(3.0-2.0*c),0.16); c=mix(c,vec3(0.84,1.0,0.24),hit*smoothstep(0.3,0.8,length(q))); c+=(n(u*917.0+time)-0.5)/255.0*1.6; gl_FragColor=vec4(c,1.0); }`,
      { t: { value: null }, b1: { value: null }, b2: { value: null }, bloom: { value: 0 }, ex: { value: 1 }, boost: { value: 0 }, time: { value: 0 }, sharp: { value: 0 }, hit: { value: 0 }, px: { value: new THREE.Vector2() }, tint: { value: new THREE.Color(1, 1, 1) } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mOut); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.main = null;
  }
  /* w, h: size of the page. The finished picture always fills it. */
  size(w, h, tier = this.tier, scale = this.scale) {
    const Q = TIERS[tier], D = window.devicePixelRatio || 1; this.tier = tier; this.scale = scale; this.w = w; this.h = h; const out = Math.min(D, 2); if (this.outW !== w || this.outH !== h || this.outD !== out) { this.outW = w; this.outH = h; this.outD = out; this.r.setPixelRatio(out); this.r.setSize(w, h, false); }
    let k = Math.min(D, Q.dpr); k = Math.min(k, Math.sqrt(Q.px / (w * h))) * scale; const W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k));
    if (!this.main || this.main.samples !== Q.aa) { if (this.main) this.main.dispose(); this.main = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: Q.aa }); } else this.main.setSize(W, H);
    const s4 = [Math.max(2, W >> 2), Math.max(2, H >> 2)], s8 = [Math.max(2, W >> 4), Math.max(2, H >> 4)]; this.b[0].setSize(...s4); this.b[1].setSize(...s4); this.b[2].setSize(...s8); this.b[3].setSize(...s8); this.mOut.uniforms.sharp.value = k < Math.min(D, 2) * 0.8 ? 0.45 : 0.22; this.mOut.uniforms.px.value.set(1 / W, 1 / H); this.k = k;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.cam); }
  render(scene, cam) {
    const r = this.r, B = this.b, u = this.mOut.uniforms, bloom = TIERS[this.tier].bloom; r.setRenderTarget(this.main); r.render(scene, cam);
    const sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (bloom) {
      const m = this.mBright.uniforms, w4 = B[0].width, h4 = B[0].height, w8 = B[2].width, h8 = B[2].height; m.t.value = this.main.texture; m.px.value.set(1 / this.main.width, 1 / this.main.height); this.pass(this.mBright, B[0]); const q = this.mBlur.uniforms, go = (t, x, y, to) => { q.t.value = t.texture; q.d.value.set(x, y); this.pass(this.mBlur, to); };
      go(B[0], 1 / w4, 0, B[1]); go(B[1], 0, 1 / h4, B[0]); go(B[0], 1 / w8, 0, B[2]); go(B[2], 0, 1 / h8, B[3]); go(B[3], 2 / w8, 0, B[2]); go(B[2], 0, 2 / h8, B[3]); u.b1.value = B[0].texture; u.b2.value = B[3].texture;
    }
    u.t.value = this.main.texture; u.bloom.value = bloom * this.glow; u.ex.value = this.exposure; u.boost.value = this.boost; u.hit.value = this.hit; u.time.value = performance.now() % 1000; this.pass(this.mOut, null); r.shadowMap.autoUpdate = sm;
  }
  look(H) { this.exposure = H.exp; this.glow = H.bloom || 0.5; this.mBright.uniforms.cut.value = H.cut || 0.85; this.mOut.uniforms.tint.value.set(H.tint || '#ffffff'); }
  /* wait until the graphics chip has really finished, so a frame can be timed */
  finish() { const p = new Uint8Array(4), gl = this.r.getContext(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); }
}
