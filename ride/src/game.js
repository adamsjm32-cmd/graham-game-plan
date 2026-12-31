import * as THREE from 'three';
import { buildTrack, Ride } from './core.js';
import { buildWorld, makeDoors, LANE, LANE_COL } from './world.js';
import { rng, common } from './tex.js';
import { Pipeline, TIERS } from './fx.js';
import { placeObstacles, placeBursts, KINDS } from './obstacles.js';
import { makeBursts } from './burst.js';
import { makeTrail } from './trail.js';
import { makeFireworks } from './fireworks.js';
import { makeProps } from './props.js';
import { parentView } from './parent.js';
import { readCopy, writeCopy, join } from './store.js';
import { buildRides } from './rides.js';
import { LEVELS, BY_N, RIDES, PAINTS, LIGHTS } from './levels.js';
import { COLORS, HELMETS, TOPS, SHIRTS, PANTS, FITS, costOf, tidy, surprise } from './gear.js';
import { FACTS, strategy, FAST_MS } from './facts.js';
import { WORDS, hintFor, say as beatsOf, tiles } from './words.js';
import { SUMS, typed, fmt } from './sums.js';
import { SPELL } from './spell.js';
import { Mix, SKILLS, SKILL, START, DEFAULTS, DEFAULTS_ALL, startHis, optionsOf, problem, isMath, bank, itemOf } from './learn.js';
import { Speller } from './speller.js';
import { makeSpellGate } from './spellgate.js';
import { makeSound } from './sound.js';
import THUMBS from './thumbs.js';

const $ = q => document.querySelector(q), TEST = /[?&]test=1/.test(location.search), ALL = /[?&]all=1/.test(location.search), FULL = /[?&]full=1/.test(location.search), FORCE = +(/[?&]q=(\d)/.exec(location.search) || [0, -1])[1];
const raw = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window: play on, nothing kept */ } } };
const num = v => v.toLocaleString();
/* two editions of the same game. "all" is for anyone: it asks for a grade, and never looks for Reps. */
const ALLRIDERS = document.documentElement.dataset.edition === 'all' || (TEST && /[?&]pub=1/.test(location.search));

/* ---------- his progress: a list that only grows. Totals are added up from it, so two lists can be joined later ---------- */
const PRE = TEST ? 'ride.test.' : 'ride.';
let log = raw.get(PRE + 'log');
if (!Array.isArray(log)) { log = []; let txt = null; try { txt = localStorage.getItem(PRE + 'log'); } catch (e) { /* private window */ }      // damaged save: keep a copy, then use every entry that still reads
  if (txt) { try { localStorage.setItem(PRE + 'log.old', txt); } catch (e) { /* full */ } for (const m of txt.match(/\{[^{}]*\}/g) || []) try { const q = JSON.parse(m); if (q.y) log.push(q); } catch (e) { /* skip that one */ } } }
addEventListener('storage', e => { if (e.key !== PRE + 'log' || !e.newValue) return; try { log = join(log, JSON.parse(e.newValue)); } catch (x) { /* leave it */ } });      // open in two windows: keep both
try { if (navigator.storage && navigator.storage.persist && !TEST) navigator.storage.persist().catch(() => { }); } catch (e) { /* fine */ }
const note = e => { log.push(Object.assign({ i: Math.random().toString(36).slice(2, 10), t: Date.now() }, e)); const now = raw.get(PRE + 'log'); if (Array.isArray(now) && now.length >= log.length) log = join(log, now); raw.set(PRE + 'log', log); writeCopy(PRE + 'log', log); };
const points = () => log.reduce((a, e) => a + (e.p || 0), 0), coins = () => log.reduce((a, e) => a + (e.c || 0), 0);
const owned = (w, name) => log.some(e => e.y === 'buy' && e.w === w && e.n === name);
const me = Object.assign({ bike: 'fang', paint: 'Lime', light: 'Cyan', look: null, helmet: 'Cream', at: '', plan: {}, grade: 0, sound: true, music: true, motor: true, read: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches }, raw.get(PRE + 'me') || {}); const saveMe = () => { raw.set(PRE + 'me', me); writeCopy(PRE + 'me', { ...me }); };
/* fill in anything the second copy has that the first one lost */
async function recover() { const slow = new Promise(ok => setTimeout(() => ok([]), 1500)), [l, m] = await Promise.race([Promise.all([readCopy(PRE + 'log'), readCopy(PRE + 'me')]), slow]); const all = join(log, l); if (all !== log) { log = all; raw.set(PRE + 'log', log); } else if (log.length && (!l || l.length < log.length)) writeCopy(PRE + 'log', log); if (m && !raw.get(PRE + 'me')) { Object.assign(me, m); raw.set(PRE + 'me', me); snd.setOn(me.sound); snd.setMusic(me.music); snd.setMotor(me.motor); } fixPlace(); }
const isOpen = i => ALL || points() >= LEVELS[i].need || log.some(e => e.l === LEVELS[i].n && e.y !== 'buy');
/* a secret road opens when every question on that place's ride has been answered right */
const hasKey = i => ALL || log.some(e => e.y === 'key' && e.l === LEVELS[i].n);
/* where he is: 'coast' is the place, 'coast*' its secret road. Older saves kept a number. */
const here = () => { const s = /\*$/.test(me.at || ''), i = LEVELS.findIndex(L => L.id === (me.at || '').replace('*', '')); return { i: Math.max(0, i), s: s && i >= 0 }; }, goTo = (i, s) => { me.at = LEVELS[i].id + (s ? '*' : ''); saveMe(); };
function fixPlace() { if (!me.at) me.at = (LEVELS[BY_N[me.place]] || LEVELS[0]).id; const h = here(); if (!isOpen(h.i)) me.at = LEVELS[0].id; else if (h.s) me.at = LEVELS[h.i].id; }
const repsSave = () => ALLRIDERS ? null : raw.get('gsg.save');                      // read only: the game never writes to Reps
let reps = repsSave();                                           // looked up once a ride, so talking never stalls the picture
fixPlace();
let isTouch = matchMedia('(pointer: coarse)').matches;
/* what he picked to work on, for each road. It stays until he changes it. */
const planOf = i => { const id = LEVELS[i].id, p = (me.plan || {})[id], ok = Array.isArray(p) ? p.filter(k => SKILL[k]) : []; return ok.length ? ok : (ALLRIDERS ? DEFAULTS_ALL : DEFAULTS)[id]; };
const tagOf = p => [p.some(isMath) ? `<b>${p.filter(isMath).map(k => SKILL[k].big).join('')}</b>` : '', p.includes('read') || p.includes('parts') ? 'Words' : '', p.includes('spell') ? 'Spell' : ''].filter(Boolean).join(', ');

/* ---------- voice: recordings that come with the game, so every word plays on every computer ---------- */
const Voice = {
  /* a word he has to hear needs its recording. Until it is here, the game asks by meaning instead. */
  can: w => !!me.read && snd.hasVoice('w:' + (w || 'helmet')),
  word(w) { if (me.read && w) snd.speak(['w:' + w]); },
  /* recordings by name, or a hint by its words */
  say(t) { if (!me.read || !t) return; snd.speak(Array.isArray(t) ? t : [snd.hasVoice('m:' + t) ? 'm:' + t : 'h:' + t]); },
  hush() { snd.hushVoice(); }
};

/* ---------- drawing setup ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' }); }
catch (e) { $('#title').innerHTML = '<div></div><div class="mid"><h1>Ride</h1><div class="dark">This browser can\u2019t show 3D. Try Safari or Chrome.</div></div>'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false; const pipe = new Pipeline(renderer);
const snd = makeSound(), SOUNDS = (/\/next\//.test(location.pathname) ? '../' : '') + 'sound/'; snd.setOn(me.sound); snd.setMotor(me.motor); snd.setMusic(me.music); /* bring the recordings in quietly, the kind he needs first. Tries again each ride if the connection dropped. */ const PACK = { '+': ['plus'], '-': ['minus'], x: ['math', 'times'], '/': ['divide'], read: ['words'], parts: ['words'], spell: ['spell'] }, voices = () => { if (!me.read) return; const L = [...new Set(planOf(here().i).flatMap(k => PACK[k]))]; L.reduce((p, n) => p.then(() => snd.loadVoice(SOUNDS + n + '.bin')), Promise.resolve()); }; const cam = new THREE.PerspectiveCamera(62, 1, 0.35, 1400);
const bike = buildRides(), doorsA = makeDoors(), doorsB = makeDoors(), spellG = makeSpellGate(), ownG = new THREE.Group(); ownG.add(bike.root, doorsA.G, doorsB.G, spellG.G); pipe.over.add(doorsA.S, doorsB.S);
const keep = m => { m.userData.keep = true; ownG.add(m); return m; };
const blob = keep(new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), new THREE.MeshBasicMaterial({ color: 0x120f1f, transparent: true, opacity: 0.4, depthWrite: false }))); blob.rotation.order = 'YXZ';
const PUFFS = 80, puffs = keep(new THREE.InstancedMesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: common().puff, transparent: true, opacity: 0.62, depthWrite: false }), PUFFS)); puffs.frustumCulled = false;
const pf = Array.from({ length: PUFFS }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), k: 1, m: 1 })); let pi = 0; const pr = rng(9), colr = new THREE.Color(); for (let i = 0; i < PUFFS; i++) puffs.setColorAt(i, colr.set(0xffffff));
function puff(pos, vx, vy, vz, size, life, hex, bright) { const q = pf[pi]; q.p.copy(pos); q.v.set(vx + (pr() - 0.5) * 1.6, vy + pr() * 0.8, vz + (pr() - 0.5) * 1.6); q.k = size; q.l = q.m = life; puffs.setColorAt(pi, colr.set(hex).multiplyScalar(world.theme.night ? bright || 0.4 : 1)); puffs.instanceColor.needsUpdate = true; pi = (pi + 1) % PUFFS; }
const STREAKS = 26, streaks = keep(new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.04, 5), new THREE.MeshBasicMaterial({ color: 0xfff3dc, transparent: true, opacity: 0.55, depthWrite: false }), STREAKS)); streaks.frustumCulled = false; streaks.visible = false; const sk = Array.from({ length: STREAKS }, (_, i) => ({ z: i * 2.1, a: pr() * 6.28, r: 2.6 + pr() * 3 }));
const fire = makeFireworks(snd); keep(fire.mesh); keep(fire.night); /* tests skip the show unless they ask for it */ const SHOW = !TEST || /[?&]show=1/.test(location.search); let showK = 0, showT = 0; const trail = makeTrail(keep); let trAmt = 0; bike.com.add(trail.jets); trail.jets.traverse(o => { o.castShadow = false; o.userData.fx = true; });

let T, ride, world, P, PL, level = -1, secret = false, L0 = null;      // L0: the road he is on now
/* trial: something he is trying on before he spends coins on it */
let trial = null; const myLook = () => tidy(me.look || { h1: { Cream: 'White' }[me.helmet] || me.helmet });
function setLook() { const f = (L, n) => (L.find(q => q[0] === n) || L[0])[1]; bike.look(f(PAINTS, me.paint), f(LIGHTS, me.light), { ...myLook(), ...(trial || {}) }); lightC.set(f(LIGHTS, me.light)); bike.use((ride && ride.board) || me.bike); if (ride) ride.tune = RIDES.find(q => q.id === me.bike); }
function loadPlace(i, s = false) {
  if (i === level && s === secret) return; level = i; secret = s; L0 = s ? LEVELS[i].secret : LEVELS[i]; if (world) { world.scene.remove(ownG); world.dispose(); }
  snd.music(SOUNDS + LEVELS[level].id + (secret ? '2' : '')); T = buildTrack(L0.road, L0.opt); world = buildWorld(T, renderer, L0.theme, L0.look); ride = new Ride(T, RIDES.find(q => q.id === me.bike)); world.X.rider = ride; P = world.P; PL = world.PL; world.scene.add(ownG); pipe.look(world.theme, world.scene.fog); world.X.sound = n => { if (mode === 'play' || mode === 'end') (n === 'pop' ? snd.boom : n === 'thunder' ? snd.thunder : snd.splash)(); };
  props = makeProps(world.theme); supers = makeBursts(world.X); obsG = new THREE.Group(); world.scene.add(obsG); fly = []; obstacles(); bike.beam.visible = bike.under.visible = !!world.theme.night; camInit = false; setLook(); for (const m of bike.shiny) { m.envMap = world.scene.environment; m.envMapIntensity = world.theme.night ? 2.1 : 1.05; }
  const all = new THREE.Group(), one = T.fixed.find(t => t.im); for (const k in KINDS) all.add(props.model(k)); all.add(props.sign()); if (one) all.add(new THREE.Mesh(one.im.geometry, one.im.material)); all.traverse(o => { o.castShadow = o.receiveShadow = true; }); world.scene.add(all); pick(all); world.scene.remove(all);
  $('#prog').innerHTML = '<i></i>' + T.pits.map(q => `<u style="left:${q.s / T.finish * 100}%"></u>`).join('');
}

