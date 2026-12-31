/* Ride physics. No drawing in here, so it can be tested on its own.
   The bike follows a road: s = distance along it, x = left/right of center, y = height in the world. */

export const HALF = 5;          // half the road width, meters
export const EDGE = 9.6;        // how far off the road he can ride
export const GRAV = 14;
export const TOP = 18, EASY = 9, TURBO = 27.5, BURST = 36, BURST_T = 2.3;      // meters a second, and how long a super burst lasts
export const SWEET = 0.62;      // best wheelie angle, radians
export const FLIP_T = 0.72;     // seconds for one full flip or spin

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));

/* ---------- turning a list of road pieces into a road ---------- */
/* o.grav: how hard things fall here. o.mega: how hard the giant ramps throw him. o.thin: a road in the sky, with nothing beside it. */
export function buildTrack(road, o = {}) {
  const n = road.reduce((a, q) => a + q[0], 0), SEGS = road, ramps = [], gates = [], pits = [], marks = {}, grav = o.grav || GRAV;
  const pads = [], landers = [], gaps = [], loops = [], hoops = [], zones = [], narrow = o.thin ? [[-200, n + 200, 4.6]] : [];
  const flight = (vy, h, down) => (vy + Math.sqrt(vy * vy + 2 * grav * (h - down))) / grav, hoop = (r, v, vy, f, q) => { const t = flight(vy, r.h, 0) * f; hoops.push({ s: r.s0 + r.len + v * t, up: r.h + vy * t - grav * t * t / 2, r: q, of: ramps.length }); };
  { let s = 0; for (const [len, , , , f] of road) {
    if (f === 'r1') ramps.push({ s0: s + 40, len: 12, h: 1.9, vy: 7.2, name: 'easy' });
    if (f === 'r2') ramps.push({ s0: s + 70, len: 18, h: 3.6, vy: 11.2, name: 'big' });
    if (f === 'gate') gates.push({ s0: s + 8, a: s + 100, b: s + 166, end: s + len });
    if (f === 'pit') pits.push({ s0: s, s: s + 78, end: s + len });
    if (f === 'r2') for (const q of [0.36, 0.64]) hoop(ramps[ramps.length - 1], 21, 11.6, q, 3.4);
    if (f === 'mega') {                                       // boost pads, a giant ramp, open air, then a long downhill landing
      const vy = o.mega || 17, r = { s0: s + 96, len: 26, h: 7.5, vy, name: 'mega', min: 24.5 }, lip = r.s0 + r.len, D = 26 * flight(vy, 7.5, 4.5); ramps.push(r); pads.push([s + 20, s + 84]);
      landers.push({ s0: lip + D - 20, len: 84, h: 4.5, up: 12 }); gaps.push([lip + 5, lip + D - 19]); narrow.push([s + 60, lip + D + 58, 4.6]); for (const q of [0.24, 0.45, 0.66]) hoop(r, 26, vy * 1.06, q, 4.4); for (const q of [0.3, 0.5, 0.7]) { hoop(r, 28, vy * 1.36, q, 4.8); hoops[hoops.length - 1].gold = true; }
    }
    if (f === 'loop') { const R = 10.5, len = Math.round(2 * Math.PI * R); loops.push({ s0: s + 92, len, R, shift: 11.8, adv: 7 }); pads.push([s + 14, s + 82]); narrow.push([s + 50, s + 92 + len + 4, 4]); }
    if (f === 'surf' || f === 'snow') {                       // the road runs out. He jumps off it onto a board, rides the wave or the snow, and jumps back onto the bike.
      const z = { kind: f, s0: s + 44, s1: s + len - 56, a: s + 58, b: s + len - 86, lip: f === 'surf' ? 8.9 : 9.2, pts: 0 }; zones.push(z); for (const at of [s + 26, s + len - 74]) ramps.push({ s0: at, len: 12, h: 1.9, vy: 7.4, name: 'swap' });
      narrow.push([s + 4, s + 52, 4.6], [s + len - 92, s + len - 40, 4.6]); const n1 = Math.floor((z.b - z.a - 70) / 44); for (let i = 0; i < n1; i++) hoops.push({ s: z.a + 50 + i * 44, x: f === 'surf' ? [-6.4, -3.6, -7, -4.4][i % 4] : [-6.6, 0, 6.6, 0][i % 4], up: 0, r: 2.3, low: true });
    }
    if (f && !/^(r1|r2|gate|pit|mega|loop|surf|snow)\d*$/.test(f)) marks[f] = [s, s + len];
    s += len; } }
  let k = new Float64Array(n + 1), g = new Float64Array(n + 1);
  const surf = new Uint8Array(n + 1);
  let i = 0;
  for (const [len, kk, sl, sf] of SEGS) for (let j = 0; j < len; j++, i++) { k[i] = kk; g[i] = sl; surf[i] = sf; }
  k[n] = k[n - 1]; g[n] = g[n - 1]; surf[n] = surf[n - 1];
  const blur = (a, r) => {
    const o = new Float64Array(a.length);
    for (let q = 0; q < a.length; q++) { let t = 0, c = 0; for (let d = -r; d <= r; d++) { const z = clamp(q + d, 0, a.length - 1); t += a[z]; c++; } o[q] = t / c; }
    return o;
  };
  k = blur(blur(k, 12), 10); g = blur(blur(g, 10), 10);
  const px = new Float64Array(n + 1), py = new Float64Array(n + 1), pz = new Float64Array(n + 1), th = new Float64Array(n + 1);
  for (let q = 1; q <= n; q++) {
    th[q] = th[q - 1] + k[q - 1];
    const m = (th[q] + th[q - 1]) / 2;
    const L = loops.find(z => q > z.s0 && q <= z.s0 + z.len), f = L ? L.adv / L.len : 1, r = L ? L.shift / L.len : 0;      // a loop comes down beside where it went up
    px[q] = px[q - 1] + Math.sin(m) * f + Math.cos(m) * r; pz[q] = pz[q - 1] - Math.cos(m) * f + Math.sin(m) * r; py[q] = py[q - 1] + (L ? 0 : g[q - 1]);
  }
  const at = (a, s) => { s = clamp(s, 0, n - 0.001); const q = s | 0, f = s - q; return a[q] + (a[q + 1] - a[q]) * f; };
  const rampAt = s => { for (const r of ramps) if (s >= r.s0 && s <= r.s0 + r.len) return r; return null; };
  const landAt = s => { for (const r of landers) if (s >= r.s0 && s <= r.s0 + r.len) return r; return null; };
  const landUp = (r, d) => d < r.up ? r.h * (0.5 - 0.5 * Math.cos(Math.PI * d / r.up)) : r.h * (0.5 + 0.5 * Math.cos(Math.PI * (d - r.up) / (r.len - r.up)));
  const rampH = s => { const r = rampAt(s); if (r) return r.h * Math.pow((s - r.s0) / r.len, 1.7); const q = landAt(s); return q ? landUp(q, s - q.s0) : 0; };
  const rampSlope = s => { const r = rampAt(s); if (r) return r.h * 1.7 / r.len * Math.pow((s - r.s0) / r.len, 0.7); return landAt(s) ? (rampH(s + 0.3) - rampH(s - 0.3)) / 0.6 : 0; };
  const loopAt = s => { for (const l of loops) if (s >= l.s0 && s <= l.s0 + l.len) return l; return null; }, phi = s => { const l = loopAt(s); return l ? (s - l.s0) / l.len * Math.PI * 2 : 0; };
  /* the wave (on his left) and the two walls of the snow run: how high the ground is at a spot across the road */
  const zoneAt = s => { for (const z of zones) if (s >= z.s0 && s < z.s1) return z; return null; };
  const wall = (s, x) => { const z = zoneAt(s); if (!z) return 0; const k = smooth((s - z.a) / 38) * smooth((z.b - s) / 34); return k <= 0 ? 0 : k * (z.kind === 'surf' ? 4.9 * Math.pow(clamp((-x - 1.4) / 7.5, 0, 1.2), 1.7) : 4.3 * Math.pow(clamp((Math.abs(x) - 3.1) / 6.1, 0, 1.15), 1.8)); };
  for (const h of hoops) if (h.low) h.up = wall(h.s, h.x) + 1.15;
  const edge = s => { let e = EDGE; for (const q of narrow) if (s > q[0] - 40 && s < q[1] + 30) e = Math.min(e, EDGE + (q[2] - EDGE) * Math.min(clamp((s - q[0] + 40) / 40, 0, 1), clamp((q[1] + 30 - s) / 30, 0, 1))); return e; };
  // curve sections, for clean-line bonuses and the chevron signs
  const curves = []; let cur = null;
  for (let q = 0; q <= n; q++) {
    if (Math.abs(k[q]) > 1 / 115) { if (!cur) cur = { a: q, dir: Math.sign(k[q]) }; cur.b = q; }
    else if (cur) { curves.push(cur); cur = null; }
  }
  return {
    n, ramps, gates, pits, marks, curves, finish: n - 150, surf, rampAt, rampH, rampSlope, landers, landAt, pads, gaps, loops, loopAt, phi, hoops, zones, zoneAt, wall, narrow, grav, thin: !!o.thin, free: !!o.free,
    k: s => at(k, s), slope: s => at(g, s), elev: s => at(py, s), theta: s => at(th, s),
    x: s => at(px, s), z: s => at(pz, s),
    ground: s => at(py, s) + rampH(s),
    side: () => 0, edge, things: [], quiet: [], bursts: [],          // the place fills these in: land beside the road, railings, things to hit
    paved: s => surf[clamp(Math.round(s), 0, n)] === 1
  };
}

