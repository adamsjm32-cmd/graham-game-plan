import * as THREE from 'three';
import { buildTrack, Ride, SECTIONS, SWEET, HALF } from './core.js';
import { buildWorld, C, rng } from './world.js';
import { buildBike } from './bike.js';
import { makeSound } from './sound.js';

const $ = q => document.querySelector(q), TEST = /[?&]test=1/.test(location.search);
const store = { get(k, d) { try { const v = localStorage.getItem('ride.' + k); return v === null ? d : v === '1'; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('ride.' + k, v ? '1' : '0'); } catch (e) { /* private window */ } } };
const sysCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let calm = store.get('calm', sysCalm), soundOn = store.get('sound', true);
let isTouch = matchMedia('(pointer: coarse)').matches;

const T = buildTrack(), ride = new Ride(T), snd = makeSound(); snd.setOn(soundOn);

/* ---------- drawing setup ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('#go').textContent = 'This browser can\u2019t show 3D. Try Safari or Chrome.'; $('#go').disabled = true; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(C.fog, 90, 430);
const cam = new THREE.PerspectiveCamera(62, 1, 0.1, 1200);
scene.add(new THREE.HemisphereLight(0xcfe4ff, 0xc9713f, 1.55));
const sun = new THREE.DirectionalLight(0xffe0ae, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 120 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const world = buildWorld(T, scene), P = world.P, bike = buildBike(); scene.add(bike.root);
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.62, 20), new THREE.MeshBasicMaterial({ color: 0x1b1a2b, transparent: true, opacity: 0.4, depthWrite: false })); blob.rotation.order = 'YXZ'; blob.scale.set(0.7, 1.5, 1); scene.add(blob);

/* dust, sparks and speed streaks */
const PUFFS = 70, puffGeo = new THREE.IcosahedronGeometry(0.5, 0), puffMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.62, depthWrite: false });
const puffs = new THREE.InstancedMesh(puffGeo, puffMat, PUFFS); puffs.frustumCulled = false; scene.add(puffs);
const pf = Array.from({ length: PUFFS }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), k: 1, m: 1 })); let pi = 0; const pr = rng(9), colr = new THREE.Color();
for (let i = 0; i < PUFFS; i++) puffs.setColorAt(i, colr.set(0xffffff));
function puff(pos, vx, vy, vz, size, life, hex) { const q = pf[pi]; q.p.copy(pos); q.v.set(vx + (pr() - 0.5) * 1.6, vy + pr() * 0.8, vz + (pr() - 0.5) * 1.6); q.k = size; q.l = q.m = life; puffs.setColorAt(pi, colr.set(hex)); puffs.instanceColor.needsUpdate = true; pi = (pi + 1) % PUFFS; }
const STREAKS = 26, streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.045, 5), new THREE.MeshBasicMaterial({ color: 0xfff3dc, transparent: true, opacity: 0.62, depthWrite: false }), STREAKS); streaks.frustumCulled = false; streaks.visible = false; scene.add(streaks);
const sk = Array.from({ length: STREAKS }, (_, i) => ({ z: i * 2.1, a: pr() * 6.28, r: 2.6 + pr() * 3 }));
/* the light trail behind the tail lamp in Turbo */
const TR = 26, trPos = new Float32Array(TR * 6), trGeo = new THREE.BufferGeometry(); trGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3)); { const ix = []; for (let i = 0; i < TR - 1; i++) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } trGeo.setIndex(ix); }
const trail = new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({ color: 0x4df0ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })); trail.frustumCulled = false; scene.add(trail); let trAmt = 0;

/* ---------- picture quality steps down by itself if the phone struggles ---------- */
let quality = 0; const Q = [{ px: 2, sh: true, far: 430 }, { px: 1.5, sh: true, far: 380 }, { px: 1.25, sh: false, far: 330 }, { px: 1, sh: false, far: 260 }];
function fit() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q[quality].px)); renderer.setSize(w, h, false); cam.aspect = w / h;
  if (renderer.shadowMap.enabled !== Q[quality].sh) { renderer.shadowMap.enabled = Q[quality].sh; sun.castShadow = Q[quality].sh; scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); }
  scene.fog.far = Q[quality].far; cam.updateProjectionMatrix();
}
addEventListener('resize', fit); fit();
if (document.fonts && document.fonts.load) document.fonts.load('italic 800 40px Ride').catch(() => { });