/* ---------- things in the way: new spots every ride ---------- */
let props, supers, obsG, fly = []; const hideM = new THREE.Matrix4().makeScale(0, 0, 0), postM = new THREE.Matrix4();
function obstacles() {
  for (const f of fly) if (f.home) { if (f.t.mesh) { f.t.mesh.position.copy(f.home.p); f.t.mesh.quaternion.copy(f.home.q); } else { f.t.im.setMatrixAt(f.t.i, f.home); f.t.im.instanceMatrix.needsUpdate = true; } }
  fly = []; obsG.clear(); T.bursts = placeBursts(T, Math.random, secret ? 5 : 6); supers.set(T.bursts); const L = placeObstacles(T, L0.theme, Math.random, secret ? 3 : 8), warn = [];
  for (const t of L) { const G = new THREE.Group(), m = props.model(t.kind), cy = t.kind === 'log' ? 0.25 : t.h * 0.5; m.position.y = -cy; G.add(m); G.userData.cy = cy; P(t.s, t.x, cy, G.position); G.rotation.set(0, -T.theta(t.s) + (t.hard ? (t.kind === 'boulder' ? t.turn : (t.turn - 3.1) * 0.06) : t.turn), 0); obsG.add(G); t.mesh = G; if (t.hard) { const x = (t.x < -1 ? -1 : 1) * 6.9, s = t.s - 34, S = props.sign(); if (s > 20 && !L.some(q => q !== t && Math.abs(q.s - s) < 3)) { P(s, x, T.side(s, x), S.position); S.rotation.y = -T.theta(s); obsG.add(S); warn.push({ kind: 'board', s, x, w: 0.3, d: 0.2, h: 2.3, plain: true, mesh: S }); } } }
  T.things = [...T.fixed, ...L, ...warn].sort((a, b) => a.s - b.s);
}
/* send something flying after he hits it */
function knock(t, hard) {
  const r = ride, th = T.theta(r.s), away = Math.sign(t.x - r.x) || 1, f = { t, w: new THREE.Vector3(), v: new THREE.Vector3(), life: 0 };
  if (t.kind === 'pole' || (!t.im && !t.mesh)) return; if (hard) { if (t.kind === 'boulder') { f.rock = 1; f.o = t.mesh; f.y0 = t.mesh.position.y; fly.push(f); return; } }
  const sp = Math.max(4, r.v) * (hard ? 0.35 : 0.95), up = hard ? 1.6 : 2.6 + r.v * 0.12, side = away * (hard ? 0.8 : 1.5 + Math.random() * 2);
  if (t.im) { f.home = new THREE.Matrix4(); t.im.getMatrixAt(t.i, f.home); t.im.setMatrixAt(t.i, hideM); t.im.instanceMatrix.needsUpdate = true; f.o = new THREE.Mesh(t.im.geometry, t.im.material); f.o.applyMatrix4(postM.copy(f.home)); obsG.add(f.o); }
  else { f.o = t.mesh; if (t.kind === 'board') f.home = { p: t.mesh.position.clone(), q: t.mesh.quaternion.clone() }; }
  f.v.set(Math.sin(th) * sp + Math.cos(th) * side, up, -Math.cos(th) * sp + Math.sin(th) * side); const k = hard ? 2 : 5 + Math.random() * 5; f.w.set(-Math.cos(th) * k, away * (Math.random() * 3), -Math.sin(th) * k); f.g = t.mesh && t.mesh.userData.cy ? Math.min(t.mesh.userData.cy, 0.34) : 0.12; f.s = t.s; f.x = t.x; f.b = t.kind === 'ball' ? 0.75 : 0.36; fly.push(f);
}
const qw = new THREE.Quaternion(), vw = new THREE.Vector3();
function stepProps(dt) {
  for (const t of T.things) if (t.go && t.vx && !t.hit && t.mesh) { P(t.s, t.x, t.mesh.userData.cy + Math.abs(Math.sin(clock * 5 + t.s)) * 0.22, t.mesh.position); t.mesh.rotation.z -= t.vx * dt * 1.7; }
  for (const f of fly) { f.life += dt; if (f.rock) { const q = Math.max(0, 1 - f.life * 2.4); f.o.position.y = f.y0 + Math.abs(Math.sin(f.life * 24)) * 0.05 * q; continue; } if (f.stop) continue; f.v.y -= 15 * dt; f.o.position.addScaledVector(f.v, dt); const a = f.w.length(); if (a > 0.01) f.o.quaternion.premultiply(qw.setFromAxisAngle(vw.copy(f.w).divideScalar(a), a * dt)); f.s += (f.v.x * Math.sin(T.theta(f.s)) - f.v.z * Math.cos(T.theta(f.s))) * dt; f.x += (f.v.x * Math.cos(T.theta(f.s)) + f.v.z * Math.sin(T.theta(f.s))) * dt; const y = T.elev(f.s) + T.side(f.s, Math.max(-12, Math.min(12, f.x))) + f.g; if (f.o.position.y < y) { f.o.position.y = y; f.v.y = Math.abs(f.v.y) * f.b; f.v.x *= 0.62; f.v.z *= 0.62; f.w.multiplyScalar(0.55); if (f.life > 0.6 && f.v.length() < 1.1) f.stop = true; } if (f.life > 6) f.stop = true; }
}

/* ---------- picture quality: measured while the place loads, so nothing has to change in the middle of a ride ---------- */
let quality = 0, scale = 1;
function fit() { const w = innerWidth, h = innerHeight; pipe.size(w, h, quality, scale); cam.aspect = w / h; if (world) world.quality(quality); cam.updateProjectionMatrix(); }
/* draw everything twice (the second time with shadows and lights settled), seen or not, so every material and picture is ready before he starts */
function warm() {
  const was = []; for (const g of [world.scene, pipe.over]) g.traverse(o => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); try { for (let i = 0; i < 2; i++) pipe.render(world.scene, cam); pipe.finish(); } finally { for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } }
}
const time1 = n => { const t = performance.now(); for (let i = 0; i < n; i++) { pipe.render(world.scene, cam); pipe.finish(); } return (performance.now() - t) / n; };
let ms = 0;
/* the least sharp picture that still looks clear, in dots drawn for each dot of the page */
const clear = () => (window.devicePixelRatio || 1) > 1.4 ? 1.4 : 0.9;
/* the best of three short timings. Anything else the computer is doing can only make a timing longer. */
const best = () => { let b = 1e9; for (let i = 0; i < 3; i++) b = Math.min(b, time1(2)); return b; };
function pick(all) {
  pipe.lite = false; pipe.liteK = 0; const LIMIT = 11.5;
  if (TEST && !FULL) { quality = FORCE < 0 ? 3 : FORCE; scale = 1; fit(); aim(); warm(); all.visible = false; return; }
  for (quality = Math.max(0, FORCE); ; quality++) {
    scale = 1; fit(); aim(); all.visible = true; warm(); all.visible = false; for (const t = performance.now(); performance.now() - t < 260;) time1(1);      // the graphics chip needs a moment to speed up
    ms = best(); if (FORCE >= 0 || ms < LIMIT) break;
    /* a slightly smaller picture that is still clear comes first. Only then drop to simpler light and shadow. */
    const low = clear(); if (ms * Math.pow(low / pipe.k, 2) < LIMIT) while (ms >= LIMIT && pipe.k * 0.9 >= low) { scale *= 0.9; fit(); ms = best(); }
    if (ms < LIMIT || quality >= 3) break; if (ms > LIMIT * 4 && quality < 2) quality++;
  }
  if (FORCE < 0) for (let i = 0; i < 3 && ms > 14; i++) { scale *= 0.88; fit(); ms = best(); }
}
/* a busy view down the road, for the timing */
function aim() { const s = 60; P(s, 0, 2, cam.position); P(s + 30, 0, 1.5, camL); cam.up.set(0, 1, 0); cam.lookAt(camL); cam.updateMatrixWorld(); P(s, 0, 0, V0); world.update(cam, V0, 0.016, s); }
addEventListener('resize', fit);

/* ---------- controls ---------- */
const key = {}, fresh = {}, ground = {}, held = {};
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', KeyJ: 'j', KeyZ: 'j', KeyK: 'k', KeyX: 'k', KeyL: 'l', KeyC: 'l', KeyQ: 'q', KeyE: 'e' };
const AIR = { up: 'front', down: 'back', left: 'spinL', right: 'spinR', j: 'hands', k: 'whip', jump: 'gainer', q: 'cork', e: 'super' };
let mode = 'title', endAt = 0;
/* while he spells, the letters type instead of steering */
function typing(e) {
  const S = mode === 'play' && ask && ask.sp && ask.open ? ask.sp : mode === 'pit' && pit && pit.sp && !pit.lock ? pit.sp : null; if (!S || e.code === 'Escape' || e.code === 'Tab') return false; wake();
  const put = c => { if (mode === 'pit') pitKey(c); else spellKey(c); }; if (e.key === 'Backspace') { e.preventDefault(); put('del'); return true; } if (e.key === 'Enter') { if (e.repeat) return true; e.preventDefault(); put('go'); return true; }
  if (e.key === ' ') { e.preventDefault(); if (!e.repeat) (mode === 'pit' ? hearPit : ask.sayAgain.bind(ask))(); return true; } if (/^[a-z']$/i.test(e.key)) { e.preventDefault(); if (!e.repeat) put(e.key); return true; } return !!KEYS[e.code];
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (mode === 'parent' && e.code !== 'Escape') return;
  if (typing(e)) return;
  const k = KEYS[e.code], onBtn = document.activeElement && document.activeElement.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Tab');
  if (k && !(onBtn && mode !== 'play')) e.preventDefault(); if (k && isTouch) { isTouch = false; layout(); }
  if (k) held[k] = true; if (e.repeat) return; wake();
  if (mode === 'title') { if (onBtn) return; if (k === 'left' || k === 'right') { choosePlace(k === 'left' ? -1 : 1); return; } if (k === 'down' && hasKey(here().i)) { goTo(here().i, !here().s); drawTitle(); snd.click(); return; } if (k === 'up' || k === 'jump' || e.code === 'Enter') { e.preventDefault(); start(); } return; }
  if (mode === 'end' && fire.on) { if (e.code === 'Enter' || e.code === 'Escape') { if (showT > 0.8) fire.skip(); } else if (!/^(Tab|Shift|Caps)/.test(e.code)) { e.preventDefault(); fire.mine((k === 'left' ? -0.6 : k === 'right' ? 0.6 : 0) + (Math.random() - 0.5) * 0.7, 0.1 + Math.random() * 0.65); } return; }
  if (mode === 'end') { if (!onBtn && (k === 'jump' || e.code === 'Enter') && performance.now() - endAt > 700) { e.preventDefault(); start(true); } return; }
  if (mode === 'plan') { planKeyDown(e, k, onBtn); return; }
  if (mode === 'pit') { if (e.code === 'KeyR' || e.code === 'KeyH') { hearPit(); return; } if (/^(Digit|Numpad)\d$/.test(e.code)) pitKey(e.code.slice(-1)); else if (e.key === '.' || e.key === '-' || e.key === '−') pitKey(e.key === '.' ? '.' : '−'); else if (e.code === 'Backspace') { e.preventDefault(); pitKey('del'); } else if (/Enter$/.test(e.code)) { e.preventDefault(); pitKey('go'); } return; }
  if (mode === 'garage') { if (e.code === 'Escape') closeGarage(); return; }
  if (mode === 'parent') { if (e.code === 'Escape') { setMode('title'); } return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { mode === 'pause' ? resume() : pause(); return; }
  if (mode === 'pause') { if (e.code === 'Enter' && !onBtn) { e.preventDefault(); resume(); } return; }
  if (ask && ask.it.kind && (e.code === 'KeyR' || e.code === 'KeyH')) { ask.sayAgain(); return; }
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
document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); pause(); Voice.hush(); snd.quiet(true); snd.scene('off'); } else snd.quiet(mode === 'pause'); });
function wake() { snd.unlock(); }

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
  else if (ride.air && !p.swiped) { const dx = p.x - p.x0, dy = p.y - p.y0; if (Math.hypot(dx, dy) > 30) { const ax = Math.abs(dx), ay = Math.abs(dy), id = ax > ay * 0.5 && ay > ax * 0.5 ? (dy < 0 ? 'cork' : 'super') : ay > ax ? (dy < 0 ? 'front' : 'back') : (dx < 0 ? 'spinL' : 'spinR'); if (ride.trick(id)) p.swiped = id; } }
});
tEl.addEventListener('pointerup', e => { const p = touches.get(e.pointerId); if (!p) return; touches.delete(e.pointerId); wake(); if (p.b === 'trick' && p.air0 && !p.swiped && !p.whip && ride.air) ride.trick('hands'); paintTouch(); });
tEl.addEventListener('pointercancel', e => { touches.delete(e.pointerId); paintTouch(); });
for (const t of ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, e => { if (!e.target.closest || !e.target.closest('button,.sheet,#title,#panel,#parent')) e.preventDefault(); }, { passive: false });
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
  Object.assign(inp, { steer, jump, turbo, hold, lean: latch === 'wheelie' ? lean : 0, up: !!key.up && !fresh.up, down: !!key.down && !fresh.down }); inp.pedal = isTouch || inp.up || autoT > 0; inp.brake = brake || inp.down;
  inp.wheelie = (key.j && ground.j) || latch === 'wheelie'; inp.drift = (key.k && ground.k) || latch === 'drift'; return inp;
}

/* ---------- small pictures of keys and thumbs ---------- */
const kb = (t, c = '') => `<span class="k ${c}">${t}</span>`, tag = (b, t) => `<span class="tag ${b}">${t}</span>`;
const sw = d => `<svg viewBox="0 0 60 60"><g transform="rotate(${{ up: 0, right: 90, down: 180, left: 270, upr: 45, downr: 135 }[d]} 30 30)"><path d="M30 46V12M16 25 30 11l14 14"/><circle class="f" cx="30" cy="50" r="8"/></g></svg>`;
const slide = `<svg viewBox="0 0 90 60" style="width:72px"><path d="M24 14 8 30l16 16M66 14l16 16-16 16"/><circle class="f" cx="45" cy="30" r="13"/></svg>`;
const G = {
  pedal: () => kb('W', 'hold'), steer: () => isTouch ? slide : kb('A') + kb('D'), brake: () => isTouch ? tag('brake', 'Brake') : kb('S'), jump: () => isTouch ? tag('jump', 'Jump') : kb('Space', 'w'), wheelie: () => isTouch ? tag('trick', 'Hold Trick') : kb('J', 'hold'),
  drift: () => isTouch ? slide + tag('trick', 'Hold Trick') : kb('A') + kb('D') + '<span class="arrow">+</span>' + kb('K', 'hold'), turbo: () => isTouch ? tag('turbo', 'Turbo') : kb('L', 'hold'),
  front: () => isTouch ? sw('up') : kb('W'), back: () => isTouch ? sw('down') : kb('S'), spin: () => isTouch ? sw('left') + sw('right') : kb('A') + kb('D'), hands: () => isTouch ? tag('trick', 'Tap Trick') : kb('J'), whip: () => isTouch ? tag('trick', 'Hold Trick') : kb('K'), gainer: () => isTouch ? tag('jump', 'Jump') : kb('Space', 'w'),
  cork: () => isTouch ? sw('upr') : kb('Q'), sup: () => isTouch ? sw('downr') : kb('E')
};
const then = '<span class="arrow">then</span>', pic = (g, t) => `<span class="g">${g}</span><span>${t}</span>`;
let laps = 0, seen = {}, lastTeach = '';
const EASY_R = [['back', 'Backflip'], ['spin', '360'], ['front', 'Front flip'], ['hands', 'No-hander'], ['whip', 'Tail whip']], BIG_R = [['gainer', 'Gainer'], ['cork', 'Cork'], ['back', 'Hold for a double'], ['sup', 'Superman'], ['spin', 'Hold for 720'], ['front', 'Hold for a double']], MEGA_R = [[['cork', 'Cork'], ['back', 'Hold for a triple'], ['sup', 'Superman']], [['gainer', 'Gainer'], ['sup', 'Superman'], ['spin', 'Hold for 720']], [['back', 'Hold for a triple'], ['cork', 'Cork'], ['whip', 'Tail whip']]];
function teach() {
  const s = ride.s; if (mode !== 'play' || ride.finished || ask || ride.lane !== null) return '';
  if (!isTouch && !seen.pedal && s < 80) { if (ride.v > 14) seen.pedal = 1; else return pic(G.pedal(), 'Hold to go'); }
  if (!seen.steer && s < 220) { seen.st = (seen.st || 0) + (Math.abs(ride.steer) > 0.4 ? 1 / 60 : 0); if (seen.st > 0.5) seen.steer = 1; else return pic(G.steer(), 'Steer'); }
  if (ride.board) { const surf = ride.board === 'surf', z = T.zoneAt(s); if (ride.air && ride.airT > 0.12 && ride.toLand() > 0.5 && !ride.rot && !ride.grab) { const M = [['back', 'Backflip'], ['spin', '360'], ['hands', 'Grab'], ['cork', 'Cork'], ['whip', 'Shove-it'], ['front', 'Front flip']][(Math.floor(s / 40) + laps) % 6]; return pic(G[M[0]](), M[1]); } if (ride.air || (seen[ride.board] || 0) > 2 || s > z.b - 60) return ''; return Math.abs(ride.x) > 6 ? pic(G.steer(), surf ? 'Fly off the top, or cut back down' : 'Fly off the top') : pic(isTouch ? slide : surf ? kb('A') : kb('A') + kb('D'), surf ? 'Ride up the wave' : 'Ride up the walls'); }
  for (const l of T.loops) if (s > l.s0 - 80 && s < l.s0 + l.len + 6) return s < l.s0 + 6 ? pic('', 'Loop! Hang on') : '';
  for (let i = 0; i < T.ramps.length; i++) { const r = T.ramps[i]; if (r.min) { if (s > r.s0 - 78 && s < r.s0 + r.len) return pic(G.jump(), 'at the top, for a huge jump'); if (ride.mega === r && ride.air) { const M = MEGA_R[(i + laps) % MEGA_R.length][ride.airT < 0.5 ? 0 : ride.airT < 1.3 ? 1 : 2]; return ride.toLand() < 0.7 ? '' : pic(G[M[0]](), M[1]); } continue; } const big = r.name === 'big', a = big ? 72 : 62; if (s > r.s0 - a && s < r.s0 + (big ? 45 : 30)) { const L = big ? BIG_R : EASY_R, t = L[((i >> 1) + laps * 2) % L.length]; if ((ride.air && ride.airT > (big ? 0.9 : 0.6)) || ride.rot || ride.grab) return ''; return ride.air ? pic(G[t[0]](), t[1]) : pic(G.jump() + then + G[t[0]](), t[1]); } }
  if ((seen.burst || 0) < 2) { const b = T.bursts.find(q => !q.hit && !q.gone && q.s > s && q.s < s + 85); if (b) return pic(G.steer(), 'Hit the gold arch for a super burst'); }
  if ((seen.dodge || 0) < 3) { const o = T.things.find(q => !q.plain && !q.hit && !q.done && q.s > s && q.s < s + 52); if (o) { seen.dodgeAt = o; return pic(G.steer() + '<span class="arrow">or</span>' + G.jump(), 'Go around or jump it'); } if (seen.dodgeAt) { seen.dodge = (seen.dodge || 0) + 1; seen.dodgeAt = null; } }
  const c = T.curves.find(q => q.b - q.a > 70 && s > q.a + 4 && s < q.b - 40); if (c && !ride.drift && !seen.drift) return pic(G.drift(), 'Drift');
  const g = T.gates.find(q => q.s0 > s), clear = (!g || g.s0 - s > 60) && Math.abs(T.k(s)) < 0.002 && !T.ramps.some(q => q.s0 - s > -30 && q.s0 - s < 90);
  if (clear && s > 420 && (seen.tips = (seen.tips || 0) + 1) < 700) { if (!seen.wheelie) return ride.wh ? '' : pic(G.wheelie(), 'Wheelie'); if (!seen.turbo && ride.bat > 0.3) return ride.turbo ? '' : pic(G.turbo(), 'Turbo'); } return '';
}