/* ---------- tricks ---------- */
export const TRICKS = {
  front: { name: 'Front flip', pts: 300, rot: 'pitch', dir: -1 },
  back:  { name: 'Backflip',   pts: 300, rot: 'pitch', dir: 1 },
  spinL: { name: '360',        pts: 250, rot: 'yaw',   dir: 1 },
  spinR: { name: '360',        pts: 250, rot: 'yaw',   dir: -1 },
  gainer: { name: 'Gainer',    pts: 500, rot: 'pitch', dir: 1, T: 1.0 },
  cork:  { name: 'Cork',       pts: 600, rot: 'cork',  dir: 1, T: 0.95 },
  super: { name: 'Superman',   pts: 400, dur: 0.85 },
  hands: { name: 'No-hander',  pts: 150, dur: 0.5 },
  whip:  { name: 'Tail whip',  pts: 350, dur: 0.62 }
};
/* the same moves have their own names on a board */
export const ON_BOARD = { hands: 'Grab', whip: 'Shove-it', super: 'Method', gainer: 'Rodeo' };
const FAMILY = { spinL: 'spin', spinR: 'spin' };
const COUNT = ['', '', 'Double ', 'Triple ', 'Quad '];

export class Ride {
  constructor(track, tune) { this.T = track; this.events = []; this.tune = tune || { top: 1, acc: 1, jump: 1, spin: 1, turn: 1 }; this.reset(); }
  reset() {
    Object.assign(this, {
      s: 6, x: 0, v: 0, y: this.T.ground(6), vy: 0, psi: 0, steer: 0, time: 0,
      air: false, airT: 0, onRamp: null, pop: 0, jumpBuf: 0, jumpHold: 0,
      rot: null, grab: null, done: [], used: {}, turns: 0,
      drift: 0, driftT: 0, slide: 0,
      wh: false, wa: 0, wv: 0, wt: 0, wpts: 0, whLock: false, whIgnUp: false, whIgnDn: false,
      turbo: false, bat: 1, wobble: 0, off: false,
      style: 0, landed: [], best: null, wheelieBest: 0, finished: false, curve: null,
      lane: null, cap: 0, hold: false, kick: 0, ti: 0, mega: null, hi: 0, rings: 0, board: '', zpts: 0, zrings: 0, brk: 0, tube: 0, tubeBest: 0, padded: null, burst: 0, chain: 0, spent: false
    });
    this.inLoop = null; for (const h of this.T.hoops) h.hit = false; for (const b of this.T.bursts) b.hit = b.gone = false;
    this.events.length = 0; for (const t of this.T.things) { t.hit = t.over = t.done = false; t.vx = 0; t.x = t.x0 === undefined ? t.x : t.x0; }
    this.was = null;
  }
  /* the ground under the wheels. Ramps are only on the road, so he can also ride past one. */
  gnd(s = this.s, x = this.x) { return this.T.elev(s) + (Math.abs(x) <= HALF + 0.35 ? this.T.rampH(s) : 0) + (this.T.zoneAt(s) ? this.T.wall(s, x) : this.T.side(s, x)); }
  ramp(s = this.s) { return Math.abs(this.x) <= HALF + 0.35 ? this.T.rampAt(s) : null; }
  ev(type, data) { this.events.push(Object.assign({ type }, data)); }