/* ---------- controls ---------- */
const key = {}, fresh = {}, ground = {};
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', KeyJ: 'j', KeyZ: 'j', KeyK: 'k', KeyX: 'k', KeyL: 'l', KeyC: 'l' };
const AIR = { up: 'front', down: 'back', left: 'spinL', right: 'spinR', j: 'hands', k: 'whip' };
let mode = 'title', endAt = 0;
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = KEYS[e.code]; if (k) { e.preventDefault(); if (isTouch) { isTouch = false; layout(); } }
  if (e.repeat) return;
  snd.unlock();
  if (mode === 'title') { if (k || e.code === 'Enter') { e.preventDefault(); start(); if (k && k !== 'jump') press(k); } return; }
  if (mode === 'end') { if ((k === 'jump' || e.code === 'Enter') && performance.now() - endAt > 700) { e.preventDefault(); start(); } return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { mode === 'pause' ? resume() : pause(); return; }
  if (mode === 'pause') { if (e.code === 'Enter') { e.preventDefault(); resume(); } return; }
  if (k) press(k);
});
function press(k) {
  if (key[k]) return; key[k] = true; fresh[k] = false; ground[k] = !ride.air;
  if (k === 'jump') { if (!ride.air) ride.pressJump(); return; }
  if (ride.air && AIR[k]) { if (ride.trick(AIR[k])) fresh[k] = true; }   // only a new press in the air starts a trick
}
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) { key[k] = fresh[k] = ground[k] = false; } });
const letGo = () => { for (const o of [key, fresh, ground]) for (const k in o) o[k] = false; touches.clear(); paintTouch(); };
addEventListener('blur', () => { letGo(); if (!TEST) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); pause(); snd.quiet(true); } else snd.quiet(mode !== 'play'); });

/* touch: left thumb steers, right thumb does the rest */
const touches = new Map(), tEl = $('#touch'), btns = [...document.querySelectorAll('.tb')];
let latch = null;
tEl.addEventListener('pointerdown', e => {
  e.preventDefault(); snd.unlock(); try { tEl.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
  const p = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), b: null, steer: false, swiped: null, air0: ride.air };
  let best = 1.25; for (const b of btns) { const r = b.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / (r.width / 2); if (d < best) { best = d; p.b = b.dataset.b; } }
  if (!p.b && e.clientX < innerWidth * 0.5) { p.steer = true; for (const q of touches.values()) q.steer = false; }
  touches.set(e.pointerId, p);
  if (p.b === 'jump' && !ride.air) ride.pressJump();
  if (p.b === 'trick') latch = null;
  paintTouch();
});
tEl.addEventListener('pointermove', e => {
  const p = touches.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
  if (p.steer) { const m = 74; if (p.x - p.x0 > m) p.x0 = p.x - m; if (p.x0 - p.x > m) p.x0 = p.x + m; }
  else if (ride.air && !p.swiped) { const dx = p.x - p.x0, dy = p.y - p.y0; if (Math.hypot(dx, dy) > 30) { const id = Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? 'front' : 'back') : (dx < 0 ? 'spinL' : 'spinR'); if (ride.trick(id)) p.swiped = id; } }
});
const up = e => { const p = touches.get(e.pointerId); if (!p) return; touches.delete(e.pointerId); snd.unlock(); if (p.b === 'trick' && p.air0 && !p.swiped && !p.whip && ride.air) ride.trick('hands'); paintTouch(); };
tEl.addEventListener('pointerup', up); tEl.addEventListener('pointercancel', e => { touches.delete(e.pointerId); paintTouch(); });
for (const t of ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, e => { if (!e.target.closest || !e.target.closest('button,.sheet,#title')) e.preventDefault(); }, { passive: false });
const knob = $('#pad i');
function paintTouch() { const on = new Set([...touches.values()].map(p => p.b)); for (const b of btns) b.classList.toggle('on', on.has(b.dataset.b)); }

