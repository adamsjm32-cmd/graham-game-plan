import * as THREE from 'three';
import { buildTrack, Ride } from './core.js';
import { buildWorld, makeDoors, rng, LANE, LANE_COL } from './world.js';
import { buildRides } from './rides.js';
import { LEVELS, RIDES, PAINTS, LIGHTS, HELMETS } from './levels.js';
import { strategy, choices, standing, Picker, FAST_MS } from './facts.js';
import { makeSound } from './sound.js';
import THUMBS from './thumbs.js';

const $ = q => document.querySelector(q), TEST = /[?&]test=1/.test(location.search), ALL = /[?&]all=1/.test(location.search);
const raw = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window: play on, nothing kept */ } } };
const num = v => v.toLocaleString();

/* ---------- his progress: a list that only grows. Totals are added up from it, so two lists can be joined later ---------- */
const PRE = TEST ? 'ride.test.' : 'ride.';
let log = raw.get(PRE + 'log') || []; if (!Array.isArray(log)) log = [];
const note = e => { log.push(Object.assign({ i: Math.random().toString(36).slice(2, 10), t: Date.now() }, e)); raw.set(PRE + 'log', log); };
const points = () => log.reduce((a, e) => a + (e.p || 0), 0), coins = () => log.reduce((a, e) => a + (e.c || 0), 0);
const owned = (w, name) => log.some(e => e.y === 'buy' && e.w === w && e.n === name);
const me = Object.assign({ bike: 'fang', paint: 'Lime', light: 'Cyan', helmet: 'Cream', place: 0, sound: true, read: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches }, raw.get(PRE + 'me') || {}); const saveMe = () => raw.set(PRE + 'me', me);
const isOpen = i => ALL || points() >= LEVELS[i].need;
const repsSave = () => raw.get('gsg.save');                      // read only: the game never writes to Reps
if (!LEVELS[me.place] || !isOpen(me.place)) me.place = 0;
let isTouch = matchMedia('(pointer: coarse)').matches;

/* ---------- voice: same voice and speed he picked in Reps ---------- */
const Voice = {
  ok: 'speechSynthesis' in window, woke: false,
  wake() { if (!this.ok || this.woke) return; this.woke = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { /* no voice */ } },
  say(t) { if (!this.ok || !me.read) return; try { const s = (repsSave() || {}).settings || {}, all = speechSynthesis.getVoices(), v = all.find(q => q.name === s.voiceName) || all.find(q => /^en[-_]US/i.test(q.lang) && /samantha|ava|allison|google us|aria|jenny/i.test(q.name)) || all.find(q => /^en/i.test(q.lang)); speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/×/g, ' times ').replace(/−/g, ' minus ').replace(/→/g, ', then ').replace(/=/g, ' equals ')); if (v) u.voice = v; u.lang = v ? v.lang : 'en-US'; u.rate = s.voiceRate || 0.9; speechSynthesis.speak(u); } catch (e) { /* no voice */ } },
  hush() { try { if (this.ok) speechSynthesis.cancel(); } catch (e) { /* no voice */ } }
};

/* ---------- drawing setup ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('#title').innerHTML = '<div></div><div class="mid"><h1>Ride</h1><div class="dark">This browser can\u2019t show 3D. Try Safari or Chrome.</div></div>'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping;
const snd = makeSound(); snd.setOn(me.sound); const cam = new THREE.PerspectiveCamera(62, 1, 0.1, 1300);
const bike = buildRides(), doorsA = makeDoors(), doorsB = makeDoors(), ownG = new THREE.Group(); ownG.add(bike.root, doorsA.G, doorsB.G);
const keep = m => { m.userData.keep = true; ownG.add(m); return m; };
const blob = keep(new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), new THREE.MeshBasicMaterial({ color: 0x120f1f, transparent: true, opacity: 0.4, depthWrite: false }))); blob.rotation.order = 'YXZ';
const PUFFS = 80, puffs = keep(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.42, depthWrite: false }), PUFFS)); puffs.frustumCulled = false;
const pf = Array.from({ length: PUFFS }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), k: 1, m: 1 })); let pi = 0; const pr = rng(9), colr = new THREE.Color(); for (let i = 0; i < PUFFS; i++) puffs.setColorAt(i, colr.set(0xffffff));
function puff(pos, vx, vy, vz, size, life, hex) { const q = pf[pi]; q.p.copy(pos); q.v.set(vx + (pr() - 0.5) * 1.6, vy + pr() * 0.8, vz + (pr() - 0.5) * 1.6); q.k = size; q.l = q.m = life; puffs.setColorAt(pi, colr.set(hex)); puffs.instanceColor.needsUpdate = true; pi = (pi + 1) % PUFFS; }
const STREAKS = 26, streaks = keep(new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.04, 5), new THREE.MeshBasicMaterial({ color: 0xfff3dc, transparent: true, opacity: 0.55, depthWrite: false }), STREAKS)); streaks.frustumCulled = false; streaks.visible = false; const sk = Array.from({ length: STREAKS }, (_, i) => ({ z: i * 2.1, a: pr() * 6.28, r: 2.6 + pr() * 3 }));
const TR = 26, trPos = new Float32Array(TR * 6), trGeo = new THREE.BufferGeometry(); trGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3)); { const ix = []; for (let i = 0; i < TR - 1; i++) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } trGeo.setIndex(ix); }
const trail = keep(new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({ color: 0x4df0ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }))); trail.frustumCulled = false; let trAmt = 0;

let T, ride, world, P, level = -1;
function setLook() { const f = (L, n) => (L.find(q => q[0] === n) || L[0])[1]; bike.look(f(PAINTS, me.paint), f(LIGHTS, me.light), f(HELMETS, me.helmet)); trail.material.color.set(f(LIGHTS, me.light)); bike.use(me.bike); if (ride) ride.tune = RIDES.find(q => q.id === bike.id); }
function loadPlace(i) {
  if (i === level) return; level = i; if (world) { world.scene.remove(ownG); world.dispose(); }
  T = buildTrack(LEVELS[i].road); ride = new Ride(T, RIDES.find(q => q.id === me.bike)); world = buildWorld(T, renderer, LEVELS[i].theme); P = world.P; world.scene.add(ownG); world.quality(quality); bike.beam.visible = !!world.theme.night; camInit = false; setLook();
  $('#prog').innerHTML = '<i></i>' + T.pits.map(q => `<u style="left:${q.s / T.finish * 100}%"></u>`).join('');
}

/* ---------- picture quality steps down by itself if the phone struggles ---------- */
let quality = 0; const PX = [2, 1.5, 1.25, 1];
function fit() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, PX[quality])); renderer.setSize(w, h, false); cam.aspect = w / h; if (world) { const on = quality < 2; if (renderer.shadowMap.enabled !== on) { renderer.shadowMap.enabled = on; world.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); } world.quality(quality); } cam.updateProjectionMatrix(); }
addEventListener('resize', fit);

