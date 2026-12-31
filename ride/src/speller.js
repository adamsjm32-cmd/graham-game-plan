/* Typing a word he hears. Used on the road and at charging stops. No timer anywhere.
   First try: he types it. After a miss the letters that fit stay, and he fixes the open ones.
   After a second miss he sees the whole word, it hides again, and he types it from memory. */
import { fit, clean, TIPS } from './spell.js';
const KEYS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
export class Speller {
  constructor(q, deaf) { this.q = q; this.deaf = deaf; this.txt = ''; this.keep = null; this.miss = 0; this.peek = deaf; this.asked = false; this.wrong = []; this.good = false; this.t0 = performance.now(); this.ms = 0; this.help = deaf ? 'Look at it. Type any letter to hide it.' : ''; }
  get open() { return this.keep ? this.keep.filter(k => !k).length : 99; }
  get helped() { return this.deaf || this.asked; }
  /* his answer so far, with the kept letters in place */
  get said() { if (!this.keep) return this.txt; let i = 0; return [...this.q.w].map((c, j) => this.keep[j] ? c : this.txt[i++] || '').join(''); }
  add(ch) { if (this.good) return false; ch = clean(ch); if (!ch) return false; if (this.peek && !this.stay) { this.peek = false; if (this.deaf) this.help = ''; } if (this.txt.length >= Math.min(this.open, 16)) return false; this.txt += ch; return true; }
  back() { if (this.good) return; this.txt = this.txt.slice(0, -1); }
  /* '' nothing to check yet, 'right', 'fix' (first miss) or 'show' (second miss) */
  check() {
    const said = this.said; if (this.good || !this.txt || (this.keep && this.txt.length < this.open)) return ''; if (said === this.q.w) { this.good = true; this.peek = false; this.ms = this.ms || Math.round(performance.now() - this.t0); return 'right'; }
    this.ms = this.ms || Math.round(performance.now() - this.t0); if (this.wrong.length < 4) this.wrong.push(said); this.miss++; this.txt = ''; if (this.miss === 1 && !this.asked) { this.keep = fit(this.q.w, said); if (this.keep.every(k => k)) this.keep = null; else if (this.keep.filter(k => k).length < 2) this.keep = this.keep.map(() => false); this.tip = /^(kn|wr|sc)$/.test(this.q.tip) && this.keep && this.keep[0] && this.keep[1] ? 'each' : this.q.tip; this.help = TIPS[this.tip]; return 'fix'; }
    this.show(); return 'show';
  }
  show() { if (this.shown) this.stay = true; this.shown = true; this.peek = true; this.txt = ''; this.keep = null; this.help = this.stay ? 'Type it with me.' : 'Look at every letter. It hides when you type.'; }
  ask() { this.asked = !this.miss; this.ms = this.ms || Math.round(performance.now() - this.t0); this.show(); }
  /* 1 right on his own, 2 fixed it, 3 asked to see it, 0 shown after two misses */
  get score() { return this.shown ? (this.asked ? 3 : 0) : this.miss ? 2 : 1; }
  letters() {
    const w = this.q.w, b = this.q.parts; if (this.good) return `<div class="sp good">${[...w].map(c => `<b>${c}</b>`).join('')}</div>`;
    const top = this.peek ? `<div class="sp see">${b.map(p => `<span>${[...p].map(c => `<b>${c}</b>`).join('')}</span>`).join('')}</div>` : ''; if (this.peek && !this.stay) return top;
    if (this.keep) { let i = 0; return `<div class="sp">${[...w].map((c, j) => this.keep[j] ? `<b class="kp">${c}</b>` : `<b class="${i === this.txt.length ? 'now' : ''}">${this.txt[i++] || ''}</b>`).join('')}</div>`; }
    return top + `<div class="sp free">${[...this.txt].map(c => `<b>${c}</b>`).join('')}<i></i></div>`;
  }
  static pad() { return `<div class="abc">${KEYS.map((r, i) => `<div>${i === 2 ? '<button data-c="go" class="go">Go</button>' : ''}${[...r].map(c => `<button data-c="${c}">${c}</button>`).join('')}${i === 2 ? '<button data-c="del" aria-label="Erase">⌫</button>' : ''}</div>`).join('')}</div>`; }
}