const inp = { hold: {} };
function readInput() {
  let steer = 0, lean = 0, tr = false, trk = null, jump = !!key.jump, brake = false, turbo = !!key.l; const hold = {};
  if ((key.left && !fresh.left)) steer -= 1; if ((key.right && !fresh.right)) steer += 1;
  for (const k in AIR) if (fresh[k] && key[k]) hold[AIR[k]] = true;
  for (const p of touches.values()) {
    if (p.steer) { const d = (p.x - p.x0) / 58; steer = Math.sign(d) * Math.min(1, Math.max(0, Math.abs(d) - 0.08) * 1.1); }
    if (p.b === 'jump') jump = true; if (p.b === 'turbo') turbo = true; if (p.b === 'brake') brake = true;
    if (p.b === 'trick') { if (ride.air) { if (p.air0 && !p.swiped && !p.whip && performance.now() - p.t0 > 190) p.whip = ride.trick('whip') || p.whip; } else if (!p.air0) { tr = true; trk = p; } }
    if (p.swiped) hold[p.swiped] = true;
  }
  if (tr) { // one Trick button: turning hard means drift, otherwise wheelie
    if (!latch) { if (Math.abs(steer) > 0.45) latch = 'drift'; else if (performance.now() - trk.t0 > 90) latch = 'wheelie'; }
    lean = Math.max(-1, Math.min(1, (trk.y0 - trk.y) / 46));
  } else latch = null;
  inp.steer = steer; inp.jump = jump; inp.turbo = turbo; inp.hold = hold; inp.lean = latch === 'wheelie' ? lean : 0;
  inp.up = !!key.up && !fresh.up; inp.down = !!key.down && !fresh.down;
  inp.pedal = isTouch || inp.up; inp.brake = brake || inp.down;
  inp.wheelie = (key.j && ground.j) || latch === 'wheelie'; inp.drift = (key.k && ground.k) || latch === 'drift';
  return inp;
}

/* ---------- small pictures of keys and thumbs ---------- */
const kb = (t, c = '') => `<span class="k ${c}">${t}</span>`, tag = (b, t) => `<span class="tag ${b}">${t}</span>`;
const sw = d => { const r = { up: 0, right: 90, down: 180, left: 270 }[d]; return `<svg viewBox="0 0 60 60"><g transform="rotate(${r} 30 30)"><path d="M30 46V12M16 25 30 11l14 14"/><circle class="f" cx="30" cy="50" r="8"/></g></svg>`; };
const slide = `<svg viewBox="0 0 90 60" style="width:72px"><path d="M24 14 8 30l16 16M66 14l16 16-16 16"/><circle class="f" cx="45" cy="30" r="13"/></svg>`;
const G = {
  pedal: () => kb('W', 'hold'), steer: () => isTouch ? slide : kb('A') + kb('D'), brake: () => isTouch ? tag('brake', 'Brake') : kb('S'),
  jump: () => isTouch ? tag('jump', 'Jump') : kb('Space', 'w'), wheelie: () => isTouch ? tag('trick', 'Hold Trick') : kb('J', 'hold'),
  drift: () => isTouch ? slide + tag('trick', 'Hold Trick') : kb('A') + kb('D') + '<span class="arrow">+</span>' + kb('K', 'hold'), turbo: () => isTouch ? tag('turbo', 'Turbo') : kb('L', 'hold'),
  front: () => isTouch ? sw('up') : kb('W'), back: () => isTouch ? sw('down') : kb('S'), spin: () => isTouch ? sw('left') + sw('right') : kb('A') + kb('D'),
  hands: () => isTouch ? tag('trick', 'Tap Trick') : kb('J'), whip: () => isTouch ? tag('trick', 'Hold Trick') : kb('K')
};
const then = '<span class="arrow">then</span>';
const pic = (g, t) => `<span class="g">${g}</span><span>${t}</span>`;