/* ---------- controls ---------- */
const key = {}, fresh = {}, ground = {}, held = {};
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', KeyJ: 'j', KeyZ: 'j', KeyK: 'k', KeyX: 'k', KeyL: 'l', KeyC: 'l' };
const AIR = { up: 'front', down: 'back', left: 'spinL', right: 'spinR', j: 'hands', k: 'whip', jump: 'gainer' };
let mode = 'title', endAt = 0;
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = KEYS[e.code], onBtn = document.activeElement && document.activeElement.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Tab');
  if (k && !(onBtn && mode !== 'play')) e.preventDefault(); if (k && isTouch) { isTouch = false; layout(); }
  if (k) held[k] = true; if (e.repeat) return; wake();
  if (mode === 'title') { if (onBtn) return; if (k === 'left' || k === 'right') { choosePlace(k === 'left' ? -1 : 1); return; } if (k === 'up' || k === 'jump' || e.code === 'Enter') { e.preventDefault(); start(); } return; }
  if (mode === 'end') { if (!onBtn && (k === 'jump' || e.code === 'Enter') && performance.now() - endAt > 700) { e.preventDefault(); start(); } return; }
  if (mode === 'pit') { if (/^(Digit|Numpad)\d$/.test(e.code)) pitKey(e.code.slice(-1)); else if (e.code === 'Backspace') { e.preventDefault(); pitKey('del'); } else if (/Enter$/.test(e.code)) { e.preventDefault(); pitKey('go'); } return; }
  if (mode === 'garage') { if (e.code === 'Escape') closeGarage(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { mode === 'pause' ? resume() : pause(); return; }
  if (mode === 'pause') { if (e.code === 'Enter' && !onBtn) { e.preventDefault(); resume(); } return; }
  if (ask && ask.open) { const n = k === 'left' ? 0 : k === 'up' ? 1 : k === 'right' ? 2 : /^(Digit|Numpad)[123]$/.test(e.code) ? +e.code.slice(-1) - 1 : -1; if (n >= 0) { choose(n); if (k) { key[k] = true; fresh[k] = true; ground[k] = false; } } return; }
  if (k) press(k);
});
function press(k) {
  if (key[k]) return; key[k] = true; fresh[k] = false; ground[k] = !ride.air;
  if (k === 'jump' && !ride.air) { ride.pressJump(); return; }
  if (ride.air && AIR[k]) { if (ride.trick(AIR[k])) fresh[k] = true; }      // only a new press in the air starts a trick
}
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) held[k] = key[k] = fresh[k] = ground[k] = false; });
const touches = new Map(), tEl = $('#touch'), btns = [...document.querySelectorAll('.tb')]; let latch = null;
const letGo = () => { for (const o of [key, fresh, ground]) for (const k in o) o[k] = false; touches.clear(); paintTouch(); };
addEventListener('blur', () => { letGo(); for (const k in held) held[k] = false; if (!TEST) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); pause(); Voice.hush(); snd.quiet(true); } else snd.quiet(mode === 'pause'); });
function wake() { snd.unlock(); Voice.wake(); }

tEl.addEventListener('pointerdown', e => {
  e.preventDefault(); wake(); try { tEl.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
  const p = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), b: null, steer: false, swiped: null, air0: ride.air };
  let best = 1.25; for (const b of btns) { const r = b.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / (r.width / 2); if (d < best) { best = d; p.b = b.dataset.b; } }
  if (!p.b && e.clientX < innerWidth * 0.5) { p.steer = true; for (const q of touches.values()) q.steer = false; }
  touches.set(e.pointerId, p); if (p.b === 'jump') { if (ride.air) { if (ride.trick('gainer')) p.swiped = 'gainer'; } else ride.pressJump(); } if (p.b === 'trick') latch = null; paintTouch();
});
tEl.addEventListener('pointermove', e => {
  const p = touches.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
  if (p.steer) { const m = 74; if (p.x - p.x0 > m) p.x0 = p.x - m; if (p.x0 - p.x > m) p.x0 = p.x + m; }
  else if (ride.air && !p.swiped) { const dx = p.x - p.x0, dy = p.y - p.y0; if (Math.hypot(dx, dy) > 30) { const id = Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? 'front' : 'back') : (dx < 0 ? 'spinL' : 'spinR'); if (ride.trick(id)) p.swiped = id; } }
});
tEl.addEventListener('pointerup', e => { const p = touches.get(e.pointerId); if (!p) return; touches.delete(e.pointerId); wake(); if (p.b === 'trick' && p.air0 && !p.swiped && !p.whip && ride.air) ride.trick('hands'); paintTouch(); });
tEl.addEventListener('pointercancel', e => { touches.delete(e.pointerId); paintTouch(); });
for (const t of ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, e => { if (!e.target.closest || !e.target.closest('button,.sheet,#title,#panel')) e.preventDefault(); }, { passive: false });
const knob = $('#pad i'); function paintTouch() { const on = new Set([...touches.values()].map(p => p.b)); for (const b of btns) b.classList.toggle('on', on.has(b.dataset.b)); }

const inp = { hold: {} };
function readInput() {
  let steer = 0, lean = 0, tr = null, jump = !!key.jump && !fresh.jump, brake = false, turbo = !!key.l; const hold = {};
  if (key.left && !fresh.left) steer -= 1; if (key.right && !fresh.right) steer += 1;
  for (const k in AIR) if (fresh[k] && key[k]) hold[AIR[k]] = true;
  for (const p of touches.values()) {
    if (p.steer) { const d = (p.x - p.x0) / 58; steer = Math.sign(d) * Math.min(1, Math.max(0, Math.abs(d) - 0.08) * 1.1); }
    if (p.b === 'jump') jump = true; if (p.b === 'turbo') turbo = true; if (p.b === 'brake') brake = true;
    if (p.b === 'trick') { if (ride.air) { if (p.air0 && !p.swiped && !p.whip && performance.now() - p.t0 > 190) p.whip = ride.trick('whip') || p.whip; } else if (!p.air0) tr = p; }
    if (p.swiped) hold[p.swiped] = true;
  }
  if (tr) { if (!latch) { if (Math.abs(steer) > 0.45) latch = 'drift'; else if (performance.now() - tr.t0 > 90) latch = 'wheelie'; } lean = Math.max(-1, Math.min(1, (tr.y0 - tr.y) / 46)); } else latch = null;
  Object.assign(inp, { steer, jump, turbo, hold, lean: latch === 'wheelie' ? lean : 0, up: !!key.up && !fresh.up, down: !!key.down && !fresh.down }); inp.pedal = isTouch || inp.up; inp.brake = brake || inp.down;
  inp.wheelie = (key.j && ground.j) || latch === 'wheelie'; inp.drift = (key.k && ground.k) || latch === 'drift'; return inp;
}