  pressJump() { this.jumpBuf = 0.16; }

  /* seconds until the wheels touch down */
  toLand() {
    let s = this.s, y = this.y, vy = this.vy, t = 0; const G = this.T.grav;
    while (t < 8) { t += 0.02; vy -= G * 0.02; y += vy * 0.02; s += this.v * 0.02; if (vy < 0 && y <= this.gnd(s)) break; }
    return t;
  }

  trick(id) {
    if (!this.air || this.finished) return false;
    const d = TRICKS[id], left = this.toLand();
    if (d.rot) {
      if (this.rot || left < (d.T ? 0.55 : 0.34) || this.T.loopAt(this.s)) return false;
      this.rot = { id, axis: d.rot, dir: d.dir, a: 0, rate: Math.PI * 2 / (d.T || FLIP_T) * this.tune.spin };
      if (id === 'gainer') this.v = Math.min(31, this.v + 1.5);
    } else {
      if (this.grab || left < 0.3) return false;
      this.grab = { id, t: 0, dur: d.dur / this.tune.spin };
    }
    this.ev('trick', { id });
    return true;
  }

  launch(vy, info) {
    this.air = true; this.airT = 0; this.vy = vy; this.done = []; this.rot = null; this.grab = null; this.onRamp = null;
    if (this.wh) this.endWheelie(false);
    this.drift = 0; this.driftT = 0; this.mega = null; this.hi = 0;
    this.ev('launch', info);
  }

