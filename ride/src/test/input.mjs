import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const U = new URL('../../index.html', import.meta.url).href; let bad = 0; const ok = (c, m, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + m, x); if (!c) bad++; };
const put = (p, at) => p.evaluate(at => { const t = __t; if (t.mode !== 'play') t.start(); const r = t.ride; r.reset(); r.s = at; r.v = 17; r.y = t.T.ground(at); window.log = []; const o = r.ev.bind(r); if (!r.hook) { r.hook = 1; const e0 = Object.getPrototypeOf(r).ev; r.ev = function (a, d) { window.log.push([a, d && (d.id || (d.names || []).join('+'))].filter(Boolean).join(':')); e0.call(this, a, d); }; } }, at);
const step = (p, s) => p.evaluate(s => { __t.step(s); return { log: (window.log || []).slice(), air: __t.ride.air, wh: __t.ride.wh, drift: __t.ride.drift, x: __t.ride.x, v: __t.ride.v, turbo: __t.ride.turbo, bank: __t.ride.style, wa: __t.ride.wa }; }, s);
const track = p => { p.errs = []; p.reqs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) p.reqs.push(r.url()); }); };

/* ---- keyboard ---- */
{ const p = await b.newPage({ viewport: { width: 1100, height: 620 } }); track(p); await p.goto(U + '?test=1'); const K = p.keyboard; let r;
  await K.down('w'); ok(await p.evaluate(() => __t.mode) === 'play', 'W starts the ride with one press'); r = await step(p, 2); ok(r.v > 13, 'and W is already pedaling', r.v.toFixed(1));
  await put(p, 150); await K.press('Space'); r = await step(p, 0.4); ok(r.air && !r.log.some(l => /trick/.test(l)), 'jump while holding W: no accidental front flip');
  await K.down('s'); r = await step(p, 1.2); await K.up('s'); ok(r.log.includes('trick:back'), 'new press of S in the air: backflip', r.log.join(' '));
  for (const [k, id] of [['w', 'front'], ['ArrowUp', 'front'], ['ArrowDown', 'back'], ['a', 'spinL'], ['d', 'spinR'], ['ArrowLeft', 'spinL'], ['ArrowRight', 'spinR'], ['j', 'hands'], ['z', 'hands'], ['k', 'whip'], ['x', 'whip']]) { await K.up('w'); await put(p, 1190); await step(p, 1.9); await put(p, 1190); let q; do { q = await step(p, 0.05); } while (!q.air); await step(p, 0.1); await K.down(k); await step(p, 0.05); await K.up(k); r = await step(p, 2.4); ok(r.log.includes('trick:' + id) && r.log.some(l => /^land:.+/.test(l)), `big ramp, ${k}: ${id} and a clean landing`, r.log.filter(l => /land/.test(l)).join(' ')); }
  await put(p, 660); await K.down('j'); r = await step(p, 2); ok(r.wh, 'hold J: wheelie'); const a0 = r.wa; await K.down('s'); r = await step(p, 0.35); ok(r.wa < a0, 'S lowers the front wheel'); await K.up('s'); await K.up('j'); r = await step(p, 0.3); ok(!r.wh && r.bank > 0, 'let go of J: wheelie ends and points stay');
  await put(p, 372); await K.down('d'); await K.down('k'); r = await step(p, 0.8); ok(r.drift === 1, 'D + K: drift'); await K.up('k'); await K.up('d'); r = await step(p, 0.3); ok(r.log.includes('snap'), 'let go: snap out');
  await put(p, 700); await K.down('l'); r = await step(p, 2); ok(r.turbo && r.v > 24, 'hold L: Turbo', r.v.toFixed(1)); await K.up('l');
  await put(p, 700); r = await step(p, 5); const free = r.v; ok(free > 7 && free < 12, 'hands off: rolls at an easy pace', free.toFixed(1));
  ok(await p.evaluate(() => scrollY === 0 && document.documentElement.scrollHeight <= innerHeight + 1), 'page never scrolls');
  await p.evaluate(() => { __t.ride.s = 1354; __t.step(1); }); await p.waitForTimeout(1500); ok(await p.evaluate(() => __t.mode) === 'end', 'finish card shows'); await p.waitForTimeout(800); await K.press('Space'); ok(await p.evaluate(() => __t.mode) === 'play', 'Space rides again');
  ok(!p.errs.length, 'no errors', p.errs.join()); ok(!p.reqs.length, 'nothing is loaded from any other site', p.reqs.join()); await p.close(); }

