import { buildTrack, Ride, HALF, TRICKS } from '../core.js';
import { LEVELS, RIDES } from '../levels.js';
import { placeObstacles } from '../obstacles.js';
import { groupOf, FACTS, FACT, strategy, choices, Picker, standing, mastered } from '../facts.js';
const DT = 1 / 120; let fails = 0; const ok = (c, m, x = '') => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m, x); };
const base = o => Object.assign({ steer: 0, pedal: true, hold: {} }, o);
const aim = (r, T) => Math.max(-1, Math.min(1, -r.x * 0.35 + T.k(r.s) * r.v * 0.8 / 0.46));
for (const L of LEVELS) {
  const T = buildTrack(L.road); console.log(`-- ${L.name}: ${T.n} m, ${T.gates.length} questions, ${T.pits.length} charging stops, ${T.ramps.length} ramps`);
  ok(T.gates.length === 6 && T.pits.length === 2, 'has 6 road questions and 2 stops');
  let min = 1e9; for (let s = 0; s < T.n; s += 10) for (let q = s + 260; q < T.n; q += 10) { const d = Math.hypot(T.x(s) - T.x(q), T.z(s) - T.z(q)); if (d < min) min = d; } ok(min > 75, 'the road never runs into itself', min.toFixed(0) + ' m apart');
  for (const g of T.gates) { let m = 0; for (let s = g.s0 + 20; s < g.b; s++) m = Math.max(m, Math.abs(T.k(s))); if (m > 0.002) ok(false, 'gate is on a straight', g.s0); }
  for (const R of RIDES) {
    for (const id of Object.keys(TRICKS)) { const r = new Ride(T, R), ev = []; let guard = 0; while (!r.finished && guard++ < 60000) { const i = base({ steer: aim(r, T) }); if (r.bat < 0.5) r.bat = 1; r.step(i, DT); if (r.air && r.airT > 0.1 && !r.did && r.toLand() > 0.5) { r.trick(id); r.did = 1; } if (!r.air) r.did = 0; for (const e of r.events) ev.push(e); r.events.length = 0; if (!Number.isFinite(r.s + r.x + r.y)) throw Error('NaN'); }
      const lands = ev.filter(e => e.type === 'land' && e.count).length; if (!(r.finished && lands === T.ramps.length && !ev.some(e => e.type === 'wobble'))) ok(false, `${R.name} ${id}`, lands); }
  }
  ok(true, 'every trick on every bike checked on every ramp');
  const r = new Ride(T), low = []; let guard = 0; while (!r.finished && guard++ < 90000) { r.step(base({ steer: aim(r, T), turbo: true }), DT); for (const e of r.events) if (e.type === 'empty') low.push(r.s | 0); r.events.length = 0; } ok(low.length > 0 && r.finished, 'using Turbo nonstop runs the battery out, and he still reaches the end', 'empty at ' + low[0] + ' m; first stop at ' + T.pits[0].s);
  const q = new Ride(T); while (q.s < T.pits[0].s) q.step(base({ steer: aim(q, T) }), DT); console.log('     battery at first stop with no Turbo and no right answers:', (q.bat * 100 | 0) + '%');
}
/* obstacles */
for (const L of LEVELS) {
  const T = buildTrack(L.road); let lo = 99, hi = 0, bad = '', blocked = 0;
  for (let z = 0; z < 300; z++) { const O = placeObstacles(T, L.theme); const n = new Set(O.map(o => Math.round(o.s / 40))).size; lo = Math.min(lo, n); hi = Math.max(hi, n);
    for (const o of O) { if (T.gates.some(g => o.s > g.s0 - 40 && o.s < g.end)) bad = 'question'; if (T.pits.some(q => o.s > q.s - 120 && o.s < q.s + 40)) bad = 'stop'; if (T.ramps.some(q => o.s > q.s0 - 50 && o.s < q.s0 + q.len + 40)) bad = 'ramp'; if (o.s < 170 || o.s > T.finish - 50) bad = 'start or finish'; }
    for (const o of O) if (!o.roll) { const row = O.filter(q => !q.roll && Math.abs(q.s - o.s) < 3); let open = 0; for (let x = -4.2; x <= 4.2; x += 0.2) if (row.every(q => Math.abs(q.x - x) > q.w + 0.5)) open++; if (open * 0.2 < 1.6) blocked++; } }
  ok(!bad, L.name + ': obstacles never near a question, stop, ramp, start or finish', bad); ok(!blocked, 'always room to go around'); console.log('     spots per ride', lo, 'to', hi);
  // ride straight into them
  const r = new Ride(T); T.things = placeObstacles(T, L.theme); r.reset(); let hits = 0, worst = 0, g = 0; while (!r.finished && g++ < 90000) { if (r.bat < 0.5) r.bat = 1; const n = T.things.find(t => t.s > r.s && t.s - r.s < 40 && !t.hit); r.step(base({ steer: n ? Math.max(-1, Math.min(1, (n.x - r.x) * 0.6 + T.k(r.s) * r.v * 0.8 / 0.46)) : aim(r, T) }), DT); for (const e of r.events) { if (e.type === 'bump') hits++; } worst = Math.max(worst, Math.abs(r.x)); r.events.length = 0; if (!Number.isFinite(r.x + r.y + r.s)) throw Error('NaN'); }
  ok(r.finished && hits > 0 && worst <= 9.6 && r.time < 330, 'hitting them knocks him off line but never ends the ride', `${hits} hits, ${r.time.toFixed(0)} s, up to ${worst.toFixed(1)} m from center`);
}
{ const T = buildTrack(LEVELS[0].road), mk = (kind, o) => { T.things = [Object.assign({ kind, s: 60, x: 0, x0: 0 }, { w: 0.8, d: 0.7, h: 0.78, hard: true }, o)]; const r = new Ride(T); r.s = 40; r.v = 17; r.x = 0.2; return r; };
  let r = mk('boulder'), x = 0; r.style = 400; for (let i = 0; i < 300; i++) { r.step(base({}), DT); x = Math.max(x, r.x); } ok(x > 1.6 && r.style === 400, 'a boulder knocks him sideways; no points lost', x.toFixed(1) + ' m');
  r = mk('boulder'); let ev = []; for (let i = 0; i < 300; i++) { if (r.s > 52 && !r.air && !ev.length) r.pressJump(); r.step(base({ jump: true }), DT); ev.push(...r.events.splice(0).map(e => e.type)); } ok(ev.includes('clear') && !ev.includes('bump'), 'he can jump over it and earns style');
  r = mk('boulder', { x: 3, x0: 3 }); r.x = -4; ev = []; for (let i = 0; i < 300; i++) { r.step(base({}), DT); ev.push(...r.events.splice(0).map(e => e.type)); } ok(!ev.includes('bump'), 'steering around works'); }
{ const T = buildTrack(LEVELS[0].road), r = new Ride(T); r.s = T.ramps[0].s0 - 20; r.x = 7.5; r.v = 11; let up = 0; for (let i = 0; i < 400; i++) { r.step(base({}), DT); up = Math.max(up, r.y - T.elev(r.s)); } ok(up < 0.1 && Math.abs(r.x) > 5, 'riding past a ramp on the dirt stays on the dirt'); }