/* ---------- a question on the road: slows a little, never stops ---------- */
let ask = null, picker = null, asked = 0, rideStats = null, helpTill = 0;
const qEl = $('#q'), qt = $('#qt'), qh = $('#qh'), qb = $('#qb');
/* the picture: one block of dots for each step, with that step's total beside it. Faded rows are the part to take away. */
function dots(f) {
  const s = strategy(f), B = s.split.map((n, i) => ({ n, c: i ? 'b' : '', t: s.split.length > 1 ? n * s.o : '' })); if (s.n === 9) B.push({ n: 1, c: 'x', t: '−' + s.o }); if (s.n === 5) B.push({ n: 5, c: 'x', t: '' });
  return '<div class="blocks">' + B.map(b => `<div><div class="dots" style="grid-template-columns:repeat(${s.o},auto)">${`<i class="${b.c}"></i>`.repeat(b.n * s.o)}</div>${B.some(q => q.t) ? `<span>${b.t}</span>` : ''}</div>`).join('') + '</div>';
}
let askTop = 0; const readTop = () => { askTop = qEl.hidden ? 0 : qEl.getBoundingClientRect().bottom; };
/* what a question says, what it reads out loud, and how it is explained */
const EARB = '<button class="ear" data-ear aria-label="Hear it again"><svg viewBox="0 0 48 48"><path d="M8 18v12h8l11 9V9L16 18zM33 17a9 9 0 0 1 0 14M37 11a17 17 0 0 1 0 26"/></svg></button>';
/* the picture for a dividing problem: rows of dots, one row for each group */
const array = ([r, c]) => r * c > 100 ? '' : `<div class="blocks"><div><div class="dots" style="grid-template-columns:repeat(${c},auto)">${'<i></i>'.repeat(r * c)}</div></div></div>`, picOf = m => m.dots ? dots(m.dots.f) : m.array ? array(m.array) : m.pic || '';
const mathOf = it => { const m = problem(it); if (m.dots) m.dots.f = it.f; return m; };
function promptOf(it) {
  if (!it.kind) { const m = mathOf(it); return { t: m.t, sub: '', done: `${m.t} = ${m.ans}`, hint: m.hint, steps: m.steps, pic: picOf(m), say: () => Voice.say(m.say), sayHint: () => Voice.say(m.sayHint), saySteps: () => Voice.say(m.saySteps) }; }
  const q = it.f, k = it.kind, loud = Voice.can(q.w), word = () => Voice.word(q.w), stem = k === 'end' ? q.w.slice(0, -q.end.length) : '', rt = k === 'root' ? q.root[0] : '', lit = rt ? q.w.replace(rt, `<em>${rt}</em>`) : '';
  return { t: k === 'hear' ? (loud ? EARB : `<span class="clue">${q.clue}</span>`) : k === 'end' ? `${stem}<u></u>` : k === 'root' ? lit : q.w,
    sub: k === 'hear' ? (loud ? 'Which word did you hear?' : 'Which word is it?') : k === 'split' ? 'Where does it split?' : k === 'beats' ? 'How many beats?' : k === 'root' ? `What does \u201c${rt}\u201d mean?` : loud ? 'Which ending did you hear?' : q.clue,
    done: k === 'root' ? `${rt} = ${q.root[1]}` : beatsOf(q), hint: k === 'root' ? q.clue : hintFor(k, q), steps: beatsOf(q), pic: k === 'hear' || k === 'end' || k === 'root' ? `<span class="clue">${q.clue}</span>` : '', say: k === 'hear' || k === 'end' || k === 'root' ? word : () => { }, after: word };
}
/* ---------- spelling on the road: the bike rolls on by itself while he types, and waits at the gate if he needs longer ---------- */
const sayWord = q => { if (Voice.can(q.w)) snd.speak(['w:' + q.w, 's:' + q.w]); };
function openSpell(g, it) {
  const q = it.f, sp = new Speller(q, !Voice.can(q.w)); g.done = true; ask = { g, it, f: q, sp, at: g.b, stage: 'a', pick: -1, t0: performance.now(), open: true, tried: [], rep: 0, sayAgain() { Voice.can(q.w) ? sayWord(q) : 0; } }; helpTill = 0; popEl.innerHTML = ''; ride.lane = 0; if (ride.wh) ride.endWheelie(false);
  qEl.classList.remove('good', 'side'); qEl.classList.add('wd', 'spq'); spellG.show(T, P, g.b); drawSpell(true); ask.sayAgain(); layout();
}
function drawSpell(all) {
  const S = ask.sp; qt.innerHTML = `${S.deaf || S.good ? '' : EARB}${S.letters()}`; qh.textContent = S.good ? '' : S.help || (S.deaf ? '' : 'Type the word you hear.'); if (all) { qb.className = isTouch ? 'typ t' : 'typ'; qb.innerHTML = isTouch ? Speller.pad() + '<button data-c="show" class="sm1">Show me</button>' : `<button data-c="hear" class="sm1">${kb('Space', 'w')}Hear it</button><button data-c="show" class="sm1">Show me</button><button data-c="go" class="sm1 go">${kb('Enter', 'w')}Go</button>`; } spellG.count(S.keep ? S.said.length : S.txt.length); readTop();
}
function spellKey(c) {
  if (!ask || !ask.sp || !ask.open || mode !== 'play') return; const S = ask.sp; if (c === 'hear') { ask.sayAgain(); return; } if (c === 'show') { S.ask(); snd.click(); drawSpell(); Voice.word(S.q.w); return; }
  if (c === 'del') { S.back(); snd.click(); drawSpell(); return; } if (c !== 'go') { if (S.add(c)) { snd.key1(S.txt.length); drawSpell(); } return; }
  const r = S.check(); if (!r) return; if (r !== 'right') { snd.soft(); drawSpell(); if (r === 'fix') Voice.say(['y:' + S.tip, 'w:' + S.q.w]); else Voice.word(S.q.w); return; }
  const n = S.score, first = n === 1; ask.open = false; ask.over = true; finishQ(ask.it, n, 'spell', S.ms, S.helped ? 1 : 0, first ? 10 : n === 2 ? 5 : 2, first ? 5 : n === 2 ? 2 : 1, S.wrong); ride.bat = Math.min(1, ride.bat + (first ? 0.25 : 0.15)); spellG.release(); drawSpell(); qb.innerHTML = ''; qEl.classList.add('good'); Voice.word(S.q.w); snd.right(first); snd.turbo(); flash = 0.8; fovKick = 1.4; ride.cap = 0; ride.v = Math.max(ride.v, 16) + 4; autoT = 3.5; say(first ? pickOne(['Spelled it!', 'Yes!', 'Got it!']) : n === 2 ? 'Fixed it!' : 'You got it!', `+${first ? 10 : n === 2 ? 5 : 2} points`, true);
  for (let i = 0; i < 40; i++) { P(ask.at, (pr() - 0.5) * 9, 0.6 + pr() * 5, tmpA); world.bursts.add(tmpA, i % 3 ? '#d6ff3d' : '#fff2c0', 2, 6, 3, 0.2, 0.9); }
}
let autoT = 0;                                                    // after typing, the bike keeps going while his hands move back to the riding keys
function openGate(g) {
  const it = picker.next(); if (it.kind === 'spell') { openSpell(g, it); return; } g.done = true; ask = { g, it, f: it.f, at: g.a, stage: 'a', pick: -1, pickT: 0, t0: performance.now(), open: true, tried: [], q: promptOf(it), rep: 0, sayAgain() { this.q.say(); } }; qEl.classList.remove('good', 'side', 'spq'); qEl.classList.toggle('wd', !!it.kind); qh.innerHTML = ask.q.sub; helpTill = 0;
  popEl.innerHTML = ''; ride.lane = 0; setNums(doorsA, g.a); qt.innerHTML = ask.q.t; ask.q.say(); if (ride.wh) ride.endWheelie(false); layout();
}
function setNums(door, s) {
  const o = optionsOf(ask.it, Math.random, ask.tried, ask.keep === undefined ? null : ask.keep); ask.nums = o.list; ask.right = o.right; ask.pick = -1; ask.open = true; ask.door = door; door.show(T, P, s, ask.nums); qb.className = ''; const names = ['A', 'W', 'D'];
  qb.innerHTML = ask.nums.map((n, i) => `<button data-n="${i}" style="background:${LANE_COL[i]}">${isTouch ? '' : kb(names[i])}<span>${n}</span></button>`).join(''); readTop();
}
qt.addEventListener('pointerdown', e => { if (ask && e.target.closest('[data-ear]')) { e.preventDefault(); wake(); ask.sayAgain(); } });
qb.addEventListener('pointerdown', e => { const c = e.target.closest('[data-c]'); if (c) { e.preventDefault(); wake(); spellKey(c.dataset.c); return; } const b = e.target.closest('[data-n]'); if (b) { e.preventDefault(); wake(); choose(+b.dataset.n); } });
qb.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b && e.detail === 0) choose(+b.dataset.n); });
function choose(n) {
  if (!ask || !ask.open || ask.sp || mode !== 'play' || performance.now() - ask.t0 < 180) return; if (ask.pick !== n) { ask.pick = n; ask.pickT = 0; ask.ms = Math.round(performance.now() - ask.t0); snd.click(); }
  ride.lane = (n - 1) * LANE; ask.door.pick(n); qb.className = 'picked'; [...qb.children].forEach((b, i) => b.classList.toggle('on', i === n));
}
function stepAsk(dt) {
  if (!ask) return; const d = ask.at - ride.s; if (ask.sp && ask.open) { ride.cap = d < 5 ? 0.02 : Math.min(9.5, Math.max(0.6, (d - 4) / 5)); if (!ask.sp.txt && !ask.sp.peek && (ask.rep += dt) > 7) { ask.rep = -3; ask.sayAgain(); } return; }
  if (ask.open) { if (ask.pick >= 0) ask.pickT += dt; const w = !!ask.it.kind; ride.cap = ask.pick >= 0 && ask.pickT > 0.55 ? 17 : w ? Math.min(8, Math.max(1.5, (d - 3) / 3.6)) : Math.min(9.5, Math.max(2.4, (d - 3) / 2.4)); if (w && ask.pick < 0 && (ask.rep += dt) > 3.4) { ask.rep = -4; ask.q.say(); } if (d <= 0.4) passDoor(); }
  else if (ask.over) { ride.cap = ask.slow ? 11 : 0; if (ride.s > ask.at + 6 && (!ask.slow || performance.now() > helpTill)) endAsk(); }
}
function passDoor() {
  const it = ask.it, Q = ask.q, n = ask.pick, right = n >= 0 && ask.nums[n] === ask.right, ri = ask.nums.indexOf(ask.right); ask.open = false;
  if (right) {
    const first = ask.stage === 'a', r = first ? 1 : 2; finishQ(it, r, 'gate', ask.ms, 0, first ? 10 : 5, first ? 5 : 2, ask.tried); ride.bat = Math.min(1, ride.bat + (first ? 0.2 : 0.12)); ask.door.pick(n, ri); qEl.classList.add('good'); qt.innerHTML = Q.done; qh.innerHTML = ''; if (Q.after) Q.after(); ride.v = Math.min(26, Math.max(ride.v, 15) + 4); snd.right(first); flash = 0.8; fovKick = 1; say(first ? pickOne(['Yes!', 'Got it!', 'Nice!']) : 'Fixed it!', first ? '+10 points' : '+5 points', true); ask.over = true;
  } else if (n >= 0 && ask.stage === 'a') {                                            // first miss: a hint, and another set of doors just ahead
    ask.tried.push(ask.nums[n]); ask.keep = ask.nums.find((v, i) => i !== n && v !== ask.right); snd.soft(); ask.door.pick(-1); ask.door.hide(); qh.innerHTML = Q.hint; if (it.kind) { if (it.kind === 'split' || it.kind === 'beats') Voice.say(Q.hint); else if (!Voice.can(it.f.w)) Voice.hush(); else setTimeout(() => { if (ask && ask.it === it && ask.open) Q.say(); }, 700); } else Q.sayHint(); setNums(doorsB, ask.g.b); ask.stage = 'b'; ask.at = ask.g.b; ask.t0 = performance.now(); ask.rep = 0; ride.lane = 0; return;
  } else {                                                                              // show how it works, keep rolling, and bring it back later
    snd.soft(); finishQ(it, n >= 0 ? 0 : 3, 'gate', ask.ms || Math.round(performance.now() - ask.t0), 0, 1, 0, n >= 0 ? [...ask.tried, ask.nums[n]] : ask.tried); ask.door.pick(-1, ri); qt.innerHTML = Q.done; qEl.classList.add('side'); qh.innerHTML = (it.kind ? '' : Q.steps) + Q.pic; if (it.kind) Q.after(); else Q.saySteps(); helpTill = performance.now() + 5500; ask.over = ask.slow = true;
  }
  qb.innerHTML = '';
}
function endAsk() { doorsA.hide(); doorsB.hide(); spellG.hide(); ask = null; ride.lane = null; ride.cap = 0; layout(); }
function finishQ(it, r, m, ms, as, p, c, w) { const f = it.f; asked++; picker.result(it, r, ms, as); note(Object.assign({ y: 'q', k: f.k, m, r, ms, as, p, c, l: LEVELS[level].n }, it.kind ? { kd: it.kind } : {}, w && w.length ? { w } : {})); rideStats.p += p; rideStats.c += c; if (r === 1 || r === 2) { const L = rideStats.right, was = L.find(q => q.k === f.k); if (was) was.hard = Math.max(was.hard, /^(type|build|spell)$/.test(m) ? 2 : 1); else L.push({ k: f.k, hard: pit && pit.key || r === 2 ? 3 : /^(type|build|spell)$/.test(m) ? 2 : 1, parts: it.kind === 'root' ? [[f.root[0] + ' ', 'cream'], ['= ' + f.root[1], 'gold', 0.34]] : it.kind ? f.parts.map((t, i) => [t, i % 2 ? 'gold' : 'cream', i * 0.2]) : [[`${problem(it).t} `, 'cream'], [`= ${fmt(f.p)}`, 'gold', 0.34]] }); } if (pit && pit.key) return; if (r === 1) rideStats.first++; else if (!rideStats.miss.some(q => q.f.k === f.k)) rideStats.miss.push(it); rideStats.n++; }
const pickOne = a => a[Math.random() * a.length | 0];

