/* Reading long words. No drawing in here.
   He hears a word and finds it in print, sees where a word splits, counts its beats, and builds it from its parts.
   Every choice is a real word, a word part or a number. A misspelled word is never shown. */

/* word | parts | words that look like it | what it means | how it splits
   v: two letters in the middle go to different sides. o: the first part ends in a long vowel. c: the first part ends in a consonant. l: ends in -le. */
const TWO = `
helmet|hel-met|hermit,hamlet,velvet|It keeps your head safe.|v
contest|con-test|costume,content,consent|People try to win it.|v
insect|in-sect|inspect,insist,intact|A bug with six legs.|v
plastic|plas-tic|plaster,elastic,drastic|Many toys are made of it.|v
tunnel|tun-nel|funnel,kennel,tumbler|A path that goes under ground or water.|v
summit|sum-mit|submit,summer,summon|The top of a mountain.|v
signal|sig-nal|signed,sandal,single|A light or sound that sends a message.|v
magnet|mag-net|magic,magma,garnet|It pulls on metal.|v
cactus|cac-tus|canvas,campus,census|A desert plant with spikes.|v
fossil|fos-sil|foggy,facial,fiscal|Very old bones turned to stone.|v
blizzard|bliz-zard|blister,buzzard,lizard|A big snowstorm.|v
goblet|gob-let|goblin,gobble,gadget|A fancy cup.|v
frozen|fro-zen|chosen,broken,frosted|Turned to ice.|o
pilot|pi-lot|pivot,polite,plotted|Someone who flies a plane.|o
robot|ro-bot|robin,robust,rocket|A machine that can move and work.|o
rival|ri-val|rifle,river,revive|Someone you compete against.|o
human|hu-man|humor,humid,hyena|A person.|o
polar|po-lar|popular,pillar,poplar|Near the North or South Pole.|o
bonus|bo-nus|bogus,bones,bounce|Something extra you get.|o
pirate|pi-rate|private,parrot,primate|A robber on the sea.|o
rotate|ro-tate|route,rowdy,irritate|To turn around and around.|o
cabin|cab-in|carbon,cabinet,cobweb|A small house in the woods.|c
planet|plan-et|plant,plenty,plank|A world that goes around a star.|c
rapid|rap-id|rabbit,radish,radio|Very fast.|c
limit|lim-it|linen,lemon,limbo|The most you are allowed.|c
shiver|shiv-er|shaver,silver,shelter|To shake from the cold.|c
finish|fin-ish|furnish,fishing,famish|To get to the end.|c
visit|vis-it|vivid,vista,vanish|To go and see someone.|c
comet|com-et|comic,comment,cement|A ball of ice with a long tail in space.|c
habit|hab-it|habitat,hobbit,orbit|Something you do again and again.|c
solid|sol-id|salad,solar,splendid|Not liquid and not hollow.|c
marble|mar-ble|marvel,mumble,market|A smooth, shiny stone.|l
title|ti-tle|tiles,turtle,tilted|The name of a book or movie.|l
cable|ca-ble|cradle,cobble,capable|A thick, strong wire.|l
struggle|strug-gle|stumble,snuggle,straggle|To try hard at something tough.|l
sparkle|spar-kle|sprinkle,speckle,spaniel|To shine with little flashes.|l
stable|sta-ble|staple,stumble,tabletop|A barn for horses.|l`;