/* ---------- small pictures of keys and thumbs ---------- */
const kb = (t, c = '') => `<span class="k ${c}">${t}</span>`, tag = (b, t) => `<span class="tag ${b}">${t}</span>`;
const sw = d => `<svg viewBox="0 0 60 60"><g transform="rotate(${{ up: 0, right: 90, down: 180, left: 270 }[d]} 30 30)"><path d="M30 46V12M16 25 30 11l14 14"/><circle class="f" cx="30" cy="50" r="8"/></g></svg>`;
const slide = `<svg viewBox="0 0 90 60" style="width:72px"><path d="M24 14 8 30l16 16M66 14l16 16-16 16"/><circle class="f" cx="45" cy="30" r="13"/></svg>`;
const G = {
  pedal: () => kb('W', 'hold'), steer: () => isTouch ? slide : kb('A') + kb('D'), brake: () => isTouch ? tag('brake', 'Brake') : kb('S'), jump: () => isTouch ? tag('jump', 'Jump') : kb('Space', 'w'), wheelie: () => isTouch ? tag('trick', 'Hold Trick') : kb('J', 'hold'),
  drift: () => isTouch ? slide + tag('trick', 'Hold Trick') : kb('A') + kb('D') + '<span class="arrow">+</span>' + kb('K', 'hold'), turbo: () => isTouch ? tag('turbo', 'Turbo') : kb('L', 'hold'),
  front: () => isTouch ? sw('up') : kb('W'), back: () => isTouch ? sw('down') : kb('S'), spin: () => isTouch ? sw('left') + sw('right') : kb('A') + kb('D'), hands: () => isTouch ? tag('trick', 'Tap Trick') : kb('J'), whip: () => isTouch ? tag('trick', 'Hold Trick') : kb('K'), gainer: () => isTouch ? tag('jump', 'Jump') : kb('Space', 'w')
};
const then = '<span class="arrow">then</span>', pic = (g, t) => `<span class="g">${g}</span><span>${t}</span>`;
let laps = 0, seen = {}, lastTeach = '';
const EASY_R = [['back', 'Backflip'], ['spin', '360'], ['front', 'Front flip'], ['hands', 'No-hander'], ['whip', 'Tail whip']], BIG_R = [['gainer', 'Gainer'], ['back', 'Hold for a double'], ['spin', 'Hold for 720'], ['front', 'Hold for a double']];
function teach() {
  const s = ride.s; if (mode !== 'play' || ride.finished || ask || ride.lane !== null) return '';
  if (!isTouch && !seen.pedal && s < 80) { if (ride.v > 14) seen.pedal = 1; else return pic(G.pedal(), 'Hold to go'); }
  if (!seen.steer && s < 220) { seen.st = (seen.st || 0) + (Math.abs(ride.steer) > 0.4 ? 1 / 60 : 0); if (seen.st > 0.5) seen.steer = 1; else return pic(G.steer(), 'Steer'); }
  for (let i = 0; i < T.ramps.length; i++) { const r = T.ramps[i], big = r.name === 'big', a = big ? 72 : 62; if (s > r.s0 - a && s < r.s0 + (big ? 45 : 30)) { const L = big ? BIG_R : EASY_R, t = L[((i >> 1) + laps * 2) % L.length]; if ((ride.air && ride.airT > (big ? 0.9 : 0.6)) || ride.rot || ride.grab) return ''; return ride.air ? pic(G[t[0]](), t[1]) : pic(G.jump() + then + G[t[0]](), t[1]); } }
  const c = T.curves.find(q => q.b - q.a > 70 && s > q.a + 4 && s < q.b - 40); if (c && !ride.drift && !seen.drift) return pic(G.drift(), 'Drift');
  const g = T.gates.find(q => q.s0 > s), clear = (!g || g.s0 - s > 60) && Math.abs(T.k(s)) < 0.002 && !T.ramps.some(q => q.s0 - s > -30 && q.s0 - s < 90);
  if (clear && s > 420 && (seen.tips = (seen.tips || 0) + 1) < 700) { if (!seen.wheelie) return ride.wh ? '' : pic(G.wheelie(), 'Wheelie'); if (!seen.turbo && ride.bat > 0.3) return ride.turbo ? '' : pic(G.turbo(), 'Turbo uses battery'); } return '';
}

/* ---------- a question on the road: slows a little, never stops ---------- */
let ask = null, picker = null, asked = 0, rideStats = null, helpTill = 0;
const qEl = $('#q'), qt = $('#qt'), qh = $('#qh'), qb = $('#qb');
/* the picture: one block of dots for each step, with that step's total beside it. Faded rows are the part to take away. */
function dots(f) {
  const s = strategy(f), B = s.split.map((n, i) => ({ n, c: i ? 'b' : '', t: s.split.length > 1 ? n * s.o : '' })); if (s.n === 9) B.push({ n: 1, c: 'x', t: '−' + s.o }); if (s.n === 5) B.push({ n: 5, c: 'x', t: '' });
  return '<div class="blocks">' + B.map(b => `<div><div class="dots" style="grid-template-columns:repeat(${s.o},auto)">${`<i class="${b.c}"></i>`.repeat(b.n * s.o)}</div>${B.some(q => q.t) ? `<span>${b.t}</span>` : ''}</div>`).join('') + '</div>';
}
function openGate(g) {
  const it = picker.next(); g.done = true; ask = { g, it, f: it.f, at: g.a, stage: 'a', pick: -1, pickT: 0, t0: performance.now(), open: true, tried: [] }; qEl.classList.remove('good', 'side'); qh.innerHTML = ''; helpTill = 0;
  popEl.innerHTML = ''; ride.lane = 0; setNums(doorsA, g.a); qt.textContent = `${it.a} × ${it.b}`; Voice.say(`${it.a} × ${it.b}`); if (ride.wh) ride.endWheelie(false); layout();
}
function setNums(door, s) {
  ask.nums = choices(ask.f, Math.random, ask.tried, ask.keep === undefined ? null : ask.keep); ask.pick = -1; ask.open = true; ask.door = door; door.show(T, P, s, ask.nums); qb.className = ''; const names = ['A', 'W', 'D'];
  qb.innerHTML = ask.nums.map((n, i) => `<button data-n="${i}" style="background:${LANE_COL[i]}">${isTouch ? '' : kb(names[i])}${n}</button>`).join('');
}
qb.addEventListener('pointerdown', e => { const b = e.target.closest('[data-n]'); if (b) { e.preventDefault(); wake(); choose(+b.dataset.n); } });
qb.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b && e.detail === 0) choose(+b.dataset.n); });
function choose(n) {
  if (!ask || !ask.open || mode !== 'play' || performance.now() - ask.t0 < 180) return; if (ask.pick !== n) { ask.pick = n; ask.pickT = 0; ask.ms = Math.round(performance.now() - ask.t0); snd.click(); }
  ride.lane = (n - 1) * LANE; ask.door.pick(n); qb.className = 'picked'; [...qb.children].forEach((b, i) => b.classList.toggle('on', i === n));
}
function stepAsk(dt) {
  if (!ask) return; const d = ask.at - ride.s;
  if (ask.open) { if (ask.pick >= 0) ask.pickT += dt; ride.cap = ask.pick >= 0 && ask.pickT > 0.55 ? 17 : Math.min(9.5, Math.max(2.4, (d - 3) / 2.4)); if (d <= 0.4) passDoor(); }
  else if (ask.over) { ride.cap = ask.slow ? 11 : 0; if (ride.s > ask.at + 6 && (!ask.slow || performance.now() > helpTill)) endAsk(); }
}
function passDoor() {
  const f = ask.f, n = ask.pick, right = n >= 0 && ask.nums[n] === f.p, ri = ask.nums.indexOf(f.p); ask.open = false; const st = strategy(f);
  if (right) {
    const first = ask.stage === 'a', r = first ? 1 : 2; finishQ(f, r, 'gate', ask.ms, 0, first ? 10 : 5, first ? 5 : 2); ride.bat = Math.min(1, ride.bat + (first ? 0.08 : 0.05)); ask.door.pick(n, ri); qEl.classList.add('good'); qt.textContent = `${ask.it.a} × ${ask.it.b} = ${f.p}`; qh.innerHTML = ''; ride.v = Math.min(26, Math.max(ride.v, 15) + 4); snd.right(first); flash = 0.8; fovKick = 1; say(first ? pickOne(['Yes!', 'Got it!', 'Nice!']) : 'Fixed it!', first ? '+10 points' : '+5 points', true); ask.over = true;
  } else if (n >= 0 && ask.stage === 'a') {                                            // first miss: a hint, and another set of doors just ahead
    ask.tried.push(ask.nums[n]); ask.keep = ask.nums.find((v, i) => i !== n && v !== f.p); snd.soft(); ask.door.pick(-1); ask.door.hide(); qh.innerHTML = st.hint; Voice.say(st.hint); setNums(doorsB, ask.g.b); ask.stage = 'b'; ask.at = ask.g.b; ask.t0 = performance.now(); ride.lane = 0; return;
  } else {                                                                              // show how it works, keep rolling, and bring it back later
    snd.soft(); finishQ(f, n >= 0 ? 0 : 3, 'gate', ask.ms || Math.round(performance.now() - ask.t0), 0, 1, 0); ask.door.pick(-1, ri); qt.textContent = `${ask.it.a} × ${ask.it.b} = ${f.p}`; qEl.classList.add('side'); qh.innerHTML = st.steps + dots(f); Voice.say(st.steps); helpTill = performance.now() + 5500; ask.over = ask.slow = true;
  }
  qb.innerHTML = '';
}
function endAsk() { doorsA.hide(); doorsB.hide(); ask = null; ride.lane = null; ride.cap = 0; layout(); }
function finishQ(f, r, m, ms, as, p, c) { asked++; picker.result(f, r); note({ y: 'q', k: f.k, m, r, ms, as, p, c, l: level }); rideStats.p += p; rideStats.c += c; if (r === 1) rideStats.first++; rideStats.n++; }
const pickOne = a => a[Math.random() * a.length | 0];

