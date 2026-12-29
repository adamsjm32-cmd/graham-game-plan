/* The grown-up page: every problem in the game, how he is doing on each one, and a summary to copy.
   Everything here is read from this device. Nothing is sent anywhere. */
import { FACTS, GROUP, groupOf, strategy, standing, mastered } from './facts.js';
import { LEVELS } from './levels.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'h' + (h >>> 0).toString(36); };   // same check Reps uses, so the same code opens both
const NOTE = 'Home practice. Not official school progress data.', pct = (a, b) => b ? Math.round(a / b * 100) + '%' : 'none yet';
const day = t => new Date(t).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }), dayKey = t => new Date(t).toDateString();
const SAY = { mastered: 'Mastered', known: 'Fast and right', slow: 'Right, not fast yet', work: 'Practicing', new: 'Not asked yet' };

/* all the numbers, in one place, so the page and the copied summary always agree */
export function report(log, reps) {
  const Q = log.filter(e => e.y === 'q'), rides = log.filter(e => e.y === 'ride'), st = standing(reps, log), ms = mastered(log), has = k => ms instanceof Set ? ms.has(k) : Array.isArray(ms) ? ms.includes(k) : !!(ms && ms[k]);
  const own = e => !e.as, first = L => L.filter(e => e.r === 1).length, typed = Q.filter(e => e.m === 'type' && own(e)), week = Date.now() - 7 * 864e5, now = Q.filter(e => e.t >= week), before = Q.filter(e => e.t < week);
  const facts = FACTS.map(f => { const L = Q.filter(e => e.k === f.k), wrong = [...new Set(L.flatMap(e => e.w || []))]; return { f, g: groupOf(f), n: L.length, first: first(L), miss: L.filter(e => e.r !== 1).length, last: L.length ? L[L.length - 1].t : 0, wrong, st: has(f.k) ? 'mastered' : st[f.k] || 'new' }; });
  return { Q, rides, facts, days: new Set([...Q, ...rides].map(e => dayKey(e.t))).size, n: Q.length, right: Q.filter(e => e.r === 1 || e.r === 2).length, first: first(Q), typed: typed.length, typed1: first(typed), now: now.length, now1: first(now), before: before.length, before1: first(before),
    top: facts.filter(q => q.miss).sort((a, b) => b.miss - a.miss || b.last - a.last).slice(0, 6), count: k => facts.filter(q => q.st === k).length };
}
export function summary(R) {
  const L = ['Ride: home practice summary, ' + new Date().toLocaleDateString(), NOTE, '', `Rides finished: ${R.rides.length}, on ${R.days} day${R.days === 1 ? '' : 's'}`, `Problems answered: ${R.n}`, `Right on the first try: ${R.first} of ${R.n} (${pct(R.first, R.n)})`, `Right by the second try: ${R.right} of ${R.n} (${pct(R.right, R.n)})`, `Typed answers, right on the first try: ${R.typed1} of ${R.typed} (${pct(R.typed1, R.typed)})`];
  if (R.before) L.push(`First-try trend: last 7 days ${pct(R.now1, R.now)}, before that ${pct(R.before1, R.before)}`);
  L.push(`Of 66 facts: ${R.count('mastered')} mastered, ${R.count('known')} fast and right, ${R.count('slow')} right but not fast yet, ${R.count('work')} practicing, ${R.count('new')} not asked yet`);
  if (R.top.length) L.push('Missed most: ' + R.top.map(q => `${q.f.a} x ${q.f.b} (${q.miss} of ${q.n})`).join(', ')); return L.join('\n');
}

