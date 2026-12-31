/* Adding, subtracting, dividing, and bigger multiplying. All of it can be done in your head. No drawing in here.
   Every problem is written out below, seven steps from easy to hard. Nothing is made up while he rides, so a grown-up can see all of it. */
import { FACTS, GROUP, groupOf } from './facts.js';

const R = v => Math.round(v * 1000) / 1000;
export const fmt = v => (v < 0 ? '−' : '') + String(Math.abs(R(v))), second = v => v < 0 ? `(${fmt(v)})` : fmt(v);
export const SIGN = { '+': '+', '-': '−', 'x': '×', '/': '÷' };

/* a pair is a:b */
const ADD = [
  '8:7 9:6 7:6 8:5 9:8 7:5 9:4 6:6 7:7 8:8 9:9 9:7 8:6 9:5 8:4 7:4 8:3 9:3 9:2 6:5',
  '46:7 38:5 57:6 29:4 65:8 78:5 84:9 37:6 48:7 69:3 55:8 26:9 35:40 52:30 27:50 43:20 64:30 18:60 71:20 36:50 49:40 25:70',
  '47:38 36:27 58:24 29:45 64:28 37:46 19:53 48:39 55:26 67:25 28:34 46:49 39:52 18:65 57:35 26:48 73:19 45:37 34:59 66:16 25:25 38:38',
  '68:57 85:47 76:58 94:38 87:65 59:74 370:180 260:270 450:280 190:340 560:170 380:250 235:98 146:99 327:98 254:97 468:99 175:25 250:75 125:75 350:250 64:99',
  '3.6:2.7 4.8:1.5 2.9:3.4 6.5:2.7 1.8:4.6 5.7:3.5 7.4:1.9 2.6:2.6 8.5:1.5 3.8:5.4 235:198 468:297 347:199 529:298 156:299 650:350 480:260 1500:700 2400:900 3600:1800 750:750',
  '4.75:2.5 3.25:1.5 6.25:2.75 1.75:3.5 2.35:1.4 5.45:2.05 3.38:0.7 8.25:0.5 7.5:2.25 0.25:0.75 12.5:7.5 1.6:0.45 2.85:0.15 6.4:0.35 10.75:3.25 4.5:0.75 9.05:1.6 0.65:0.4',
  '-8:5 -6:10 -3:9 -12:7 -15:20 -9:4 -7:7 6:-9 10:-4 5:-12 8:-3 -6:-7 -4:-9 -8:-5 -10:-15 -25:40 -30:12 -2:-11 14:-20 -18:9'
];
const SUB = [
  '15:8 13:6 12:5 14:9 16:7 11:4 17:8 12:8 13:9 14:6 15:9 11:7 16:9 13:5 12:7 14:8 18:9 11:3 17:9 15:7',
  '63:7 45:8 72:5 54:6 81:4 36:9 90:6 52:8 74:7 61:3 43:6 85:9 85:40 67:30 92:50 78:20 56:40 99:60 83:70 74:30',
  '91:35 72:48 64:27 83:56 50:23 75:38 62:45 94:67 81:29 53:36 70:42 96:58 84:39 61:24 73:55 92:74 65:19 87:49 40:17 55:28',
  '100:37 100:64 100:28 100:75 100:46 100:81 143:68 125:47 152:86 134:59 161:93 117:38 370:180 520:270 640:350 430:160 710:480 900:250 235:98 426:99',
  '7.2:4.3 6.4:2.8 9.1:5.6 8.3:3.7 5.5:1.9 4.2:2.5 10:3.6 10:7.4 6:2.7 607:588 403:389 502:497 1000:450 1000:625 1000:380 800:275 1500:700 3200:900 5000:1500 700:199',
  '5:1.25 8:2.75 10:4.35 6.5:2.25 8.5:2.75 20:7.5 10:0.95 5:4.15 3.75:1.5 9.25:4.75 7:0.65 4.6:0.25 12.5:6.25 1:0.35 2:1.45 15.5:8.25',
  '3:9 4:11 -4:6 -7:8 0:5 2:10 -3:12 5:-3 8:-6 -2:-9 -7:-2 10:-10 -5:-5 1:-14 -9:4 6:15 -12:-20 -1:-8'
];
const MUL = [, , ,
  '6:70 40:3 8:50 90:4 7:60 30:9 5:80 60:6 80:7 9:50 3:80 70:5 8:40 9:90 7:100 4:300 2:400 6:200 5:60 70:7',
  '14:6 17:3 13:7 25:4 15:8 18:5 23:3 16:4 24:5 35:2 19:4 45:2 27:3 32:4 15:6 21:8 36:5 28:3 13:5 41:6',
  '60:30 40:50 20:70 80:60 90:30 12:50 15:20 25:20 11:30 14:20 35:20 50:50 0.6:7 0.8:5 0.4:9 0.7:8 1.2:4 2.5:4 1.5:6 0.9:6',
  '-6:8 7:-4 -9:5 -3:-7 -8:-6 -12:4 -5:-11 9:-7 -4:-12 -10:13 6:-12 -8:8 -7:-9 -2:45 -15:-2 3:-25 -20:-6 -11:11'
];
const DIV = [, , ,
  '240:6 420:7 180:3 320:8 450:9 280:4 540:6 630:7 720:8 200:5 360:9 490:7 160:2 270:3 480:8 400:5 810:9 600:3 1200:4 350:5',
  '68:4 72:3 84:6 72:4 91:7 65:5 78:6 57:3 92:4 85:5 98:7 75:3 96:4 87:3 112:8 76:4 104:8 90:6 81:3 54:3',
  '600:20 2100:300 480:60 900:30 1500:50 3600:90 800:40 4000:500 560:80 400:50 4.8:6 3.5:7 7.2:8 2.7:3 5.6:7 8.4:4 200:25 300:25 1000:25 150:25',
  '-56:8 -63:-9 48:-6 -72:-8 -45:5 36:-9 -100:4 -81:-9 90:-10 -49:7 -96:-12 -120:6 150:-3 -64:-4 -42:-6 -75:25'
];
/* what each step is, in plain words, and the grades where it is usually taught (Common Core, and mental math guides from England and Canada) */
export const STEPS = {
  '+': [['Sums to 18', '1 to 2'], ['Two digits plus ones or tens', '2'], ['Two-digit sums', '2 to 3'], ['Past 100, and near hundreds', '3 to 4'], ['Tenths, and bigger numbers', '4 to 5'], ['Hundredths', '5 to 6'], ['Positive and negative numbers', '7']],
  '-': [['Take away from 18 or less', '1 to 2'], ['Two digits take away ones or tens', '2'], ['Two-digit subtraction', '2 to 3'], ['From 100 and past 100', '3 to 4'], ['Tenths, and bigger numbers', '4 to 5'], ['Hundredths', '5 to 6'], ['Positive and negative numbers', '7']],
  'x': [['2s, 5s and 10s', '3'], ['3s, 4s and 11s', '3'], ['6s, 7s, 8s, 9s and 12s', '3 to 4'], ['Tens and hundreds', '3 to 4'], ['Two digits times one digit', '4 to 5'], ['Tens times tens, and tenths', '5 to 6'], ['Positive and negative numbers', '7']],
  '/': [['Divide by 2, 5 and 10', '3'], ['Divide by 3, 4 and 11', '3'], ['Divide by 6, 7, 8, 9 and 12', '3 to 4'], ['Tens and hundreds', '4 to 5'], ['Two-digit answers', '4 to 5'], ['Divide by tens, and tenths', '5 to 6'], ['Positive and negative numbers', '7']]
};