const LONG = `
invention|in-ven-tion|intention,invitation,infection|A new thing someone made up.
ignition|ig-ni-tion|addition,ignorant,recognition|The moment an engine starts to fire.
rotation|ro-ta-tion|relation,donation,rational|One full turn.
direction|di-rec-tion|detection,distraction,election|The way you are going.
vibration|vi-bra-tion|variation,vegetation,vacation|Fast shaking.
solution|so-lu-tion|pollution,salutation,revolution|The answer to a problem.
collection|col-lec-tion|correction,connection,election|A group of things someone saves.
exploration|ex-plo-ra-tion|explanation,expiration,exportation|Going to find new places.
expedition|ex-pe-di-tion|exhibition,expectation,expression|A long trip to explore.
adventure|ad-ven-ture|advantage,advertise,denture|An exciting trip.
departure|de-par-ture|department,apartment,depressed|The time when you leave.
signature|sig-na-ture|signaling,miniature,significant|Your name, the way you write it.
creature|crea-ture|creator,feature,preacher|An animal or living thing.
structure|struc-ture|scripture,stretcher,struggled|Something that has been built.
capture|cap-ture|captain,culture,rapture|To catch and hold.
satellite|sat-el-lite|stalactite,saturate,satisfied|Something that circles a planet.
astronaut|as-tro-naut|astonish,astronomy,arrogant|A person who travels in space.
gravity|grav-i-ty|granite,gradually,cavity|It pulls you down to the ground.
telescope|tel-e-scope|telephone,television,telegraph|It makes far away stars look close.
atmosphere|at-mos-phere|hemisphere,atomic,admission|The air around a planet.
galaxy|gal-ax-y|gallery,gallantly,galloping|A giant group of stars.
volcano|vol-ca-no|volume,volunteer,volleyball|A mountain that can blow its top.
fantastic|fan-tas-tic|fanatic,fantasy,frantic|Really great.
electric|e-lec-tric|elastic,election,eccentric|Powered by a battery or a plug.
universe|u-ni-verse|university,uniform,unicorn|Everything there is, all of space.
asteroid|as-ter-oid|asterisk,astonish,android|A big rock that circles the Sun.
antenna|an-ten-na|attend,antelope,intended|It picks up radio signals.
generator|gen-er-a-tor|generation,radiator,gladiator|A machine that makes electricity.
oxygen|ox-y-gen|origin,orphan,octagon|The gas you need to breathe.
hurricane|hur-ri-cane|hurrying,harmonica,horizontal|A huge storm from the sea.`;

/* Never in the game: a parent uses these to check whether the skill holds on words he has not practiced. */
export const CHECK = ['napkin', 'blanket', 'spider', 'paddle', 'compute', 'complete', 'thirteen', 'explain', 'contribute', 'investigate', 'photograph', 'marshmallow', 'understand', 'holiday', 'sandwich', 'cucumber', 'furniture', 'mixture', 'champion', 'chapter', 'reptile', 'tornado', 'macaroni', 'calculator', 'operation', 'sculpture', 'merchant', 'tremendous', 'remarkable', 'particular', 'hesitate', 'moisture', 'cardinal', 'evaporate', 'locomotive', 'propeller'];

const parse = (txt, set) => txt.trim().split('\n').map(L => { const [w, syl, look, clue, rule] = L.split('|'); return { k: 'w:' + w, w, parts: syl.split('-'), look: look.split(','), clue, rule: rule || '', set, end: /^(creature|capture)$/.test(w) ? '' : (/(tion|ture)$/.exec(w) || [''])[0] }; });
export const WORDS = [...parse(TWO, 0), ...parse(LONG, 1)], WORD = Object.fromEntries(WORDS.map(q => [q.k, q]));
export const isWord = k => /^w:/.test(k);
const VOWEL = /[aeiouy]/;

/* what to do when he misses: first a place to look, then how it works */
const BOTH = 'Say it with a long first vowel, then a short one. Which is the word?', RULE = { v: 'Find the two consonants in the middle. Split between them.', o: BOTH, c: BOTH, l: 'It ends in -le. Count back three letters.' };
export const say = q => q.parts.join('-');
export function hintFor(kind, q) { return kind === 'split' ? RULE[q.rule] : kind === 'beats' ? 'Every beat has one vowel sound. Clap it.' : kind === 'end' ? 'Listen to the very end.' : kind === 'build' ? 'Clap it. What do you hear first?' : kind === 'match' ? say(q) : 'Check the start, the middle and the end.'; }

const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
export const splitText = p => p.join('-');
/* every way to cut a two-part word that is wrong. Pieces with no vowel come first: they break the "every part needs a vowel" rule. */
export function badSplits(q) { const right = q.parts[0].length, out = []; for (let i = 1; i < q.w.length; i++) if (i !== right) out.push([q.w.slice(0, i), q.w.slice(i)]); return out; }