/* ---------- charging stop: he types the answers, and each one fills the battery ---------- */
let pit = null; const pEl = $('#panel');
function stepPit() {
  if (ask || mode !== 'play' || ride.finished) return; const q = T.pits.find(z => !z.done && ride.s > z.s - 74 && ride.s < z.s + 9); if (!q) { if (ride.leaving && Math.abs(ride.x) < 3) { ride.lane = null; ride.leaving = false; layout(); } return; }
  if (ride.air) return; if (ride.lane === null || ride.leaving) { ride.leaving = false; ride.lane = 5.7; if (ride.wh) ride.endWheelie(false); layout(); } const d = q.s - ride.s; ride.cap = Math.max(1.3, d / 1.7);
  if (d < 0.5) { q.done = true; ride.hold = true; ride.cap = 0; ride.v = 0; pit = { i: 0, n: 3, got: 0 }; popEl.innerHTML = ''; setMode('pit'); snd.plug(); nextPit(); }
}
function nextPit() { const it = picker.next(); Object.assign(pit, { it, f: it.f, txt: '', miss: 0, show: false, help: '', good: false, as: it.back || it.state === 'work' ? 1 : 0, t0: performance.now(), lock: false }); if (pit.as) pit.help = dots(it.f); drawPit(); Voice.say(`${it.a} × ${it.b}`); }
function drawPit() {
  pEl.classList.toggle('pic', pit.i < pit.n && /dots/.test(pit.help));
  if (pit.i >= pit.n) { pEl.innerHTML = `<h2>Charged up</h2><div class="cells">${'<i class="f"></i>'.repeat(3)}</div><div class="help" style="margin:auto 0">Battery at ${Math.round(ride.bat * 100)}%. Swap your bike or get back on the road.</div><div class="foot"><button class="dark" style="background:var(--coral);color:#fff" data-a="garage">Garage</button><button class="big" data-a="leave">Ride</button></div>`; return; }
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, 'del', 0, 'go'];
  pEl.innerHTML = `<h2>Charge up</h2><div class="cells">${[0, 1, 2].map(i => `<i class="${i < pit.i ? 'f' : ''}"></i>`).join('')}</div><div class="ask ${pit.good ? 'good' : ''}"><span>${pit.it.a} × ${pit.it.b} =</span><b>${pit.txt}</b></div><div class="help">${pit.help}</div><div class="pad">${keys.map(k => `<button data-k="${k}" class="${k === 'go' ? 'go' : ''}" ${k === 'del' ? 'aria-label="Erase"' : ''}>${k === 'del' ? '⌫' : k === 'go' ? 'Go' : k}</button>`).join('')}</div><div class="duo"><button data-a="hear">Hear it</button><button data-a="showme">Not sure, show me</button></div>`;
}
function pitKey(k) {
  if (!pit || pit.i >= pit.n) { if (k === 'go') leavePit(); return; } if (pit.lock) return;
  if (k === 'del') pit.txt = pit.txt.slice(0, -1); else if (k !== 'go') { if (pit.txt.length < 3) pit.txt += k; }
  if (k !== 'go') { snd.click(); const b = pEl.querySelector('.ask b'); if (b) b.textContent = pit.txt; return; }
  if (!pit.txt) return; const st = strategy(pit.f);
  if (+pit.txt === pit.f.p) {
    const r = pit.show ? (pit.asked ? 3 : 0) : pit.miss ? 2 : 1, ms = pit.ms || Math.round(performance.now() - pit.t0); finishQ(pit.f, r, 'type', ms, pit.as, r === 1 ? 10 : r === 2 ? 5 : 2, r === 1 ? 5 : r === 2 ? 2 : 1);
    ride.bat = Math.min(1, ride.bat + (r === 1 ? 0.3 : r === 2 ? 0.2 : 0.12)); pit.good = pit.lock = true; pit.help = r === 1 ? (ms <= FAST_MS && !pit.as ? 'Fast!' : 'Yes!') : 'You got it.'; snd.right(r === 1); drawPit(); const me0 = pit; setTimeout(() => { if (pit !== me0) return; pit.i++; if (pit.i >= pit.n) { ride.bat = Math.max(ride.bat, 0.5); snd.full(); drawPit(); } else nextPit(); }, TEST ? 30 : 750);
  } else if (!pit.miss && !pit.show) { pit.miss = 1; pit.ms = Math.round(performance.now() - pit.t0); pit.txt = ''; pit.help = st.hint; snd.soft(); Voice.say(st.hint); drawPit(); }
  else { pit.show = true; pit.txt = ''; pit.help = st.steps + dots(pit.f) + 'Now you type it.'; snd.soft(); Voice.say(st.steps + '. Now you type it.'); drawPit(); }
}
function showMe() { if (pit.lock) return; if (!pit.miss) pit.asked = true; pit.ms = pit.ms || Math.round(performance.now() - pit.t0); pit.show = true; pit.txt = ''; const st = strategy(pit.f); pit.help = st.steps + dots(pit.f) + 'Now you type it.'; Voice.say(st.steps + '. Now you type it.'); drawPit(); }
function leavePit() { pit = null; ride.hold = false; ride.lane = 0; ride.leaving = true; ride.v = 4; setMode('play'); snd.turbo(); last = performance.now(); }