/* ---------- charging stop: he types the answers, and each one fills the battery ---------- */
let pit = null; const pEl = $('#panel');
function stepPit() {
  if (ask || mode !== 'play' || ride.finished) return; const q = T.pits.find(z => !z.done && ride.s > z.s - 74 && ride.s < z.s + 9); if (!q) { if (ride.leaving && Math.abs(ride.x) < 3) { ride.lane = null; ride.leaving = false; layout(); } return; }
  if (ride.air) return; if (ride.lane === null || ride.leaving) { ride.leaving = false; ride.lane = 5.7; if (ride.wh) ride.endWheelie(false); layout(); } const d = q.s - ride.s; ride.cap = Math.max(1.3, d / 1.7);
  if (d < 0.5) { q.done = true; ride.hold = true; ride.cap = 0; ride.v = 0; pit = { i: 0, n: 3, got: 0 }; popEl.innerHTML = ''; setMode('pit'); snd.plug(); nextPit(); }
}
/* the next one at a stop, or in the key check at the finish line */
function nextPit() {
  const it = pit.key ? pit.list[pit.i] : picker.nextStop(), w = !!it.kind, q = it.f; Object.assign(pit, { it, f: q, txt: '', miss: 0, w: [], show: false, help: '', good: false, as: pit.key || it.back || (it.state === 'work' && it.kind !== 'spell') ? 1 : 0, t0: performance.now(), ms: 0, asked: false, lock: false, sel: -1, put: [], deaf: !Voice.can(w ? q.w : ''), sp: null, m: w ? null : mathOf(it), kd: it.kind === 'build' ? 'build' : 'match' });
  if (it.kind === 'spell') { pit.sp = new Speller(q, pit.deaf); if (pit.deaf) pit.as = 1; } else if (it.kind === 'build') pit.tiles = tiles(q);
  else if (w) { if (pit.deaf) { pit.as = 1; const o = WORDS.filter(z => z !== q && Math.abs(z.L - q.L) < 2).sort(() => Math.random() - 0.5).slice(0, 2); pit.opts = [q, ...o].sort(() => Math.random() - 0.5).map(z => ({ w: z.w, t: z.clue })); } else pit.opts = [q.w, ...q.look.filter(z => !/[ -]/.test(z)).sort(() => Math.random() - 0.5).slice(0, 2)].sort(() => Math.random() - 0.5).map(z => ({ w: z })); }
  else if (pit.as && !pit.key) pit.help = picOf(pit.m); drawPit(); if (!w) Voice.say(pit.m.say); else if (it.kind === 'build') Voice.word(q.w); else if (it.kind === 'spell') sayWord(q);
}
const EAR = '<svg viewBox="0 0 48 48"><path d="M8 18v12h8l11 9V9L16 18zM33 17a9 9 0 0 1 0 14M37 11a17 17 0 0 1 0 26"/></svg>';
function hearPit() { if (!pit || pit.i >= pit.n) return; if (!pit.it.kind) Voice.say(pit.m.say); else if (pit.sp) sayWord(pit.f); else if (pit.it.kind === 'build' || pit.show) Voice.word(pit.f.w); else if (pit.sel >= 0 && !pit.deaf) Voice.word(pit.opts[pit.sel].w); }
function drawPit() {
  pEl.classList.toggle('pic', pit.i < pit.n && !pit.it.kind && /class="(dots|jumps|parts)/.test(pit.help)); pEl.classList.toggle('typ', pit.i < pit.n && !!pit.sp && isTouch); const cells = `<div class="cells" style="grid-template-columns:repeat(${pit.n},1fr)">${Array.from({ length: pit.n }, (_, i) => `<i class="${i < pit.i ? 'f' : ''}"></i>`).join('')}</div>`;
  if (pit.i >= pit.n) { pEl.innerHTML = `<h2>Charged up</h2>${cells}<div class="help" style="margin:auto 0">Turbo is full. Swap your ride or get back on the road.</div><div class="foot"><button class="dark" style="background:var(--coral);color:#fff" data-a="garage">Garage</button><button class="big" data-a="leave">Ride</button></div>`; return; }
  const top = pit.key ? `<h2>Open the secret road</h2>${cells}<div class="sm" style="margin:0;text-align:center">Fix ${pit.n - pit.i === 1 ? 'this one' : `these ${pit.n - pit.i}`} and it opens.</div>` : `<h2>Charge up</h2>${cells}`, out = pit.key ? '<button data-a="nokey">Not now</button>' : '', it = pit.it, q = it.f;
  if (pit.sp) { const S = pit.sp; pEl.innerHTML = `${top}<div class="spw">${S.letters()}</div><div class="help">${pit.help || S.help || (S.deaf ? '' : 'Type the word you hear.')}</div>${isTouch ? Speller.pad() : ''}<div class="duo">${S.deaf ? '' : `<button data-a="hear">Hear it</button>`}<button data-a="showme">Show me</button>${out}</div>${isTouch ? '' : '<button class="big wide" data-k="go">Go</button>'}`; return; }
  if (it.kind === 'build') { const used = pit.put; pEl.innerHTML = `${top}<div class="slots ${pit.good ? 'good' : ''}">${q.parts.map((_, i) => `<b>${used[i] === undefined ? '' : pit.tiles[used[i]]}</b>`).join('')}</div><div class="help">${pit.help || (pit.deaf ? q.clue : 'Build the word you hear.')}</div><div class="tiles">${pit.tiles.map((x, i) => `<button data-t="${i}" ${used.includes(i) ? 'disabled' : ''}>${isTouch ? '' : `<small>${i + 1}</small>`}${x}</button>`).join('')}</div><div class="duo">${pit.deaf ? '' : '<button data-a="hear">Hear it</button>'}<button data-k="del">Take back</button><button data-a="showme">Show me</button>${out}</div><button class="big wide" data-k="go">Go</button>`; return; }
  if (it.kind) { pEl.innerHTML = `${top}<div class="word ${pit.good ? 'good' : ''}">${pit.show || pit.good ? beatsOf(q) : q.w}</div><div class="help">${pit.help || (pit.deaf ? 'Read it. What does it mean?' : 'Read it. Which voice says it?')}</div><div class="voices ${pit.deaf ? 'say' : ''}">${pit.opts.map((o, i) => `<button data-v="${i}" class="${pit.sel === i ? 'on' : ''}">${pit.deaf ? o.t : `${EAR}<span>${i + 1}</span>`}</button>`).join('')}</div><div class="duo"><button data-a="showme">Not sure, show me</button>${out}</div><button class="big wide" data-k="go">${pit.sel < 0 ? 'Pick one' : 'That one'}</button>`; return; }
  /* a point and a minus sign show up for the whole step, whether or not this answer needs one, so they give nothing away */
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, 'del', 0, 'go'], more = q.L === 7 ? ['−'] : q.L >= 5 && q.op !== 'x' || q.L === 6 ? ['.'] : [], t = pit.m.t, z = t.length > 9 ? ' long' : t.length > 7 ? ' mid' : '';
  pEl.innerHTML = `${top}<div class="ask${z} ${pit.good ? 'good' : ''}"><span>${t} =</span><b>${pit.txt}</b></div><div class="help">${pit.help}</div><div class="pad">${keys.map(k => `<button data-k="${k}" class="${k === 'go' ? 'go' : ''}" ${k === 'del' ? 'aria-label="Erase"' : ''}>${k === 'del' ? '⌫' : k === 'go' ? 'Go' : k}</button>`).join('')}</div><div class="duo ${more.length ? 'sgs' : ''}">${more.map(k => `<button data-k="${k}" class="sg" aria-label="${k === '.' ? 'Point' : 'Negative'}">${k}</button>`).join('')}<button data-a="hear">Hear it</button><button data-a="showme">${pit.key || more.length ? 'Show me' : 'Not sure, show me'}</button>${out}</div>`;
}
function pickVoice(i) { if (pit.lock || !pit.opts[i]) return; pit.sel = i; drawPit(); if (!pit.deaf) Voice.word(pit.opts[i].w); else snd.click(); }
function putTile(i) { if (pit.lock || pit.put.includes(i) || pit.put.length >= pit.f.parts.length || !pit.tiles[i]) return; pit.put.push(i); snd.click(); drawPit(); }
function pitKey(k) {
  if (!pit || pit.i >= pit.n) { if (k === 'go') leavePit(); return; } if (pit.lock) return; const it = pit.it, w = !!it.kind, build = it.kind === 'build', S = pit.sp;
  if (S) { if (k === 'del') { S.back(); snd.click(); drawPit(); return; } if (k !== 'go') { if (/^[a-z']$/i.test(k) && S.add(k)) { snd.key1(S.txt.length); drawPit(); } return; }
    const r = S.check(); if (!r) return; if (r !== 'right') { snd.soft(); drawPit(); if (r === 'fix') Voice.say(['y:' + S.tip, 'w:' + S.q.w]); else Voice.word(S.q.w); return; } finishPit(S.score, 'spell', S.ms, pit.as || (S.helped ? 1 : 0), S.wrong); return; }
  if (w) { if (k === 'del') { if (build) { pit.put.pop(); drawPit(); } return; } if (k !== 'go') { if (build) putTile(+k - 1); else pickVoice(+k - 1); return; } if (build ? pit.put.length < pit.f.parts.length : pit.sel < 0) return; }
  else {
    if (k === 'del') pit.txt = pit.txt.slice(0, -1); else if (k === '−') pit.txt = pit.txt[0] === '−' ? pit.txt.slice(1) : '−' + pit.txt; else if (k === '.') { if (!pit.txt.includes('.')) pit.txt = (pit.txt || '0') + '.'; } else if (k !== 'go') { if (pit.txt.length < 6 && /^\d$/.test(k)) pit.txt += k; }
    if (k !== 'go') { snd.click(); const b = pEl.querySelector('.ask b'); if (b) b.textContent = pit.txt; return; } if (!/\d/.test(pit.txt)) return;
  }
  const m = pit.m, made = build ? pit.put.map(i => pit.tiles[i]).join('') : w ? pit.opts[pit.sel].w : typed(pit.txt), wrong = () => build ? pit.put.map(i => pit.tiles[i]).join('-') : w ? made : pit.txt, clear = () => { pit.txt = ''; pit.sel = -1; pit.put = []; };
  if (made === (w ? pit.f.w : pit.f.p)) finishPit(pit.show ? (pit.asked ? 3 : 0) : pit.miss ? 2 : 1, w ? pit.kd : 'type', pit.ms || Math.round(performance.now() - pit.t0), pit.as, pit.w);
  else if (!pit.miss && !pit.show) { pit.w.push(wrong()); pit.miss = 1; pit.ms = Math.round(performance.now() - pit.t0); clear(); pit.help = w ? hintFor(pit.kd, pit.f) : m.hint; snd.soft(); if (!w) Voice.say(m.sayHint); else if (build) setTimeout(() => Voice.word(pit && pit.f ? pit.f.w : ''), 500); drawPit(); }
  else { if (pit.w.length < 4) pit.w.push(wrong()); pit.show = true; clear(); explain(); snd.soft(); drawPit(); }
}
/* right at last: r is 1 on the first try, 2 after a hint, 3 when he asked to see it, 0 when it was shown after two misses */
function finishPit(r, m, ms, as, w) {
  const it = pit.it, word = !!it.kind; finishQ(it, r, m, ms, as, pit.key ? 5 : r === 1 ? 10 : r === 2 ? 5 : 2, pit.key ? 2 : r === 1 ? 5 : r === 2 ? 2 : 1, w);
  if (!pit.key) ride.bat = Math.min(1, ride.bat + (r === 1 ? 0.3 : r === 2 ? 0.2 : 0.12)); else if (r === 0 || r === 3) { pit.list.push(it); pit.n++; }      // in the key check, a shown one comes around again
  pit.good = pit.lock = true; pit.help = r === 1 ? (!word && ms <= FAST_MS && !as ? 'Fast!' : 'Yes!') : 'You got it.'; snd.right(r === 1); drawPit(); if (word) Voice.word(pit.f.w); const me0 = pit; setTimeout(() => { if (pit !== me0) return; pit.i++; if (pit.i < pit.n) nextPit(); else if (pit.key) openKey(false); else { ride.bat = 1; snd.full(); drawPit(); } }, TEST ? 30 : word ? 1250 : 750);
}
/* shows how it works. Then he does it himself. */
function explain() { if (pit.it.kind) { pit.help = pit.it.kind === 'build' ? `${beatsOf(pit.f)}. Now you build it.` : pit.deaf ? `It means: ${pit.f.clue}` : 'This is how it sounds. Now find that voice.'; Voice.word(pit.f.w); } else { const pic = picOf(pit.m); pit.help = (pit.m.dots || pit.m.array || !pic ? pit.m.steps : '') + pic + 'Now you type it.'; Voice.say([...pit.m.saySteps, 'h:Now you type it.', 'm:Now you type it.']); } }
function showMe() { if (pit.lock) return; if (pit.sp) { pit.sp.ask(); drawPit(); Voice.word(pit.f.w); return; } if (!pit.miss) pit.asked = true; pit.ms = pit.ms || Math.round(performance.now() - pit.t0); pit.show = true; pit.txt = ''; pit.sel = -1; pit.put = []; explain(); drawPit(); }
function leavePit() { pit = null; ride.hold = false; ride.lane = 0; ride.leaving = true; ride.v = 4; setMode('play'); snd.turbo(); last = performance.now(); }

/* ---------- the key to a secret road ---------- */
function openKey(perfect) { pit = null; rideStats.key = perfect ? 'perfect' : 'fixed'; note({ y: 'key', l: LEVELS[level].n, first: rideStats.first, n: rideStats.n }); finishUp(); snd.key(); flash = 1; }
const darkK = () => world.theme.night ? 0.84 : 0.96, seatP = new THREE.Vector3(), seatL = new THREE.Vector3(), SHOWP = document.querySelector('#show'), showHint = SHOWP.firstElementChild;
/* where the show is watched from: low behind the rider, looking up */
function seatShow() { const th = T.theta(ride.s), port = cam.aspect < 0.9, k = me.calm ? 0.4 : Math.min(1, showT / 14), d = (port ? 6.6 : 5.6) + k * 1.3, sx = Math.sin(th), sz = -Math.cos(th), y0 = ride.y; PL(ride.s, ride.x, 0, seatP); const gx = seatP.x, gz = seatP.z; seatP.set(gx - sx * d, Math.max(y0 + 1.0 + k * 0.5, ride.gnd(Math.max(0, ride.s - d), ride.x) + 0.8), gz - sz * d); if (!me.calm) { seatP.x += -sz * Math.sin(showT * 0.35) * 0.5; seatP.z += sx * Math.sin(showT * 0.35) * 0.5; } seatL.set(seatP.x + sx * 10, seatP.y + (port ? 3.6 : 3.1), seatP.z + sz * 10); fire.seat(seatP, seatL, port ? 80 : 64, cam.aspect); }
function showOff() { showT = 0; SHOWP.hidden = true; document.body.classList.remove('showing'); }
function reveal() { showOff(); showT = 99; endAt = performance.now() + 900; $('#card').hidden = false; endCard(); }
function finishUp() {
  pit = null; endAt = performance.now(); popEl.innerHTML = ''; hud.shown = ride.style; setMode('end'); if (!SHOW) { endCard(); return; }
  ride.hold = true; showT = 0; seatShow(); $('#card').hidden = true; $('#card').innerHTML = ''; SHOWP.hidden = false; showHint.textContent = isTouch ? 'Tap the sky to launch your own' : 'Press any key to launch your own'; showHint.style.opacity = 1; document.body.classList.add('showing'); const S = rideStats, n = S.right.length, by = (a, k) => a.sort((x, y) => x[k] - y[k]);
  const learned = by(by(S.right.slice(), 'hard').slice(-4), 'hard'), tricks = by(Object.values(S.tricks), 'pts').slice(n ? -3 : -5), last = S.key === 'perfect' ? [['Every one right!', 'gold']] : S.key ? [['You fixed ', 'cream'], ['them all!', 'gold', 0.3]] : n ? [[n + ' right!', 'gold']] : [['You made it!', 'gold']];
  fire.start(tricks, learned, last, { calm: me.calm, few: [1, 0.85, 0.6, 0.4][quality], dark: darkK() }, reveal);
}
/* after the finish line: every question right opens the road. Missed ones come back once more, so he can always earn it. */
function atFinish() { if (secret || hasKey(level) || !rideStats.n) finishUp(); else if (!rideStats.miss.length) openKey(true); else { pit = { key: true, list: rideStats.miss.slice(), i: 0, n: rideStats.miss.length, got: 0 }; popEl.innerHTML = ''; setMode('pit'); nextPit(); } }

/* ---------- garage: the ride, its colors, and everything the rider wears ---------- */
let tab = 'bike', back = 'title', gNote = '', zone = '';
function resetPose() { for (const k in vis) vis[k] = 0; }
function openGarage(from) { resetPose(); back = from; gNote = ''; trial = null; zone = ''; setMode('garage'); drawGarage(); }
function closeGarage() { trial = null; setLook(); if (back === 'pit') { setMode('pit'); drawPit(); } else { setMode('title'); } }
/* each tab: rows of pieces to pick from, then the parts that can be colored */
const WEAR = {
  helmet: { rows: [['helmet', HELMETS]], zones: [['h1', 'Main'], ['h2', 'Flash'], ['h3', 'Trim'], ['lens', 'Lens']] },
  shirt: { rows: [['top', TOPS], ['shirt', SHIRTS], ['fit', FITS]], zones: [['s1', 'Main'], ['s2', 'Second'], ['s3', 'Third'], ['gloves', 'Gloves']] },
  pants: { rows: [['pants', PANTS], ['legs', FITS]], zones: [['p1', 'Main'], ['p2', 'Second'], ['boots', 'Boots']] },
  number: { rows: [], zones: [['n1', 'Number']] }
}, hexOf = n => COLORS.find(q => q[0] === n)[1], mine = (key, v) => !costOf(key, v) || owned('gear', key + '.' + v), money = n => `${n} coins`;
function drawGarage() {
  pEl.classList.remove('pic', 'typ'); const top = pEl.scrollTop, L = { ...myLook(), ...(trial || {}) }, W = WEAR[tab];
  const tabs = [['bike', 'Ride'], ['paint', 'Paint'], ['helmet', 'Helmet'], ['shirt', 'Shirt'], ['pants', 'Pants'], ['number', 'Number']], sws = (key, A) => `<div class="sw">${A.map(([n, c, cost]) => `<button data-sw="${n}" data-w="${key}" class="${me[key] === n ? 'on' : ''}"><u style="background:${c}"></u>${n}<small>${!cost || owned(key, n) ? '&nbsp;' : cost + ' coins'}</small></button>`).join('')}</div>`;
  let body; if (tab === 'bike') body = `<div class="bikes">${RIDES.map(r => `<button data-bike="${r.id}" class="${me.bike === r.id ? 'on' : ''}">${r.name}<small>${r.kind}. ${r.say}</small></button>`).join('')}</div>`; else if (tab === 'paint') body = `<h3>Paint</h3>${sws('paint', PAINTS)}<h3>Lights</h3>${sws('light', LIGHTS)}`;
  else {
    const Z = W.zones.some(z => z[0] === zone) ? zone : zone = W.zones[0][0], dig = i => +L.num.padStart(2, '0')[i];
    body = `${tab === 'number' ? `<div class="nums">${[0, 1].map(i => `<div><button data-n="${i}:1" aria-label="Up">▲</button><b style="color:${hexOf(L.n1)}">${dig(i)}</b><button data-n="${i}:-1" aria-label="Down">▼</button></div>`).join('')}</div>` : ''}
      ${W.rows.map(([key, A]) => `<div class="opts">${A.map(([v, n, cost]) => `<button data-o="${key}:${v}" class="${L[key] === v ? 'on' : ''}">${n}${mine(key, v) ? '' : `<small>${cost}</small>`}</button>`).join('')}</div>`).join('')}
      ${W.zones.length > 1 ? `<div class="zones">${W.zones.map(([k, n]) => `<button data-z="${k}" class="${k === Z ? 'on' : ''}"><u style="background:${hexOf(L[k])}"></u>${n}</button>`).join('')}</div>` : ''}<div class="pal">${COLORS.map(([n, c]) => `<button data-col="${n}" aria-label="${n}" class="${L[Z] === n ? 'on' : ''}" style="background:${c}"></button>`).join('')}</div>`;
  }
  const buy = trial ? (() => { const [k, v] = Object.entries(trial)[0], cost = costOf(k, v), have = coins(); return have >= cost ? `<button class="big wide" data-a="buy">Get it for ${money(cost)}</button>` : `<div class="note">${cost - have} more coins to get this. Right answers earn them.</div>`; })() : `<div class="note">${gNote}</div>`;
  pEl.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><h2>Garage</h2><span class="coins">${num(coins())}</span></div><div class="tabs">${tabs.map(t => `<button data-tab="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div>${body}${buy}<div class="foot">${W ? '<button class="dark mix" data-a="mix">Surprise me</button>' : ''}<button class="big" data-a="gdone">Done</button></div>`; pEl.scrollTop = top;
}
function dress(key, v) { me.look = { ...myLook(), [key]: v }; trial = null; saveMe(); setLook(); drawGarage(); }
function gear(d) {
  if (d.z) { zone = d.z; drawGarage(); } else if (d.col) dress(zone, d.col); else if (d.n) { const [i, by] = d.n.split(':').map(Number), A = [...myLook().num.padStart(2, '0')].map(Number); A[i] = (A[i] + by + 10) % 10; dress('num', A[0] ? A.join('') : String(A[1])); }
  else if (d.o) { const [k, v] = d.o.split(':'); gNote = ''; if (mine(k, v)) dress(k, v); else { trial = { [k]: v }; setLook(); drawGarage(); } }
}
pEl.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; wake(); const d = b.dataset;
  if (d.k !== undefined) { pitKey(d.k); return; } if (d.c !== undefined) { pitKey(d.c); return; } if (d.v !== undefined) { pickVoice(+d.v); return; } if (d.t !== undefined) { putTile(+d.t); return; } snd.click();
  if (d.a === 'hear') hearPit(); else if (d.a === 'nokey') finishUp(); else if (d.a === 'showme') showMe(); else if (d.a === 'garage') openGarage('pit'); else if (d.a === 'leave') leavePit(); else if (d.a === 'gdone') closeGarage();
  else if (d.tab) { tab = d.tab; gNote = ''; zone = ''; if (trial) { trial = null; setLook(); } pEl.scrollTop = 0; drawGarage(); } else if (d.bike) { me.bike = d.bike; saveMe(); setLook(); drawGarage(); }
  else if (d.z || d.col || d.o || d.n) gear(d); else if (d.a === 'mix') { gNote = ''; me.look = { ...surprise(myLook(), mine), num: myLook().num }; trial = null; saveMe(); setLook(); drawGarage(); snd.pop(); }
  else if (d.a === 'buy' && trial) { const [k, v] = Object.entries(trial)[0], cost = costOf(k, v); if (coins() >= cost) { note({ y: 'buy', w: 'gear', n: k + '.' + v, c: -cost }); snd.right(true); gNote = 'It is yours.'; dress(k, v); } }
  else if (d.sw) { const key = d.w, it = { paint: PAINTS, light: LIGHTS }[key].find(q => q[0] === d.sw); if (it[2] && !owned(key, it[0])) { const have = coins(); if (have < it[2]) { gNote = `${it[0]} needs ${it[2] - have} more coins. Right answers earn them.`; drawGarage(); return; } note({ y: 'buy', w: key, n: it[0], c: -it[2] }); snd.right(true); gNote = `${it[0]} is yours.`; } else gNote = ''; me[key] = it[0]; saveMe(); setLook(); drawGarage(); }
});

/* ---------- what do you want to work on? Asked before every road that has questions ---------- */
let wish = null;
function openPlan(i) { const id = LEVELS[i].id; wish = { i, id, on: new Set(planOf(i)), note: '' }; $('#title').hidden = true; setMode('plan'); drawPlan(); }
function drawPlan() {
  const L = LEVELS[wish.i], n = q => SKILLS.indexOf(q) + 1, chip = q => `<button class="chip ${q.kind === 'word' ? 'wrd' : ''} ${wish.on.has(q.id) ? 'on' : ''}" data-sk="${q.id}" role="checkbox" aria-checked="${wish.on.has(q.id)}">${isTouch ? '' : `<small>${n(q)}</small>`}${q.big ? `<b>${q.big}</b>` : ''}<span>${q.name}${q.sub ? `<em>${q.sub}</em>` : ''}</span></button>`, grade = ALLRIDERS ? `<div class="ask1">What grade are you in?</div><div class="grades">${[4, 5, 6, 7].map(v => `<button data-gr="${v}" class="${me.grade === v ? 'on' : ''}">${v === 7 ? '7 or up' : v}</button>`).join('')}</div>` : '';
  $('#card').innerHTML = `<div class="sheet plan"><h2>${L.name}</h2>${grade}<div class="ask1">What do you want to work on?</div><div class="chips">${SKILLS.filter(q => q.kind === 'math').map(chip).join('')}</div><div class="chips w">${SKILLS.filter(q => q.kind === 'word').map(chip).join('')}</div><div class="row bar"><button class="big" data-a="pgo">${isTouch ? 'Ride' : 'Ride'}</button><button class="ghost" data-a="home">Back</button><span class="pn">${wish.note || (ALLRIDERS ? 'Mix as many as you want. The game fits itself to you as you ride.' : 'Pick one, or mix as many as you want.')}</span></div></div>`;
}
function toggleSkill(id) { if (wish.on.has(id)) wish.on.delete(id); else wish.on.add(id); wish.note = ''; snd.click(); drawPlan(); }
function setGrade(v) { if (me.grade !== v) { me.grade = v; saveMe(); note({ y: 'start', g: v }); } wish.note = ''; snd.click(); drawPlan(); }
function rideIt() { if (!wish) return; if (ALLRIDERS && !me.grade) { wish.note = 'Pick your grade first.'; drawPlan(); return; } if (!wish.on.size) { wish.note = 'Pick at least one.'; drawPlan(); return; } me.plan = { ...(me.plan || {}), [wish.id]: SKILLS.map(q => q.id).filter(id => wish.on.has(id)) }; saveMe(); wish = null; start(true); }
function planKeyDown(e, k, onBtn) { if (e.code === 'Escape') { wish = null; setMode('title'); return; } const n = /^(Digit|Numpad)([1-7])$/.exec(e.code); if (n) { toggleSkill(SKILLS[+n[2] - 1].id); return; } if (!onBtn && (k === 'up' || k === 'jump' || e.code === 'Enter')) { e.preventDefault(); rideIt(); } }

/* ---------- screens ---------- */
function layout() { document.body.classList.toggle('touch', isTouch); tEl.hidden = !(isTouch && mode === 'play' && !ask && ride && ride.lane === null); qEl.hidden = !(ask && mode === 'play'); document.body.classList.toggle('asking', !qEl.hidden); readTop(); lastTeach = null; if (tEl.hidden) { touches.clear(); paintTouch(); } if (mode === 'title') { const g = $('#go'); if (g) g.textContent = isTouch ? 'Tap to ride' : 'Press W to ride'; } }
function setMode(m) { mode = m; $('#title').hidden = m !== 'title'; $('#hud').hidden = m === 'title' || m === 'garage' || m === 'parent' || m === 'plan'; $('#parent').hidden = m !== 'parent'; if (m !== 'parent') $('#parent').innerHTML = ''; $('#pause').style.visibility = m === 'play' ? 'visible' : 'hidden'; $('#score').style.visibility = m === 'pit' ? 'hidden' : 'visible'; $('#card').hidden = !(m === 'pause' || m === 'end' || m === 'plan'); pEl.hidden = !(m === 'pit' || m === 'garage'); if (m !== 'play') { $('#teach').classList.remove('on'); } if (m === 'title' || m === 'garage' || m === 'parent') { fire.stop(); showOff(); } if (m === 'title') { ride.reset(); snap(); pit = null; ride.hold = false; drawTitle(); } layout(); snd.quiet(m === 'pause'); }
const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.2l3 6.5 7.1.8-5.3 4.8 1.5 7L12 17.7 5.700 21.300l1.500-7L1.900 9.500l7.100-.8z"/></svg>';
function drawTitle() {
  const p = points(), h = here(), L1 = LEVELS[h.i], key = hasKey(h.i);
  $('#title').innerHTML = `<div class="top"><button class="quiet" data-a="parent">Parents</button><span class="coins">${num(coins())}</span><button class="dark" data-a="garage">Garage</button></div>
    <div class="mid"><h1>Ride</h1><button id="go" class="big" data-a="go"></button><div class="sec ${key ? 'open' : ''}">${key ? `<button data-s="${h.i}" class="${h.s ? 'on' : ''}">${STAR}Secret road: ${L1.secret.name}</button>` : `${STAR}<span>Get every question right to open a secret road.</span>`}</div></div>
    <div class="places">${LEVELS.map((L, i) => { const o = isOpen(i), k = hasKey(i); return `<button class="place ${i === h.i ? 'on' : ''}" data-p="${i}" ${o ? '' : 'disabled'}>${THUMBS[L.id] ? `<img alt="" src="${THUMBS[i === h.i && h.s ? L.secret.id : L.id] || THUMBS[L.id]}">` : ''}${o ? `<i class="tg">${tagOf(planOf(i))}</i>` : ''}${o ? `<i class="st ${k ? 'open' : ''}">${STAR}</i>` : ''}<span>${i === h.i && h.s ? L.secret.name : L.name}<em>${o ? (i === h.i && h.s ? L.secret.to : `Level ${i + 1}<q> ${L.to}</q>`) : `${num(p)} of ${L.need} points`}</em>${o ? '' : `<div class="meter"><i style="width:${Math.min(100, p / L.need * 100)}%"></i></div>`}</span></button>`; }).join('')}</div>`; layout();
}
function choosePlace(d) { let i = here().i; do { i = (i + d + LEVELS.length) % LEVELS.length; } while (!isOpen(i)); goTo(i); drawTitle(); }
$('#title').addEventListener('click', e => { const b = e.target.closest('button'); wake(); if (!b) return; if (b.dataset.p !== undefined) { const i = +b.dataset.p, h = here(); goTo(i, i === h.i && h.s); start(); } else if (b.dataset.s !== undefined) { goTo(+b.dataset.s, true); start(); } else if (b.dataset.a === 'garage') { snd.click(); openGarage('title'); } else if (b.dataset.a === 'parent') { setMode('parent'); parentView($('#parent'), { raw, PRE, reps: repsSave(), log: () => log, note, close: () => setMode('title'), start: ALLRIDERS ? START[me.grade || 4] : null }); } else start(); });
function go() {
  fire.stop(); showOff(); /* before the next place is timed */ voices(); reps = repsSave(); { const h = here(); loadPlace(h.i, h.s && hasKey(h.i)); } obstacles(); ride.reset(); snap(); setLook(); for (const q of [...T.gates, ...T.pits]) q.done = false; ask = null; pit = null; doorsA.hide(); doorsB.hide(); picker = new Mix({ log, reps, start: ALLRIDERS ? START[me.grade || 4] : startHis(reps), facts: !ALLRIDERS, plan: planOf(level) }); autoT = 0; spellG.hide(); resetPose(); rideStats = { tricks: {}, right: [], bursts: 0, p: 0, c: 0, first: 0, n: 0, before: points(), miss: [], key: '', hi: 0, rings: 0, best: log.reduce((a, e) => e.y === 'ride' && e.l === LEVELS[level].n && !!e.x === secret ? Math.max(a, e.st || 0) : a, 0) }; slowK = 1; letGo(); camInit = false; $('#pop').innerHTML = ''; fpsN = fpsT = late = lateAll = 0; settle = 1; hud.shown = 0; if (document.activeElement) document.activeElement.blur(); setMode('play'); last = performance.now(); if (held.up) press('up');
}
/* ready: he has just said what to work on, or is riding the same road again */
function start(ready) { const h = here(); if (ready !== true && !(h.s && hasKey(h.i))) { openPlan(h.i); return; } if ((h.i !== level || (h.s && hasKey(h.i)) !== secret) && !(TEST && !FULL)) { $('#load').hidden = false; $('#title').hidden = true; $('#card').hidden = true; mode = 'load'; setTimeout(() => { go(); draw(0.016); $('#load').hidden = true; last = performance.now(); }, 60); } else go(); }
function pause() { if (mode !== 'play' || ride.finished) return; Voice.hush(); setMode('pause'); movesCard(); }
function resume() { letGo(); setMode('play'); last = performance.now(); if (ask) ask.t0 += 0; }
function setCard() {
  const row = (a, name) => `<button class="set" data-a="${a}" role="switch" aria-checked="${!!me[a]}"><span>${name}</span><i></i></button>`;
  $('#card').innerHTML = `<div class="sheet"><h2>Settings</h2><div class="sets">${row('music', 'Music')}${row('motor', 'Bike sound')}${row('sound', 'Sound effects')}${row('read', 'Read aloud')}${row('calm', 'Less motion')}</div><div class="row bar"><button class="big" data-a="resume">Keep riding</button><button class="ghost" data-a="moves">Moves</button></div></div>`;
}
function movesCard() {
  const M = [['Steer', G.steer()], ['Jump', G.jump()], ['Wheelie', G.wheelie()], ['Drift', G.drift()], ['Turbo', G.turbo()], ['Brake', G.brake()], ['Backflip', G.jump() + then + G.back()], ['Front flip', G.jump() + then + G.front()], ['Gainer', G.jump() + then + G.gainer()], ['360', G.jump() + then + G.spin()], ['No-hander', G.jump() + then + G.hands()], ['Tail whip', G.jump() + then + G.whip()], ['Cork', G.jump() + then + G.cork()], ['Superman', G.jump() + then + G.sup()]];
  $('#card').innerHTML = `<div class="sheet"><h2>Moves</h2><div class="moves">${M.map(m => `<div><span>${m[0]}</span><span class="g">${m[1]}</span></div>`).join('')}</div><div class="row bar"><button class="big" data-a="resume">Keep riding</button><button class="ghost" data-a="home">Places</button><button class="ghost" data-a="settings">Settings</button></div></div>`;
}
function endCard() {
  const S = rideStats, b = ride.best, p = points(), opened = LEVELS.findIndex(L => L.need > S.before && L.need <= p), nxt = LEVELS.find((L, i) => L.need > p && !isOpen(i)), rows = [], best = ride.style > S.best && S.best > 0, sec = LEVELS[level].secret;
  if (!secret) rows.push(['Points', '+' + S.p], ['Coins', '+' + S.c]); if (b) rows.push(['Best trick', b.names.join(' + ')]); if (S.hi > 6) rows.push(['Biggest air', Math.round(S.hi * 3.28) + ' feet high']); if (S.rings) rows.push(['Rings', S.rings]); if (S.bursts) rows.push(['Super bursts', S.bursts]); if (S.tube > 0.4) rows.push(['In the barrel', S.tube.toFixed(1) + ' seconds']); if (ride.wheelieBest && !secret) rows.push(['Longest wheelie', ride.wheelieBest.toFixed(1) + ' seconds']); rows.push([best ? 'Style, your best yet' : 'Style', num(ride.style)]);
  const head = S.key ? (S.key === 'perfect' ? 'Every one right!' : 'You fixed them all!') : opened > 0 ? LEVELS[opened].name + ' is open!' : `You made it ${L0.to}!`;
  $('#card').innerHTML = `<div class="sheet finish"><h2>${head}</h2>${S.key ? `<button class="keyc" data-a="secret">${THUMBS[sec.id] ? `<img alt="" src="${THUMBS[sec.id]}">` : ''}<span>${STAR}${sec.name}<em>Secret road, ${sec.to}</em></span></button>` : ''}${S.key && opened > 0 ? `<div class="sm" style="margin:0 0 6px">${LEVELS[opened].name} is open too.</div>` : ''}<div class="stats">${rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div>${!S.key && opened <= 0 && nxt && !secret ? `<div class="sm">${nxt.name}: ${num(p)} of ${nxt.need} points</div><div class="meter"><i style="width:${p / nxt.need * 100}%"></i></div>` : ''}<div class="row">${S.key ? `<button class="big" data-a="secret">Ride it</button><button class="ghost" data-a="home">Places</button>` : opened > 0 ? `<button class="big" data-a="open" data-p="${opened}">Go there</button><button class="ghost" data-a="again">Ride again</button>` : `<button class="big" data-a="again">Ride again</button>${secret ? '' : '<button class="ghost" data-a="change">Change what I work on</button>'}<button class="ghost" data-a="home">Places</button>`}</div></div>`;
}
$('#card').addEventListener('click', e => { const b = e.target.closest('[data-a],[data-sk],[data-gr]'); if (!b) return; const a = b.dataset.a; wake(); if (b.dataset.sk) { toggleSkill(b.dataset.sk); return; } if (b.dataset.gr) { setGrade(+b.dataset.gr); return; } snd.click(); if (a === 'pgo') { rideIt(); return; } if (a === 'change') { if (performance.now() - endAt > 450) openPlan(level); return; } if (a === 'resume') resume(); else if (a === 'home') { ask = null; doorsA.hide(); doorsB.hide(); setMode('title'); } else if (a === 'again') { if (performance.now() - endAt > 450) start(true); } else if (a === 'open') { goTo(+b.dataset.p); start(); } else if (a === 'secret') { if (performance.now() - endAt > 450) { goTo(level, true); start(); } } else if (a === 'settings') setCard(); else if (a === 'moves') movesCard(); else { me[a] = !me[a]; saveMe(); snd.setOn(me.sound); snd.setMusic(me.music); snd.setMotor(me.motor); if (me.read) voices(); else Voice.hush(); setCard(); const f = $(`#card [data-a=${a}]`); if (f) f.focus(); } });
$('#pause').addEventListener('click', () => { wake(); pause(); });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !isTouch) { isTouch = true; layout(); } });
addEventListener('pointerdown', e => { if (mode === 'end' && SHOW && !e.target.closest('button,.sheet')) fire.mine(e.clientX / innerWidth * 2 - 1, Math.max(-0.2, 1 - e.clientY / innerHeight * 2)); });
$('#skip').addEventListener('click', () => { snd.click(); fire.skip(); });