  endWheelie(over) {
    const p = Math.round(this.wpts / 10) * 10;
    this.wh = false; this.whLock = true; this.wv = 0;
    if (this.wt > 0.7) {
      this.wheelieBest = Math.max(this.wheelieBest, this.wt);
      this.style += p; this.ev('wheelie', { t: this.wt, pts: p, over });
    }
    if (over) { this.v *= 0.94; this.ev('bonk', {}); }
  }

  /* inp: steer -1..1, pedal, brake, jump (held), wheelie, drift, turbo, up, down, lean -1..1 (touch), hold:{trick:bool} */
  step(inp, dt) {
    const T = this.T; if (!this.hold) this.time += dt;
    if (this.lane !== null && !this.finished) inp = { steer: clamp((this.lane - this.x) * 0.34, -1, 1), pedal: true, hold: inp.hold || {} };   // answering: the bike holds its lane
    if (this.finished) inp = { steer: clamp(-this.x * 0.3, -1, 1), pedal: false, brake: this.v > 8, hold: {} };
    if (this.board && (inp.wheelie || inp.drift)) inp = Object.assign({}, inp, { wheelie: false, drift: false });
    const run = this.run(); if (run) { if (inp.brake || inp.wheelie || inp.drift) inp = Object.assign({}, inp, { brake: false, wheelie: false, drift: false, pedal: true }); if (run === 2) this.jumpBuf = 0; }   // on the way to something big: nothing can leave him short
    this.steer += (clamp(inp.steer || 0, -1, 1) - this.steer) * Math.min(1, dt * 10);
    this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    this.wobble = Math.max(0, this.wobble - dt * 1.5);
    const k = T.k(this.s), slope = T.slope(this.s);
    const wasTurbo = this.turbo;
    if (this.bat <= 0.005) this.spent = true; else if (this.bat > 0.12 || !inp.turbo) this.spent = false;      // ran dry: let it fill a little first, so Turbo never sputters
    this.turbo = !!inp.turbo && this.bat > 0 && !this.spent && !this.finished;
    if (this.turbo && !wasTurbo) this.ev('turbo', {});

    // battery: only Turbo uses it. It fills back up while he rides, faster downhill. It never slows the bike.
    if (!this.finished && !this.hold) this.bat = clamp(this.bat + (this.turbo ? -0.036 : slope < -0.03 && !this.air ? 0.022 : 0.012) * dt, 0, 1);
    if (!this.air) this.groundStep(inp, dt, k, slope); else this.airStep(inp, dt);
    const pad = T.pads.find(q => this.s >= q[0] && this.s <= q[1]);
    if (pad) { if (!this.air) this.v += Math.max(0, 27 - this.v) * Math.min(1, dt * 2.6); if (this.padded !== pad) { this.padded = pad; if (T.free) this.bat = Math.min(1, this.bat + 0.3); this.ev('pad', {}); } } else if (run) this.v = Math.max(this.v, Math.min(24.5, this.v + 9 * dt));
    const lp = T.loopAt(this.s); if (lp) { this.v = Math.max(this.v, 21); this.psi *= Math.exp(-4 * dt); if (this.air) { this.air = false; this.rot = this.grab = null; this.done = []; } if (this.inLoop !== lp) { this.inLoop = lp; this.ev('loop', {}); } } else if (this.inLoop) { this.inLoop = null; this.style += 250; this.ev('looped', { pts: 250 }); }

    // move along the road
    const s0 = this.s, x0 = this.x, onRoad = Math.abs(x0) <= HALF + 0.35;
    this.s = Math.min(this.s + this.v * Math.cos(this.psi) * dt, T.n - 3);
    if (Math.abs(this.kick) > 0.02) { this.x += this.kick * dt; this.kick *= Math.exp(-2.8 * dt); } else this.kick = 0;
    const z = T.zoneAt(this.s), on = z ? z.kind : ''; if (on !== this.board) { const was1 = this.board; this.board = on; if (this.wh) this.endWheelie(false); this.drift = 0; this.driftT = 0; if (was1) { const pts = Math.round(this.zpts / 10) * 10; this.style += pts; this.ev('zone', { kind: was1, pts, rings: this.zrings, tube: this.tubeBest }); } else { this.zpts = 0; this.zrings = 0; this.brk = this.s - 26; this.tube = this.tubeBest = 0; } this.ev('swap', { kind: on }); }
    if (z && !this.air) this.lipOff(z);
    if (this.board === 'surf') this.breakStep(z, dt);
    const edge = T.edge(this.s);
    if (Math.abs(this.x) > edge) { if (Math.abs(x0) <= edge && this.v > 6) { this.kick = -Math.sign(this.x) * 2.2; this.ev('edge', { rail: edge < EDGE }); } this.x = edge * Math.sign(this.x); this.psi *= 0.4; }
    if (T.rampAt(this.s)) { if (onRoad) { if (Math.abs(this.x) > HALF + 0.25) this.x = (HALF + 0.25) * Math.sign(this.x); } else if (Math.abs(this.x) < HALF + 1.5) this.x = (HALF + 1.5) * Math.sign(this.x); }

    if (!this.air) {
      const r0 = onRoad ? T.rampAt(s0) : null;
      if (r0 && this.s > r0.s0 + r0.len) {             // off the lip
        const pop = this.pop > 0;
        this.y = T.elev(s0) + r0.h;
        if (r0.min) this.v = Math.max(this.v, r0.min);
        const v = (r0.min ? r0.vy : Math.max(r0.vy, this.v * T.rampSlope(r0.s0 + r0.len) * 0.62)) * (pop ? 1.17 : 1) * (this.turbo ? 1.14 : 1) * this.tune.jump;
        this.pop = 0; this.jumpHold = 0;
        this.launch(v, { ramp: r0.name, pop }); this.mega = r0.min ? r0 : null; this.hi = 0; this.rings = 0;
      } else this.y = this.gnd();
    } else {
      const y0 = this.y; this.y += this.vy * dt; this.hi = Math.max(this.hi, this.y - T.elev(this.s));
      for (const h of T.hoops) if (!h.low && s0 < h.s && this.s >= h.s && !h.hit && Math.abs(this.x) < h.r - 0.4 && Math.abs((y0 + this.y) / 2 + 0.9 - T.elev(h.s) - h.up) < h.r) { h.hit = true; this.rings++; const pts = (h.gold ? 200 : 100) + (this.rings === 3 ? 200 : 0); this.style += pts; this.ev('ring', { n: this.rings, pts, h, gold: !!h.gold }); }
      if (this.vy < 0 && this.y <= this.gnd()) this.land();
    }
    for (const h of T.hoops) if (h.low && !h.hit && s0 < h.s && this.s >= h.s && Math.abs(this.x - h.x) < h.r - 0.3 && Math.abs(this.y + 0.9 - T.elev(h.s) - h.up) < h.r) { h.hit = true; this.zrings++; this.style += 100; this.ev('ring', { n: Math.min(2, this.zrings), pts: 100, h, low: true }); }
    this.meet(dt); this.hitBurst(s0);
    this.burst = this.cap || this.hold || this.finished ? 0 : Math.max(0, this.burst - dt);
    this.trackCurve();
    if (!this.finished && this.s >= T.finish) { this.finished = true; if (this.wh) this.endWheelie(false); this.ev('finish', { time: this.time }); }
  }

