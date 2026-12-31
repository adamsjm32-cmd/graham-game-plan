/* What he works on, how hard it is, and what comes next. No drawing in here.
   He picks the skills. The game picks how hard, from what he has shown, and never says so out loud. */
import { FACTS, FACT, groupOf, strategy, choices, standing, FAST_MS } from './facts.js';
import { SUMS, SUM, SIGN, sumDoors, fmt } from './sums.js';
import { WORDS, WORD, doors as wordDoors } from './words.js';
import { SPELL, SPELLS } from './spell.js';

/* the skills he can choose, and how many steps each one has */
export const SKILLS = [
  { id: '+', name: 'Add', big: '+', top: 7, kind: 'math' }, { id: '-', name: 'Subtract', big: '−', top: 7, kind: 'math' }, { id: 'x', name: 'Multiply', big: '×', top: 7, kind: 'math' }, { id: '/', name: 'Divide', big: '÷', top: 7, kind: 'math' },
  { id: 'read', name: 'Read words', sub: 'Hear it, find it', top: 6, kind: 'word' }, { id: 'parts', name: 'Break words apart', sub: 'Split it, build it', top: 6, kind: 'word' }, { id: 'spell', name: 'Spell words', sub: 'Hear it, type it', top: 7, kind: 'word' }
];
export const SKILL = Object.fromEntries(SKILLS.map(q => [q.id, q])), isMath = id => SKILL[id].kind === 'math';
/* where a new player starts. Each one is a little under what is taught that year, so the first ride goes well. It moves fast from there. */
export const START = { 4: { '+': 2.4, '-': 2, x: 1.6, '/': 1.2, read: 1.6, parts: 1.4, spell: 2 }, 5: { '+': 3.4, '-': 3, x: 2.8, '/': 2.4, read: 2.6, parts: 2.2, spell: 3 }, 6: { '+': 4.4, '-': 4, x: 3.8, '/': 3.4, read: 3.6, parts: 3.2, spell: 4 }, 7: { '+': 5.4, '-': 5, x: 4.8, '/': 4.4, read: 4.6, parts: 4.2, spell: 5 } };

const BANK = { read: WORDS, parts: WORDS, spell: SPELL }; for (const op of '+-/') BANK[op] = SUMS.filter(q => q.op === op);
for (const f of FACTS) { f.op = 'x'; f.L = groupOf(f) + 1; } BANK.x = [...FACTS, ...SUMS.filter(q => q.op === 'x')];
export const bank = id => BANK[id], itemOf = k => FACT[k] || SUM[k] || WORD[k] || SPELLS[k];
/* which skill an answer belongs to. Older answers have no skill written on them. */
export const skillOf = e => FACT[e.k] ? 'x' : SUM[e.k] ? SUM[e.k].op : SPELLS[e.k] ? 'spell' : WORD[e.k] ? (/^(split|beats|build|root)$/.test(e.kd || e.m) ? 'parts' : 'read') : '';

/* ---------- how hard ---------- */
/* Up a little for a right first try, down more for a miss. That settles where about 4 of 5 are right on the first try.
   The first few answers move it further, so a new player lands in the right spot during the first ride. */
/* at: where he is now. n: how many of this skill he has answered. d: how far above him the question was. */
function step(at, n, r, d, quick, top) { const first = n < 8, v = r === 1 ? (first ? (quick ? 0.6 : 0.45) : 0.17) * (d < -1 ? 0.35 : 1) : -(first ? (n < 4 ? 1.15 : 0.9) : 0.85) * (r === 2 ? 0.75 : 1) * (d > 0.8 ? 0.6 : 1); return Math.max(1, Math.min(top + 0.49, at + v)); }
export function levels(log, start) {
  const at = {}, n = {}; for (const s of SKILLS) { at[s.id] = start[s.id]; n[s.id] = 0; }
  for (const e of log) { if (e.y === 'start' && START[e.g]) { for (const s of SKILLS) { at[s.id] = START[e.g][s.id]; n[s.id] = 0; } continue; } if (e.y !== 'q') continue; const id = skillOf(e), q = id && itemOf(e.k); if (!q || (e.r === 1 && e.as)) continue; at[id] = step(at[id], n[id]++, e.r, q.L - at[id], e.ms > 0 && e.ms < 6000, SKILL[id].top); }
  at.n = n; return at;
}
/* what he has shown on each word or problem: known, slow (right, not sure yet), work (missed) */
export function shown(log, reps) {
  const st = standing(reps, log), by = {}; for (const e of log) if (e.y === 'q' && !FACT[e.k]) (by[skillOf(e) + e.k] = by[skillOf(e) + e.k] || []).push(e);
  for (const k in by) { const L = by[k].slice(-3); st[k] = L[L.length - 1].r !== 1 ? 'work' : L.filter(e => e.r === 1).length >= 2 ? 'known' : 'slow'; } return st;
}
/* His edition: the times tables and dividing facts come first. Bigger problems wait until most of the facts are solid. */
export function factsFirst(lv, st) { const solid = id => BANK[id].filter(q => q.L < 4 && st[FACT[q.k] ? q.k : id + q.k] === 'known').length; if (solid('x') < 50) lv.x = Math.min(lv.x, 3.49); if (solid('/') < 80) lv['/'] = Math.min(lv['/'], 3.49); return lv; }
const keyOf = (id, q) => FACT[q.k] ? q.k : id + q.k;
/* Mastered: right on the first try with no help, on 3 different days. Picking from three choices does not count. Typing it, building it or finding the voice that says it does. */
export function masteredIn(log, id) { const d = {}; for (const e of log) if (e.y === 'q' && e.r === 1 && !e.as && /^(type|match|build|spell)$/.test(e.m) && skillOf(e) === id) (d[e.k] = d[e.k] || new Set()).add(new Date(e.t).toDateString()); return new Set(Object.keys(d).filter(k => d[k].size >= 3)); }

