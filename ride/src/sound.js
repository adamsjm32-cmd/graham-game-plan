/* All sound is made live in the browser: motor, tires, wind, landings. Nothing plays before his first tap. */
export function makeSound() {
  let c = null, master, on = true, n = {};
  const loopNoise = () => { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; s.loop = true; return s; };
  const chan = (src, type, f, q) => { const fl = c.createBiquadFilter(), g = c.createGain(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; src.connect(fl); fl.connect(g); g.connect(master); return { fl, g }; };
  function build() {
    c = new (window.AudioContext || window.webkitAudioContext)(); master = c.createGain(); master.gain.value = on ? 0.8 : 0; const cmp = c.createDynamicsCompressor(); master.connect(cmp); cmp.connect(c.destination);
    n.o1 = c.createOscillator(); n.o1.type = 'sawtooth'; n.o2 = c.createOscillator(); n.o2.type = 'square'; n.o3 = c.createOscillator(); n.o3.type = 'triangle';
    const mix = c.createGain(); mix.gain.value = 0.5; n.o1.connect(mix); n.o2.connect(mix); n.motor = chan(mix, 'lowpass', 500, 2); n.whine = chan(n.o3, 'bandpass', 900, 1);
    const w = loopNoise(); n.tire = chan(w, 'bandpass', 500, 0.7); n.skid = chan(w, 'bandpass', 1100, 1.4); n.wind = chan(w, 'highpass', 900, 0.4);
    n.o1.start(); n.o2.start(); n.o3.start(); w.start();
  }
  const set = (p, v, t = 0.06) => p.setTargetAtTime(v, c.currentTime, t);
  function tone(f, dur, type, vol, when = 0, f2) { if (!c || !on) return; const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05); }
  function burst(dur, vol, f, type = 'lowpass') { if (!c || !on) return; const t = c.currentTime, s = loopNoise(), fl = c.createBiquadFilter(), g = c.createGain(); fl.type = type; fl.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05); }
  return {
    get state() { return c ? c.state : 'none'; },
    unlock() { try { if (!c) build(); if (c.state !== 'running') c.resume(); } catch (e) { /* no sound on this device */ } },
    setOn(v) { on = v; if (c) set(master.gain, v ? 0.8 : 0, 0.02); },
    quiet(v) { if (c) set(master.gain, v || !on ? 0 : 0.8, 0.05); },
    ride(r, playing) {
      if (!c) return; const v = r.v, air = r.air, live = playing ? 1 : 0, f = 48 + v * 7.2 + (r.turbo ? 40 : 0) + (air ? 26 : 0);
      set(n.o1.frequency, f); set(n.o2.frequency, f * 1.503); set(n.o3.frequency, f * 5.02);
      set(n.motor.fl.frequency, 260 + v * 45 + (r.turbo ? 700 : 0)); set(n.motor.g.gain, live * (0.05 + v * 0.0028 + (r.turbo ? 0.05 : 0)));
      set(n.whine.fl.frequency, f * 5); set(n.whine.g.gain, live * v * 0.0011);
      const pv = r.T.paved(r.s) && !r.off; set(n.tire.fl.frequency, pv ? 1500 : 420, 0.04); set(n.tire.g.gain, live * (air ? 0 : v * (pv ? 0.0032 : 0.0085)), air ? 0.015 : 0.03);
      set(n.skid.g.gain, live * (r.drift && !air ? 0.16 : 0), 0.05); set(n.skid.fl.frequency, pv ? 1700 : 800);
      set(n.wind.g.gain, live * (Math.max(0, v - 17) * 0.009 + (air ? 0.035 : 0)), 0.12);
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
    mega() { tone(70, 1.1, 'sine', 0.42, 0, 210); tone(140, 1.1, 'sawtooth', 0.05, 0, 840); burst(1.2, 0.26, 2200, 'highpass'); }, thunder() { burst(2.4, 0.34, 170); burst(0.5, 0.12, 900); tone(52, 1.8, 'sine', 0.3, 0.05, 30); },
    key() { [659, 784, 988, 1319, 1568, 1976].forEach((f, i) => { tone(f, 0.55, 'triangle', 0.17, i * 0.1); tone(f * 2, 0.3, 'sine', 0.05, i * 0.1 + 0.04); }); burst(1.2, 0.08, 7000, 'highpass'); },
    /* turn the game down while a voice is talking */
    duck(v) { if (c && on) set(master.gain, v ? 0.22 : 0.8, v ? 0.04 : 0.15); },
    splash() { burst(1.1, 0.26, 1500); burst(0.8, 0.12, 4200, 'highpass'); }, boom() { tone(120, 0.4, 'sine', 0.16, 0, 45); burst(0.5, 0.1, 2600, 'bandpass'); },
    finish() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.4, 'triangle', 0.18, i * 0.11)); }, click() { tone(520, 0.06, 'triangle', 0.12); }
  };
}