/* the choices for a question on the road. keep: the wrong one he did not pick the first time */
export function doors(kind, q, r = Math.random, avoid = [], keep = null) {
  if (kind === 'beats') { const n = q.parts.length, all = [n - 1, n, n + 1].filter(v => v > 0), first = n > 2 && r() < 0.5 ? n - 2 : n > 1 && r() < 0.5 ? n - 1 : Math.max(1, n - 1), L = r() < 0.34 ? [n, n + 1, n + 2] : first === n - 2 ? [n - 2, n - 1, n] : all; return { list: (L.length === 3 ? L : [1, 2, 3]).map(String), right: String(n) }; }
  let right, wrong;
  if (kind === 'split') { right = splitText(q.parts); const at = q.parts[0].length, near = badSplits(q).sort((a, b) => Math.abs(a[0].length - at) - Math.abs(b[0].length - at)); wrong = near.slice(0, 4).map(splitText); }
  else if (kind === 'end') { right = q.end; wrong = ['tion', 'ture', 'ment', 'ness'].filter(e => e !== q.end); }
  else { right = q.w; wrong = q.look.filter(w => !/[ -]/.test(w)); }
  const pool = shuffle(wrong.filter(w => !avoid.includes(w) && w !== keep), r), two = keep !== null ? [keep, pool[0]] : pool.slice(0, 2);
  while (two.length < 2 || two[1] === undefined) two[1] = wrong.find(w => w !== two[0]);
  return { list: shuffle([right, ...two], r), right };
}
/* tiles for building a word: its parts plus two that do not belong */
const TWINS = [['el', 'al', 'le', 'ol'], ['er', 'or', 'ar', 'ur'], ['en', 'an', 'in', 'on', 'un']], twin = (a, b) => TWINS.some(g => g.some(z => a.endsWith(z)) && g.some(z => b.endsWith(z)) && a.slice(0, -2) === b.slice(0, -2));      // parts that sound alike never appear together
export function tiles(q, r = Math.random) { const others = shuffle(WORDS.filter(w => w.set === q.set && w !== q).flatMap(w => w.parts).filter(p => p.length > 1 && !q.parts.includes(p) && !q.parts.some(z => twin(z, p))), r); return shuffle([...q.parts, ...new Set(others)].slice(0, q.parts.length + 2), r); }

/* what he has shown so far on each word */
export function wordStanding(log) {
  const by = {}, st = {}; for (const e of log) if (e.y === 'q' && WORD[e.k]) (by[e.k] = by[e.k] || []).push(e);
  for (const k in by) { const L = by[k].slice(-3); st[k] = L[L.length - 1].r !== 1 ? 'work' : L.filter(e => e.r === 1).length >= 2 && by[k].some(e => e.m === 'match' && e.r === 1) ? 'known' : 'slow'; } return st;
}
/* Mastered: read it with no help and picked the voice that said it, first try, on 3 different days. */
export function wordMastered(log) { const d = {}; for (const e of log) if (e.y === 'q' && WORD[e.k] && e.m === 'match' && e.r === 1 && !e.as) (d[e.k] = d[e.k] || new Set()).add(new Date(e.t).toDateString()); return Object.keys(d).filter(k => d[k].size >= 3); }

/* Six words a ride. He meets each one on the road, then again at the next stop, asked a different way. */
export class WordPicker {
  constructor(st, set, r = Math.random) { this.st = st; this.set = set; this.r = r; this.n = 0; this.road = []; this.stop = []; this.used = new Set(); this.fresh = 0; this.kinds = []; }
  state(q) { return this.st[q.k] || 'new'; }
  pick() {
    const all = WORDS.filter(q => q.set === this.set && !this.used.has(q.k)), of = k => all.filter(q => k.includes(this.state(q))), one = L => L[this.r() * L.length | 0], i = this.used.size;
    const q = (i % 2 === 1 && one(of(['work']))) || (i === 0 && one(of(['known', 'slow']))) || (this.fresh < 3 && one(of(['new']))) || one(of(['work', 'slow'])) || one(of(['known'])) || one(all); if (this.state(q) === 'new') this.fresh++; this.used.add(q.k); return q;
  }
  /* on the road */
  next() { const q = this.pick(), i = this.n++; this.stop.push(q); const L = this.set === 0 ? ['hear', 'split'] : q.end ? ['hear', 'end', 'beats'] : ['hear', 'beats']; let k = L[(i + (this.start = this.start === undefined ? this.r() * L.length | 0 : this.start)) % L.length]; if (k === this.kinds[this.kinds.length - 1]) k = L[(L.indexOf(k) + 1) % L.length]; this.kinds.push(k); return { f: q, kind: k, state: this.state(q) }; }
  /* at a charging stop */
  nextStop() { const q = this.stop.shift() || this.pick(); this.n++; const kind = (this.at = (this.at || 0) + 1) % 3 === 0 ? 'build' : 'match'; return { f: q, kind, state: this.state(q) }; }
  result(q, r) { this.st[q.k] = r === 1 ? (this.st[q.k] === 'new' || !this.st[q.k] ? 'slow' : this.st[q.k]) : 'work'; }
}