/* ---------- how to work each one out. The first hint never gives the answer ---------- */
export const WAYS = {
  ten: 'Make a ten first.', next: 'Go up to the next ten first.', tens: 'Add the tens. The ones stay the same.', tensones: 'Add the tens. Then add the ones.', huntens: 'Add the hundreds. Then add the tens.', near: 'Add the round number. Then take a little back.', whole: 'Add the whole numbers. Then add the rest.', thou: 'Add the thousands or hundreds first.', right: 'Adding a positive number moves you up the number line.', left: 'Adding a negative number moves you down the number line.', bothneg: 'Both numbers are negative. Add them and keep the negative sign.',
  downten: 'Go down to ten first.', downnext: 'Go down to the ten below first.', offtens: 'Take away the tens. The ones stay the same.', offboth: 'Take away the tens. Then take away the ones.', offhun: 'Take away the hundreds. Then take away the tens.', up: 'Count up from the smaller number. Add the jumps.', nearoff: 'Take away the round number. Then give a little back.', offwhole: 'Take away the whole number. Then take away the rest.', past: 'Go down the number line. You will pass zero.', down: 'Taking away moves you down the number line.', neg: 'Taking away a negative is the same as adding.',
  zero: 'Forget the zeros for a second. Then put them back.', split: 'Split the big number into tens and ones.', half: 'Multiply by ten. Then cut it in half.', point: 'Forget the decimal point for a second. Then put it back.', diff: 'The signs are different, so the answer is negative.', same: 'The signs are the same, so the answer is positive.',
  flip: 'Flip it to multiplication.', easy: 'Split it into two easy parts.', offzero: 'Take the same number of zeros off both.', quarters: 'Think of quarters. Four of them make 100.'
};
const jumps = J => `<div class="jumps">${J.map((q, i) => i ? `<i>${q[0]}</i><b class="${i === J.length - 1 ? 'end' : ''}">${fmt(q[1])}</b>` : `<b>${fmt(q)}</b>`).join('')}</div>`;
const J = v => (v < 0 ? '−' : '+') + fmt(Math.abs(v)), line = L => L.join('. ');
/* walk from a in steps, and keep where each step lands */
function walk(a, by, way, end) { let at = a; const L = [a], T = []; for (const d of by) if (R(d)) { const to = R(at + d); T.push(`${fmt(at)} ${d < 0 ? '−' : '+'} ${fmt(Math.abs(d))} = ${fmt(to)}`); L.push([J(d), to]); at = to; } return { way, hint: T.length > 1 ? T[0] + '. What is next?' : '', steps: line(T) + (end ? '. ' + end : ''), pic: jumps(L) + (end ? `<div class="jend">${end}</div>` : '') }; }
const box = L => `<div class="parts">${L.map(q => `<div>${q[0]}<b>${q[1]}</b></div>`).join('<u>+</u>')}</div>`, chain = L => `<div class="jumps">${L.map((q, i) => `${i ? '<i>→</i>' : ''}<b class="${i === L.length - 1 ? 'end' : ''}">${q}</b>`).join('')}</div>`;
const strip = v => { let z = 0; while (v && v % 10 === 0) { v /= 10; z++; } return [v, z]; };