export function parentView(el, { raw, PRE, reps, log, close }) {
  const own = PRE + 'pin', pin = () => (reps && reps.settings && reps.settings.pinHash) || raw.get(own), fromReps = !!(reps && reps.settings && reps.settings.pinHash);
  const gate = msg => {
    const has = !!pin(); el.innerHTML = `<div class="pbox"><h2>Parents</h2><p>${has ? (fromReps ? 'Enter your Reps parent PIN.' : 'Enter your code.') : 'Choose a code. Use at least 4 numbers. It stays on this device.'}</p><form><input type="password" inputmode="numeric" autocomplete="off" maxlength="12" aria-label="Parent code"><button class="pgo">${has ? 'Open' : 'Save and open'}</button></form><p class="pmsg" role="alert">${msg || ''}</p><button class="plink" data-x="close">Back to the game</button></div>`;
    const i = el.querySelector('input'); i.focus(); el.querySelector('form').onsubmit = e => { e.preventDefault(); const v = i.value.trim(); if (!has) { if (!/^\d{4,}$/.test(v)) { gate('Use at least 4 numbers.'); return; } raw.set(own, hash(v)); show(); } else if (hash(v) === pin()) show(); else gate('That code did not match.'); };
  };
  const show = () => {
    const R = report(log, reps), card = (b, s) => `<div class="pc"><b>${b}</b><span>${s}</span></div>`;
    const row = q => { const s = strategy(q.f); return `<tr><td class="pf">${q.f.a} × ${q.f.b}</td><td class="pa">${q.f.p}</td><td><i class="pd ${q.st}"></i>${SAY[q.st]}</td><td>${q.n ? `${q.first} of ${q.n}` : ''}</td><td>${q.wrong.length ? esc(q.wrong.slice(-4).join(', ')) : ''}</td><td class="ph">${esc(s.hint)}</td></tr>`; };
    el.innerHTML = `<div class="pwrap"><div class="phead"><h2>Parents</h2><button class="pgo" data-x="copy">Copy summary</button><button class="plink" data-x="close">Back to the game</button></div><p class="pnote">${NOTE}</p>
      <div class="pcs">${card(R.rides.length, `rides finished, ${R.days} day${R.days === 1 ? '' : 's'}`)}${card(R.n, 'problems answered')}${card(pct(R.first, R.n), 'right on the first try')}${card(pct(R.typed1, R.typed), 'right on the first try when he types it')}${card(`${R.count('mastered')} of 66`, 'mastered')}</div>
      <p class="psm">Mastered means he typed it, right on the first try with no picture or hint, on 3 different days. Picking from three doors never counts toward it.${R.before ? ` First tries in the last 7 days: ${pct(R.now1, R.now)}. Before that: ${pct(R.before1, R.before)}.` : ''}</p>
      ${R.top.length ? `<h3>Missed most</h3><p class="pbig">${R.top.map(q => `<span>${q.f.a} × ${q.f.b} = ${q.f.p}<small>missed ${q.miss} of ${q.n}</small></span>`).join('')}</p>` : ''}
      <h3>Every problem in the game</h3><p class="psm">Each ride asks 12: six on the road with three choices, and six he types at charging stops. The game picks them live. Missed ones come back sooner, and ones he already knows show up less.</p>
      ${LEVELS.map((L, i) => `<h4>${L.name}: ${R.facts.filter(q => q.g === i).length} problems</h4><div class="pscroll"><table><thead><tr><th>Problem</th><th>Answer</th><th>Where he is</th><th>First try</th><th>Wrong answers</th><th>Hint he sees</th></tr></thead><tbody>${GROUP[i].map(n => R.facts.filter(q => q.g === i && strategy(q.f).n === n)).flat().map(row).join('')}</tbody></table></div>`).join('')}
      ${R.rides.length ? `<h3>Last rides</h3><div class="pscroll"><table><thead><tr><th>Day</th><th>Place</th><th>First try</th><th>Minutes</th><th>Picture</th></tr></thead><tbody>${R.rides.slice(-12).reverse().map(e => `<tr><td>${day(e.t)}</td><td>${(LEVELS[e.l] || {}).name || ''}</td><td>${e.f} of ${e.n}</td><td>${(e.tm / 60).toFixed(1)}</td><td>${e.fp ? `${e.fp} a second, ${e.lt}% late` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <textarea hidden readonly></textarea>${fromReps ? '' : '<p><button class="plink" data-x="code">Change the code</button></p>'}</div>`; el.scrollTop = 0;
    el.querySelector('[data-x=copy]').onclick = async e => { const s = summary(R), b = e.currentTarget; try { await navigator.clipboard.writeText(s); b.textContent = 'Copied'; } catch (x) { const a = el.querySelector('textarea'); a.hidden = false; a.value = s; a.rows = 14; a.focus(); a.select(); b.textContent = 'Copy it from the box below'; a.scrollIntoView({ block: 'center' }); } setTimeout(() => { b.textContent = 'Copy summary'; }, 2500); };
    const c = el.querySelector('[data-x=code]'); if (c) c.onclick = () => { raw.set(own, null); gate(); };
  };
  el.onclick = e => { if (e.target.closest('[data-x=close]')) close(); }; gate();
}