  /* the breaking part follows behind him at its own speed. Slow down on the face and it throws right over him. */
  breakStep(z, dt) {
    this.brk = clamp(this.brk + (this.x < -3 && !this.air ? 18.4 : 14.5) * dt, this.s - 30, this.s + 8); const c = smooth((this.brk - this.s + 12) / 26), h = this.T.wall(this.s, this.x);
    if (!this.air && c > 0.52 && this.x < -3.9 && this.x > -8.4 && h > 0.8) { const was = this.tube; this.tube += dt; this.zpts += 170 * dt; if (was < 0.5 && this.tube >= 0.5) this.ev('tube', {}); this.tubeBest = Math.max(this.tubeBest, this.tube); } else this.tube = Math.max(0, this.tube - dt * 2);
  }

  /* off the top of the wave or the wall: the faster he climbs it, the higher he goes. He always comes back down on the same side. */
  lipOff(z) {
    const T = this.T, out = Math.sign(this.x) * (this.latV || 0), side = Math.sign(this.x), h = T.wall(this.s, this.x); if (Math.abs(this.x) < z.lip || h < 2.6 || (z.kind === 'surf' && side > 0)) return;
    this.x = side * z.lip; if (out < 1.6) { this.psi *= 0.6; return; } const pop = this.jumpBuf > 0 || this.jumpHeld; this.jumpBuf = 0; this.y = T.elev(this.s) + T.wall(this.s, this.x); this.launch((6.2 + Math.min(3.4, out * 0.42)) * (pop ? 1.16 : 1) * this.tune.jump, { lip: true, pop }); this.kick = -side * 6.4; this.psi = 0; this.jumpHold = 0;
  }