/* ---------- garage ---------- */
let tab = 'bike', back = 'title', gNote = '';
function resetPose() { for (const k in vis) vis[k] = 0; }
function openGarage(from) { resetPose(); back = from; gNote = ''; setMode('garage'); drawGarage(); }
function closeGarage() { if (back === 'pit') { setMode('pit'); drawPit(); } else { setMode('title'); } }
function drawGarage() {
  pEl.classList.remove('pic');
  const tabs = [['bike', 'Ride'], ['paint', 'Paint'], ['light', 'Lights'], ['helmet', 'Helmet']], L = { paint: PAINTS, light: LIGHTS, helmet: HELMETS }[tab];
  const body = tab === 'bike' ? `<div class="bikes">${RIDES.map(r => `<button data-bike="${r.id}" class="${me.bike === r.id ? 'on' : ''}">${r.name}<small>${r.kind}. ${r.say}</small></button>`).join('')}</div>`
    : `<div class="sw">${L.map(([n, c, cost]) => `<button data-sw="${n}" class="${me[tab] === n ? 'on' : ''}"><u style="background:${c}"></u>${n}<small>${!cost || owned(tab, n) ? '&nbsp;' : cost + ' coins'}</small></button>`).join('')}</div>`;
  pEl.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><h2>Garage</h2><span class="coins">${num(coins())}</span></div><div class="tabs">${tabs.map(t => `<button data-tab="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div>${body}<div class="note">${gNote}</div><div class="foot"><button class="big" data-a="gdone">Done</button></div>`;
}
pEl.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; wake(); const d = b.dataset;
  if (d.k !== undefined) { pitKey(d.k); return; } snd.click();
  if (d.a === 'hear') Voice.say(`${pit.it.a} × ${pit.it.b}`); else if (d.a === 'showme') showMe(); else if (d.a === 'garage') openGarage('pit'); else if (d.a === 'leave') leavePit(); else if (d.a === 'gdone') closeGarage();
  else if (d.tab) { tab = d.tab; gNote = ''; drawGarage(); } else if (d.bike) { me.bike = d.bike; saveMe(); setLook(); drawGarage(); }
  else if (d.sw) { const it = { paint: PAINTS, light: LIGHTS, helmet: HELMETS }[tab].find(q => q[0] === d.sw); if (it[2] && !owned(tab, it[0])) { const have = coins(); if (have < it[2]) { gNote = `${it[0]} needs ${it[2] - have} more coins. Right answers earn them.`; drawGarage(); return; } note({ y: 'buy', w: tab, n: it[0], c: -it[2] }); snd.right(true); gNote = `${it[0]} is yours.`; } else gNote = ''; me[tab] = it[0]; saveMe(); setLook(); drawGarage(); }
});

/* ---------- screens ---------- */
function layout() { document.body.classList.toggle('touch', isTouch); tEl.hidden = !(isTouch && mode === 'play' && !ask && ride && ride.lane === null); qEl.hidden = !(ask && mode === 'play'); document.body.classList.toggle('asking', !qEl.hidden); lastTeach = null; if (tEl.hidden) { touches.clear(); paintTouch(); } if (mode === 'title') { const g = $('#go'); if (g) g.textContent = isTouch ? 'Tap to ride' : 'Press W to ride'; } }
function setMode(m) { mode = m; $('#title').hidden = m !== 'title'; $('#hud').hidden = m === 'title' || m === 'garage'; $('#pause').style.visibility = m === 'play' ? 'visible' : 'hidden'; $('#score').style.visibility = m === 'pit' ? 'hidden' : 'visible'; $('#card').hidden = !(m === 'pause' || m === 'end'); pEl.hidden = !(m === 'pit' || m === 'garage'); if (m !== 'play') { $('#teach').classList.remove('on'); $('#next').classList.remove('on'); } if (m === 'title') { ride.reset(); drawTitle(); } layout(); snd.quiet(m === 'pause'); }
function drawTitle() {
  const p = points(); $('#title').innerHTML = `<div class="top"><span class="coins">${num(coins())}</span><button class="dark" data-a="garage">Garage</button></div><div class="mid"><h1>Ride</h1><button id="go" class="big" data-a="go"></button></div><div class="places">${LEVELS.map((L, i) => { const o = isOpen(i); return `<button class="place ${i === me.place ? 'on' : ''}" data-p="${i}" ${o ? '' : 'disabled'}>${THUMBS[L.id] ? `<img alt="" src="${THUMBS[L.id]}">` : ''}<span>${L.name}<em>${o ? `Level ${i + 1} ${L.to}` : `Level ${i + 1}: ${num(p)} of ${L.need} points`}</em>${o ? '' : `<div class="meter"><i style="width:${Math.min(100, p / L.need * 100)}%"></i></div>`}</span></button>`; }).join('')}</div>`; layout();
}
function choosePlace(d) { let i = me.place; do { i = (i + d + LEVELS.length) % LEVELS.length; } while (!isOpen(i)); me.place = i; saveMe(); drawTitle(); }
$('#title').addEventListener('click', e => { const b = e.target.closest('button'); wake(); if (!b) return; if (b.dataset.p !== undefined) { me.place = +b.dataset.p; saveMe(); start(); } else if (b.dataset.a === 'garage') { snd.click(); openGarage('title'); } else start(); });
function go() {
  loadPlace(me.place); ride.reset(); setLook(); for (const q of [...T.gates, ...T.pits]) q.done = false; ask = null; pit = null; doorsA.hide(); doorsB.hide(); picker = new Picker(standing(repsSave(), log), level); resetPose(); rideStats = { p: 0, c: 0, first: 0, n: 0, before: points() }; letGo(); camInit = false; $('#pop').innerHTML = ''; fpsN = fpsT = 0; hud.shown = 0; if (document.activeElement) document.activeElement.blur(); setMode('play'); last = performance.now(); if (held.up) press('up');
}
function start() { if (me.place !== level && !TEST) { $('#load').hidden = false; $('#title').hidden = true; $('#card').hidden = true; mode = 'load'; setTimeout(() => { go(); draw(0.016); $('#load').hidden = true; last = performance.now(); }, 60); } else go(); }
function pause() { if (mode !== 'play' || ride.finished) return; Voice.hush(); setMode('pause'); movesCard(); }
function resume() { letGo(); setMode('play'); last = performance.now(); if (ask) ask.t0 += 0; }
function movesCard() {
  const M = [['Steer', G.steer()], ['Jump', G.jump()], ['Wheelie', G.wheelie()], ['Drift', G.drift()], ['Turbo', G.turbo()], ['Brake', G.brake()], ['Backflip', G.jump() + then + G.back()], ['Front flip', G.jump() + then + G.front()], ['Gainer', G.jump() + then + G.gainer()], ['360', G.jump() + then + G.spin()], ['No-hander', G.jump() + then + G.hands()], ['Tail whip', G.jump() + then + G.whip()]];
  $('#card').innerHTML = `<div class="sheet"><h2>Moves</h2><div class="moves">${M.map(m => `<div><span>${m[0]}</span><span class="g">${m[1]}</span></div>`).join('')}</div><div class="row bar"><button class="big" data-a="resume">Keep riding</button><button class="ghost" data-a="home">Places</button><button class="tog" data-a="sound">Sound <b>${me.sound ? 'on' : 'off'}</b></button><button class="tog" data-a="read">Read aloud <b>${me.read ? 'on' : 'off'}</b></button><button class="tog" data-a="calm">Less motion <b>${me.calm ? 'on' : 'off'}</b></button></div></div>`;
}
function endCard() {
  const b = ride.best, p = points(), fps = fpsT > 0 ? Math.round(fpsN / fpsT) : 0, opened = LEVELS.findIndex((L, i) => L.need > rideStats.before && L.need <= p), nxt = LEVELS.find(L => L.need > p), rows = [['Points', '+' + rideStats.p], ['Coins', '+' + rideStats.c]]; if (b) rows.push(['Best trick', b.names.join(' + ')]); if (ride.wheelieBest) rows.push(['Longest wheelie', ride.wheelieBest.toFixed(1) + ' seconds']); rows.push(['Style', num(ride.style)]);
  $('#card').innerHTML = `<div class="sheet finish"><h2>${opened > 0 ? LEVELS[opened].name + ' is open!' : 'You made it ' + LEVELS[level].to + '!'}</h2><div class="stats">${rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div>${opened <= 0 && nxt ? `<div class="sm">${nxt.name}: ${num(p)} of ${nxt.need} points</div><div class="meter"><i style="width:${p / nxt.need * 100}%"></i></div>` : ''}<div class="row">${opened > 0 ? `<button class="big" data-a="open" data-p="${opened}">Go there</button><button class="ghost" data-a="again">Ride again</button>` : `<button class="big" data-a="again">Ride again</button><button class="ghost" data-a="home">Places</button>`}</div><div class="sm">Picture speed: ${fps} frames a second</div></div>`;
}
$('#card').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; wake(); snd.click(); if (a === 'resume') resume(); else if (a === 'home') { ask = null; doorsA.hide(); doorsB.hide(); setMode('title'); } else if (a === 'again') { if (performance.now() - endAt > 450) start(); } else if (a === 'open') { me.place = +b.dataset.p; saveMe(); start(); } else { me[a] = !me[a]; saveMe(); if (a === 'sound') snd.setOn(me.sound); if (!me.read) Voice.hush(); movesCard(); } });
$('#pause').addEventListener('click', () => { wake(); pause(); });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !isTouch) { isTouch = true; layout(); } });

