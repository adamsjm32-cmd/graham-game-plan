/* The grown-up page: every problem and word in the game, how he is doing on each one, and a summary to copy.
   Everything here is read from this device. Nothing is sent anywhere. */
import { FACTS, GROUP, groupOf, strategy, standing, mastered } from './facts.js';
import { WORDS, CHECK, wordStanding, wordMastered, say as beatsOf } from './words.js';
import { LEVELS, BY_N } from './levels.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'h' + (h >>> 0).toString(36); };   // same check Reps uses, so the same code opens both
const NOTE = 'Home practice. Not official school progress data.', pct = (a, b) => b ? Math.round(a / b * 100) + '%' : 'none yet';
const day = t => new Date(t).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }), dayKey = t => new Date(t).toDateString();
const SAY = { mastered: 'Mastered', known: 'Fast and right', slow: 'Right, not fast yet', work: 'Practicing', new: 'Not asked yet' }, SAYW = { mastered: 'Mastered', known: 'Solid', slow: 'Getting there', work: 'Practicing', new: 'Not met yet' };

/* all the numbers, in one place, so the page and the copied summary always agree */
export function report(log, reps) {
  const All = log.filter(e => e.y === 'q'), Q = All.filter(e => !/^w:/.test(e.k)), W = All.filter(e => /^w:/.test(e.k)), rides = log.filter(e => e.y === 'ride'), st = standing(reps, log), ms = mastered(log), ws = wordStanding(log), wm = wordMastered(log);
  const own = e => !e.as, first = L => L.filter(e => e.r === 1).length, typed = Q.filter(e => e.m === 'type' && own(e)), alone = W.filter(e => e.m === 'match' && own(e)), week = Date.now() - 7 * 864e5, split = L => { const a = L.filter(e => e.t >= week), b = L.filter(e => e.t < week); return { now: a.length, now1: first(a), before: b.length, before1: first(b) }; };
  const about = (L, st) => ({ n: L.length, first: first(L), miss: L.filter(e => e.r !== 1).length, last: L.length ? L[L.length - 1].t : 0, wrong: [...new Set(L.flatMap(e => e.w || []))], st });
  const facts = FACTS.map(f => ({ f, g: groupOf(f), ...about(Q.filter(e => e.k === f.k), ms.includes(f.k) ? 'mastered' : st[f.k] || 'new') })), words = WORDS.map(q => ({ q, ...about(W.filter(e => e.k === q.k), wm.includes(q.k) ? 'mastered' : ws[q.k] || 'new') }));
  const top = L => L.filter(q => q.miss).sort((a, b) => b.miss - a.miss || b.last - a.last).slice(0, 6), sum = L => ({ n: L.length, first: first(L), right: L.filter(e => e.r === 1 || e.r === 2).length, ...split(L) });
  return { rides, facts, words, days: new Set([...All, ...rides].map(e => dayKey(e.t))).size, math: sum(Q), read: sum(W), typed: typed.length, typed1: first(typed), alone: alone.length, alone1: first(alone), top: top(facts), topW: top(words), keys: log.filter(e => e.y === 'key'), checks: log.filter(e => e.y === 'chk'), count: k => facts.filter(q => q.st === k).length, countW: k => words.filter(q => q.st === k).length };
}
const placeOf = e => { const L = LEVELS[BY_N[e.l]]; return !L ? '' : e.x ? `${L.secret.name} (secret)` : L.name; };
export function summary(R) {
  const M = R.math, W = R.read, L = ['Ride: home practice summary, ' + new Date().toLocaleDateString(), NOTE, '', `Rides finished: ${R.rides.length}, on ${R.days} day${R.days === 1 ? '' : 's'}`, '', 'MULTIPLICATION', `Problems answered: ${M.n}`, `Right on the first try: ${M.first} of ${M.n} (${pct(M.first, M.n)})`, `Right by the second try: ${M.right} of ${M.n} (${pct(M.right, M.n)})`, `Typed answers, right on the first try: ${R.typed1} of ${R.typed} (${pct(R.typed1, R.typed)})`];
  if (M.before) L.push(`First-try trend: last 7 days ${pct(M.now1, M.now)}, before that ${pct(M.before1, M.before)}`);
  L.push(`Of 66 facts: ${R.count('mastered')} mastered, ${R.count('known')} fast and right, ${R.count('slow')} right but not fast yet, ${R.count('work')} practicing, ${R.count('new')} not asked yet`);
  if (R.top.length) L.push('Missed most: ' + R.top.map(q => `${q.f.a} x ${q.f.b} (${q.miss} of ${q.n})`).join(', '));
  L.push('', 'READING LONG WORDS', `Questions answered: ${W.n}`, `Right on the first try: ${W.first} of ${W.n} (${pct(W.first, W.n)})`, `Read alone and matched to the right voice, first try: ${R.alone1} of ${R.alone} (${pct(R.alone1, R.alone)})`); if (W.before) L.push(`First-try trend: last 7 days ${pct(W.now1, W.now)}, before that ${pct(W.before1, W.before)}`);
  L.push(`Of ${WORDS.length} words: ${R.countW('mastered')} mastered, ${R.countW('known')} solid, ${R.countW('slow')} getting there, ${R.countW('work')} practicing, ${R.countW('new')} not met yet`); if (R.topW.length) L.push('Missed most: ' + R.topW.map(q => `${q.q.w} (${q.miss} of ${q.n})`).join(', '));
  for (const c of R.checks.slice(-3)) L.push(`Read-aloud check, ${day(c.t)}: ${c.ok.length} of ${c.ok.length + c.no.length} new words${c.no.length ? '. Not yet: ' + c.no.join(', ') : ''}`); return L.join('\n');
}