/* one move at a time, and a new trick to try each lap */
let lap = 0, seen = {}, lastTeach = '';
const RAMP1 = [['back', 'Backflip'], ['spin', '360'], ['hands', 'No-hander'], ['whip', 'Tail whip']], RAMP2 = [['front', 'Hold for a double'], ['back', 'Hold for a double'], ['spin', 'Hold for 720'], ['whip', 'Then flip it']];
function teach() {
  const s = ride.s, m = Math.min(lap, 99);
  if (mode !== 'play' || ride.finished) return '';
  if (!isTouch && !seen.pedal && s < 60) { if (ride.v > 14) seen.pedal = 1; else return pic(G.pedal(), 'Hold to pedal'); }
  if (!seen.steer && s < 200) { seen.st = (seen.st || 0) + (Math.abs(ride.steer) > 0.4 ? 1 / 60 : 0); if (seen.st > 0.5) seen.steer = 1; else return pic(G.steer(), 'Steer'); }
  const r1 = SECTIONS.ramp1, r2 = SECTIONS.ramp2;
  if (s > r1 - 62 && s < r1 + 30) { const t = RAMP1[m % 4]; if (!(ride.air && ride.airT > 0.7) && !(ride.rot || ride.grab)) return ride.air ? pic(G[t[0]](), t[1]) : pic(G.jump() + then + G[t[0]](), t[1]); return ''; }
  if (s > T.curves[0].a + 4 && s < T.curves[0].b - 40 && !ride.drift) return pic(G.drift(), 'Drift');
  if (s > SECTIONS.straight + 6 && s < SECTIONS.straight + 150 && !ride.wh) return pic(G.wheelie(), 'Wheelie');
  if (s > SECTIONS.straight + 165 && s < SECTIONS.down + 90 && !ride.turbo) return pic(G.turbo(), 'Turbo');
  if (s > r2 - 75 && s < r2 + 45) { const t = RAMP2[m % 4]; if (!(ride.air && ride.airT > 1) && !(ride.rot || ride.grab)) return ride.air ? pic(G[t[0]](), t[1]) : pic(G.jump() + then + G[t[0]](), t[1]); }
  return '';
}

/* ---------- screens ---------- */
function layout() { document.body.classList.toggle('touch', isTouch); tEl.hidden = !(isTouch && mode === 'play'); $('#go').textContent = isTouch ? 'Tap to ride' : 'Press W to ride'; lastTeach = null; }
function setMode(m) { mode = m; $('#title').hidden = m !== 'title'; $('#hud').hidden = m === 'title'; $('#pause').style.visibility = m === 'play' ? 'visible' : 'hidden'; $('#card').hidden = !(m === 'pause' || m === 'end'); if (m !== 'play') $('#teach').classList.remove('on'); layout(); snd.quiet(m !== 'play' && m !== 'end'); }
function start() { ride.reset(); letGo(); camInit = false; $('#pop').innerHTML = ''; fpsN = fpsT = 0; if (document.activeElement) document.activeElement.blur(); setMode('play'); last = performance.now(); }
function pause() { if (mode !== 'play' || ride.finished) return; setMode('pause'); movesCard(); }
function resume() { letGo(); setMode('play'); last = performance.now(); }
function movesCard() {
  const M = [['Steer', G.steer()], ['Jump', G.jump()], ['Wheelie', G.wheelie()], ['Drift', G.drift()], ['Turbo', G.turbo()], ['Brake', G.brake()], ['Backflip', G.jump() + then + G.back()], ['Front flip', G.jump() + then + G.front()], ['360', G.jump() + then + G.spin()], ['No-hander', G.jump() + then + G.hands()], ['Tail whip', G.jump() + then + G.whip()]];
  $('#card').innerHTML = `<div class="sheet"><h2>Moves</h2><div class="moves">${M.map(m => `<div><span>${m[0]}</span><span class="g">${m[1]}</span></div>`).join('')}</div><div class="row bar"><button class="big" data-a="resume">Keep riding</button><button class="ghost" data-a="restart">Start over</button><button class="tog" data-a="sound">Sound <b>${soundOn ? 'on' : 'off'}</b></button><button class="tog" data-a="calm">Less motion <b>${calm ? 'on' : 'off'}</b></button></div></div>`;
}
function endCard() {
  const b = ride.best, w = ride.wheelieBest, fps = fpsT > 0 ? Math.round(fpsN / fpsT) : 0;
  const rows = []; if (b) rows.push(['Best trick', b.names.join(' + ')]); if (w) rows.push(['Longest wheelie', w.toFixed(1) + ' seconds']); if (ride.landed.length) rows.push(['Tricks landed', ride.landed.length]); rows.push(['Style', ride.style.toLocaleString()]);
  $('#card').innerHTML = `<div class="sheet finish"><h2>${ride.landed.length > 1 ? 'Clean ride!' : 'Nice ride!'}</h2><div class="stats">${rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div><div class="row"><button class="big" data-a="again">Ride again</button></div><div class="sm">Test track. Picture speed: ${fps} frames a second</div></div>`;
}
$('#card').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; snd.unlock(); snd.click(); if (a === 'resume') resume(); else if (a === 'restart') start(); else if (a === 'again') { if (performance.now() - endAt > 450) start(); } else if (a === 'sound') { soundOn = !soundOn; store.set('sound', soundOn); snd.setOn(soundOn); movesCard(); } else if (a === 'calm') { calm = !calm; store.set('calm', calm); movesCard(); } });
$('#title').addEventListener('click', e => { if (e.pointerType === 'touch' && !isTouch) isTouch = true; snd.unlock(); start(); });
$('#pause').addEventListener('click', () => { snd.unlock(); pause(); });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !isTouch) { isTouch = true; layout(); } });