/* ---------- what happens on each event ---------- */
const popEl = $('#pop'); let shake = 0, flash = 0, thud = 0, fovKick = 0;
function say(a, b, soft) { popEl.innerHTML = `<div class="${soft ? 'soft' : ''}">${a}${b ? `<b>${b}</b>` : ''}</div>`; }
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), NC0 = () => world.X.NC[0], dustC = () => T.paved(ride.s) && !ride.off ? 0xcfc8cc : ride.off && world.theme.theme === 'coast' ? 0xb9c88a : world.theme.dirt[2];
function dust(n, size, up = 0.6) { P(ride.s, ride.x, ride.y - T.elev(ride.s) + 0.15, tmpA); const th = T.theta(ride.s), hex = dustC(); for (let i = 0; i < n; i++) puff(tmpA, Math.sin(th) * ride.v * 0.25, up, -Math.cos(th) * ride.v * 0.25, size * (0.6 + pr() * 0.7), 0.5 + pr() * 0.4, hex); }
/* spray from the back of the board: water on the wave, powder on the snow */
let wakeT = 0;
function spray(r, th) {
  const water = r.board === 'surf', hard = Math.min(1, Math.abs(r.steer) * 0.7 + Math.abs(vis.bank) * 0.5), n = 2 + (hard * 4 | 0); tmpB.set(0, 0.06, bike.tailAt.z * 0.9).applyQuaternion(bike.root.quaternion).add(V0); const side = Math.sign(r.steer || vis.bank || 1);
  for (let i = 0; i < n; i++) { tmpA.set(tmpB.x + (pr() - 0.5) * 0.3, tmpB.y + 0.05, tmpB.z + (pr() - 0.5) * 0.3); puff(tmpA, -Math.sin(th) * 1.5 - Math.cos(th) * side * hard * 3.4, 1.4 + hard * 2.6, Math.cos(th) * 1.5 - Math.sin(th) * side * hard * 3.4, (water ? 0.26 : 0.34) * (0.6 + pr() * 0.8) * (1 + hard), 0.4 + pr() * 0.35, water ? 0xf2fdff : 0xd6e6ff, 1.05); }
  if (pr() < 0.5) world.bursts.add(tmpB, water ? '#ffffff' : '#e8f4ff', 1 + (hard * 3 | 0), 2.2 + hard * 2, 2.4, 0.12, 0.6, 2);
}
function on(e) {
  if (e.type === 'bump') {
    const t = e.t; knock(t, e.hard); if (t.kind === 'bush') { snd.rustle(); P(t.s, t.x, 0.5 + T.side(t.s, t.x), tmpA); for (let i = 0; i < 7; i++) puff(tmpA, 0, 1.6, 0, 0.16 + pr() * 0.14, 0.7, { coast: 0x6fb04c, frost: 0xeef6ff }[world.theme.theme] || 0x6d9a58); return; }
    if (e.hard) { snd.crash(); dust(12, 0.7, 1.4); say(pickOne(['Whoa!', 'Bump!', 'Hang on!']), '', true); if (!me.calm) shake = 0.6; thud = 1; } else { snd.clatter(t.kind); dust(5, 0.45, 1); if (!me.calm) shake = Math.max(shake, 0.2); }
  } else if (e.type === 'clear') { snd.pop(); seen.dodge = 3; say('Cleared it!', '+50', true); } else if (e.type === 'close') { snd.pop(); say('Close one!', '+30', true); }
  else if (e.type === 'edge') { if (e.rail) snd.thump(0.3); dust(3, 0.4); }
  else if (e.type === 'launch') { if (e.bump) return; if (e.lip) { seen[ride.board] = (seen[ride.board] || 0) + 1; fovKick = 1; snd.whoosh(); P(ride.s, ride.x, ride.y - T.elev(ride.s), tmpA); world.bursts.add(tmpA, '#ffffff', 26, 5, 5, 0.3, 0.8, 2); } for (const p of touches.values()) if (!p.steer) { p.x0 = p.x; p.y0 = p.y; } if (e.hop) snd.hop(); else { if (e.ramp === 'mega') { snd.mega(); fovKick = 1.4; } snd.lip(); if (e.pop) { snd.pop(); say('Great jump!', '', true); } } dust(4, 0.4); }
  else if (e.type === 'swap') {
    bike.use(e.kind || me.bike); const c = e.kind === 'surf' ? '#bff4ff' : e.kind === 'snow' ? '#ffffff' : '#ffe0a0'; P(ride.s, ride.x, ride.y - T.elev(ride.s) + 0.7, tmpA); world.bursts.add(tmpA, c, 46, 7, 4, 0.34, 0.8, 1); world.bursts.add(tmpA, NC0(), 18, 5, 3, 0.26, 0.7, 1); fovKick = 1; flash = Math.max(flash, 0.4); snd.around(); snd.pop(); if (e.kind) { say(e.kind === 'surf' ? 'Surf!' : 'Snowboard!', ''); (e.kind === 'surf' ? snd.splash : snd.pad)(); }
  } else if (e.type === 'tube') { say('In the barrel!', '', true); snd.clean(2); }
  else if (e.type === 'zone') { rideStats.rings += e.rings; if (e.pts >= 50) say(e.kind === 'surf' ? 'What a wave' : 'What a run', '+' + num(e.pts)); if (e.kind === 'surf') { rideStats.wave = Math.max(rideStats.wave || 0, e.pts); rideStats.tube = Math.max(rideStats.tube || 0, e.tube || 0); } snd.clean(3); }
  else if (e.type === 'pad') { snd.pad(); fovKick = 1; } else if (e.type === 'loop') { snd.loop(); fovKick = 1; } else if (e.type === 'looped') { say('Loop!', '+' + e.pts); snd.clean(3); flash = 0.6; }
  else if (e.type === 'ring') { const h = e.h; if (!e.low) rideStats.rings++; snd.ring(e.n, e.gold); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; P(h.s, (h.x || 0) + Math.cos(a) * h.r, h.up + Math.sin(a) * h.r, tmpA); world.bursts.add(tmpA, i % 3 ? (e.gold ? '#ffd23d' : world.X.NC[0]) : '#ffffff', 4, 5, 2, 0.24, 0.9); } say(e.low ? 'Ring!' : e.n === 3 ? 'All three rings!' : e.gold ? 'Gold ring!' : 'Ring!', '+' + e.pts, true); flash = e.gold ? 0.7 : 0.35; }
  else if (e.type === 'trick') snd.whoosh(); else if (e.type === 'around') snd.around();
  else if (e.type === 'land') { for (const k in fresh) fresh[k] = false; thud = 1; dust(e.airT > 0.9 ? 12 : 4, e.airT > 0.9 ? 0.75 : 0.4, 1.4); snd.thump(Math.min(1, e.airT / 1.6)); rideStats.hi = Math.max(rideStats.hi, e.hi || 0); if (e.mega) { P(ride.s, ride.x, ride.y - T.elev(ride.s) + 0.3, tmpA); world.bursts.add(tmpA, world.theme.night ? '#8fd8ff' : '#ffe0b0', 60, 11, 9, 0.7, 1.0, 3); } for (const t of e.names) { const q = rideStats.tricks[t] = rideStats.tricks[t] || { t, n: 0, pts: 0 }; q.n++; q.pts = Math.max(q.pts, e.pts / e.names.length); } if (e.names.length) { snd.clean(e.count + e.mult); say(e.names.join(' + '), '+' + num(e.pts) + (e.mult > 1 ? `  combo ×${e.mult}` : '')); flash = 0.75; fovKick = 1; } if (!me.calm) shake = Math.min(e.mega ? 0.8 : 0.5, e.airT * 0.22); }
  else if (e.type === 'wobble') { for (const k in fresh) fresh[k] = false; snd.thump(0.6); snd.wobble(); dust(10, 0.7, 1.2); say('Whoa! Saved it', '', true); if (!me.calm) shake = 0.45; }
  else if (e.type === 'wheelie') { seen.wheelie = 1; say(e.t.toFixed(1) + ' second wheelie', '+' + e.pts, true); snd.pop(); } else if (e.type === 'bonk') { snd.thump(0.5); thud = 0.8; }
  else if (e.type === 'snap') { seen.drift = 1; snd.snap(); say('Drift', '+' + e.pts, true); fovKick = 0.7; } else if (e.type === 'carve') { snd.pop(); say('Clean line', '+' + e.pts, true); }
  else if (e.type === 'turbo') { seen.turbo = 1; snd.turbo(); fovKick = 1; } 
  else if (e.type === 'burst') { seen.burst = (seen.burst || 0) + 1; rideStats.bursts++; snd.burst(e.n); fovKick = 1.6; flash = 0.55; if (!me.calm) shake = 0.35; say(e.n > 1 ? `Super burst ×${e.n}!` : 'Super burst!', '+' + e.pts, true); for (let i = 0; i < 26; i++) { P(e.b.s + 2 + pr() * 6, e.b.x + (pr() - 0.5) * 2.6, 0.3 + pr() * 1.4, tmpA); world.bursts.add(tmpA, i % 3 ? '#ffb01f' : '#fff2c0', 2, 7, 3, 0.2, 0.7); } }
  else if (e.type === 'finish') { laps++; note({ y: 'ride', l: LEVELS[level].n, ...(secret ? { x: 1 } : {}), h: Math.round(rideStats.hi), rg: rideStats.rings, st: ride.style, tm: Math.round(ride.time), b: me.bike, n: rideStats.n, f: rideStats.first, fp: fpsT > 0 ? Math.round(fpsN / fpsT) : 0, lt: fpsN ? Math.round(lateAll / fpsN * 100) : 0, q: quality }); snd.finish(); if (SHOW) { seatShow(); fire.hello(darkK()); } flash = 1; say('You made it!', ''); setTimeout(() => { if (mode === 'play' && ride.finished) atFinish(); }, SHOW ? 3000 : 200); }
}

