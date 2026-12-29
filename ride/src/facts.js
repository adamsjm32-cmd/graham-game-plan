/* Multiplication facts: hints, answer choices, and which fact comes next. No drawing in here. */
const ORDER = [2, 10, 5, 11, 3, 4, 9, 6, 8, 12, 7];           // same teaching order as Reps
export const FACTS = [];
for (let a = 2; a <= 12; a++) for (let b = a; b <= 12; b++) FACTS.push({ k: 'm' + a + 'x' + b, a, b, p: a * b });
export const FACT = Object.fromEntries(FACTS.map(f => [f.k, f]));
export const FAST_MS = 4000;                                   // same "fast" cutoff as Reps

const words = { 2: 'twos', 5: 'fives', 10: 'tens' };
/* The first hint says where to look and never gives the answer. "steps" is the worked answer. */
export function strategy(f) {
  const n = ORDER[Math.min(ORDER.indexOf(f.a), ORDER.indexOf(f.b))], o = n === f.a ? f.b : f.a, P = f.p, S = `${n} × ${o}`;
  switch (n) {
    case 2: return { n, o, hint: `Double ${o}. What is ${o} + ${o}?`, steps: `${o} + ${o} = ${P}`, split: [1, 1] };
    case 10: return { n, o, hint: `Think ${o} tens.`, steps: `${o} tens = ${P}`, split: [10] };
    case 5: return { n, o, hint: `Start with 10 × ${o}. Take half.`, steps: `10 × ${o} = ${10 * o}. Half of ${10 * o} is ${P}`, split: [5] };
    case 11: return { n, o, hint: `Start with 10 × ${o}. Add one more ${o}.`, steps: `${10 * o} + ${o} = ${P}`, split: [10, 1] };
    case 3: return { n, o, hint: `Double ${o}. Then add one more ${o}.`, steps: `${o} + ${o} = ${2 * o}. ${2 * o} + ${o} = ${P}`, split: [2, 1] };
    case 4: return { n, o, hint: `Double ${o}. Then double again.`, steps: `${o} → ${2 * o} → ${P}`, split: [2, 2] };
    case 9: return { n, o, hint: `Start with 10 × ${o}. Take away one ${o}.`, steps: `${10 * o} − ${o} = ${P}`, split: [9] };
    case 6: return { n, o, hint: `Start with 5 × ${o}. Add one more ${o}.`, steps: `${5 * o} + ${o} = ${P}`, split: [5, 1] };
    case 8: return { n, o, hint: `Double ${o}. Double again. Then one more double.`, steps: `${o} → ${2 * o} → ${4 * o} → ${P}`, split: [4, 4] };
    case 12: return { n, o, hint: `Start with 10 × ${o}. Add 2 × ${o}.`, steps: `${10 * o} + ${2 * o} = ${P}`, split: [10, 2] };
    default: return { n, o, hint: `Start with 5 × ${o}. Add 2 × ${o}.`, steps: `${5 * o} + ${2 * o} = ${P}`, split: [5, 2] };
  }
}

const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
/* Two wrong answers that are a group or two off. The right one is the smallest, middle or largest equally often,
   so no pattern works in place of knowing it. On a second try, "keep" is the wrong number he did not pick. */
export function choices(f, r = Math.random, avoid = [], keep = null) {
  const { a, b, p } = f, ok = v => v > 0 && v !== p && v !== keep && !avoid.includes(v), uniq = L => [...new Set(L)].filter(ok);
  const below = uniq([p - a, p - b, p - 2 * a, p - 2 * b]), above = uniq([p + a, p + b, p + 2 * a, p + 2 * b]);
  for (let q = 1; below.length < 2 && q < p; q++) if (ok(p - q) && !below.includes(p - q)) below.push(p - q);
  const take = (L, n) => { const near = shuffle(L.slice(0, 2), r), rest = shuffle(L.slice(2), r); return [...near, ...rest].slice(0, n); };
  if (keep !== null) return shuffle([p, keep, take(r() < 0.5 ? below : above, 1)[0]], r);
  const lower = Math.min(r() * 3 | 0, 2); return shuffle([p, ...take(below, lower), ...take(above, 2 - lower)], r);
}