/* ---------- what happens on each event ---------- */
const popEl = $('#pop'); let shake = 0, flash = 0, thud = 0, fovKick = 0;
function say(a, b, soft) { popEl.innerHTML = `<div class="${soft ? 'soft' : ''}">${a}${b ? `<b>${b}</b>` : ''}</div>`; }
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
function dust(n, size, up = 0.6) { P(ride.s, ride.x, ride.y - T.elev(ride.s) + 0.15, tmpA); const th = T.theta(ride.s), hex = T.paved(ride.s) ? 0xcfc8cc : 0xf0be8c; for (let i = 0; i < n; i++) puff(tmpA, Math.sin(th) * ride.v * 0.25, up, -Math.cos(th) * ride.v * 0.25, size * (0.6 + pr() * 0.7), 0.5 + pr() * 0.4, hex); }
function on(e) {
  if (e.type === 'launch') { for (const p of touches.values()) { p.x0 = p.steer ? p.x0 : p.x; p.y0 = p.steer ? p.y0 : p.y; } if (e.hop) snd.hop(); else { snd.lip(); if (e.pop) { snd.pop(); say('Great jump!', '', true); } } dust(4, 0.4); }
  else if (e.type === 'trick') snd.whoosh();
  else if (e.type === 'around') snd.around();
  else if (e.type === 'land') { for (const k in fresh) fresh[k] = false; thud = 1; dust(e.airT > 0.9 ? 12 : 4, e.airT > 0.9 ? 0.75 : 0.4, 1.4); snd.thump(Math.min(1, e.airT / 1.6)); if (e.names.length) { snd.clean(e.count + e.mult); say(e.names.join(' + '), '+' + e.pts.toLocaleString() + (e.mult > 1 ? `  combo ×${e.mult}` : '')); flash = 0.75; fovKick = 1; } if (!calm) shake = Math.min(0.5, e.airT * 0.22); }
  else if (e.type === 'wobble') { for (const k in fresh) fresh[k] = false; snd.thump(0.6); snd.wobble(); dust(10, 0.7, 1.2); say('Whoa! Saved it', '', true); if (!calm) shake = 0.45; }
  else if (e.type === 'wheelie') { say(e.t.toFixed(1) + ' second wheelie', '+' + e.pts, true); snd.pop(); }
  else if (e.type === 'bonk') { snd.thump(0.5); thud = 0.8; }
  else if (e.type === 'snap') { snd.snap(); say('Drift', '+' + e.pts, true); fovKick = 0.7; }
  else if (e.type === 'carve') { snd.pop(); say('Clean line', '+' + e.pts, true); }
  else if (e.type === 'turbo') { snd.turbo(); fovKick = 1; }
  else if (e.type === 'finish') { lap++; snd.finish(); flash = 1; setTimeout(() => { if (mode === 'play' && ride.finished) { endAt = performance.now(); popEl.innerHTML = ''; hud.shown = ride.style; setMode('end'); endCard(); } }, 1300); }
}

/* ---------- every frame ---------- */
let last = performance.now(), acc = 0, camInit = false, fpsN = 0, fpsT = 0, slow = 0, hist = 0, spinW = 0, crank = 0, clock = 0, vis = { lean: 0, wh: 0, pitch: 0, tuck: 0, hands: 0, bob: 0, yaw: 0, fast: 0, shift: 0 };
const camP = new THREE.Vector3(), camL = new THREE.Vector3(), M4 = new THREE.Matrix4(), QI = new THREE.Quaternion(), SV = new THREE.Vector3(), V0 = new THREE.Vector3();
const ez = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
let camSide = 0.3, camH = 0, camLift = 0, camBack = 0, camFov = 62, camRoll = 0, hud = { mph: -1, st: -1, shown: 0 };