  /* 1: on the way to a giant ramp or a loop. 2: too close to a loop to jump. */
  run() {
    const s = this.s; if (this.finished) return 0;
    for (const l of this.T.loops) if (s > l.s0 - 78 && s < l.s0 + l.len + 2) return s > l.s0 - 64 ? 2 : 1;
    if (!this.air) for (const r of this.T.ramps) if (r.min && s > r.s0 - 76 && s <= r.s0 + r.len) return 1; return 0;
  }

  /* super bursts: a short glowing strip on one part of the road. He has to ride over it. */
  hitBurst(s0) {
    for (const b of this.T.bursts) {
      if (b.hit || b.gone || this.s < b.s - 0.5) continue;
      if (s0 > b.s + b.len) { b.gone = true; this.chain = 0; continue; }
      if (this.finished || this.lane !== null || Math.abs(this.x - b.x) > b.w || this.y - this.gnd() > 0.5) continue;
      b.hit = true; this.chain++; this.burst = BURST_T; this.v = Math.max(this.v + 3, 27); if (this.drift) { this.drift = 0; this.driftT = 0; } const pts = 100 + 50 * Math.min(4, this.chain - 1); this.style += pts; this.ev('burst', { b, n: this.chain, pts });
    }
  }

  /* things in the way, on the road and beside it */
  meet(dt) {
    const L = this.T.things; while (this.ti < L.length && L[this.ti].s < this.s - 4) this.ti++;
    for (let i = this.ti; i < L.length; i++) {
      const t = L[i], ds = t.s - this.s; if (ds > 95) break;
      if (t.go && !t.vx && !t.hit && ds < 62) t.vx = t.go; if (t.vx) t.x += t.vx * dt;
      if (ds > 4 || t.hit || t.done || this.lane !== null || this.finished) continue;
      const gap = Math.abs(this.x - t.x) - t.w, alt = this.y - this.gnd();
      if (Math.abs(ds) < t.d + 0.42 && gap < 0.3) { if (alt < t.h) { this.bump(t); continue; } t.over = true; }
      if (ds < -t.d - 0.45) { t.done = true; if (t.plain) continue; if (t.over) { this.style += 50; this.ev('clear', { t, pts: 50 }); } else if (t.hard && gap < 0.95 && !this.air && this.v > 11) { this.style += 30; this.ev('close', { t, pts: 30 }); } }
    }
  }
  bump(t) {
    t.hit = true; const away = Math.sign(this.x - t.x) || (Math.random() < 0.5 ? -1 : 1), fast = Math.min(1, this.v / 16);
    if (t.kind === 'bush') { this.v *= this.tune.grip ? 0.98 : 0.93; this.ev('bump', { t, soft: true }); return; }
    if (this.wh) this.endWheelie(false); this.drift = 0; this.driftT = 0; this.pop = 0;
    if (t.hard) { this.v = Math.max(4, this.v * 0.6); this.kick = away * (3 + 4.2 * fast) * (this.tune.grip ? 0.55 : 1); this.wobble = 1; if (!this.air) this.launch(1.4 + 1.6 * fast, { bump: true }); }
    else { this.v *= this.tune.grip ? 0.97 : 0.88; this.kick += away * (this.tune.grip ? 0.6 : 2.1) * fast; this.wobble = Math.max(this.wobble, 0.55); }
    this.ev('bump', { t, hard: !!t.hard });
  }