/* ---------- every frame ---------- */
let last = performance.now(), acc = 0, late = 0, lateAll = 0, settle = 1, base = 16.7, tick = 0, halve = false, odd = false, camInit = false, fpsN = 0, fpsT = 0, slow = 0, hist = 0, spinW = 0, crank = 0, clock = 0; const vis = { lean: 0, wh: 0, pitch: 0, tuck: 0, hands: 0, bob: 0, yaw: 0, fast: 0, shift: 0, gain: 0, air: 0, sup: 0 }; let slowK = 1, loopK = 0, megaK = 0, burstK = 0, sparkT = 0; const lightC = new THREE.Color(), lightC2 = new THREE.Color(), GOLD = new THREE.Color('#ffb01f').multiplyScalar(1.5);
const CORK = new THREE.Vector3(1, 0.85, 0.42).normalize(), loopP = new THREE.Vector3(), loopL = new THREE.Vector3(), loopU = new THREE.Vector3(), camP = new THREE.Vector3(), camL = new THREE.Vector3(), M4 = new THREE.Matrix4(), QI = new THREE.Quaternion(), QZ = new THREE.Quaternion(), ZA = new THREE.Vector3(0, 0, 1), SV = new THREE.Vector3(), V0 = new THREE.Vector3(), ez = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
let gz1 = 3.7, gy1 = 0.86, camSide = 0.3, camH = 0, camLift = 0, camBack = 0, camFov = 62, camRoll = 0, orb = 2.45; const hud = { mph: -1, st: -1, shown: 0 };
/* The ride moves in exact 1/120 second steps, but screens don't line up with those steps.
   So the picture is drawn part way between the last two, and it glides instead of stuttering. */