function simulate(dt) {
  acc = Math.min(acc + dt, 0.06); const h = 1 / 120;
  while (acc >= h) { ride.bat = 1; ride.step(readInput(), h); acc -= h; if (ride.events.length) { const ev = ride.events.splice(0); for (const e of ev) on(e); } }
}

function draw(dt) {
  clock += dt; const r = ride, s = r.s, th = T.theta(s), grounded = !r.air, live = mode === 'play' || mode === 'end';
  /* bike */
  spinW += r.v * dt / 0.37; const pedaling = live && r.v > 1 && !r.air && !r.drift && !r.wh && (inp.pedal || mode === 'end') && !r.finished; crank += (pedaling ? Math.min(9, 2.5 + r.v * 0.42) : 0) * dt;
  const slopeA = Math.atan(T.slope(s) + (grounded ? T.rampSlope(s) : 0));
  const pt = grounded ? slopeA : Math.max(-0.35, Math.min(0.5, Math.atan2(r.vy, Math.max(8, r.v)) * 0.7)); vis.pitch = ez(vis.pitch, pt, grounded ? 16 : 5, dt);
  vis.wh = r.wh ? r.wa : ez(vis.wh, 0, 11, dt);
  vis.lean = ez(vis.lean, grounded ? r.steer * (0.34 + Math.min(0.2, r.v * 0.008)) + r.slide * 0.3 : r.steer * 0.12, 9, dt);
  vis.yaw = ez(vis.yaw, r.psi * 0.9 + r.slide, 12, dt); vis.shift = ez(vis.shift, r.steer, 7, dt);
  thud = Math.max(0, thud - dt * 4.2); const spin = r.rot ? r.rot.a : 0;
  vis.tuck = ez(vis.tuck, (r.rot ? 0.9 : r.air ? 0.35 : r.turbo ? 0.75 : r.pop ? 1 : 0.12) + thud * 1.1, 14, dt); vis.fast = ez(vis.fast, r.turbo ? 1 : r.v / 30, 5, dt);
  vis.hands = ez(vis.hands, r.grab && r.grab.id === 'hands' && r.grab.t < r.grab.dur * 0.78 ? 1 : 0, 17, dt);
  const wh = r.grab && r.grab.id === 'whip' ? Math.min(1, r.grab.t / r.grab.dur) : 0, whipE = wh * wh * (3 - 2 * wh);
  vis.bob = pedaling ? Math.sin(crank * 2) * 0.018 : ez(vis.bob, 0, 8, dt);
  const wob = r.wobble > 0 ? Math.sin(clock * 26) * r.wobble * 0.2 : 0;
  P(s, r.x, r.y - T.elev(s) + 0.04, V0); bike.root.position.copy(V0); bike.root.rotation.set(vis.pitch, -th - vis.yaw, -vis.lean + wob * 0.5);
  const e = spin > 0 ? spin - Math.sin(spin) * 0.18 : 0; bike.com.rotation.set(0, 0, 0); if (r.rot) { if (r.rot.axis === 'pitch') bike.com.rotation.x = e * r.rot.dir; else { bike.com.rotation.y = e * r.rot.dir; bike.com.rotation.z = Math.sin(spin / 2) * -0.35 * r.rot.dir; } }
  bike.pose({ crank, wheelSpin: spinW, steer: grounded ? r.steer * 0.7 - r.slide * 1.3 : r.steer * 0.3, wheelie: vis.wh, tuck: Math.min(1.5, vis.tuck), hands: vis.hands, whip: whipE, bat: r.bat, bob: vis.bob, wobble: wob, shift: vis.shift, fast: vis.fast });
  bike.tail.material.color.set(inp.brake && grounded && live && !r.wh ? 0xff6a50 : 0xc92a22);
  /* shadow spot straight below, so he can judge the landing */
  const gy = T.ground(s), hgt = r.y - gy; P(s, r.x, gy - T.elev(s) + 0.07, blob.position); blob.rotation.set(-Math.PI / 2 + slopeA, -th - vis.yaw, 0); blob.material.opacity = (Q[quality].sh ? 0 : 0.4) + Math.min(Q[quality].sh ? 0.42 : 0.15, hgt * 0.4); { const z = 1 + Math.min(0.8, hgt * 0.16); blob.scale.set(0.62 * z, 1.35 * z, 1); }

  /* dust while drifting or off the road */
  if (live && grounded && (r.drift || r.off || (r.v > 20 && !T.paved(s))) && (hist += dt) > (r.drift ? 0.022 : 0.06)) { hist = 0; tmpB.set(0, 0.12, 0.58).applyQuaternion(bike.root.quaternion).add(V0); puff(tmpB, Math.sin(th) * r.v * 0.22, 0.7, -Math.cos(th) * r.v * 0.22, r.drift ? 0.95 : 0.45, r.drift ? 0.8 : 0.55, T.paved(s) ? 0xd6cfd2 : 0xf0be8c); }
  for (let i = 0; i < PUFFS; i++) { const p = pf[i]; if (p.l > 0) { p.l -= dt; p.p.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - 1.8 * dt); const u = 1 - p.l / p.m, k = p.l > 0 ? p.k * (0.35 + u * 1.3) * (1 - u * u * u) : 0; M4.compose(p.p, QI.identity(), SV.set(k, k, k)); } else M4.makeScale(0, 0, 0); puffs.setMatrixAt(i, M4); } puffs.instanceMatrix.needsUpdate = true;

  /* camera */
  const port = cam.aspect < 0.9; let want = th + r.psi * 0.45 + r.slide * 0.28; if (!camInit) { camH = want; camLift = r.y; camBack = 5; }
  camH = ez(camH, want, 7, dt); camLift = ez(camLift, r.y, r.air ? 5 : 11, dt); camBack = ez(camBack, (port ? 5.6 : 4.5) + (r.air ? Math.min(1.3, 0.5 + r.airT * 0.9) : 0) + (r.turbo ? 0.35 : 0) + (r.wh ? 0.5 : 0), 4, dt);
  if (mode === 'title') {
    const a = Math.sin(clock * 0.16) * 0.7 + 2.45, d = port ? 4.9 : 3.7; camP.set(V0.x + Math.sin(a) * d, V0.y + 1.0, V0.z + Math.cos(a) * d); cam.position.copy(camP); camL.copy(V0); camL.y += port ? 0.8 : 0.92; cam.up.set(0, 1, 0); cam.lookAt(camL); cam.fov = port ? 52 : 40; if (!port) cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.2, 0, innerWidth, innerHeight); else cam.clearViewOffset(); cam.updateProjectionMatrix();
  } else {
    if (cam.view && cam.view.enabled) cam.clearViewOffset();
    camSide = ez(camSide, r.wh ? 1.7 : r.air ? 1.25 : 0.3, 4, dt); const sd = camSide; camP.set(V0.x - Math.sin(camH) * camBack + Math.cos(camH) * sd, camLift + (port ? 2.3 : 1.95), V0.z + Math.cos(camH) * camBack + Math.sin(camH) * sd);
    const floor = T.ground(Math.max(0, s - camBack)) + 0.9; if (camP.y < floor) camP.y = floor;
    camL.set(V0.x + Math.sin(camH) * 5, (camLift * 0.45 + r.y * 0.55) + 1.05 + T.slope(Math.min(T.n, s + 8)) * 3, V0.z - Math.cos(camH) * 5);
    if (shake > 0) { shake = Math.max(0, shake - dt * 1.7); camP.y += Math.sin(clock * 71) * shake * 0.2; camP.x += Math.sin(clock * 57) * shake * 0.12; }
    cam.position.copy(camP); camRoll = ez(camRoll, calm ? 0 : -vis.lean * 0.16, 6, dt); cam.up.set(Math.cos(camH) * -Math.sin(camRoll), Math.cos(camRoll), Math.sin(camH) * -Math.sin(camRoll)); cam.lookAt(camL);
    fovKick = Math.max(0, fovKick - dt * 2); const f = (port ? 78 : 60) + (calm ? 0 : Math.max(0, r.v - 10) * 0.55 + (r.turbo ? 9 : 0) + fovKick * 4); camFov = ez(camInit ? camFov : f, f, 5, dt); cam.fov = camFov; cam.updateProjectionMatrix();
  }
  camInit = true; world.update(cam);
  sun.position.set(V0.x - 26, V0.y + 34, V0.z + 20); sun.target.position.copy(V0);

  /* Turbo: streaks and light trail */
  streaks.visible = !calm && live && r.v > 21; if (streaks.visible) { for (let i = 0; i < STREAKS; i++) { const q = sk[i]; q.z += (r.v * 1.5) * dt; if (q.z > 6) { q.z -= 48; q.a = pr() * 6.28; q.r = 2.4 + pr() * 3.4; } tmpA.set(Math.cos(q.a) * q.r, Math.abs(Math.sin(q.a)) * q.r * 0.8 + 0.2, q.z - 8); eul.set(0, -camH, 0); tmpA.applyEuler(eul).add(V0); M4.makeRotationFromEuler(eul); M4.setPosition(tmpA); streaks.setMatrixAt(i, M4); } streaks.instanceMatrix.needsUpdate = true; }
  trAmt = ez(trAmt, live && r.turbo ? 1 : 0, 6, dt); bike.root.updateMatrixWorld(); bike.tail.getWorldPosition(tmpA); for (let i = TR - 1; i > 0; i--) for (let j = 0; j < 6; j++) trPos[i * 6 + j] = trPos[(i - 1) * 6 + j]; trPos.set([tmpA.x, tmpA.y - 0.05, tmpA.z, tmpA.x, tmpA.y + 0.05, tmpA.z], 0); trGeo.attributes.position.needsUpdate = true; trail.visible = trAmt > 0.05; trail.material.opacity = trAmt * 0.7;

  /* numbers on screen */
  if (mode !== 'title') {
    const m = Math.round(r.v * 1.6); if (m !== hud.mph) $('#mph span').textContent = hud.mph = m;
    hud.shown = r.style < hud.shown ? 0 : Math.min(r.style, hud.shown + Math.max(6, (r.style - hud.shown) * 6 * dt)); const st = Math.round(hud.shown); if (st !== hud.st) $('#score span').textContent = (hud.st = st).toLocaleString();
    $('#prog i').style.transform = `scaleX(${Math.min(1, s / T.finish)})`; $('#bat i').style.transform = `scaleX(${r.bat})`;
    const t = teach(); if (t !== lastTeach) { lastTeach = t; const el = $('#teach'); if (t) el.innerHTML = t; el.classList.toggle('on', !!t); }
    const b = $('#bal'); b.classList.toggle('on', r.wh && r.wt > 0.35); if (r.wh) b.querySelector('.ndl').style.left = Math.max(2, Math.min(98, r.wa / 1.12 * 100)) + '%';
    let kx = 0; for (const p of touches.values()) if (p.steer) kx = Math.max(-1, Math.min(1, (p.x - p.x0) / 58)); if (isTouch) knob.style.transform = `translateX(${kx * 44}px)`;
  }
  flash = Math.max(0, flash - dt * 2.6); $('#flash').style.opacity = calm ? 0 : flash * 0.45;
  snd.ride(r, mode === 'play' || (mode === 'end')); renderer.render(scene, cam);
}

function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(0.1, (now - last) / 1000); last = now; if (dt <= 0) return;
  if (mode === 'pause') return;
  if (mode === 'play' || mode === 'end') simulate(dt);
  draw(Math.min(dt, 0.05));
  if (mode === 'play') { fpsN++; fpsT += dt; slow = slow * 0.97 + (dt > 0.0205 ? 1 : 0) * 0.03; if (slow > 0.45 && quality < 3 && fpsT > 1.5) { quality++; slow = 0; fit(); } }
}
layout(); setMode('title'); draw(0.016);
if (TEST) window.__t = { ride, T, start, step(sec) { for (let i = 0; i < Math.round(sec * 60); i++) simulate(1 / 60 + 1e-9); }, draw() { for (let i = 0; i < 3; i++) draw(1 / 60); }, drawN(n) { for (let i = 0; i < n; i++) { simulate(1 / 60 + 1e-9); draw(1 / 60); } }, press, key, inp, get mode() { return mode; }, get quality() { return quality; }, info: () => renderer.info.render, setQ(q) { quality = q; fit(); }, snd, touches };
else requestAnimationFrame(frame);