function howAdd(a, b, L) {
  if (L === 7) { if (a < 0 && b < 0) return { way: 'bothneg', hint: `${fmt(-a)} + ${fmt(-b)}, then the negative sign.`, steps: `${fmt(-a)} + ${fmt(-b)} = ${fmt(-a - b)}. Keep the sign: ${fmt(a + b)}`, pic: chain([`${fmt(-a)} + ${fmt(-b)} = ${fmt(-a - b)}`, fmt(a + b)]) }; const over = a * (a + b) < 0; return walk(a, over ? [-a, a + b] : [b], b > 0 ? 'right' : 'left'); }
  if (L === 1) return walk(a, [10 - a, b - 10 + a], 'ten'); if (L === 2) return b < 10 ? walk(a, [10 - a % 10, b - 10 + a % 10], 'next') : walk(a, [b], 'tens');
  if (a % 1 || b % 1) return walk(a, [Math.floor(b), R(b % 1)], 'whole'); const up = [100, 200, 300].find(q => q - b > 0 && q - b <= 3); if (up) return walk(a, [up, b - up], 'near');
  if (b >= 1000) return walk(a, [Math.floor(b / 1000) * 1000, b % 1000], 'thou'); if (a % 10 === 0 && b % 10 === 0 && b >= 100) return walk(a, [Math.floor(b / 100) * 100, b % 100], b >= 700 ? 'thou' : 'huntens'); return walk(a, [Math.floor(b / 10) * 10, b % 10], 'tensones');
}
function howSub(a, b, L) {
  const c = R(a - b), climb = by => walk(b, by, 'up', `The jumps add up to ${fmt(c)}`);
  if (L === 7) { if (b < 0) return walk(a, [-b], 'neg'); return a > 0 ? walk(a, [-a, a - b], 'past') : walk(a, [-b], 'down'); }
  if (L === 1) return walk(a, [10 - a, a - 10 - b], 'downten'); if (L === 2) return b < 10 ? walk(a, a % 10 ? [-(a % 10), a % 10 - b] : [-b], a % 10 ? 'downnext' : 'down') : walk(a, [-b], 'offtens');
  const up = [100, 200].find(q => q - b > 0 && q - b <= 3); if (up && a > up) return walk(a, [-up, up - b], 'nearoff');
  if (L === 5 && a < 700 && a > 400) { const h = Math.ceil(b / 100) * 100; return climb([h - b, a - h]); }
  if (a === 1000 || a === 800 || (a === 100)) { const u = a === 100 ? 10 : 100, h = Math.ceil(b / u) * u; return climb([h - b, a - h]); }
  if (a % 1 === 0 && b % 1) { const h = Math.ceil(b); return climb([R(h - b), a - h]); }
  if (b % 1) return walk(a, [-Math.floor(b), -R(b % 1)], 'offwhole'); if (a % 10 === 0 && b % 10 === 0 && b >= 100) return walk(a, [-Math.floor(b / 100) * 100, -(b % 100)], 'offhun'); return walk(a, [-Math.floor(b / 10) * 10, -(b % 10)], 'offboth');
}
function howMul(a, b, L) {
  const c = R(a * b); if (L === 7) return signs(a, b, c, '×', Math.abs(a) * Math.abs(b));
  if (a % 1) { const n = R(a * 10); return { way: 'point', hint: `What is ${n} × ${b}?`, steps: `${n} × ${b} = ${n * b}. Put the point back: ${fmt(c)}`, pic: chain([`${n} × ${b} = ${n * b}`, fmt(c)]) }; }
  if (L === 5) { const big = Math.max(a, b), o = Math.min(a, b); if (o === 5 && big % 2 === 0) return { way: 'half', hint: `What is ${big} × 10?`, steps: `${big} × 10 = ${big * 10}. Half of ${big * 10} is ${c}`, pic: chain([`${big} × 10 = ${big * 10}`, `half is ${c}`]) }; const t = Math.floor(big / 10) * 10, u = big - t; return { way: 'split', hint: `${big} is ${t} and ${u}. What is ${t} × ${o}?`, steps: `${t} × ${o} = ${t * o}. ${u} × ${o} = ${u * o}. ${t * o} + ${u * o} = ${c}`, pic: box([[`${t} × ${o}`, t * o], [`${u} × ${o}`, u * o]]) }; }
  const [x, i] = strip(a), [y, j] = strip(b), z = i + j; return { way: 'zero', hint: `What is ${x} × ${y}?`, steps: `${x} × ${y} = ${x * y}. Put ${z === 1 ? 'the zero' : `${z} zeros`} back: ${c}`, pic: chain([`${x} × ${y} = ${x * y}`, `${z === 1 ? 'one zero' : z + ' zeros'}`, c]) };
}
function signs(a, b, c, op, m) { const A = Math.abs(a), B = Math.abs(b), same = a * b > 0; return { way: same ? 'same' : 'diff', hint: `What is ${A} ${op} ${B}? Then check the signs.`, steps: `${A} ${op} ${B} = ${fmt(m)}. ${same ? 'Same signs: positive' : 'Different signs: negative'}, ${fmt(c)}`, pic: chain([`${A} ${op} ${B} = ${fmt(m)}`, same ? 'same signs' : 'different signs', fmt(c)]) }; }
function howDiv(a, b, L) {
  const c = R(a / b); if (L === 7) return signs(a, b, c, '÷', Math.abs(a / b));
  if (L <= 3) return { way: 'flip', hint: `${b} times what makes ${a}?`, steps: `${b} × ${c} = ${a}. So ${a} ÷ ${b} = ${c}`, dots: [b, c] };
  if (a % 1) { const n = R(a * 10); return { way: 'point', hint: `What is ${n} ÷ ${b}?`, steps: `${n} ÷ ${b} = ${n / b}. Put the point back: ${fmt(c)}`, pic: chain([`${n} ÷ ${b} = ${n / b}`, fmt(c)]) }; }
  if (b === 25) return { way: 'quarters', hint: `How many 25s make 100?`, steps: `4 make 100. ${a} ÷ 25 = ${c}`, pic: chain(['four 25s = 100', `${a} ÷ 25 = ${c}`]) };
  if (L === 6) { let x = a, y = b, z = 0; while (y % 10 === 0) { x /= 10; y /= 10; z++; } return { way: 'offzero', hint: `Take ${z === 1 ? 'one zero' : z + ' zeros'} off each. What is ${x} ÷ ${y}?`, steps: `${a} ÷ ${b} is the same as ${x} ÷ ${y}, and that is ${c}`, pic: chain([`${a} ÷ ${b}`, `${x} ÷ ${y}`, c]) }; }
  if (L === 5) { const t = Math.floor(c / 10) * 10, p = t * b; return { way: 'easy', hint: `${a} is ${p} and ${a - p}. What is ${p} ÷ ${b}?`, steps: `${p} ÷ ${b} = ${t}. ${a - p} ÷ ${b} = ${c - t}. ${t} + ${c - t} = ${c}`, pic: box([[`${p} ÷ ${b}`, t], [`${a - p} ÷ ${b}`, c - t]]) }; }
  const [, z0] = strip(a); let x = a, z = 0; while (z < z0 && (x / 10) % b === 0) { x /= 10; z++; } return { way: 'zero', hint: `What is ${x} ÷ ${b}?`, steps: `${x} ÷ ${b} = ${x / b}. Put ${z === 1 ? 'the zero' : `${z} zeros`} back: ${c}`, pic: chain([`${x} ÷ ${b} = ${x / b}`, z === 1 ? 'one zero' : z + ' zeros', c]) };
}
const HOW = { '+': howAdd, '-': howSub, 'x': howMul, '/': howDiv }, DO = { '+': (a, b) => a + b, '-': (a, b) => a - b, 'x': (a, b) => a * b, '/': (a, b) => a / b };
const make = (op, a, b, L) => { const h = HOW[op](a, b, L); return { k: `${op}:${a}:${b}`, op, a, b, p: R(DO[op](a, b)), L, t: `${fmt(a)} ${SIGN[op]} ${second(b)}`, way: h.way, hint: [WAYS[h.way], h.hint].filter(Boolean).join(' '), steps: h.steps, pic: h.pic, dots: h.dots }; };
const list = (op, S) => S.flatMap((t, i) => t ? t.trim().split(/\s+/).map(q => { const [a, b] = q.split(':').map(Number); return make(op, a, b, i + 1); }) : []);
const seen = new Set(), divs = FACTS.flatMap(f => (f.a === f.b ? [[f.p, f.a]] : [[f.p, f.a], [f.p, f.b]]).map(q => { const n = q[1], g = GROUP.findIndex(z => z.includes(n)); return make('/', q[0], n, g + 1); })).filter(q => !seen.has(q.k) && seen.add(q.k));
export const SUMS = [...list('+', ADD), ...list('-', SUB), ...list('x', MUL), ...divs, ...list('/', DIV)], SUM = Object.fromEntries(SUMS.map(q => [q.k, q])); void groupOf;