  groundStep(inp, dt, k, slope) {
    const T = this.T;
    // speed
    const Z = this.board ? T.zoneAt(this.s) : null, pedal = inp.pedal || this.wh || !!Z; this.jumpHeld = !!inp.jump;      // the wave or the hill does the work
    const top = this.burst ? BURST : this.turbo ? TURBO : pedal ? TOP * this.tune.top : EASY;
    let a = (top - this.v) * (this.burst ? 3 : this.turbo ? 1.7 : this.v < top ? 1.05 * this.tune.acc : 0.38);
    if (this.cap && this.v > this.cap) a = Math.max(-14, (this.cap - this.v) * 3);
    if (this.hold) { this.v = 0; a = 0; }
    if (inp.brake && !this.wh) a = this.v > 4.5 ? -13 : (4.2 - this.v) * 3;
    if (!this.hold && !(this.cap && this.v > this.cap) && !(inp.brake && !this.wh && this.v <= 4.5)) a -= 9.8 * slope * 1.6;
    this.off = !Z && Math.abs(this.x) > HALF + 0.4;
    if (this.off && this.v > (this.tune.grip ? 15 : 11)) a -= 9;
    if (!this.drift && !this.wh) a -= Math.abs(this.steer) * this.v * 0.06;
    this.v = clamp(this.v + a * dt, 0, 37);

    // drift
    const want = inp.drift && this.v > 8 && !this.wh && (this.drift || Math.abs(this.steer) > 0.3);
    if (want && !this.drift) { this.drift = Math.sign(this.steer); this.driftT = 0; this.ev('drift', {}); }
    if (this.drift) {
      if (want) { if (Math.abs(k) > 1 / 220) this.driftT += dt; }
      else {
        if (this.driftT > 0.45) {
          const pts = Math.round(this.driftT * 9) * 10; this.style += pts;
          this.v = Math.min(this.v + Math.min(6, 2.5 + this.driftT * 2), 31);
          this.ev('snap', { t: this.driftT, pts });
        }
        this.drift = 0; this.driftT = 0;
      }
    }
    this.slide += ((this.drift ? this.drift * (0.42 + 0.22 * Math.abs(this.steer)) : 0) - this.slide) * Math.min(1, dt * (this.drift ? 7 : 11));

    // steering: the road helps, but curves still push him wide
    const lim = Z ? 0.66 : (this.drift ? 0.5 : 0.46) * this.tune.turn;
    this.psi += (this.steer * lim * Math.min(1, this.v / 6) - this.psi) * Math.min(1, dt * 7);
    const push = -k * Math.min(this.v, 26) ** 2 * (this.drift ? 0.7 : 0.8) * (this.burst ? 0.75 : 1);      // a burst holds the road in a curve
    let rough = 0;                                           // off the road the ground is uneven: it shakes him around and hills push back
    if (this.off) { const g = (T.side(this.s, this.x + 0.4) - T.side(this.s, this.x - 0.4)) / 0.8; rough = (Math.sin(this.s * 0.83) + Math.sin(this.s * 0.37 + 1.3)) * (this.tune.grip ? 0.35 : 0.85) * Math.min(1, this.v / 11) - g * Math.min(9, this.v) * 0.8; }
    let fall = 0; if (Z) { const up = (T.wall(this.s, this.x + 0.2) - T.wall(this.s, this.x - 0.2)) / 0.4; fall = -up * 5.2 / (1 + up * up * 0.35); this.v = clamp(this.v + up * (this.v * Math.sin(this.psi) + fall) * -0.55 * dt, 8, 37); const h = T.wall(this.s, this.x); if (h > 0.8) this.zpts += (40 + h * 22) * dt; }
    this.latV = this.v * Math.sin(this.psi) + push + rough + fall; this.x += this.latV * dt;

    this.wheelieStep(inp, dt);

    // jumping
    this.onRamp = this.ramp();
    if (this.jumpBuf > 0) {
      const near = this.ramp(this.s + this.v * 0.32);
      if (this.onRamp || near) { this.pop = 1; this.jumpBuf = 0; this.ev('load', {}); }
      else {
        this.jumpBuf = 0; this.jumpHold = 0.24;
        this.launch((T.grav < 10 ? 4.6 : 5.4) * this.tune.jump, { hop: true });
      }
    }
  }

  wheelieStep(inp, dt) {
    if (!inp.wheelie) this.whLock = false;
    if (inp.wheelie && !this.wh && !this.whLock && !this.drift && this.v > 4) {
      this.wh = true; this.wt = 0; this.wv = 1.6; this.wpts = 0; this.whIgnUp = !!inp.up; this.whIgnDn = !!inp.down; this.wseed = Math.random() * 9;
      this.ev('wheelieStart', {});
    }
    if (!this.wh) { this.wa += (0 - this.wa) * Math.min(1, dt * 9); return; }
    if (!inp.wheelie) { this.endWheelie(false); return; }
    if (!inp.up) this.whIgnUp = false;
    if (!inp.down) this.whIgnDn = false;
    const ctl = (inp.up && !this.whIgnUp ? 1 : 0) - (inp.down && !this.whIgnDn ? 1 : 0) + (inp.lean || 0);
    this.wt += dt;
    const e = this.wa - SWEET;
    let acc;
    if (this.wt < 0.7) acc = -e * 34 - this.wv * 9;                 // springs up to the sweet spot by itself
    else {
      const grow = Math.min(1, (this.wt - 0.7) / 4);
      acc = e * 1.25 - this.wv * 1.7 + (Math.sin(this.wt * 1.25 + this.wseed) * 0.26 + Math.sin(this.wt * 0.53 + this.wseed * 2) * 0.16) * grow + ctl * 2.7;
    }
    this.wv += acc * dt; this.wa += this.wv * dt;
    this.wpts += dt * (Math.abs(e) < 0.2 ? 110 : 55);
    if (this.wa > 1.12) this.endWheelie(true);
    else if (this.wt > 0.7 && this.wa < 0.14) this.endWheelie(false);
  }