export function parentView(el, { raw, PRE, reps, log, note, close }) {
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
    const R = report(log(), reps), M = R.math, W = R.read, card = (b, s) => `<div class="pc"><b>${b}</b><span>${s}</span></div>`, trend = q => q.before ? ` First tries in the last 7 days: ${pct(q.now1, q.now)}. Before that: ${pct(q.before1, q.before)}.` : '';
    const line = (a, b, q, c, h) => `<tr><td class="pf">${a}</td><td class="pa">${b}</td><td><i class="pd ${q.st}"></i>${c[q.st]}</td><td>${q.n ? `${q.first} of ${q.n}` : ''}</td><td>${q.wrong.length ? esc(q.wrong.slice(-4).join(', ')) : ''}</td><td class="ph">${h}</td></tr>`;
    const row = q => line(`${q.f.a} × ${q.f.b}`, q.f.p, q, SAY, esc(strategy(q.f).hint)), rowW = q => line(q.q.w, beatsOf(q.q), q, SAYW, `${esc(q.q.look.join(', '))}. Meaning: ${esc(q.q.clue)}`), table = (h, rows) => `<div class="pscroll"><table><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
    el.innerHTML = `<div class="pwrap"><div class="phead"><h2>Parents</h2><button class="pgo" data-x="copy">Copy summary</button><button class="plink" data-x="close">Back to the game</button></div><p class="pnote">${NOTE}</p>
      <div class="pcs">${card(R.rides.length, `rides finished, ${R.days} day${R.days === 1 ? '' : 's'}`)}${card(`${R.keys.length} of ${LEVELS.length}`, 'secret roads open')}</div>
      <h3>Multiplication</h3><div class="pcs">${card(M.n, 'problems answered')}${card(pct(M.first, M.n), 'right on the first try')}${card(pct(R.typed1, R.typed), 'right on the first try when typed')}${card(`${R.count('mastered')} of 66`, 'mastered')}</div>
      <p class="psm">Mastered means typed, right on the first try with no picture or hint, on 3 different days. Picking from three doors never counts toward it.${trend(M)}</p>
      ${R.top.length ? `<h4>Missed most</h4><p class="pbig">${R.top.map(q => `<span>${q.f.a} × ${q.f.b} = ${q.f.p}<small>missed ${q.miss} of ${q.n}</small></span>`).join('')}</p>` : ''}
      <h3>Reading long words</h3><div class="pcs">${card(W.n, 'questions answered')}${card(pct(W.first, W.n), 'right on the first try')}${card(pct(R.alone1, R.alone), 'right when they read it alone and find the voice')}${card(`${R.countW('mastered')} of ${WORDS.length}`, 'mastered')}</div>
      <p class="psm">Mastered means they read the word with no help and picked the voice that said it, first try, on 3 different days.${trend(W)} The game can tell that a word was matched to its sound. It cannot hear anyone read. Only the check below shows that.</p>
      ${R.topW.length ? `<h4>Missed most</h4><p class="pbig">${R.topW.map(q => `<span>${beatsOf(q.q)}<small>missed ${q.miss} of ${q.n}</small></span>`).join('')}</p>` : ''}
      <h4>Read-aloud check</h4><p class="psm">Ten long words that are never in the game. You listen, your rider reads. It takes about two minutes. Do one now, before the word courses have been ridden much, then one every two or three weeks.</p><p><button class="pgo" data-x="check">Start a check</button></p>
      ${R.checks.length ? table(['Day', 'Read right', 'Not yet'], R.checks.slice(-8).reverse().map(c => `<tr><td>${day(c.t)}</td><td class="pa">${c.ok.length} of ${c.ok.length + c.no.length}</td><td class="ph">${esc(c.no.join(', '))}</td></tr>`).join('')) : ''}
      <h3>Secret roads</h3><p class="psm">A secret road opens when every question on that place's ride has been answered right. If some are missed, they come back at the finish line, and fixing them opens it too. Secret roads have no questions, only tricks. Once open, they stay open.</p>${table(['Place', 'Secret road', 'Opened'], LEVELS.map(L => { const k = R.keys.find(e => e.l === L.n); return `<tr><td class="pf">${L.name}</td><td>${L.secret.name}</td><td>${k ? `${day(k.t)}, ${k.first} of ${k.n} on the first try` : 'Not yet'}</td></tr>`; }).join(''))}
      <h3>Every problem and word in the game</h3><p class="psm">Each ride asks 12: six on the road with three choices, and six at charging stops. The game picks them live. Missed ones come back sooner, and ones your rider already knows show up less. No more than three new ones per ride.</p>
      ${LEVELS.map(L => L.course === 'math' ? `<h4>${L.name}: ${R.facts.filter(q => q.g === L.set).length} problems</h4>${table(['Problem', 'Answer', 'So far', 'First try', 'Wrong answers', 'Hint shown'], GROUP[L.set].map(n => R.facts.filter(q => q.g === L.set && strategy(q.f).n === n)).flat().map(row).join(''))}` : `<h4>${L.name}: ${R.words.filter(q => q.q.set === L.set).length} words</h4>${table(['Word', 'Parts', 'So far', 'First try', 'Wrong picks', 'Look-alikes to choose from'], R.words.filter(q => q.q.set === L.set).map(rowW).join(''))}`).join('')}
      ${R.rides.length ? `<h3>Last rides</h3>${table(['Day', 'Place', 'First try', 'Minutes', 'Picture'], R.rides.slice(-14).reverse().map(e => `<tr><td>${day(e.t)}</td><td>${placeOf(e)}</td><td>${e.n ? `${e.f} of ${e.n}` : ''}</td><td>${(e.tm / 60).toFixed(1)}</td><td>${e.fp ? `${e.fp} a second, ${e.lt}% late` : ''}</td></tr>`).join(''))}` : ''}
      <textarea hidden readonly></textarea>${fromReps ? '' : '<p><button class="plink" data-x="code">Change the code</button></p>'}</div>`; el.scrollTop = 0; el.querySelector('[data-x=check]').onclick = check;
    el.querySelector('[data-x=copy]').onclick = async e => { const s = summary(R), b = e.currentTarget; try { await navigator.clipboard.writeText(s); b.textContent = 'Copied'; } catch (x) { const a = el.querySelector('textarea'); a.hidden = false; a.value = s; a.rows = 14; a.focus(); a.select(); b.textContent = 'Copy it from the box below'; a.scrollIntoView({ block: 'center' }); } setTimeout(() => { b.textContent = 'Copy summary'; }, 2500); };
    const c = el.querySelector('[data-x=code]'); if (c) c.onclick = () => { raw.set(own, null); gate(); };
  };
  el.onclick = e => { if (e.target.closest('[data-x=close]')) close(); }; gate();
}
