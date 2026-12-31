/* The grown-up page: every problem and word in the game, how he is doing on each one, and a summary to copy.
   Everything here is read from this device. Nothing is sent anywhere. */
import { FACT, strategy } from './facts.js';
import { STEPS } from './sums.js';
import { CHECK, STEPSW, say as beatsOf } from './words.js';
import { STEPSS, TIPS } from './spell.js';
import { SKILLS, bank, levels, shown, masteredIn, skillOf, startHis, factsFirst } from './learn.js';
import { LEVELS, BY_N } from './levels.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'h' + (h >>> 0).toString(36); };   // same check Reps uses, so the same code opens both
const NOTE = 'Home practice. Not official school progress data.', pct = (a, b) => b ? Math.round(a / b * 100) + '%' : 'none yet';
const day = t => new Date(t).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }), dayKey = t => new Date(t).toDateString();
const SAY = { mastered: 'Mastered', known: 'Solid', slow: 'Getting there', work: 'Practicing', new: 'Not asked yet' }, STEP = { read: STEPSW, parts: STEPSW, spell: STEPSS, ...STEPS };

/* all the numbers, in one place, so the page and the copied summary always agree. start: where the skills began */
export function report(log, reps, start) {
  const All = log.filter(e => e.y === 'q' && skillOf(e)), rides = log.filter(e => e.y === 'ride'), st = shown(log, reps), lv = start ? levels(log, start) : factsFirst(levels(log, startHis(reps)), st), week = Date.now() - 7 * 864e5, first = L => L.filter(e => e.r === 1).length;
  const skills = SKILLS.map(S => {
    const Q = All.filter(e => skillOf(e) === S.id), by = {}, ms = masteredIn(log, S.id); for (const e of Q) (by[e.k] = by[e.k] || []).push(e); const own = Q.filter(e => /^(type|match|build|spell)$/.test(e.m) && !e.as), now = Q.filter(e => e.t >= week), was = Q.filter(e => e.t < week);
    const items = bank(S.id).map(q => { const L = by[q.k] || []; return { q, n: L.length, first: first(L), miss: L.filter(e => e.r !== 1).length, last: L.length ? L[L.length - 1].t : 0, wrong: [...new Set(L.flatMap(e => e.w || []))], st: ms.has(q.k) ? 'mastered' : st[FACT[q.k] ? q.k : S.id + q.k] || 'new' }; });
    return { ...S, n: Q.length, first: first(Q), right: Q.filter(e => e.r === 1 || e.r === 2).length, own: own.length, own1: first(own), now: now.length, now1: first(now), before: was.length, before1: first(was), items, level: Math.max(1, Math.min(S.top, Math.round(lv[S.id]))), count: k => items.filter(q => q.st === k).length, missed: items.filter(q => q.miss).sort((a, b) => b.miss - a.miss || b.last - a.last).slice(0, 6) };
  });
  return { rides, skills, days: new Set([...All, ...rides].map(e => dayKey(e.t))).size, keys: log.filter(e => e.y === 'key'), checks: log.filter(e => e.y === 'chk') };
}
const nameOf = q => FACT[q.k] ? `${q.a} × ${q.b} = ${q.p}` : q.op ? `${q.t} = ${String(q.p).replace('-', '−')}` : q.w, OWN = { math: 'Typed answers, right on the first try', read: 'Read alone and matched to the right voice, first try', parts: 'Built from its parts, first try', spell: 'Spelled with no help, first try' };
const placeOf = e => { const L = LEVELS[BY_N[e.l]]; return !L ? '' : e.x ? `${L.secret.name} (secret)` : L.name; };
export function summary(R) {
  const L = ['Ride: home practice summary, ' + new Date().toLocaleDateString(), NOTE, '', `Rides finished: ${R.rides.length}, on ${R.days} day${R.days === 1 ? '' : 's'}`], S = R.skills.filter(q => q.n);
  for (const q of S) {
    L.push('', q.name.toUpperCase(), `Working on: ${STEP[q.id][q.level - 1][0]} (step ${q.level} of ${q.top})`, `Right on the first try: ${q.first} of ${q.n} (${pct(q.first, q.n)})`, `Right by the second try: ${q.right} of ${q.n} (${pct(q.right, q.n)})`); if (q.own) L.push(`${OWN[q.kind === 'math' ? 'math' : q.id]}: ${q.own1} of ${q.own} (${pct(q.own1, q.own)})`);
    if (q.before && q.now) L.push(`First-try trend: last 7 days ${pct(q.now1, q.now)}, before that ${pct(q.before1, q.before)}`); L.push(`${q.count('mastered')} mastered, ${q.count('known')} solid, ${q.count('slow')} getting there, ${q.count('work')} practicing`); if (q.missed.length) L.push('Missed most: ' + q.missed.map(z => `${nameOf(z.q)} (${z.miss} of ${z.n}${q.id === 'spell' && z.wrong.length ? ', wrote ' + z.wrong.slice(-2).join(', ') : ''})`).join('; '));
  }
  if (!S.length) L.push('', 'No questions answered yet.'); if (R.checks.length) L.push(''); for (const c of R.checks.slice(-3)) L.push(`Read-aloud check, ${day(c.t)}: ${c.ok.length} of ${c.ok.length + c.no.length} new words${c.no.length ? '. Not yet: ' + c.no.join(', ') : ''}`); return L.join('\n');
}

