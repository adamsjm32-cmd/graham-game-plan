/* Sound has three separate parts, each with its own volume: the ride (made live in the browser), the music, and the voice.
   The voice is a set of recordings kept beside this page. It never depends on the computer's own talking voice. Nothing plays before his first tap. */
import LOOPS from './loops.js';
export function makeSound() {
  let c = null, master, mus, musF, vox, on = true, n = {}, motorOn = true, eng = 0, vWas = 0, still = false, ducked = false;
  const FX = () => still || !on ? 0 : ducked ? 0.16 : 0.8;
  const loopNoise = () => { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; s.loop = true; return s; };
  const chan = (src, type, f, q) => { const fl = c.createBiquadFilter(), g = c.createGain(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; src.connect(fl); fl.connect(g); g.connect(master); return { fl, g }; };
  function build() {
    c = new (window.AudioContext || window.webkitAudioContext)(); master = c.createGain(); master.gain.value = FX(); const cmp = c.createDynamicsCompressor(); master.connect(cmp); cmp.connect(c.destination);
    musF = c.createBiquadFilter(); musF.type = 'lowpass'; musF.frequency.value = 16000; musF.Q.value = 0.3; mus = c.createGain(); mus.gain.value = 0; musF.connect(mus); mus.connect(c.destination); vox = c.createGain(); vox.gain.value = 1.5; const vc = c.createDynamicsCompressor(); vc.threshold.value = -14; vc.ratio.value = 4; vox.connect(vc); vc.connect(c.destination);
    n.o1 = c.createOscillator(); n.o1.type = 'triangle'; n.o2 = c.createOscillator(); n.o2.type = 'sine'; n.o3 = c.createOscillator(); n.o3.type = 'sine';
    const mix = c.createGain(); mix.gain.value = 0.5; n.o1.connect(mix); n.o2.connect(mix); n.motor = chan(mix, 'lowpass', 500, 0.7); n.whine = chan(n.o3, 'bandpass', 900, 1);
    const w = loopNoise(); n.tire = chan(w, 'bandpass', 500, 0.7); n.skid = chan(w, 'bandpass', 1100, 1.4); n.wind = chan(w, 'highpass', 900, 0.4);
    n.o1.start(); n.o2.start(); n.o3.start(); w.start();
  }
  const set = (p, v, t = 0.06) => p.setTargetAtTime(v, c.currentTime, t);
  function tone(f, dur, type, vol, when = 0, f2) { if (!c || !on) return; const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05); }
  function burst(dur, vol, f, type = 'lowpass') { if (!c || !on) return; const t = c.currentTime, s = loopNoise(), fl = c.createBiquadFilter(), g = c.createGain(); fl.type = type; fl.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05); }
  let hiss = null;
  function puff(dur, vol, f, type, when = 0, f2, q = 0.7) { if (!c || !on) return; const t = c.currentTime + when, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); if (!hiss) { hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } s.buffer = hiss; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.03); }
  const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];
  /* music and voice */
  const packs = {}, clips = new Map(), want = { url: '', scene: 'menu' }; let talk = null, spoken = 0, tune = null, loading = '', musOn = true;
  const LEVEL = { ride: [0.62, 16000], menu: [0.44, 5200], ask: [0.18, 1100], pit: [0.16, 900], off: [0, 900] };
  function mix() { if (!c) return; const [g, f] = LEVEL[want.scene] || LEVEL.menu; set(mus.gain, musOn ? g * (ducked ? 0.35 : 1) : 0, ducked ? 0.05 : 0.35); set(musF.frequency, f, 0.25); }
  return {
    get state() { return c ? c.state : 'none'; },
    unlock() { try { if (!c) { build(); mix(); if (want.url) this.music(want.url); } if (c.state !== 'running') c.resume(); } catch (e) { /* no sound on this device */ } },
    setOn(v) { on = v; if (c) set(master.gain, FX(), 0.02); }, setMotor(v) { motorOn = v; }, quiet(v) { still = v; if (c) set(master.gain, FX(), 0.05); },
    ride(r, playing) {
      if (!c) return; const v = r.v, air = r.air, live = playing ? 1 : 0, push = Math.max(0, Math.min(1, (v - vWas) * 12)); vWas = v;
      /* an electric hum: up when he speeds up, then it settles into the background */
      const want = 0.3 + push * 0.5 + (r.turbo ? 0.35 : 0) + (r.burst ? 0.5 : 0); eng += (want - eng) * (want > eng ? 0.12 : 0.012); const g = motorOn ? live * eng * Math.min(1, v / 5) : 0, f = 62 + v * 4.6 + (r.turbo || r.burst ? 26 : 0) + (air ? 14 : 0);
      set(n.o1.frequency, f, 0.09); set(n.o2.frequency, f * 2.004, 0.09); set(n.o3.frequency, f * 4.01, 0.09);
      set(n.motor.fl.frequency, 240 + v * 26 + (r.turbo ? 260 : 0)); set(n.motor.g.gain, g * 0.052, 0.08); set(n.whine.fl.frequency, f * 4); set(n.whine.g.gain, g * 0.008, 0.1);
      if (r.board) { const w = r.board === 'surf'; set(n.motor.g.gain, 0, 0.05); set(n.whine.g.gain, 0, 0.05); set(n.tire.fl.frequency, w ? 1100 : 2300, 0.05); set(n.tire.g.gain, live * (air ? 0 : v * (0.0042 + Math.abs(r.steer) * 0.004)), 0.05); set(n.skid.g.gain, 0, 0.05); set(n.wind.g.gain, live * (w ? 0.05 + (r.tube > 0 ? 0.08 : 0) : 0.035), 0.15); return; } const pv = r.T.paved(r.s) && !r.off; set(n.tire.fl.frequency, pv ? 1500 : 420, 0.04); set(n.tire.g.gain, live * (air ? 0 : v * (pv ? 0.0017 : 0.0052)), air ? 0.015 : 0.03);
      set(n.skid.g.gain, live * (r.drift && !air ? 0.12 : 0), 0.05); set(n.skid.fl.frequency, pv ? 1700 : 800);
      set(n.wind.g.gain, live * (Math.min(0.12, Math.max(0, v - 18) * 0.007) + (air ? 0.03 : 0)), 0.12);
    },
    hop() { tone(190, 0.16, 'sine', 0.2, 0, 380); }, lip() { tone(150, 0.28, 'sine', 0.26, 0, 520); burst(0.18, 0.18, 1800, 'highpass'); },
    pop() { tone(660, 0.12, 'triangle', 0.16); }, whoosh() { burst(0.32, 0.16, 1200, 'bandpass'); }, around() { tone(880, 0.08, 'triangle', 0.12); },
    thump(k) { tone(110, 0.22, 'sine', 0.35 + 0.15 * k, 0, 46); burst(0.16, 0.3, 700); },
    clean(level) { const s = [523, 659, 784, 1047, 1319, 1568]; for (let i = 0; i < 2 + Math.min(4, level); i++) tone(s[i], 0.32, 'triangle', 0.17, i * 0.065); },
    wobble() { tone(220, 0.35, 'sine', 0.2, 0, 150); burst(0.3, 0.2, 500); }, turbo() { tone(140, 0.55, 'sawtooth', 0.1, 0, 620); burst(0.5, 0.2, 900, 'bandpass'); }, snap() { tone(300, 0.2, 'triangle', 0.2, 0, 640); },
    right(first) { tone(988, 0.09, 'square', 0.1); tone(1319, 0.42, 'square', 0.1, 0.085); tone(1976, 0.3, 'triangle', first ? 0.12 : 0.04, 0.1); burst(0.12, 0.12, 5200, 'highpass'); },
    soft() { tone(330, 0.16, 'sine', 0.18); tone(294, 0.24, 'sine', 0.16, 0.12); }, low() { tone(440, 0.12, 'triangle', 0.14); tone(440, 0.12, 'triangle', 0.14, 0.2); },
    plug() { tone(180, 0.1, 'square', 0.14); tone(260, 0.6, 'sine', 0.14, 0.08, 780); }, full() { [523, 784, 1047, 1568].forEach((f, i) => tone(f, 0.35, 'triangle', 0.16, i * 0.09)); },
    crash() { tone(95, 0.3, 'sine', 0.5, 0, 38); burst(0.22, 0.42, 900); tone(210, 0.14, 'square', 0.07, 0.01, 90); }, clatter(k) { if (k === 'ball') { tone(300, 0.22, 'sine', 0.3, 0, 720); return; } const f = k === 'can' ? [900, 1340, 720] : k === 'barrel' ? [170, 230, 140] : [420, 610, 350]; f.forEach((q, i) => tone(q, 0.09, i % 2 ? 'square' : 'triangle', 0.13, i * 0.07)); burst(0.14, 0.24, 2200, 'bandpass'); }, rustle() { burst(0.28, 0.24, 3200, 'highpass'); },
    ring(n, gold) { const s = [784, 988, 1175, 1568]; tone(s[Math.min(3, n - 1)] * (gold ? 1.5 : 1), 0.5, 'triangle', 0.18); tone(s[Math.min(3, n - 1)] * (gold ? 3 : 2), 0.35, 'sine', 0.09, 0.05); burst(0.14, 0.1, 6000, 'highpass'); },
    pad() { tone(110, 0.8, 'sawtooth', 0.09, 0, 880); tone(220, 0.8, 'triangle', 0.12, 0.04, 1320); burst(0.7, 0.22, 1400, 'bandpass'); }, loop() { tone(98, 1.6, 'sine', 0.3, 0, 392); burst(1.5, 0.14, 800, 'bandpass'); },
    burst(n = 1) { const u = 1 + Math.min(3, n - 1) * 0.12; tone(90 * u, 0.9, 'sine', 0.4, 0, 340 * u); [392, 587, 784].forEach((f, i) => tone(f * u, 0.5, 'triangle', 0.13, 0.03 + i * 0.045)); burst(0.9, 0.3, 1900, 'bandpass'); burst(0.25, 0.2, 6000, 'highpass'); },
    mega() { tone(70, 1.1, 'sine', 0.42, 0, 210); tone(140, 1.1, 'sawtooth', 0.05, 0, 840); burst(1.2, 0.26, 2200, 'highpass'); }, thunder() { burst(2.4, 0.34, 170); burst(0.5, 0.12, 900); tone(52, 1.8, 'sine', 0.3, 0.05, 30); },
    key() { [659, 784, 988, 1319, 1568, 1976].forEach((f, i) => { tone(f, 0.55, 'triangle', 0.17, i * 0.1); tone(f * 2, 0.3, 'sine', 0.05, i * 0.1 + 0.04); }); burst(1.2, 0.08, 7000, 'highpass'); },
    /* turn the game down while a voice is talking */
    duck(v) { ducked = v; if (c) { set(master.gain, FX(), v ? 0.03 : 0.2); mix(); } },

    /* ---- voice ---- */
    /* one file holds many short recordings: how long the list is, the list, then the sound */
    async loadVoice(url) { if (packs[url]) return packs[url]; return packs[url] = (async () => { for (let i = 0; i < 4; i++) { try { const r = await fetch(url); if (!r.ok) throw 0; const b = await r.arrayBuffer(), L = new DataView(b).getUint32(0, true), ix = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, L))); for (const k in ix) clips.set(k, { b, at: 4 + L + ix[k][0], n: ix[k][1], a: null }); return true; } catch (e) { await new Promise(ok => setTimeout(ok, 700 * (i + 1))); } } delete packs[url]; return false; })(); },
    hasVoice: k => clips.has(k), get talking() { return !!talk; },
    /* say one or more recordings in a row. Everything else gets quiet until it is done. */
    async speak(keys) {
      this.unlock(); if (!c) return false; const L = keys.map(k => clips.get(k)).filter(Boolean), me = {}; this.hushVoice(); if (!L.length) return false; talk = me; this.duck(true);
      try { for (const q of L) if (!q.a) q.a = await new Promise((ok, no) => { const p = c.decodeAudioData(q.b.slice(q.at, q.at + q.n), ok, no); if (p && p.then) p.then(ok, no); }); if (c.state !== 'running') await Promise.race([c.resume(), new Promise(ok => setTimeout(ok, 1200))]); } catch (e) { if (talk === me) { talk = null; this.duck(false); } return false; }
      if (talk !== me) return false; let t = c.currentTime + 0.05; me.src = L.map(q => { const o = c.createBufferSource(); o.buffer = q.a; o.connect(vox); o.start(t); t += q.a.duration + 0.18; return o; }); spoken++; me.src[me.src.length - 1].onended = () => { if (talk === me) { talk = null; this.duck(false); } }; return true;
    },
    hushVoice() { if (!talk) return; const q = talk; talk = null; for (const o of q.src || []) try { o.stop(); } catch (e) { /* already done */ } this.duck(false); },
    get spoken() { return spoken; },

    /* ---- music ---- */
    setMusic(v) { musOn = v; if (v && want.url) this.music(want.url); mix(); },
    /* where he is: ride, ask (a question is open), pit, menu or off. Questions get a soft, low version so he can think. */
    scene(v) { if (v === want.scene) return; want.scene = v; mix(); },
    async music(url) {
      want.url = url; if (!musOn || !c || !url || (tune && tune.url === url) || loading === url) return; loading = url;
      try { const r = await fetch(url + '.mp3'); if (!r.ok) throw 0; const a = await r.arrayBuffer(), b = await new Promise((ok, no) => { const p = c.decodeAudioData(a, ok, no); if (p && p.then) p.then(ok, no); }); if (want.url !== url || !musOn) return;
        const old = tune, g = c.createGain(), o = c.createBufferSource(); g.gain.value = 0; o.buffer = b; o.loop = true; o.loopStart = 0.1; o.loopEnd = Math.min(b.duration, 0.1 + (LOOPS[url.split('/').pop()] || b.duration - 0.3)); o.connect(g); g.connect(musF); o.start(0, 0.1); set(g.gain, 1, 0.5); tune = { url, o, g }; if (old) { set(old.g.gain, 0, 0.25); setTimeout(() => { try { old.o.stop(); old.g.disconnect(); } catch (e) { /* gone */ } }, 1500); } mix();
      } catch (e) { /* no music this time. Everything else still works. */ } finally { if (loading === url) loading = ''; }
    },
    get now() { return { music: tune && tune.url, level: mus ? mus.gain.value : 0, scene: want.scene, state: c && c.state, talking: !!talk, fx: master ? master.gain.value : 0 }; },
    splash() { burst(1.1, 0.26, 1500); burst(0.8, 0.12, 4200, 'highpass'); }, boom() { tone(120, 0.4, 'sine', 0.16, 0, 45); burst(0.5, 0.1, 2600, 'bandpass'); },
    /* the show: launches, deep booms with a tail, crackle, and a rising tune as each line is written */
    firework(kind, k = 1, d = 0) {
      if (kind === 'boom' || kind === 'crackle') { tone(105 / Math.max(0.6, k), 0.75, 'sine', 0.24 * Math.min(1.5, k), d, 30); puff(0.95, 0.26 * Math.min(1.4, k), 1500, 'lowpass', d, 160); puff(0.09, 0.16 * k, 2600, 'highpass', d); if (kind === 'crackle') for (let i = 0; i < 16; i++) puff(0.022, 0.05 + Math.random() * 0.07, 3800, 'highpass', d + 0.35 + Math.random() * 1.1); }
      else if (kind === 'rise') { puff(0.5, 0.035, 900, 'bandpass', d, 3200, 4); tone(520, 0.5, 'sine', 0.016, d, 1500); } else if (kind === 'zip') { puff(0.62, 0.16, 500, 'bandpass', d, 3600, 1.6); tone(260, 0.6, 'triangle', 0.05, d, 1050); }
      else if (kind === 'word') [0, 2, 4].forEach((j, i) => tone(SCALE[(k + j) % 8] * (k + j > 7 ? 2 : 1), 0.7, 'triangle', 0.11, d + i * 0.055)); else if (kind === 'right') { tone(SCALE[(k + 3) % 8] * 2, 0.5, 'triangle', 0.1, d); tone(SCALE[(k + 5) % 8] * 2, 0.8, 'triangle', 0.1, d + 0.09); }
      else { tone(62, 1.5, 'sine', 0.42, d, 26); puff(1.7, 0.36, 1100, 'lowpass', d, 90); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 1.5, 'triangle', 0.075, d + i * 0.03)); for (let i = 0; i < 24; i++) puff(0.022, 0.09, 3600, 'highpass', d + 0.3 + Math.random() * 1.5); }
    },
    finish() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.4, 'triangle', 0.18, i * 0.11)); }, click() { tone(520, 0.06, 'triangle', 0.12); }, key1(n) { tone(SCALE[Math.min(7, n - 1)] , 0.09, 'triangle', 0.13); }
  };
}