  airStep(inp, dt) {
    this.airT += dt;
    if (this.jumpHold > 0) { if (inp.jump) { this.vy += 6 * dt + this.T.grav * dt; this.jumpHold -= dt; } else this.jumpHold = 0; }
    this.vy -= this.T.grav * dt;
    this.psi += (0 - this.psi) * Math.min(1, dt * 3);
    this.slide += (0 - this.slide) * Math.min(1, dt * 6);
    this.wa += (0 - this.wa) * Math.min(1, dt * 6);
    this.x += (this.v * Math.sin(this.psi) + this.steer * 1.6) * dt;
    if (this.turbo && this.v < TURBO) this.v = Math.min(TURBO, this.v + 5 * dt);

    const left = (this.rot || this.grab) ? this.toLand() : 9;
    if (this.rot) {
      const r = this.rot, rem = Math.PI * 2 - r.a;
      let rate = r.rate;
      if (rem / rate > left - 0.04) rate = Math.min(r.rate * 1.75, rem / Math.max(0.02, left - 0.04));  // helps him bring it around
      r.a += rate * dt;
      if (r.a >= Math.PI * 2) {
        this.done.push(r.id); this.rot = null; this.ev('around', { id: r.id });
        if (inp.hold && inp.hold[r.id] && left > 0.5) this.trick(r.id);                                  // keep holding for a double
      }
    }
    if (this.grab) {
      const g = this.grab; g.t += dt;
      if (g.t >= g.dur) { this.done.push(g.id); this.grab = null; this.ev('around', { id: g.id }); }
    }
  }

  land() {
    const T = this.T; this.air = false; this.y = this.gnd(); this.vy = 0; this.jumpHold = 0;
    let miss = false;
    if (this.rot) { if (Math.PI * 2 - this.rot.a > 0.95) miss = true; else this.done.push(this.rot.id); }
    if (this.grab && this.grab.t > this.grab.dur * 0.55) this.done.push(this.grab.id);
    this.rot = null; this.grab = null;
    if (miss) {
      this.v *= 0.82; this.wobble = 1; this.ev('wobble', { airT: this.airT }); this.done = []; return;
    }
    // count what he did, longest run of the same flip first
    const groups = [];
    for (const id of this.done) {
      const f = FAMILY[id] || id, last = groups.find(g => g.f === f);
      if (last) last.n++; else groups.push({ f, id, n: 1 });
    }
    let pts = 0; const names = [];
    for (const g of groups) {
      const d = TRICKS[g.id], times = this.used[g.f] || 0;
      const fresh = Math.max(0.3, Math.pow(0.75, times));
      pts += d.pts * (g.n + 0.35 * (g.n - 1)) * fresh;
      this.used[g.f] = times + 1;
      const nm = (this.board && ON_BOARD[g.id]) || d.name; names.push(g.f === 'spin' ? String(360 * g.n) : (g.n < COUNT.length ? COUNT[g.n] : g.n + 'x ') + (g.n > 1 ? nm.toLowerCase() : nm));
    }
    const mult = Math.max(1, groups.length);
    pts = Math.round(pts * mult / 10) * 10;
    if (names.length) {
      this.v = Math.min(31, this.v + 2 + 1.1 * this.done.length); this.style += pts;
      const rec = { names, mult, pts };
      this.landed.push(rec); if (!this.best || pts > this.best.pts) this.best = rec;
    } else if (this.airT > 0.6) this.v = Math.min(31, this.v + 0.8);
    this.ev('land', { names, mult, pts, airT: this.airT, count: this.done.length, mega: !!this.mega, hi: this.hi, rings: this.rings }); this.mega = null;
    this.done = [];
  }

  trackCurve() {
    const c = this.T.curves.find(q => this.s >= q.a && this.s <= q.b);
    if (c && this.curve && this.curve.c === c) { if (Math.abs(this.x) > HALF - 0.3 || this.air) this.curve.ok = false; }
    else if (c) this.curve = { c, ok: true };
    else if (this.curve) {
      if (this.curve.ok && this.v > 12) { this.style += 100; this.v = Math.min(31, this.v + 1.5); this.ev('carve', { pts: 100 }); }
      this.curve = null;
    }
  }
}