/* ---------- what happens on each event ---------- */
const popEl = $('#pop'); let shake = 0, flash = 0, thud = 0, fovKick = 0;
function say(a, b, soft) { popEl.innerHTML = `<div class="${soft ? 'soft' : ''}">${a}${b ? `<b>${b}</b>` : ''}</div>`; }
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), dustC = () => T.paved(ride.s) ? 0xcfc8cc : world.theme.dirt[2];
function dust(n, size, up = 0.6) { P(ride.s, ride.x, ride.y - T.elev(ride.s) + 0.15, tmpA); const th = T.theta(ride.s), hex = dustC(); for (let i = 0; i < n; i++) puff(tmpA, Math.sin(th) * ride.v * 0.25, up, -Math.cos(th) * ride.v * 0.25, size * (0.6 + pr() * 0.7), 0.5 + pr() * 0.4, hex); }
function on(e) {
  if (e.type === 'launch') { for (const p of touches.values()) if (!p.steer) { p.x0 = p.x; p.y0 = p.y; } if (e.hop) snd.hop(); else { snd.lip(); if (e.pop) { snd.pop(); say('Great jump!', '', true); } } dust(4, 0.4); }
  else if (e.type === 'trick') snd.whoosh(); else if (e.type === 'around') snd.around();
  else if (e.type === 'land') { for (const k in fresh) fresh[k] = false; thud = 1; dust(e.airT > 0.9 ? 12 : 4, e.airT > 0.9 ? 0.75 : 0.4, 1.4); snd.thump(Math.min(1, e.airT / 1.6)); if (e.names.length) { snd.clean(e.count + e.mult); say(e.names.join(' + '), '+' + num(e.pts) + (e.mult > 1 ? `  combo ×${e.mult}` : '')); flash = 0.75; fovKick = 1; } if (!me.calm) shake = Math.min(0.5, e.airT * 0.22); }
  else if (e.type === 'wobble') { for (const k in fresh) fresh[k] = false; snd.thump(0.6); snd.wobble(); dust(10, 0.7, 1.2); say('Whoa! Saved it', '', true); if (!me.calm) shake = 0.45; }
  else if (e.type === 'wheelie') { seen.wheelie = 1; say(e.t.toFixed(1) + ' second wheelie', '+' + e.pts, true); snd.pop(); } else if (e.type === 'bonk') { snd.thump(0.5); thud = 0.8; }
  else if (e.type === 'snap') { seen.drift = 1; snd.snap(); say('Drift', '+' + e.pts, true); fovKick = 0.7; } else if (e.type === 'carve') { snd.pop(); say('Clean line', '+' + e.pts, true); }
  else if (e.type === 'turbo') { seen.turbo = 1; snd.turbo(); fovKick = 1; } else if (e.type === 'low') snd.low(); else if (e.type === 'empty') { snd.low(); say('Battery empty', 'Roll to the charger', true); }
  else if (e.type === 'finish') { laps++; note({ y: 'ride', l: level, st: ride.style, tm: Math.round(ride.time), b: me.bike, n: rideStats.n, f: rideStats.first }); snd.finish(); flash = 1; say('You made it!', ''); setTimeout(() => { if (mode === 'play' && ride.finished) { endAt = performance.now(); popEl.innerHTML = ''; hud.shown = ride.style; setMode('end'); endCard(); } }, TEST ? 200 : 2300); }
}