/* ---------- wrong answers that a real slip would give ---------- */
export function slips(q) {
  const { op, a, b, p, L } = q, A = Math.abs(a), B = Math.abs(b), dec = [a, b, p].some(v => v % 1), u = [a, b, p].some(v => R(v * 10) % 1) ? 0.05 : dec ? 0.1 : 1, S = [];
  if (L === 7) S.push(-p, A + B, -(A + B), A - B, B - A, ...(op === 'x' || op === '/' ? [p + Math.sign(p || 1) * (op === 'x' ? Math.min(A, B) : 1), -(p + Math.sign(p || 1) * (op === 'x' ? Math.min(A, B) : 1))] : [p + 2, p - 2]));
  else if (op === '+' || op === '-') { const big = p >= 1000 ? 100 : p >= 100 && p % 10 === 0 ? 10 : 10; if (dec) S.push(p + 1, p - 1, p + u, p - u, p + 10 * u, p - 10 * u); else if (L === 1) S.push(p + 1, p - 1, p + 2, p - 2); else if (p % 10 === 0 && p > 90) S.push(p + big, p - big, p + 10 * big, p - 10 * big, p + 5, p - 5); else S.push(p + 10, p - 10, p + 1, p - 1, p + 2, p - 2, p + 9, p - 11); }
  else if (op === 'x') { if (L === 4 || L === 6) { const z = p % 1 ? 0.1 : p >= 1000 && p % 100 === 0 ? 100 : p % 10 === 0 ? 10 : 1; S.push(p * 10, p / 10, p + a, p - a, p + b, p - b, p + z, p - z); } else S.push(p + 10, p - 10, p + B, p - B, p + 2, p - 2); }
  else if (L === 4 || L === 6) { const z = p % 1 ? 0.1 : p % 10 === 0 ? 10 : 1; S.push(p * 10, p / 10, p + z, p - z, p + 2 * z, p - 2 * z); } else S.push(p + 1, p - 1, p + 2, p - 2, p + 10, p - 3);
  const tidy = v => R(v), hit = new Set([p]); return S.map(tidy).filter(v => (L === 7 || v > 0) && String(Math.abs(v)).length <= 6 && !hit.has(v) && hit.add(v));
}
/* The right one is the smallest, middle or largest about equally often. keep: the wrong one he did not pick the first time */
export function sumDoors(q, r = Math.random, avoid = [], keep = null) {
  const S = slips(q).filter(v => !avoid.includes(fmt(v)) && fmt(v) !== keep), pick = (L, n) => { const near = L.slice(0, 3), out = []; while (out.length < n && near.length) out.push(near.splice(r() * near.length | 0, 1)[0]); return out; }, lo = S.filter(v => v < q.p), hi = S.filter(v => v > q.p); let two;
  if (keep !== null) two = pick(r() < 0.5 ? lo : hi, 1).concat(pick(S, 1)).slice(0, 1).map(fmt).concat(keep); else { let n = Math.min(r() * 3 | 0, 2); if (lo.length < n) n = lo.length; if (hi.length < 2 - n) n = 2 - hi.length; two = [...pick(lo, n), ...pick(hi, 2 - n)].map(fmt); }
  const L = [fmt(q.p), ...two]; for (let i = L.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[L[i], L[j]] = [L[j], L[i]]; } return { list: L, right: fmt(q.p) };
}
/* what he typed, as a number. −, - and a trailing point are all fine */
export const typed = t => { const v = Number(String(t).replace('−', '-').replace(/\.$/, '')); return Number.isFinite(v) ? R(v) : NaN; };