/* ---------- one skill's part of a ride ---------- */
const FRESH = 3;                                                        // no more than this many new ones to remember in one ride
class Deck {
  constructor(id, mix) { this.id = id; this.m = mix; this.used = new Set(); this.again = []; this.run = 0; this.n = 0; this.stop = []; this.kinds = []; }
  state(q) { return this.m.st[keyOf(this.id, q)] || 'new'; }
  /* math he works out is never "too new". Facts and words are things to remember, so new ones come in slowly. */
  keepsake(q) { return !!FACT[q.k] || this.id === '/' && q.L < 4 || !isMath(this.id); }
  pick() {
    const { m, id } = this, r = m.r, i = this.n++, lv = m.lv[id], placing = (m.lv.n[id] || 0) + this.used.size < 8, B = BANK[id].filter(q => !this.used.has(q.k)), top = SKILL[id].top;
    const due = this.again.findIndex(q => q.at <= m.i && itemOf(q.k).L < lv + 1); if (due >= 0 && this.run < 2) { const q = itemOf(this.again.splice(due, 1)[0].k); this.used.add(q.k); return { q, back: true }; }
    const aim = Math.max(1, lv - 0.2); let want = Math.floor(aim) + (r() < aim % 1 ? 1 : 0); if (this.run >= 2) want = Math.floor(lv) - 1; else if (i === 0 && !placing) want--; want = Math.max(1, Math.min(top, want));
    /* near the right step first, then a step away, and so on. With enough new ones already, only ones he has met. */
    const full = !placing && m.fresh >= FRESH; for (const strict of full ? [true, false] : [false]) for (let d = 0; d < top; d++) for (const L of d ? [want - d, want + d] : [want]) {
      if (L > 3 && m.facts && 'x/'.includes(id) && m.lv[id] <= 3.49) continue; let C = B.filter(q => q.L === L && !(strict && this.keepsake(q) && ['new', 'work'].includes(this.state(q)))); if (!C.length) continue; if (this.run >= 2) { const K = C.filter(q => ['known', 'slow'].includes(this.state(q))); if (K.length) C = K; }
      const w = q => ({ work: 3, slow: 2.4, new: 1.6, known: m.done(id).has(q.k) ? 0.35 : 1 })[this.state(q)]; let t = C.reduce((s, q) => s + w(q), 0) * r(); const q = C.find(z => (t -= w(z)) <= 0) || C[C.length - 1];
      this.used.add(q.k); if (!placing && this.keepsake(q) && ['new', 'work'].includes(this.state(q))) m.fresh++; return { q };
    }
    const q = BANK[id][r() * BANK[id].length | 0]; return { q };
  }
  wrap(o, kind) { const q = o.q, s = this.m.r() < 0.5; return Object.assign({ sk: this.id, f: q, back: !!o.back, state: this.state(q), kind }, isMath(this.id) ? (FACT[q.k] ? { a: s ? q.a : q.b, b: s ? q.b : q.a } : { a: q.a, b: q.b }) : {}); }
  road() {
    const o = this.pick(), q = o.q; if (isMath(this.id)) return this.wrap(o); if (this.id === 'spell') return this.wrap(o, 'spell'); this.stop.push(q);
    const L = this.id === 'read' ? (q.end ? ['hear', 'end'] : ['hear']) : [q.parts.length === 2 && q.rule ? 'split' : 'beats', ...(q.root ? ['root'] : [])]; let k = L[this.m.r() * L.length | 0]; if (L.length > 1 && k === this.kinds[this.kinds.length - 1]) k = L[(L.indexOf(k) + 1) % L.length]; this.kinds.push(k); return this.wrap(o, k);
  }
  /* at a charging stop he meets the road's words again, asked a different way */
  pit() { if (isMath(this.id)) return this.wrap(this.pick()); if (this.id === 'spell') return this.wrap(this.pick(), 'spell'); const q = this.stop.shift(); return this.wrap(q ? { q } : this.pick(), this.id === 'read' ? 'match' : 'build'); }
}
/* ---------- one ride ---------- */
export class Mix {
  constructor({ log, reps, start, plan, facts = false, r = Math.random }) { this.log = log; this.r = r; this.lv = levels(log, start); this.st = shown(log, reps); this.facts = facts; if (facts) factsFirst(this.lv, this.st); this.i = 0; this.fresh = 0; this.memo = {}; this.plan = plan.filter(id => SKILL[id]); if (!this.plan.length) this.plan = ['x']; this.decks = Object.fromEntries(this.plan.map(id => [id, new Deck(id, this)])); this.bag = []; this.last = ''; }
  done(id) { return this.memo[id] || (this.memo[id] = masteredIn(this.log, id)); }
  /* every chosen skill gets a turn before any comes around again */
  turn() { if (!this.bag.length) { this.bag = this.plan.slice(); for (let i = this.bag.length - 1; i > 0; i--) { const j = this.r() * (i + 1) | 0;[this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } if (this.bag.length > 1 && this.bag[this.bag.length - 1] === this.last) this.bag.unshift(this.bag.pop()); } return this.decks[this.last = this.bag.pop()]; }
  next() { const q = this.turn().road(); this.i++; return q; }
  nextStop() { const q = this.turn().pit(); this.i++; return q; }
  /* a missed one comes back a few questions later. The level moves right away, so the next one already fits better. */
  result(it, r, ms = 9999, helped = 0) {
    const id = it.sk, D = this.decks[id], k = keyOf(id, it.f); if (!(r === 1 && helped)) this.lv[id] = step(this.lv[id], this.lv.n[id]++, r, it.f.L - this.lv[id], ms < 6000, SKILL[id].top);
    if (this.facts) factsFirst(this.lv, this.st);
    if (r === 1) { D.run = 0; if (!FACT[it.f.k]) this.st[k] = !this.st[k] || this.st[k] === 'work' ? 'slow' : 'known'; else if (this.st[k] === 'work' || !this.st[k]) this.st[k] = 'slow'; }
    else { D.run++; this.st[k] = 'work'; if (!D.again.some(q => q.k === it.f.k)) D.again.push({ k: it.f.k, at: this.i + 2 }); }
  }
}
/* the choices on the road, for any kind of question */
export function optionsOf(it, r = Math.random, avoid = [], keep = null) {
  if (it.kind) return wordDoors(it.kind, it.f, r, avoid, keep); if (!FACT[it.f.k]) return sumDoors(it.f, r, avoid, keep);
  const o = choices(it.f, r, avoid.map(Number), keep === null ? null : Number(keep)); return { list: o.map(String), right: String(it.f.p) };
}
/* a math question as he sees it, and how it is worked out */
export function problem(it) {
  if (FACT[it.f.k]) { const s = strategy(it.f), t = `${it.a} × ${it.b}`; return { t, ans: String(it.f.p), hint: s.hint, steps: s.steps, dots: s, say: ['m:' + t], sayHint: ['m:' + s.hint], saySteps: ['m:' + s.steps] }; }
  const q = it.f; return { t: q.t, ans: fmt(q.p), hint: q.hint, steps: q.steps, pic: q.pic, array: q.dots, say: ['p:' + q.t], sayHint: ['y:' + q.way], saySteps: ['p:' + q.t, 'e:' + fmt(q.p)] };
}
/* His roads start with these. Anyone can change them before any ride. */
export const DEFAULTS = { canyon: ['x'], coast: ['x'], frost: ['read', 'parts'], city: ['x', '/'], moon: ['read', 'spell'] };
export const DEFAULTS_ALL = { canyon: ['+', '-'], coast: ['x', '/'], frost: ['read', 'parts'], city: ['+', '-', 'x', '/'], moon: ['parts', 'spell'] };
/* His own starting points. Multiplying comes from what Reps shows. The rest start low and climb fast. */
export function startHis(reps) { const s = standing(reps, []), part = g => { const F = FACTS.filter(f => f.L === g); return F.filter(f => s[f.k] === 'known' || s[f.k] === 'slow').length / F.length; }; return { '+': 2, '-': 2, x: part(1) > 0.7 ? part(2) > 0.7 ? 2.6 : 2 : 1.4, '/': 1.2, read: 1.6, parts: 1.3, spell: 1.6 }; }
void SIGN; void FAST_MS;