/* ---------- every frame ---------- */
let last = performance.now(), acc = 0, camInit = false, fpsN = 0, fpsT = 0, slow = 0, hist = 0, spinW = 0, crank = 0, clock = 0; const vis = { lean: 0, wh: 0, pitch: 0, tuck: 0, hands: 0, bob: 0, yaw: 0, fast: 0, shift: 0, gain: 0, air: 0 };
const camP = new THREE.Vector3(), camL = new THREE.Vector3(), M4 = new THREE.Matrix4(), QI = new THREE.Quaternion(), SV = new THREE.Vector3(), V0 = new THREE.Vector3(), ez = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
let camSide = 0.3, camH = 0, camLift = 0, camBack = 0, camFov = 62, camRoll = 0, orb = 2.45; const hud = { mph: -1, st: -1, shown: 0 };
function simulate(dt) {
  acc = Math.min(acc + dt, 0.06); const h = 1 / 120;
  while (acc >= h) { acc -= h; if (!ask && !ride.air && !ride.finished && mode === 'play') { const g = T.gates.find(q => !q.done && ride.s >= q.s0 && ride.s < q.s0 + 60); if (g) openGate(g); } stepAsk(h); stepPit(); if (mode !== 'play' && mode !== 'end') break; ride.step(readInput(), h); if (ride.events.length) for (const e of ride.events.splice(0)) on(e); }
}
function draw(dt) {
  clock += dt; const r = ride, s = r.s, th = T.theta(s), grounded = !r.air, live = mode === 'play' || mode === 'end', still = mode === 'title' || mode === 'pit' || mode === 'garage';
  spinW += r.v * dt / bike.r; const pedaling = live && r.v > 1 && !r.air && !r.drift && !r.wh && !r.finished && bike.id === 'switchback'; crank += (pedaling ? Math.min(9, 2.5 + r.v * 0.42) : 0) * dt;
  const slopeA = Math.atan(T.slope(s) + (grounded ? T.rampSlope(s) : 0)), pt = grounded ? slopeA : Math.max(-0.35, Math.min(0.5, Math.atan2(r.vy, Math.max(8, r.v)) * 0.7)); vis.pitch = ez(vis.pitch, pt, grounded ? 16 : 5, dt); vis.wh = r.wh ? r.wa : ez(vis.wh, 0, 11, dt);
  vis.lean = ez(vis.lean, grounded ? r.steer * (0.34 + Math.min(0.2, r.v * 0.008)) * (r.hold ? 0 : 1) + r.slide * 0.3 : r.steer * 0.12, 9, dt); vis.yaw = ez(vis.yaw, r.psi * 0.9 + r.slide, 12, dt); vis.shift = ez(vis.shift, r.steer, 7, dt); thud = Math.max(0, thud - dt * 4.2); const spin = r.rot ? r.rot.a : 0, gn = r.rot && r.rot.id === 'gainer';
  vis.tuck = ez(vis.tuck, (r.rot && !gn ? 0.9 : r.air ? 0.35 : r.turbo ? 0.75 : r.pop ? 1 : 0.12) + thud * 1.1, 14, dt); vis.fast = ez(vis.fast, r.turbo ? 1 : r.v / 30, 5, dt); vis.hands = ez(vis.hands, r.grab && r.grab.id === 'hands' && r.grab.t < r.grab.dur * 0.78 ? 1 : 0, 17, dt); vis.gain = ez(vis.gain, gn && spin < 5.1 ? 1 : 0, gn ? 12 : 14, dt); vis.air = ez(vis.air, r.air ? 1 : 0, 9, dt);
  const wh = r.grab && r.grab.id === 'whip' ? Math.min(1, r.grab.t / r.grab.dur) : 0, whipE = wh * wh * (3 - 2 * wh); vis.bob = pedaling ? Math.sin(crank * 2) * 0.018 : still ? Math.sin(clock * 1.7) * 0.007 : (grounded && r.v > 3 ? Math.sin(clock * 21) * 0.0035 : 0); const wob = r.wobble > 0 ? Math.sin(clock * 26) * r.wobble * 0.2 : 0;
  P(s, r.x, r.y - T.elev(s) + 0.04 + (Math.abs(r.x) > 5 && r.hold ? 0.05 : 0), V0); bike.root.position.copy(V0); bike.root.rotation.set(vis.pitch, -th - vis.yaw, -vis.lean + wob * 0.5);
  const e = spin > 0 ? spin - Math.sin(spin) * 0.18 : 0; bike.com.rotation.set(0, 0, 0); if (r.rot) { if (r.rot.axis === 'pitch') bike.com.rotation.x = e * r.rot.dir; else { bike.com.rotation.y = e * r.rot.dir; bike.com.rotation.z = Math.sin(spin / 2) * -0.35 * r.rot.dir; } }
  bike.pose({ crank, wheelSpin: spinW, steer: still ? 0.25 : grounded ? r.steer * 0.7 - r.slide * 1.3 : r.steer * 0.3, wheelie: vis.wh, tuck: Math.min(1.5, vis.tuck), hands: vis.hands, whip: whipE, bat: r.bat, bob: vis.bob, wobble: wob, shift: vis.shift, fast: vis.fast, gain: vis.gain, air: vis.air });
  bike.mats.tail.color.set(inp.brake && grounded && live && !r.wh ? 0xff6a50 : 0xd8261c); bike.beam.visible = !!world.theme.night && grounded && !r.wh && Math.abs(spin) < 0.01;
  const gy = T.ground(s), hgt = r.y - gy, sh = quality < 2; P(s, r.x, gy - T.elev(s) + 0.075, blob.position); blob.rotation.set(-Math.PI / 2 + slopeA, -th - vis.yaw, 0); blob.material.opacity = sh ? 0.16 + Math.min(0.3, hgt * 0.35) : 0.42; { const z = 1 + Math.min(0.7, hgt * 0.14); blob.scale.set(0.55 * z, 1.45 * z, 1); }
  if (live && grounded && (r.drift || r.off || (r.v > 16 && !T.paved(s))) && (hist += dt) > (r.drift ? 0.02 : 0.05)) { hist = 0; tmpB.set(0, 0.12, 0.62).applyQuaternion(bike.root.quaternion).add(V0); puff(tmpB, Math.sin(th) * r.v * 0.22, 0.7, -Math.cos(th) * r.v * 0.22, r.drift ? 0.95 : 0.42, r.drift ? 0.8 : 0.55, dustC()); }
  for (let i = 0; i < PUFFS; i++) { const p = pf[i]; if (p.l > 0) { p.l -= dt; p.p.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - 1.8 * dt); const u = 1 - p.l / p.m, k = p.l > 0 ? p.k * (0.35 + u * 1.3) * (1 - u * u * u) : 0; M4.compose(p.p, QI.identity(), SV.set(k, k, k)); } else M4.makeScale(0, 0, 0); puffs.setMatrixAt(i, M4); } puffs.instanceMatrix.needsUpdate = true;

  /* camera */
  const port = cam.aspect < 0.9; let want = th + r.psi * 0.45 + r.slide * 0.28; if (!camInit) { camH = want; camLift = r.y; camBack = 5; }
  camH = ez(camH, want, 7, dt); camLift = ez(camLift, r.y, r.air ? 5 : 11, dt); camBack = ez(camBack, (port ? 5.6 : 4.4) + (r.air ? Math.min(1.3, 0.5 + r.airT * 0.9) : 0) + (r.turbo ? 0.35 : 0) + (r.wh ? 0.5 : 0) + (ask ? 1.5 : 0), 4, dt);
  if (still) {
    const g = mode === 'garage', pp = mode === 'pit', base = -th; orb = g ? orb + dt * 0.35 : pp ? 3.9 + Math.sin(clock * 0.2) * 0.16 : 2.5 + Math.sin(clock * 0.16) * 0.6; const a = orb + base, d = (port ? (mode === 'title' ? 7.2 : 6.7) : g ? 3.7 : pp ? 5.9 : 4.1); camP.set(V0.x + Math.sin(a) * d, V0.y + (pp ? 1.7 : 1.15), V0.z + Math.cos(a) * d); cam.position.copy(camP); camL.copy(V0); camL.y += 0.86; cam.up.set(0, 1, 0); cam.lookAt(camL); cam.fov = port ? 50 : 40;
    const W = innerWidth, H2 = innerHeight; if (port) cam.setViewOffset(W, H2, 0, H2 * (mode === 'title' ? 0.05 : 0.27), W, H2); else cam.setViewOffset(W, H2, W * (mode === 'title' ? -0.19 : 0.2), H2 * (mode === 'title' ? 0.08 : 0), W, H2); cam.updateProjectionMatrix(); camInit = false;
  } else {
    if (cam.view && cam.view.enabled) cam.clearViewOffset(); camSide = ez(camSide, ask ? 0 : r.wh ? 1.7 : r.air ? 1.25 : 0.3, 4, dt); const sd = camSide - (ask ? r.x * 0.55 : 0); camP.set(V0.x - Math.sin(camH) * camBack + Math.cos(camH) * sd, camLift + (port ? 2.3 : 1.95) + (ask ? 0.5 : 0), V0.z + Math.cos(camH) * camBack + Math.sin(camH) * sd);
    const floor = T.ground(Math.max(0, s - camBack)) + 0.9; if (camP.y < floor) camP.y = floor; const ox = ask ? -r.x * 0.55 : 0; camL.set(V0.x + Math.sin(camH) * 5 + Math.cos(camH) * ox, (camLift * 0.45 + r.y * 0.55) + 1.05 + (ask ? 0.5 : 0) + T.slope(Math.min(T.n, s + 8)) * 3, V0.z - Math.cos(camH) * 5 + Math.sin(camH) * ox);
    if (shake > 0) { shake = Math.max(0, shake - dt * 1.7); camP.y += Math.sin(clock * 71) * shake * 0.2; camP.x += Math.sin(clock * 57) * shake * 0.12; }
    cam.position.copy(camP); camRoll = ez(camRoll, me.calm || ask ? 0 : -vis.lean * 0.16, 6, dt); cam.up.set(Math.cos(camH) * -Math.sin(camRoll), Math.cos(camRoll), Math.sin(camH) * -Math.sin(camRoll)); cam.lookAt(camL);
    fovKick = Math.max(0, fovKick - dt * 2); const f = (port ? 78 : 60) + (me.calm ? 0 : Math.max(0, r.v - 10) * 0.55 + (r.turbo ? 9 : 0) + fovKick * 4); camFov = ez(camInit ? camFov : f, f, 5, dt); cam.fov = camFov; cam.updateProjectionMatrix(); camInit = true;
  }
  world.update(cam, V0, dt);
  streaks.visible = !me.calm && live && r.v > 21; if (streaks.visible) { for (let i = 0; i < STREAKS; i++) { const q = sk[i]; q.z += (r.v * 1.5) * dt; if (q.z > 6) { q.z -= 48; q.a = pr() * 6.28; q.r = 2.4 + pr() * 3.4; } tmpA.set(Math.cos(q.a) * q.r, Math.abs(Math.sin(q.a)) * q.r * 0.8 + 0.2, q.z - 8); eul.set(0, -camH, 0); tmpA.applyEuler(eul).add(V0); M4.makeRotationFromEuler(eul); M4.setPosition(tmpA); streaks.setMatrixAt(i, M4); } streaks.instanceMatrix.needsUpdate = true; }
  trAmt = ez(trAmt, live && r.turbo ? 1 : 0, 6, dt); bike.root.updateMatrixWorld(); bike.com.localToWorld(tmpA.copy(bike.tailAt).setY(bike.tailAt.y - 0.98)); for (let i = TR - 1; i > 0; i--) for (let j = 0; j < 6; j++) trPos[i * 6 + j] = trPos[(i - 1) * 6 + j]; trPos.set([tmpA.x, tmpA.y - 0.05, tmpA.z, tmpA.x, tmpA.y + 0.05, tmpA.z], 0); trGeo.attributes.position.needsUpdate = true; trail.visible = trAmt > 0.05; trail.material.opacity = trAmt * 0.7;

  if (mode !== 'title' && mode !== 'garage') {
    const m = Math.round(r.v * 1.6); if (m !== hud.mph) $('#mph span').textContent = hud.mph = m; hud.shown = r.style < hud.shown ? 0 : Math.min(r.style, hud.shown + Math.max(6, (r.style - hud.shown) * 6 * dt)); const st = Math.round(hud.shown); if (st !== hud.st) $('#score span').textContent = num(hud.st = st);
    $('#prog i').style.transform = `scaleX(${Math.min(1, s / T.finish)})`; $('#bat i').style.transform = `scaleX(${r.bat})`; $('#bat').classList.toggle('low', r.bat < 0.2);
    const t = teach(); if (t !== lastTeach) { lastTeach = t; const el = $('#teach'); if (t) el.innerHTML = t; el.classList.toggle('on', !!t); }
    const nx = T.pits.find(q => !q.done), low = mode === 'play' && r.bat < 0.25 && nx && !ask && r.lane === null; $('#next').classList.toggle('on', !!low); if (low) $('#next').textContent = `Charger ${Math.max(0, Math.round((nx.s - s) / 10) * 10)} m`;
    const b = $('#bal'); b.classList.toggle('on', r.wh && r.wt > 0.35); if (r.wh) b.querySelector('.ndl').style.left = Math.max(2, Math.min(98, r.wa / 1.12 * 100)) + '%'; let kx = 0; for (const p of touches.values()) if (p.steer) kx = Math.max(-1, Math.min(1, (p.x - p.x0) / 58)); if (isTouch) knob.style.transform = `translateX(${kx * 44}px)`;
  }
  flash = Math.max(0, flash - dt * 2.6); $('#flash').style.opacity = me.calm ? 0 : flash * 0.45; snd.ride(r, live); renderer.render(world.scene, cam);
}
function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(0.1, (now - last) / 1000); last = now; if (dt <= 0 || mode === 'pause' || mode === 'load') return;
  if (mode === 'play' || mode === 'end') simulate(dt); draw(Math.min(dt, 0.05));
  if (mode === 'play') { fpsN++; fpsT += dt; slow = slow * 0.97 + (dt > 0.0205 ? 1 : 0) * 0.03; if (slow > 0.45 && quality < 3 && fpsT > 1.5) { quality++; slow = 0; fit(); } }
}
async function boot() { try { await document.fonts.load('italic 800 40px Ride', 'RIDE 0123'); } catch (e) { /* use the backup font */ } fit(); loadPlace(me.place); fit(); setMode('title'); draw(0.016); $('#load').hidden = true; last = performance.now(); if (!TEST) requestAnimationFrame(frame); }
$('#load').hidden = false; const ready = boot();
if (TEST) window.__t = { ready, get ride() { return ride; }, get T() { return T; }, start, go(i) { me.place = i; loadPlace(i); go(); }, step(sec) { for (let i = 0; i < Math.round(sec * 60); i++) if (mode === 'play' || mode === 'end') simulate(1 / 60 + 1e-9); }, drawN(n) { const R0 = renderer.render; for (let i = 0; i < n; i++) { renderer.render = i < n - 1 ? () => { } : R0; if (mode === 'play' || mode === 'end') simulate(1 / 60 + 1e-9); draw(1 / 60); } }, press, key, inp, me, setLook, openGarage, choose, get ask() { return ask; }, get pit() { return pit; }, get log() { return log; }, get mode() { return mode; }, get picker() { return picker; }, set tab(v) { tab = v; }, info: () => renderer.info.render, points, coins, touches, renderer };
