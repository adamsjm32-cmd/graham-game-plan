/* Things in the way. A few per ride, in new spots each time. No drawing in here.
   hard: knocks him sideways and slows him. soft: flies off and nudges him. Nothing he earned is ever lost. */
export const KINDS = {
  //          half width, half depth, height to clear
  boulder: { w: 0.8, d: 0.7, h: 0.78, hard: true }, log: { w: 1.75, d: 0.28, h: 0.5, hard: true }, barrier: { w: 1.25, d: 0.25, h: 0.8, hard: true },
  barrel: { w: 0.34, d: 0.34, h: 0.95 }, cone: { w: 0.22, d: 0.22, h: 0.62 }, crate: { w: 0.45, d: 0.45, h: 0.8 }, box: { w: 0.42, d: 0.42, h: 0.75 }, can: { w: 0.32, d: 0.32, h: 0.95 },
  ball: { w: 0.55, d: 0.55, h: 1.05 }, tumble: { w: 0.6, d: 0.6, h: 1.1, roll: true }
};
/* each entry is one spot on the road: [kind, x] pieces. There is always a clear way around, or a jump over. */
const L = -2.9, M = 0, R = 2.9;
const SETS = {
  canyon: [[['boulder', L]], [['boulder', R]], [['log', L]], [['log', R]], [['log', M]], [['barrel', L], ['barrel', L + 1.1]], [['tumble', 0]], [['tumble', 0]], [['boulder', M]], [['cone', L], ['cone', M, 9], ['cone', R, 18]]],
  coast: [[['log', L]], [['log', R]], [['ball', M]], [['ball', L], ['ball', R, 14]], [['crate', R], ['crate', R - 1.2], ['crate', R - 0.6, 1]], [['boulder', L]], [['boulder', R]], [['log', M]], [['cone', R], ['cone', M, 9], ['cone', L, 18]]],
  frost: [[['boulder', L]], [['boulder', R]], [['log', L]], [['log', R]], [['log', M]], [['barrel', L], ['barrel', L + 1.1]], [['crate', R], ['crate', R - 1.2], ['crate', R - 0.6, 1]], [['cone', L], ['cone', M, 9], ['cone', R, 18]]],
  moon: [[['boulder', L]], [['boulder', R]], [['boulder', M]], [['crate', L], ['crate', L + 1.2]], [['barrel', R], ['barrel', R - 1.1]], [['can', M]], [['cone', R], ['cone', M, 9], ['cone', L, 18]]],
  city: [[['barrier', L]], [['barrier', R]], [['barrier', M]], [['cone', L], ['cone', M, 9], ['cone', R, 18]], [['box', R], ['box', R - 1], ['box', R - 0.5, 1]], [['can', L]], [['can', R], ['box', R - 1.2]], [['barrier', L], ['cone', M, 12]]]
};
/* Super bursts: a strip on the left, middle or right that he has to steer over. New spots each ride.
   Never before a question, a stop, a giant ramp or a loop, so the speed is his to use. */
export function placeBursts(T, r = Math.random, want = 7) {
  const L = 10, W = 1.35, float = T.grav < 12 ? 52 : 0, bad = [[0, 70], [T.finish - 110, T.n], ...T.gates.map(g => [g.s0 - 100, g.b + 8]), ...T.pits.map(p => [p.s - 150, p.s + 22]), ...T.ramps.map(q => q.min ? [q.s0 - 190, q.s0 + q.len] : [q.s0 - 30, q.s0 + q.len + (q.name === 'big' ? 70 : 42) + float]), ...T.landers.map(q => [q.s0 - 60, q.s0 + q.len + 6 + float]), ...T.gaps.map(q => [q[0] - 40, q[1] + 60]), ...T.loops.map(q => [q.s0 - 190, q.s0 + q.len + 12]), ...T.zones.map(q => [q.s0 - 100, q.s1 + 40])];
  const free = []; for (let s = 70; s < T.finish - 110; s += 2) if (!bad.some(b => s + L > b[0] && s < b[1])) free.push(s);
  const out = []; let last = 9; for (let guard = 0; out.length < want && free.length && guard < 500; guard++) { const s = free[r() * free.length | 0]; if (out.some(q => Math.abs(q.s - s) < 85)) continue; out.push({ s, x: 0, w: W, len: L, hit: false, gone: false }); }
  out.sort((a, b) => a.s - b.s); for (const q of out) { const side = [-2.9, 0, 2.9].filter(x => x !== last); q.x = last = side[r() * side.length | 0]; } return out;
}
export function placeObstacles(T, theme, r = Math.random, want = 8) {
  // stretches with no question, stop, ramp or landing on them
  const bad = [[0, 175], [T.finish - 60, T.n], ...T.gates.map(g => [g.s0 - 45, g.end + 6]), ...T.pits.map(p => [p.s - 128, p.s + 45]), ...T.ramps.map(q => [q.s0 - 55, q.s0 + q.len + (q.name === 'big' ? 82 : 46)]), ...T.ramps.filter(q => q.min).map(q => [q.s0 - 130, q.s0 + q.len]), ...T.landers.map(q => [q.s0 - 60, q.s0 + q.len + 70]), ...T.loops.map(q => [q.s0 - 130, q.s0 + q.len + 60]), ...T.bursts.map(q => [q.s - 26, q.s + 72]), ...T.zones.map(q => [q.s0 - 90, q.s1 + 60]), ...(T.quiet || [])]; if (!SETS[theme]) return [];
  const free = []; for (let s = 175; s < T.finish - 60; s += 3) if (!bad.some(b => s > b[0] - 20 && s < b[1])) free.push(s);
  const out = [], spots = []; let last = null, guard = 0; const bag = [];
  while (spots.length < want && free.length && guard++ < 400) {
    const s = free[r() * free.length | 0]; if (spots.some(q => Math.abs(q - s) < 62)) continue;
    if (!bag.length) bag.push(...SETS[theme].map((v, i) => [r(), i]).sort((a, b) => a[0] - b[0]).map(v => v[1]));
    let i = bag.pop(); if (i === last && bag.length) { bag.unshift(i); i = bag.pop(); } last = i; spots.push(s);
    for (const [kind, x, ds] of SETS[theme][i]) { const K = KINDS[kind], from = r() < 0.5 ? -1 : 1; out.push(Object.assign({ kind, s: s + (ds || 0), x: kind === 'tumble' ? from * 8.5 : x + (r() - 0.5) * 0.4, x0: 0, vx: 0, go: kind === 'tumble' ? -from * (2.6 + r()) : 0, turn: r() * 6.28 }, K)); }
  }
  for (const t of out) t.x0 = t.x; return out.sort((a, b) => a.s - b.s);
}