/* ---- thumbs ---- */
for (const [w, h, n] of [[844, 390, 'phone sideways'], [390, 844, 'phone upright']]) {
  const cx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await cx.newPage(); track(p); await p.goto(U + '?test=1'); const c = await cx.newCDPSession(p); console.log('--', n);
  const T = new Map(); const send = type => c.send('Input.dispatchTouchEvent', { type, touchPoints: [...T].map(([id, q]) => ({ id, x: q[0], y: q[1] })) });
  const dn = async (id, x, y) => { T.set(id, [x, y]); await send('touchStart'); }, mv = async (id, x, y) => { const [a, d] = T.get(id); for (let i = 1; i <= 4; i++) { T.set(id, [a + (x - a) * i / 4, d + (y - d) * i / 4]); await send('touchMove'); } }, upp = async id => { T.delete(id); await send('touchEnd'); };
  await p.evaluate(() => __t.drawN(3)); await p.screenshot({ path: `/tmp/ride-${w}-title.jpg`, type: 'jpeg', quality: 80 });
  await p.touchscreen.tap(w * 0.5, h * 0.6); ok(await p.evaluate(() => __t.mode) === 'play', 'one tap starts'); 
  const at = async s => p.evaluate(s => { const r = document.querySelector('.tb.' + s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, s); const J = await at('jump'), R = await at('trick'), B = await at('turbo'), K = await at('brake'), L = [w * 0.16, h * 0.8]; let r;
  await put(p, 20); r = await step(p, 2); ok(r.v > 15, 'pedals by itself');
  await dn(1, ...L); await mv(1, L[0] + 60, L[1]); r = await step(p, 0.4); ok(r.x > 0.5, 'slide right steers right', r.x.toFixed(1)); await mv(1, L[0] - 60, L[1]); await step(p, 0.4); const x1 = r.x; r = await step(p, 0.8); ok(r.x < x1, 'slide left steers left', r.x.toFixed(1)); await upp(1);
  await put(p, 660); await dn(1, ...R); await p.waitForTimeout(140); r = await step(p, 1.5); ok(r.wh && !r.drift, 'hold Trick on a straight: wheelie'); await p.evaluate(() => __t.drawN(8)); await p.screenshot({ path: `/tmp/ride-${w}-wheelie.jpg`, type: 'jpeg', quality: 80 }); await upp(1); await step(p, 0.1);
  await put(p, 372); await dn(1, ...L); await mv(1, L[0] + 70, L[1]); await step(p, 0.05); await dn(2, ...R); await p.waitForTimeout(140); r = await step(p, 0.8); ok(r.drift === 1 && !r.wh, 'hold Trick while steering: drift'); await upp(2); await upp(1); await step(p, 0.2);
  for (const [nm, dx, dy, id] of [['up', 0, -70, 'front'], ['down', 0, 70, 'back'], ['left', -70, 0, 'spinL'], ['right', 60, 0, 'spinR']]) { await put(p, 1190); let q; do { q = await step(p, 0.05); } while (!q.air); const o = [w * 0.68, h * 0.45]; await dn(1, ...o); await mv(1, o[0] + dx, o[1] + dy); await upp(1); r = await step(p, 2.6); ok(r.log.includes('trick:' + id) && r.log.some(l => /^land:.+/.test(l)), `swipe ${nm}: ${id}`, r.log.filter(l => /land/.test(l)).join()); }
  { await put(p, 1190); let q; do { q = await step(p, 0.05); } while (!q.air); await dn(1, ...R); await upp(1); r = await step(p, 2.6); ok(r.log.includes('trick:hands') && !r.log.includes('trick:whip'), 'tap Trick in the air: no-hander'); }
  { await put(p, 1190); let q; do { q = await step(p, 0.05); } while (!q.air); await dn(1, ...R); await p.waitForTimeout(230); r = await step(p, 0.2); await upp(1); r = await step(p, 2.4); ok(r.log.includes('trick:whip') && !r.log.includes('trick:hands'), 'hold Trick in the air: tail whip', r.log.join(' ')); }
  { await put(p, 1202); await dn(1, ...J); let q; do { q = await step(p, 0.05); } while (!q.air); await mv(1, J[0], J[1] - 70); r = await step(p, 0.1); ok(r.log.includes('trick:front'), 'hold Jump off the ramp, then swipe with the same thumb'); await p.evaluate(() => __t.drawN(14)); await p.screenshot({ path: `/tmp/ride-${w}-air.jpg`, type: 'jpeg', quality: 80 }); await upp(1); }
  await put(p, 700); await dn(1, ...B); r = await step(p, 2); ok(r.turbo && r.v > 24, 'hold Turbo'); await upp(1); await dn(1, ...K); r = await step(p, 1.5); ok(r.v < 9, "hold Brake", r.v.toFixed(1)); await upp(1);
  await put(p, 215); await p.evaluate(() => __t.drawN(8)); await p.screenshot({ path: `/tmp/ride-${w}-ramp.jpg`, type: 'jpeg', quality: 80 });
  await p.touchscreen.tap(w - 41, 41); ok(await p.evaluate(() => __t.mode) === 'pause', 'pause button works by thumb'); await p.screenshot({ path: `/tmp/ride-${w}-moves.jpg`, type: 'jpeg', quality: 80 });
  await p.tap('[data-a=resume]'); ok(await p.evaluate(() => __t.mode) === 'play', 'Keep riding');
  ok(!p.errs.length, 'no errors', p.errs.join()); await cx.close(); }

/* ---- the real game loop, not stepped ---- */
{ const p = await b.newPage({ viewport: { width: 480, height: 270 } }); track(p); await p.goto(U); await p.waitForTimeout(800); await p.keyboard.down('w'); await p.waitForTimeout(6000); const s = await p.evaluate(() => [document.querySelector('#mph span').textContent, document.querySelector('#prog i').style.transform]); ok(+s[0] > 15, 'real loop runs', s.join(' ')); await p.evaluate(() => dispatchEvent(new Event('blur'))); ok(await p.isVisible('.sheet'), 'leaving the window pauses'); ok(!p.errs.length, 'no errors', p.errs.join()); }
console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); await b.close();