export function parentView(el, { raw, PRE, reps, log, note, close, start }) {
  const own = PRE + 'pin', pin = () => (reps && reps.settings && reps.settings.pinHash) || raw.get(own), fromReps = !!(reps && reps.settings && reps.settings.pinHash);
  const gate = msg => {
    const has = !!pin(); el.innerHTML = `<div class="pbox"><h2>Parents</h2><p>${has ? (fromReps ? 'Enter your Reps parent PIN.' : 'Enter your code.') : 'Choose a code. Use at least 4 numbers. It stays on this device.'}</p><form><input type="password" inputmode="numeric" autocomplete="off" maxlength="12" aria-label="Parent code"><button class="pgo">${has ? 'Open' : 'Save and open'}</button></form><p class="pmsg" role="alert">${msg || ''}</p><button class="plink" data-x="close">Back to the game</button></div>`;
    const i = el.querySelector('input'); i.focus(); el.querySelector('form').onsubmit = e => { e.preventDefault(); const v = i.value.trim(); if (!has) { if (!/^\d{4,}$/.test(v)) { gate('Use at least 4 numbers.'); return; } raw.set(own, hash(v)); show(); } else if (hash(v) === pin()) show(); else gate('That code did not match.'); };
  };
  /* ten long words he has never practiced here. A grown-up listens to him read them. */
  const check = () => {
    const seen = new Set(log().filter(e => e.y === 'chk').slice(-2).flatMap(e => [...e.ok, ...e.no])), pool = CHECK.filter(w => !seen.has(w)).sort(() => Math.random() - 0.5).slice(0, 10), got = {};
    el.innerHTML = `<div class="pwrap"><div class="phead"><h2>Read-aloud check</h2><button class="plink" data-x="stop">Stop</button></div><p class="psm">Turn the screen so your rider can see one word at a time, or cover the rest. They read it out loud. Mark Right only if they say the whole word with no help. No hints, and say nothing about how it is going until the end. These words are never in the game.</p><div class="pwords">${pool.map((w, i) => `<div data-i="${i}"><b>${w}</b><button data-ok="1">Right</button><button data-ok="0">Not yet</button></div>`).join('')}</div><p><button class="pgo" data-x="save" disabled>Save this check</button></p></div>`; el.scrollTop = 0;
    el.querySelector('.pwords').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.parentNode; got[pool[d.dataset.i]] = b.dataset.ok === '1'; d.className = b.dataset.ok === '1' ? 'yes' : 'no'; el.querySelector('[data-x=save]').disabled = Object.keys(got).length < pool.length; };
    el.querySelector('[data-x=stop]').onclick = show; el.querySelector('[data-x=save]').onclick = () => { note({ y: 'chk', ok: pool.filter(w => got[w]), no: pool.filter(w => !got[w]) }); show(); };
  };
  const show = () => {
    const R = report(log(), reps, start), card = (b, s) => `<div class="pc"><b>${b}</b><span>${s}</span></div>`, table = (h, rows) => `<div class="pscroll"><table><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
    const about = (S, q) => S.id === 'spell' ? `${esc(TIPS[q.tip])} \u201c${esc(q.s)}\u201d` : S.kind === 'word' ? `${esc(q.look.join(', '))}. Meaning: ${esc(q.clue)}` : esc(FACT[q.k] ? strategy(q).hint : q.hint), row = S => z => { const q = z.q; return `<tr><td class="pf">${S.kind === 'math' ? (FACT[q.k] ? `${q.a} × ${q.b}` : q.t) : q.w}</td><td class="pa">${S.kind === 'math' ? String(q.p).replace('-', '−') : S.id === 'spell' ? '' : beatsOf(q)}</td><td><i class="pd ${z.st}"></i>${SAY[z.st]}</td><td>${z.n ? `${z.first} of ${z.n}` : ''}</td><td>${z.wrong.length ? esc(z.wrong.slice(-4).join(', ')) : ''}</td><td class="ph">${about(S, q)}</td></tr>`; };
    const HEAD = { math: ['Problem', 'Answer', 'So far', 'First try', 'Wrong answers', 'Hint shown'], word: ['Word', 'Parts', 'So far', 'First try', 'Wrong picks', 'Look-alikes to choose from'], spell: ['Word', '', 'So far', 'First try', 'What was typed', 'Hint, and the sentence they hear'] }, used = R.skills.filter(S => S.n);
    const part = S => `<h3>${S.name}</h3><div class="pcs">${card(`${S.level} of ${S.top}`, `step now: ${STEP[S.id][S.level - 1][0]}`)}${card(S.n, 'answered')}${card(pct(S.first, S.n), 'right on the first try')}${card(pct(S.own1, S.own), S.kind === 'math' ? 'right on the first try when typed' : S.id === 'read' ? 'right when they read it alone and find the voice' : S.id === 'parts' ? 'built right on the first try' : 'spelled right with no help')}${card(S.count('mastered'), 'mastered')}</div>${S.before && S.now ? `<p class="psm">First tries in the last 7 days: ${pct(S.now1, S.now)}. Before that: ${pct(S.before1, S.before)}.</p>` : ''}${S.missed.length ? `<h4>Missed most</h4><p class="pbig">${S.missed.map(z => `<span>${S.id === 'read' || S.id === 'parts' ? beatsOf(z.q) : nameOf(z.q)}<small>missed ${z.miss} of ${z.n}${S.id === 'spell' && z.wrong.length ? `, typed ${esc(z.wrong.slice(-2).join(', '))}` : ''}</small></span>`).join('')}</p>` : ''}`;
    el.innerHTML = `<div class="pwrap"><div class="phead"><h2>Parents</h2><button class="pgo" data-x="copy">Copy summary</button><button class="plink" data-x="close">Back to the game</button></div><p class="pnote">${NOTE}</p>
      <div class="pcs">${card(R.rides.length, `rides finished, ${R.days} day${R.days === 1 ? '' : 's'}`)}${card(`${R.keys.length} of ${LEVELS.length}`, 'secret roads open')}</div>
      <p class="psm">Before each ride your rider picks what to work on: any mix of adding, subtracting, multiplying, dividing, reading words, breaking words apart and spelling. The game picks how hard. It moves up a little after a right first try and down after a miss, so about 8 of 10 should be right on the first try. Your rider never sees a step number.</p>
      ${used.length ? used.map(part).join('') : '<p class="psm">No questions answered yet. Each skill shows up here after its first ride.</p>'}
      <p class="psm">Mastered means right on the first try with no help, on 3 different days. Picking from three doors never counts toward it. For reading, the game can tell that a word was matched to its sound. It cannot hear anyone read. Only the check below shows that.</p>
      <h3>Read-aloud check</h3><p class="psm">Ten long words that are never in the game. You listen, your rider reads. It takes about two minutes. Do one now, before much word practice, then one every two or three weeks.</p><p><button class="pgo" data-x="check">Start a check</button></p>
      ${R.checks.length ? table(['Day', 'Read right', 'Not yet'], R.checks.slice(-8).reverse().map(c => `<tr><td>${day(c.t)}</td><td class="pa">${c.ok.length} of ${c.ok.length + c.no.length}</td><td class="ph">${esc(c.no.join(', '))}</td></tr>`).join('')) : ''}
      <h3>Secret roads</h3><p class="psm">A secret road opens when every question on that place's ride has been answered right. If some are missed, they come back at the finish line, and fixing them opens it too. Secret roads have no questions, only tricks. Once open, they stay open.</p>${table(['Place', 'Secret road', 'Opened'], LEVELS.map(L => { const k = R.keys.find(e => e.l === L.n); return `<tr><td class="pf">${L.name}</td><td>${L.secret.name}</td><td>${k ? `${day(k.t)}, ${k.first} of ${k.n} on the first try` : 'Not yet'}</td></tr>`; }).join(''))}
      <h3>Every problem and word in the game</h3><p class="psm">Each ride asks 12: six on the road and six at charging stops. Missed ones come back sooner, and ones your rider already knows show up less. Once a skill is under way, no more than three new facts or words come in per ride. The grades say where a step is usually taught. They are a rough guide. Tap a step to see everything in it.</p>
      ${R.skills.map(S => `<h4>${S.name}: ${S.items.length}</h4>${STEP[S.id].map((t, i) => { const L = S.items.filter(z => z.q.L === i + 1); return `<details class="pstep"><summary><b>${i + 1}. ${t[0]}</b><span>${L.length} ${S.kind === 'math' ? 'problems' : 'words'}, usually grade ${t[1]}${L.some(z => z.n) ? `, ${L.filter(z => z.n).length} asked so far` : ''}</span></summary>${table(HEAD[S.id === 'spell' ? 'spell' : S.kind], L.map(row(S)).join(''))}</details>`; }).join('')}`).join('')}
      ${R.rides.length ? `<h3>Last rides</h3>${table(['Day', 'Place', 'First try', 'Minutes', 'Picture'], R.rides.slice(-14).reverse().map(e => `<tr><td>${day(e.t)}</td><td>${placeOf(e)}</td><td>${e.n ? `${e.f} of ${e.n}` : ''}</td><td>${(e.tm / 60).toFixed(1)}</td><td>${e.fp ? `${e.fp} a second, ${e.lt}% late` : ''}</td></tr>`).join(''))}` : ''}
      <textarea hidden readonly></textarea>${fromReps ? '' : '<p><button class="plink" data-x="code">Change the code</button></p>'}</div>`; el.scrollTop = 0; el.querySelector('[data-x=check]').onclick = check;
    el.querySelector('[data-x=copy]').onclick = async e => { const s = summary(R), b = e.currentTarget; try { await navigator.clipboard.writeText(s); b.textContent = 'Copied'; } catch (x) { const a = el.querySelector('textarea'); a.hidden = false; a.value = s; a.rows = 14; a.focus(); a.select(); b.textContent = 'Copy it from the box below'; a.scrollIntoView({ block: 'center' }); } setTimeout(() => { b.textContent = 'Copy summary'; }, 2500); };
    const c = el.querySelector('[data-x=code]'); if (c) c.onclick = () => { raw.set(own, null); gate(); };
  };
  el.onclick = e => { if (e.target.closest('[data-x=close]')) close(); }; gate();
}
