import { buildTrack, Ride, HALF, SECTIONS } from '../core.js';
const T = buildTrack(), DT = 1 / 120;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const base = o => Object.assign({ steer: 0, pedal: true, brake: false, jump: false, wheelie: false, drift: false, turbo: false, up: false, down: false, hold: {} }, o);
/* a simple rider who aims for the middle */
const aim = (r, gain = 0.35) => Math.max(-1, Math.min(1, -r.x * gain + T.k(r.s) * r.v * 0.8 / 0.46));
function run(ctrl, max = 200) {
  const r = new Ride(T), log = []; let t = 0;
  while (!r.finished && t < max) { const i = base({}); ctrl(r, i, t); r.step(i, DT); t += DT; for (const e of r.events) log.push(Object.assign({ at: +t.toFixed(2), s: r.s | 0 }, e)); r.events.length = 0; if (!Number.isFinite(r.s + r.x + r.y + r.v)) throw new Error('NaN'); }
  return { r, log, t };
}
const by = (l, t) => l.filter(e => e.type === t);

console.log('track', T.n, 'm; curves', T.curves.map(c => [c.a, c.b, c.dir].join(':')).join(' '));
let q = run((r, i) => { i.steer = aim(r); });
console.log('normal lap', q.t.toFixed(1), 's'); ok(q.r.finished && q.t > 55 && q.t < 90, 'normal lap takes 55 to 90 seconds');
const airs = by(q.log, 'land').map(e => +e.airT.toFixed(2)); console.log('air times, no jump button', airs);
ok(airs.length === 2 && airs.every(a => a > 0.95), 'both ramps give time for a flip without Turbo or the jump button');

q = run((r, i) => { i.pedal = false; });
ok(q.r.finished, 'hands off everything: still reaches the finish (' + q.t.toFixed(0) + ' s)');
q = run((r, i) => { i.brake = true; });
ok(q.r.finished || q.r.s > 500, 'holding the brake the whole way never strands him (s=' + (q.r.s | 0) + ')');
q = run((r, i) => { i.steer = 1; }); ok(q.r.finished && Math.abs(q.r.x) < 9, 'full right all lap: stays by the road and finishes');