/* facts */
{ const n = [0, 0, 0]; for (const f of FACTS) n[groupOf(f)]++; ok(n.join() === '30,21,15', 'facts are spread across the three places', n.join(' + ')); }
let bad = 0; for (const f of FACTS) { const s = strategy(f); if (!new RegExp(`(^|\\D)${f.p}$`).test(s.steps)) { bad++; console.log('steps', f.k, s.steps); } if (new RegExp(`(^|\\D)${f.p}(\\D|$)`).test(s.hint.replace(/10 × \d+|5 × \d+|2 × \d+/g, ''))) { bad++; console.log('hint gives answer', f.k, s.hint); }
  if (s.n * s.o !== f.p || (s.n !== 9 && s.split.reduce((a, b) => a + b) !== s.n)) { bad++; console.log('split', f.k); }
  for (const m of s.steps.matchAll(/(\d+) ([+−×]) (\d+) = (\d+)/g)) { const [, a, o, b, c] = m; if ((o === '+' ? +a + +b : o === '×' ? a * b : a - b) !== +c) { bad++; console.log('false step', s.steps); } }
  for (let i = 0; i < 40; i++) { const c = choices(f), wrong = c.find(v => v !== f.p), keep = c.find(v => v !== f.p && v !== wrong), d = choices(f, Math.random, [wrong], keep); if (new Set(c).size !== 3 || !c.includes(f.p) || c.some(v => v <= 0 || !Number.isInteger(v)) || d.includes(wrong) || new Set(d).size !== 3 || !d.includes(f.p) || !d.includes(keep)) { bad++; console.log('choices', f.k, c, d); break; } } }
ok(!bad, 'all 66 facts: steps true, hints hide the answer, choices valid');
{ const rank = [0, 0, 0]; for (const f of FACTS) for (let i = 0; i < 300; i++) rank[choices(f).sort((x, y) => x - y).indexOf(f.p)]++; const q = rank.map(v => v / 198); ok(q.every(v => Math.abs(v - 33.3) < 2), 'the right answer is smallest, middle or largest equally often', q.map(v => v.toFixed(0) + '%').join(' ')); }
for (let lv = 0; lv < 3; lv++) for (let z = 0; z < 300; z++) { const p = new Picker({}, lv), seen = []; let fresh = 0; for (let i = 0; i < 12; i++) { const q = p.next(); seen.push(q.f.k); if (q.state === 'new' && !q.back) fresh++; p.result(q.f, Math.random() < 0.7 ? 1 : 0); } if (fresh > 3) { ok(false, 'more than 3 new facts', lv + ' ' + fresh); break; } }
{ const p = new Picker({}, 1); p.next(); const q = p.next(); p.result(q.f, 0); let at = -1; p.missRun = 1; for (let i = 0; i < 6; i++) { const n = p.next(); if (n.back && n.f === q.f) at = i; p.result(n.f, 1); } ok(at >= 2 && at <= 3, 'a missed fact comes back a few questions later', at + 1); p.missRun = 2; ok(p.next().state === 'known', 'after two misses in a row, an easy one'); }
{ const st = standing({ math: { checks: { mul: [{ items: [{ k: 'm2x3', ok: 1, fs: 1 }, { k: 'm6x7', ok: 1, fs: 0 }, { k: 'm7x8', ok: 0 }] }] }, facts: {} } }, []); ok(st.m2x3 === 'known' && st.m6x7 === 'slow' && st.m7x8 === 'work', 'reads what he knows from Reps'); ok(Object.keys(standing(null, [])).length === 0, 'works with no Reps save');
  const d = 864e5, L = [0, 1, 2].map(i => ({ y: 'q', k: 'm6x7', r: 1, m: 'type', ms: 3000, t: i * d + 5e7 })); ok(mastered(L).length === 1 && mastered(L.slice(1)).length === 0 && mastered(L.map(e => ({ ...e, m: 'gate' }))).length === 0, 'mastered needs 3 different days of typed answers'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