const was = { s: 0, x: 0, y: 0, psi: 0, slide: 0, wa: 0, steer: 0, v: 0, a: 0, g: 0 }; let view = null, vRot = null, vGrab = null;
function snap() { const r = ride; was.s = r.s; was.x = r.x; was.y = r.y; was.psi = r.psi; was.slide = r.slide; was.wa = r.wa; was.steer = r.steer; was.v = r.v; was.a = r.rot ? r.rot.a : 0; was.g = r.grab ? r.grab.t : 0; }
function between() {
  if (!view || Object.getPrototypeOf(view) !== ride) view = Object.create(ride); const r = ride, k = Math.abs(r.s - was.s) > 1.5 ? 1 : Math.max(0, Math.min(1, acc * 120));
  for (const q of ['s', 'x', 'y', 'psi', 'slide', 'wa', 'steer', 'v']) view[q] = was[q] + (r[q] - was[q]) * k;
  view.rot = r.rot ? Object.assign(vRot || (vRot = {}), r.rot, { a: r.rot.a < was.a ? r.rot.a : was.a + (r.rot.a - was.a) * k }) : null; view.grab = r.grab ? Object.assign(vGrab || (vGrab = {}), r.grab, { t: r.grab.t < was.g ? r.grab.t : was.g + (r.grab.t - was.g) * k }) : null; return view;
}
function simulate(dt) {
  /* the biggest jumps play a little slower, so there is time for more tricks */
  { const m = mode === 'play' && ride.air && ride.mega && ride.airT > 0.25 && ride.toLand() > 0.45; slowK += ((m ? (T.grav < 10 ? 0.85 : 0.62) : 1) - slowK) * Math.min(1, dt * (m ? 4 : 7)); dt *= slowK; }
  acc = Math.min(acc + dt, 0.06); const h = 1 / 120;
  while (acc >= h) { acc -= h; if (!ask && !ride.air && !ride.finished && mode === 'play') { const g = T.gates.find(q => !q.done && ride.s >= q.s0 && ride.s < q.s0 + 60); if (g) openGate(g); } autoT = Math.max(0, autoT - h); stepAsk(h); stepPit(); if (mode !== 'play' && mode !== 'end') break; snap(); ride.step(readInput(), h); if (ride.events.length) for (const e of ride.events.splice(0)) on(e); }
}
function draw(dt) {
  clock += dt; const r = between(), s = r.s, th = T.theta(s), grounded = !r.air, live = mode === 'play' || mode === 'end', still = mode === 'title' || mode === 'plan' || mode === 'garage' || (mode === 'pit' && !(pit && pit.key)), keyK = mode === 'pit' && pit && pit.key;
  spinW += r.v * dt / bike.r; const pedaling = live && r.v > 1 && !r.air && !r.drift && !r.wh && !r.finished && bike.id === 'switchback'; crank += (pedaling ? Math.min(9, 2.5 + r.v * 0.42) : 0) * dt;
  const wild = Math.abs(r.x) > 5.5, slopeA = wild ? Math.atan((r.gnd(s + 0.6, r.x) - r.gnd(s - 0.6, r.x)) / 1.2) : Math.atan(T.slope(s) + (grounded ? T.rampSlope(s) : 0)), pt = grounded ? slopeA : Math.max(-0.35, Math.min(0.5, Math.atan2(r.vy, Math.max(8, r.v)) * 0.7)); vis.pitch = ez(vis.pitch, pt, grounded ? 16 : 5, dt); vis.wh = r.wh ? r.wa : ez(vis.wh, 0, 11, dt);
  vis.lean = ez(vis.lean, grounded ? r.steer * (0.34 + Math.min(0.2, r.v * 0.008)) * (r.hold ? 0 : 1) + r.slide * 0.3 : r.steer * 0.12, 9, dt); vis.yaw = ez(vis.yaw, r.psi * 0.9 + r.slide, 12, dt); vis.shift = ez(vis.shift, r.steer, 7, dt); thud = Math.max(0, thud - dt * 4.2); const spin = r.rot ? r.rot.a : 0, gn = r.rot && r.rot.id === 'gainer';
  vis.tuck = ez(vis.tuck, (r.rot && !gn ? 0.9 : r.air ? 0.35 : r.burst ? 1 : r.turbo ? 0.75 : r.pop ? 1 : 0.12) + thud * 1.1, 14, dt); vis.fast = ez(vis.fast, r.burst ? 1.25 : r.turbo ? 1 : r.v / 30, 5, dt); vis.hands = ez(vis.hands, mode === 'end' && fire.cheer() > 0 ? 1 : r.grab && r.grab.id === 'hands' && r.grab.t < r.grab.dur * 0.78 ? 1 : 0, 17, dt); vis.gain = ez(vis.gain, gn && spin < 5.1 ? 1 : 0, gn ? 12 : 14, dt); vis.air = ez(vis.air, r.air ? 1 : 0, 9, dt); vis.bank = ez(vis.bank || 0, r.board && grounded ? Math.atan((T.wall(s, r.x + 0.25) - T.wall(s, r.x - 0.25)) / 0.5) : 0, r.air ? 3 : 14, dt); vis.sup = ez(vis.sup, r.grab && r.grab.id === 'super' && r.grab.t < r.grab.dur * 0.76 ? 1 : 0, 13, dt);
  const wh = r.grab && r.grab.id === 'whip' ? Math.min(1, r.grab.t / r.grab.dur) : 0, whipE = wh * wh * (3 - 2 * wh); vis.bob = pedaling ? Math.sin(crank * 2) * 0.018 : still ? Math.sin(clock * 1.7) * 0.007 : (grounded && r.v > 3 ? Math.sin(clock * 21) * (wild ? 0.02 : 0.0035) : 0); const wob = r.wobble > 0 ? Math.sin(clock * 26) * r.wobble * 0.2 : 0;
  const inL = T.loopAt(s), ph = inL ? T.phi(s) : 0; PL(s, r.x, r.y - T.elev(s) + 0.04 + (Math.abs(r.x) > 5 && r.hold ? 0.05 : 0), V0); bike.root.position.copy(V0); bike.root.rotation.set(vis.pitch + ph, -th - vis.yaw * (r.board ? 1.25 : 1), (-vis.lean + wob * 0.5) * (bike.quad ? 0.32 : 1) + vis.bank);
  const e = spin > 0 ? spin - Math.sin(spin) * 0.18 : 0; bike.com.rotation.set(0, 0, 0); if (r.rot) { if (r.rot.axis === 'pitch') bike.com.rotation.x = e * r.rot.dir; else if (r.rot.axis === 'cork') bike.com.quaternion.setFromAxisAngle(CORK, e); else { bike.com.rotation.y = e * r.rot.dir; bike.com.rotation.z = Math.sin(spin / 2) * -0.35 * r.rot.dir; } }
  bike.pose({ crank, wheelSpin: spinW, steer: still ? 0.25 : grounded ? r.steer * 0.7 - r.slide * 1.3 : r.steer * 0.3, wheelie: vis.wh, tuck: Math.min(1.5, vis.tuck), hands: vis.hands, whip: whipE, bat: r.bat, bob: vis.bob, wobble: wob, shift: vis.shift, fast: vis.fast, gain: vis.gain, air: vis.air, sup: vis.sup });
  bike.mats.tail.color.set(inp.brake && grounded && live && !r.wh ? 0xff6a50 : 0xd8261c); bike.beam.visible = !!world.theme.night && !r.board && grounded && !r.wh && !inL && Math.abs(spin) < 0.01; bike.under.visible = !!world.theme.night && Math.abs(vis.bank) < 0.2 && r.y - r.gnd(s, r.x) < 0.4;
  const gy = r.gnd(s, r.x), hgt = r.y - gy, sh = quality < 3; P(s, r.x, gy - T.elev(s) + 0.075, blob.position); blob.rotation.set(-Math.PI / 2 + slopeA, -th - vis.yaw, 0); blob.material.opacity = sh ? 0.16 + Math.min(0.3, hgt * 0.35) : 0.42; { const z = 1 + Math.min(0.7, hgt * 0.14); blob.scale.set((bike.quad ? 1.15 : 0.55) * z, 1.45 * z, 1); } blob.visible = !inL && hgt < 14 && Math.abs(vis.bank) < 0.22 && r.board !== 'surf'; if (r.board && live && grounded && r.v > 6 && (wakeT += dt) > 0.022) { wakeT = 0; spray(r, th); }
  if (live && grounded && (r.drift || r.off || (r.v > 16 && !T.paved(s))) && (hist += dt) > (r.drift ? 0.02 : 0.05)) { hist = 0; tmpB.set(0, 0.12, 0.62).applyQuaternion(bike.root.quaternion).add(V0); puff(tmpB, Math.sin(th) * r.v * 0.22, 0.7, -Math.cos(th) * r.v * 0.22, r.drift ? 0.95 : 0.42, r.drift ? 0.8 : 0.55, dustC()); }
  for (let i = 0; i < PUFFS; i++) { const p = pf[i]; if (p.l > 0) { p.l -= dt; p.p.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - 1.8 * dt); const u = 1 - p.l / p.m, k = p.l > 0 ? p.k * (0.35 + u * 1.3) * (1 - u * u * u) : 0; M4.compose(p.p, QI.copy(cam.quaternion).multiply(QZ.setFromAxisAngle(ZA, i * 1.3 + u)), SV.set(k, k, k)); } else M4.makeScale(0, 0, 0); puffs.setMatrixAt(i, M4); } puffs.instanceMatrix.needsUpdate = true;

  /* camera */
  const port = cam.aspect < 0.9; let want = th + r.psi * 0.45 + r.slide * 0.28; if (!camInit) { camH = want; camLift = r.y; camBack = 5; }
  camH = ez(camH, want, 7, dt); camLift = ez(camLift, r.y, r.air ? 5 : 11, dt); megaK = ez(megaK, r.air && r.mega && !me.calm ? 1 : 0, r.air ? 2.4 : 3.2, dt); camBack = ez(camBack, (port ? 5.6 : 4.4) + (r.air ? Math.min(1.3, 0.5 + r.airT * 0.9) : 0) + megaK * 2.6 + (r.burst ? 0.7 : r.turbo ? 0.35 : 0) + (r.wh ? 0.5 : 0) + (ask ? 1.5 : 0), 4, dt);
  if (still) {
    const g = mode === 'garage', pp = mode === 'pit', base = -th; orb = g && tab === 'number' ? ez(orb % 6.28318, orb % 6.28318 > 3.4 ? 6.6 + Math.sin(clock * 0.5) * 0.35 : 0.32 + Math.sin(clock * 0.5) * 0.35, 5, dt) : g ? orb + dt * 0.35 : pp ? 3.9 + Math.sin(clock * 0.2) * 0.16 : 2.5 + Math.sin(clock * 0.16) * 0.6; const a = orb + base, d = (port ? (mode === 'title' || mode === 'plan' ? 7.2 : 6.7) : g ? (gz1 = ez(gz1, tab === 'helmet' ? 1.9 : tab === 'shirt' || tab === 'number' ? 2.7 : 3.7, 5, dt)) : pp ? 5.9 : 4.1); camP.set(V0.x + Math.sin(a) * d, V0.y + (pp ? 1.7 : 1.15), V0.z + Math.cos(a) * d); cam.position.copy(camP); camL.copy(V0); gy1 = ez(gy1, !g || port ? 0.86 : tab === 'helmet' ? 1.62 : tab === 'shirt' || tab === 'number' ? 1.32 : 0.86, 5, dt); camL.y += gy1; if (g && !port) camP.y += gy1 - 0.86, cam.position.y = camP.y; cam.up.set(0, 1, 0); cam.lookAt(camL); cam.fov = port ? 50 : 40;
    const W = innerWidth, H2 = innerHeight; if (port) cam.setViewOffset(W, H2, 0, H2 * (mode === 'title' || mode === 'plan' ? 0.05 : 0.27), W, H2); else cam.setViewOffset(W, H2, W * (mode === 'title' || mode === 'plan' ? -0.19 : 0.2), H2 * (mode === 'title' || mode === 'plan' ? 0.08 : 0), W, H2); cam.updateProjectionMatrix(); camInit = false;
  } else {
    if (keyK && !port) cam.setViewOffset(innerWidth, innerHeight, innerWidth * 0.18, 0, innerWidth, innerHeight); else if (cam.view && cam.view.enabled) cam.clearViewOffset(); camSide = ez(camSide, ask ? 0 : r.board === 'surf' ? 1.9 + Math.min(0, r.x + 2) * 0.12 : r.board ? 0.2 : r.wh ? 1.7 : r.air ? 1.25 + megaK * 2.6 : 0.3, 4, dt); const sd = camSide - (ask ? r.x * 0.55 : 0); camP.set(V0.x - Math.sin(camH) * camBack + Math.cos(camH) * sd, camLift + (port ? 2.3 : 1.95) + (ask ? 0.5 : 0) - megaK * 1.5, V0.z + Math.cos(camH) * camBack + Math.sin(camH) * sd);
    const floor = (T.gaps.some(g => s - camBack > g[0] - 3 && s - camBack < g[1]) ? -1e9 : r.gnd(Math.max(0, s - camBack), r.x)) + 0.9; if (camP.y < floor) camP.y = floor; const ox = ask ? -r.x * 0.55 : 0; camL.set(V0.x + Math.sin(camH) * 5 + Math.cos(camH) * ox, (camLift * 0.45 + r.y * 0.55) + 1.05 + (ask ? 0.5 : 0) + T.slope(Math.min(T.n, s + 8)) * 3, V0.z - Math.cos(camH) * 5 + Math.sin(camH) * ox);
    if (shake > 0) { shake = Math.max(0, shake - dt * 1.7); camP.y += Math.sin(clock * 71) * shake * 0.2; camP.x += Math.sin(clock * 57) * shake * 0.12; }
    /* in a loop the camera follows the track around behind him */
    const nearL = T.loops.find(l => s > l.s0 - 3 && s < l.s0 + l.len + 3); loopK = ez(loopK, nearL ? 1 : 0, nearL ? 9 : 5, dt);
    if (loopK > 0.004) { const l = nearL || T.loops.find(l => Math.abs(s - l.s0 - l.len) < 90 || Math.abs(s - l.s0) < 90), a = T.phi(s); if (l) { PL(Math.max(0, s - (port ? 6.6 : 5.8)), r.x * 0.7, 2.7, loopP); PL(Math.min(T.n - 2, s + 2.2), r.x * 0.8, 0.55, loopL); loopU.set(-Math.sin(a) * Math.sin(th), Math.cos(a), Math.sin(a) * Math.cos(th)); camP.lerp(loopP, loopK); camL.lerp(loopL, loopK); } }
    if (mode === 'end' && SHOW) { showT += dt; showK = ez(showK, 1, 2.6, dt); seatShow(); camP.lerp(seatP, showK); camL.lerp(seatL, showK); if (showT > 7 && showT < 90) showHint.style.opacity = 0; } else showK = 0;
    cam.position.copy(camP); camRoll = ez(camRoll, me.calm || ask ? 0 : -vis.lean * 0.16, 6, dt); cam.up.set(Math.cos(camH) * -Math.sin(camRoll), Math.cos(camRoll), Math.sin(camH) * -Math.sin(camRoll)); if (loopK > 0.004) cam.up.lerp(loopU, loopK).normalize(); cam.lookAt(camL);
    fovKick = Math.max(0, fovKick - dt * 2); const f = (port ? 78 : 60) + (me.calm ? 0 : Math.max(0, r.v - 10) * 0.55 + (r.burst ? 13 : r.turbo ? 9 : 0) + fovKick * 4 + megaK * 7 + loopK * 6); camFov = ez(camInit ? camFov : f, f, 5, dt); cam.fov = camFov + ((port ? 80 : 64) - camFov) * showK; cam.updateProjectionMatrix(); camInit = true;
  }
  fire.update(dt, pipe.main.width, pipe.main.height); { const u = pipe.mOut.uniforms; u.nite.value = fire.mesh.visible && !still ? fire.nite : 0; }
  spellG.update(dt); stepProps(dt); supers.update(clock, dt); world.update(cam, V0, dt, s, pipe.main.height / (2 * Math.tan(cam.fov * 0.00872665)));
  streaks.visible = !me.calm && live && r.v > 21 && loopK < 0.1; if (streaks.visible) { streaks.material.color.set(r.burst ? 0xffc040 : 0xfff3dc); streaks.material.opacity = r.burst ? 0.85 : 0.5; for (let i = 0; i < STREAKS; i++) { const q = sk[i]; q.z += r.v * (r.burst ? 2.4 : 1.5) * dt; if (q.z > 6) { q.z -= 48; q.a = pr() * 6.28; q.r = 2.4 + pr() * 3.4; } tmpA.set(Math.cos(q.a) * q.r, Math.abs(Math.sin(q.a)) * q.r * 0.8 + 0.2, q.z - 8); eul.set(0, -camH, 0); tmpA.applyEuler(eul).add(V0); M4.makeRotationFromEuler(eul); M4.setPosition(tmpA); streaks.setMatrixAt(i, M4); } streaks.instanceMatrix.needsUpdate = true; }
  trAmt = ez(trAmt, live && (r.turbo || r.burst) ? 1 : 0, 6, dt); burstK = ez(burstK, live && r.burst ? 1 : 0, r.burst ? 14 : 4, dt); bike.root.updateMatrixWorld(); bike.com.localToWorld(tmpA.copy(bike.tailAt).setY(bike.tailAt.y - 0.98)); bike.com.localToWorld(tmpB.copy(bike.jetAt)); if (r.burst && (sparkT += dt) > 0.025) { sparkT = 0; for (let i = 0; i < 2; i++) { tmpA.set(tmpB.x + (pr() - 0.5) * 0.5, tmpB.y + (pr() - 0.5) * 0.4, tmpB.z + (pr() - 0.5) * 0.5); world.bursts.add(tmpA, pr() < 0.6 ? '#ff9a1f' : '#fff0b0', 1, 2.4, 1.2, 0.17, 0.45); } } trail.jets.position.copy(bike.jetAt); lightC2.copy(lightC).lerp(GOLD, burstK); trail.update(dt, clock, tmpB, cam.position, Math.min(1, trAmt) * (me.calm ? 0.5 : 1), burstK, lightC2, bike.jetX);

  if (mode !== 'title' && mode !== 'plan' && mode !== 'garage') {
    const m = Math.round(r.v * 1.6); if (m !== hud.mph) $('#mph span').textContent = hud.mph = m; hud.shown = r.style < hud.shown ? 0 : Math.min(r.style, hud.shown + Math.max(6, (r.style - hud.shown) * 6 * dt)); const st = Math.round(hud.shown); if (st !== hud.st) $('#score span').textContent = num(hud.st = st);
    E1.style.transform = `scaleX(${Math.min(1, s / T.finish)})`; E2.style.transform = `scaleX(${r.bat})`; E3.classList.toggle('low', r.spent);
    const t = teach(); if (t !== lastTeach) { lastTeach = t; const el = $('#teach'); if (t) el.innerHTML = t; el.classList.toggle('on', !!t); }
    const b = $('#bal'); b.classList.toggle('on', r.wh && r.wt > 0.35); if (r.wh) b.querySelector('.ndl').style.left = Math.max(2, Math.min(98, r.wa / 1.12 * 100)) + '%'; let kx = 0; for (const p of touches.values()) if (p.steer) kx = Math.max(-1, Math.min(1, (p.x - p.x0) / 58)); if (isTouch) knob.style.transform = `translateX(${kx * 44}px)`;
  }
  flash = Math.max(0, flash - dt * 2.6); pipe.hit = me.calm ? 0 : flash * 0.42; pipe.dt = dt; pipe.flashK = me.calm ? 0 : world.flash; snd.ride(r, live && !(pit && pit.key)); snd.scene(mode === 'pause' || mode === 'parent' ? 'off' : mode === 'pit' ? 'pit' : mode === 'play' || mode === 'end' ? (ask && ask.open ? 'ask' : 'ride') : 'menu'); renderer.info.reset(); cam.updateMatrixWorld(); doorsA.face(cam, innerWidth, innerHeight, askTop); doorsB.face(cam, innerWidth, innerHeight, askTop); pipe.render(world.scene, cam);
}
const E1 = $('#prog i'), E2 = $('#bat i'), E3 = $('#bat');
function frame(now) {
  requestAnimationFrame(frame); const gap = now - tick; tick = now; if (gap > 3 && gap < 60) base = Math.min(base * 1.002, gap < base ? base + (gap - base) * 0.2 : base * 1.002); if (halve && (odd = !odd)) return;
  let dt = Math.min(0.1, (now - last) / 1000); last = now; if (dt <= 0 || mode === 'pause' || mode === 'load' || mode === 'parent') return;
  if (mode === 'play' || mode === 'end') simulate(dt); draw(Math.min(dt, 0.05)); if (mode !== 'play') return;
  /* late pictures: first hold a steady half speed on fast screens, then fade out the extra shadows and light, and only then draw a little smaller. The picture never gets small enough to look blurry. */
  fpsN++; fpsT += dt; const slow = dt * 1000 > base * (halve ? 2 : 1) * 1.5; if (slow) lateAll++; settle -= dt; if (settle > 0) { late = 0; return; } late = late * 0.985 + (slow ? 0.015 : 0);
  if (late > 0.14) { late = 0; settle = 1.2; if (base < 11 && !halve) halve = true; else if (!pipe.lite && quality < 3) pipe.lite = true; else if (pipe.k * 0.9 >= clear() * 0.86) { scale *= 0.9; fit(); } }
}
async function boot() { await recover(); try { await document.fonts.load('italic 800 40px Ride', 'RIDE 0123'); } catch (e) { /* use the backup font */ } quality = TEST && !FULL ? 3 : 0; fit(); loadPlace(here().i, false); setMode('title'); draw(0.016); $('#load').hidden = true; last = performance.now(); if (!TEST) requestAnimationFrame(frame); voices(); }
$('#load').hidden = false; const ready = boot();
if (TEST) window.__t = { ready, get ride() { return ride; }, get T() { return T; }, start, go(i, s = false) { goTo(i, s); loadPlace(i, s); go(); }, get stats() { return rideStats; }, hasKey, here, goTo, drawTitle, Voice, snd, fire, reveal, finishUp, trailRoot: () => bike.root, words: () => WORDS, spell: () => SPELL,
  /* everything the voice may need to say */
  lines() { const L = new Set(), a = v => L.add(v); for (const f of FACTS) { const q = strategy(f); for (const t of [`${f.a} × ${f.b}`, `${f.b} × ${f.a}`, q.hint, q.steps, 'Now you type it.']) a('m:' + t); } for (const q of SUMS) { a('p:' + q.t); a('e:' + fmt(q.p)); a('y:' + q.way); } for (const q of WORDS) { a('w:' + q.w); q.look.forEach(z => a('w:' + z)); for (const k of ['beats', 'end', 'build', 'hear', ...(q.rule ? ['split'] : [])]) a('h:' + hintFor(k, q)); } for (const q of SPELL) { a('w:' + q.w); a('s:' + q.w); a('y:' + q.tip); } return [...L]; }, packs: ['math', 'plus', 'minus', 'times', 'divide', 'words', 'spell'], SOUNDS, openPlan, rideIt, spellKey, pitKey, itemOf, setPit(f) { Object.assign(pit, { f, m: mathOf(pit.it), help: '', txt: '', miss: 0, show: false }); drawPit(); }, planOf, look: myLook, bikeId: () => bike.id, sizes: () => [...['+', '-', 'x', '/'].map(k => bank(k).length), WORDS.length * 2 + SPELL.length], get slowK() { return slowK; }, on, step(sec) { for (let i = 0; i < Math.round(sec * 60); i++) if (mode === 'play' || mode === 'end') simulate(1 / 60 + 1e-9); }, drawN(n) { const R0 = pipe.render; for (let i = 0; i < n; i++) { pipe.render = i < n - 1 ? () => { } : R0; if (mode === 'play' || mode === 'end') simulate(1 / 60 + 1e-9); draw(1 / 60); } }, press, key, inp, me, setLook, openGarage, choose, get ask() { return ask; }, get pit() { return pit; }, get log() { return log; }, get mode() { return mode; }, get picker() { return picker; }, set tab(v) { tab = v; }, info: () => renderer.info.render, points, coins, touches, renderer, pipe, get world() { return world; }, get cam() { return cam; }, get speed() { return { quality, scale, halve, base, ms, fps: fpsT ? fpsN / fpsT : 0, late: fpsN ? lateAll / fpsN : 0 }; }, obstacles, simulate, between, get fly() { return fly; } };