/* every trick, slow approach (easy pace) and normal pace, on each ramp */
for (const id of ['front', 'back', 'spinL', 'spinR', 'hands', 'whip']) for (const pedal of [true, false]) {
  q = run((r, i) => { i.pedal = pedal; i.steer = aim(r); if (r.air && r.airT > 0.12 && !r.rot && !r.grab && !r.did) { r.trick(id); r.did = 1; } if (!r.air) r.did = 0; });
  const L = by(q.log, 'land').filter(e => e.count); ok(L.length === 2 && !by(q.log, 'wobble').length, id + (pedal ? ' at speed' : ' at easy pace') + ': lands clean on both ramps');
}
/* late press */
q = run((r, i) => { i.steer = aim(r); if (r.air && r.airT > 0.6 && !r.did) { r.trick('back'); r.did = 1; } if (!r.air) r.did = 0; });
console.log('late flip:', q.log.filter(e => ['land', 'wobble'].includes(e.type)).map(e => e.type + ':' + (e.names || '')));
/* doubles */
q = run((r, i) => { i.steer = aim(r); i.hold = { back: true }; if (r.air && r.airT > 0.1 && !r.did) { r.trick('back'); r.did = 1; } if (!r.air) r.did = 0; });
console.log('hold for doubles:', by(q.log, 'land').map(e => e.names + ' ' + e.pts)); ok(by(q.log, 'land').some(e => /Double/.test(e.names)), 'big ramp: holding gives a double');
q = run((r, i) => { i.steer = aim(r); i.turbo = r.s > 1150; if (T.rampAt(r.s) && !r.pp) { r.pressJump(); r.pp = 1; } if (r.air) r.pp = 0; i.jump = true; i.hold = { front: true }; if (r.air) r.trick('front'); });
console.log('pop + turbo:', by(q.log, 'land').map(e => e.names + ' air ' + e.airT.toFixed(2)), by(q.log, 'launch').map(e => e.pop)); ok(by(q.log, 'land').at(-1).airT > airs[1] + 0.3, 'Turbo and a good jump give clearly more air');
/* combo */
q = run((r, i) => { i.steer = aim(r); if (r.air && r.airT > 0.08) { r.trick('back'); r.trick('hands'); } });
ok(by(q.log, 'land').some(e => e.mult >= 2), 'flip plus no-hander makes a combo: ' + by(q.log, 'land').map(e => e.names.join('+') + ' x' + e.mult + ' ' + e.pts).join(' | '));
/* repeat is worth less */
{ const r = new Ride(T); const p = []; for (let j = 0; j < 4; j++) { r.air = true; r.done = ['back']; r.land(); p.push(r.events.pop().pts); } ok(p[0] > p[1] && p[1] > p[2], 'same trick again is worth less: ' + p); }
/* missed landing keeps points */
{ const r = new Ride(T); r.style = 500; r.v = 15; r.air = true; r.rot = { id: 'back', a: 2, axis: 'pitch', dir: 1 }; r.land(); ok(r.style === 500 && r.v > 12 && r.events.at(-1).type === 'wobble', 'missed landing: wobble, small slowdown, no points lost'); }
/* hop heights */
{ const hop = h => { const r = new Ride(T); for (let j = 0; j < 400; j++) { if (j === 300) r.pressJump(); r.step(base({ jump: h }), DT); } let e = null, n = 0; const g = new Ride(T); for (let j = 0; j < 900 && !e; j++) { if (j === 300) g.pressJump(); g.step(base({ jump: h && j > 299 }), DT); e = g.events.find(z => z.type === 'land'); g.events = g.events.filter(z => z.type !== 'launch'); } return e.airT; }; const a = hop(false), b = hop(true); ok(b > a + 0.25, 'holding jump goes higher: ' + a.toFixed(2) + ' s vs ' + b.toFixed(2) + ' s'); }
/* wheelie */
for (const [n, c] of [['no balancing', () => { }], ['balancing', (r, i) => { if (r.wh && r.wt > 0.7) { i.up = r.wa + r.wv * 0.5 < 0.55; i.down = r.wa + r.wv * 0.5 > 0.69; } }]]) {
  const ts = []; for (let z = 0; z < 12; z++) { q = run((r, i) => { i.steer = aim(r); i.wheelie = r.s > 650 && r.s < 905; c(r, i); }); const w = by(q.log, 'wheelie')[0]; ts.push(w ? +w.t.toFixed(1) : 0); }
  console.log('wheelie', n, ts.join(' ')); if (n === 'balancing') ok(Math.min(...ts) > 6, 'balancing holds a long wheelie'); else ok(Math.min(...ts) > 2, 'just holding the button gives at least 2 seconds');
}
/* curves: steering matters; drift is quicker */
q = run((r, i) => { i.steer = 0; }); ok(q.r.time > 0 && !by(q.log, 'carve').length, 'not steering means no clean line');
const plain = run((r, i) => { i.steer = aim(r); }); ok(by(plain.log, 'carve').length === 2, 'steady steering earns both clean lines');
q = run((r, i) => { const c = T.curves.find(z => r.s > z.a + 5 && r.s < z.b - 12); if (c) { i.steer = aim(r, 0.3); if (!r.drift) i.steer = c.dir; i.drift = true; } else i.steer = aim(r); });
console.log('drifts', by(q.log, 'snap').map(e => e.t.toFixed(1) + 's ' + e.pts), 'lap', q.t.toFixed(1), 'vs', plain.t.toFixed(1)); ok(by(q.log, 'snap').length >= 2 && q.t <= plain.t + 0.3, 'drifting works and is not slower');
q = run((r, i) => { i.steer = aim(r); i.turbo = true; }); console.log('all turbo lap', q.t.toFixed(1)); ok(q.r.finished, 'full Turbo lap finishes');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