/* What he already knows, from Reps (read only) and from his own rides.
   Returns 'known' (right and fast), 'slow' (right, not fast), 'work' (missed) or 'new'. */
export function standing(reps, log) {
  const st = {};
  try {
    const checks = reps.math.checks.mul || [], last = checks[checks.length - 1];
    if (last) for (const i of last.items) if (FACT[i.k]) st[i.k] = i.ok ? (i.fs ? 'known' : 'slow') : 'work';
    for (const k in reps.math.facts) if (FACT[k]) { const f = reps.math.facts[k]; if (f.m || f.b >= 2) st[k] = 'known'; }
  } catch (e) { /* no Reps save on this device */ }
  const by = {};
  for (const e of log) if (e.y === 'q' && FACT[e.k]) (by[e.k] = by[e.k] || []).push(e);
  for (const k in by) {
    const L = by[k].slice(-3), last = L[L.length - 1];
    if (last.r !== 1) st[k] = 'work';
    else if (L.filter(e => e.r === 1).length >= 2 && by[k].some(e => e.r === 1 && e.m === 'type' && e.ms <= FAST_MS)) st[k] = 'known';
    else st[k] = 'slow';
  }
  return st;
}
/* Mastered: typed, right on the first try, no picture and no hint, on 3 different days. Choosing from three does not count. */
export function mastered(log) {
  const days = {};
  for (const e of log) if (e.y === 'q' && e.m === 'type' && e.r === 1 && !e.as) (days[e.k] = days[e.k] || new Set()).add(new Date(e.t).toDateString());
  return Object.keys(days).filter(k => days[k].size >= 3);
}

/* which facts each place adds: 2s, 5s and 10s, then 3s, 4s and 11s, then the rest */
export const GROUP = [[2, 10, 5], [11, 3, 4], [9, 6, 8, 12, 7]];
export const groupOf = f => { const n = ORDER[Math.min(ORDER.indexOf(f.a), ORDER.indexOf(f.b))]; return GROUP.findIndex(g => g.includes(n)); };

/* Chooses the 12 facts of one ride as it goes. */
export class Picker {
  constructor(st, level, r = Math.random) {
    this.st = st; this.level = level; this.r = r; this.used = new Set(); this.again = []; this.n = 0; this.missRun = 0; this.fresh = 0;
  }
  state(f) { return this.st[f.k] || (groupOf(f) === 0 && [2, 5, 10].includes(ORDER[Math.min(ORDER.indexOf(f.a), ORDER.indexOf(f.b))]) ? 'known' : 'new'); }
  from(kinds, any) {
    const lv = f => any || groupOf(f) <= this.level, fav = f => groupOf(f) === this.level ? 3 : 1;
    const c = FACTS.filter(f => !this.used.has(f.k) && kinds.includes(this.state(f)) && lv(f)); if (!c.length) return null;
    let t = c.reduce((s, f) => s + fav(f), 0) * this.r(); for (const f of c) { t -= fav(f); if (t <= 0) return f; } return c[c.length - 1];
  }
  next() {
    const i = this.n++;
    // a missed fact comes back a few questions later
    const due = this.again.findIndex(q => q.at <= i);
    let f = null, back = false;
    if (this.missRun >= 2) f = this.from(['known'], true);              // after two misses, one he knows
    else if (due >= 0) { f = FACT[this.again.splice(due, 1)[0].k]; back = true; }
    if (!f && [0, 4, 7, 10].includes(i)) f = this.from(['known']) || this.from(['known'], true);
    if (!f && this.fresh < 3 && [3, 6, 9].includes(i)) { f = this.from(['work', 'new']); if (f) this.fresh++; }
    f = f || this.from(['slow']) || this.from(['known']) || this.from(['slow', 'known'], true) || (this.fresh < 3 && (this.fresh++, this.from(['work', 'new'], true))) || FACTS[this.r() * FACTS.length | 0];
    this.used.add(f.k);
    const s = this.r() < 0.5; return { f, a: s ? f.a : f.b, b: s ? f.b : f.a, back, state: this.state(f) };
  }
  result(f, r) { if (r === 1) this.missRun = 0; else { this.missRun++; if (!this.again.some(q => q.k === f.k)) this.again.push({ k: f.k, at: this.n + 2 }); } }
}
