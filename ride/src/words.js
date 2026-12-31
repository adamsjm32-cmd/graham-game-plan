/* Reading long words. No drawing in here.
   He hears a word and finds it in print, sees where a word splits, counts its beats, and builds it from its parts.
   Every choice is a real word, a word part or a number. A misspelled word is never shown. */

/* word | parts | words that look like it | what it means | how it splits
   v: two letters in the middle go to different sides. o: the first part ends in a long vowel. c: the first part ends in a consonant. l: ends in -le. */
const TWO = `
helmet|hel-met|hermit,hamlet,velvet|It keeps your head safe.|v
contest|con-test|costume,content,consent|People try to win it.|v
insect|in-sect|inspect,insert,intact|A bug with six legs.|v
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

/* k: two small words. p: a part added to the front. s: a part added to the end. */
const MORE = { 1: `
sunrise|sun-rise|sunset,surprise,sunshine|When the sun comes up.|k
backpack|back-pack|haystack,backtrack,racetrack|You carry it on your back.|k
raincoat|rain-coat|rainbow,railroad,raccoon|You wear it when it is wet out.|k
skateboard|skate-board|scoreboard,surfboard,starboard|You stand on it and roll.|k
campfire|camp-fire|campsite,vampire,bonfire|You sit around it at night in the woods.|k
lantern|lan-tern|pattern,eastern,landed|A light you can carry.|v
compass|com-pass|compost,campus,trespass|It shows which way is north.|v
bandit|ban-dit|bandage,banquet,banter|A robber.|v
trumpet|trum-pet|crumpet,triumph,tramped|A loud brass horn.|v
tactic|tac-tic|attic,tick,tacky|A plan for winning.|v`, 2: `
tiger|ti-ger|timer,trigger,tighter|A big cat with stripes.|o
spiral|spi-ral|rival,viral,spinal|A line that winds around and around.|o
bugle|bu-gle|bungle,buckle,beagle|A small horn.|l
puzzle|puz-zle|puddle,muzzle,pulse|You fit the pieces together.|l
jungle|jun-gle|juggle,jingle,bungle|A hot, wet forest full of life.|l
bubble|bub-ble|babble,bobble,pebble|A ball of soap and air.|l
unlock|un-lock|unload,unlike,uncork|To open it with a key.|p|un=undo
replay|re-play|reply,relay,repay|To play it again.|p|re=again
preview|pre-view|review,prevent,previous|A look before it comes out.|p|pre=before
mistake|mis-take|mistaken,misplace,intake|Something you got wrong.|p|mis=wrong
helpful|help-ful|helpless,hopeful,helper|Ready to help.|s|ful=full of
careless|care-less|careful,caress,carefree|Not being careful.|s|less=without
darkness|dark-ness|darkest,dullness,darken|When there is no light.|s`, 3: `
basketball|bas-ket-ball|basketful,basement,baseball|You dribble it and shoot it.
butterfly|but-ter-fly|buttercup,butternut,dragonfly|An insect with bright wings.
crocodile|croc-o-dile|crocus,cockatoo,corduroy|A big animal with a long jaw and lots of teeth.
dinosaur|di-no-saur|dining,diagonal,dictator|A giant animal from long ago.
kangaroo|kan-ga-roo|karaoke,cockatoo,kazoo|It hops and has a pouch.
location|lo-ca-tion|vocation,lotion,locomotion|Where something is.
protection|pro-tec-tion|production,projection,perfection|Something that keeps you safe.
attention|at-ten-tion|intention,retention,attendant|Watching and listening closely.
posture|pos-ture|pasture,poster,pastor|How you sit or stand.
fracture|frac-ture|fraction,structure,rapture|A crack in a bone.
avalanche|av-a-lanche|avenue,available,allowance|Snow crashing down a mountain.
enormous|e-nor-mous|ominous,numerous,anonymous|Very, very big.
basement|base-ment|casement,placement,baseline|The room under a house.
television|tel-e-vi-sion|telephone,telescope,supervision|You watch shows on it.||tele=far`, 4: `
explosion|ex-plo-sion|expansion,exposure,erosion|A big blast.
permission|per-mis-sion|admission,promotion,persuasion|When someone says you may.
equipment|e-quip-ment|enjoyment,environment,engagement|The gear you need.
experiment|ex-per-i-ment|experience,excitement,expert|A test in science.
tournament|tour-na-ment|ornament,torment,treatment|A big contest with many games.
adorable|a-dor-a-ble|admirable,audible,portable|Very cute.
portable|port-a-ble|potable,probable,portal|Easy to carry around.||port=carry
transform|trans-form|transfer,platform,transmit|To change into something new.||trans=across
predict|pre-dict|predator,product,prevent|To say what will happen next.||dict=say
interrupt|in-ter-rupt|interpret,intercept,corrupt|To cut in while someone is talking.||rupt=burst
eruption|e-rup-tion|irrigation,corruption,interruption|When a volcano blows.||rupt=burst
opponent|op-po-nent|component,opposite,proponent|The one you play against.
aquarium|a-quar-i-um|aquatic,auditorium,aluminum|A big tank for fish.||aqua=water
submarine|sub-ma-rine|submerge,marina,tambourine|A ship that goes under the sea.||sub=under`, 5: `
construction|con-struc-tion|instruction,destruction,contraction|Building something.||struct=build
inspector|in-spec-tor|instructor,inspection,spectator|Someone who checks things closely.||spect=look
spectator|spec-ta-tor|speculator,inspector,specimen|Someone who watches the game.||spect=look
contradict|con-tra-dict|contract,contrast,conflict|To say the opposite.||dict=say
population|pop-u-la-tion|pollution,popularity,reputation|All the people who live in a place.
convertible|con-vert-i-ble|controllable,conventional,invincible|A car with a roof that folds down.||vert=turn
invincible|in-vin-ci-ble|incredible,invention,convincing|Not able to be beaten.
incredible|in-cred-i-ble|inedible,invincible,increasing|Hard to believe.||cred=believe
performance|per-for-mance|performer,appearance,preference|A show in front of people.
resistance|re-sis-tance|residence,assistance,instance|Pushing back against something.
independent|in-de-pen-dent|indifferent,indented,impatient|Able to do it on your own.
microscope|mi-cro-scope|microphone,telescope,microwave|It makes tiny things look big.||micro=small
microphone|mi-cro-phone|microscope,saxophone,megaphone|You sing or talk into it.||phone=sound
perimeter|pe-rim-e-ter|parameter,diameter,periscope|The distance around the outside.||peri=around
thermometer|ther-mom-e-ter|kilometer,barometer,perimeter|It tells how hot or cold it is.||therm=heat
ecosystem|e-co-sys-tem|ecology,economy,system|All the living things in one place.`, 6: `
photography|pho-tog-ra-phy|photocopy,geography,biography|The art of taking pictures.||photo=light
biography|bi-og-ra-phy|bibliography,biology,geography|The true story of someone's life.||bio=life
geology|ge-ol-o-gy|geography,geometry,zoology|The study of rocks.||geo=earth
technology|tech-nol-o-gy|terminology,technical,biology|Tools and machines people invent.
chronological|chron-o-log-i-cal|geological,technological,chronicle|In the order it happened.||chron=time
metamorphosis|met-a-mor-pho-sis|metaphor,metropolis,photosynthesis|When a caterpillar turns into a butterfly.||morph=shape
photosynthesis|pho-to-syn-the-sis|metamorphosis,photosensitive,hypothesis|How a plant makes food from light.||photo=light
hypothesis|hy-poth-e-sis|hypnosis,parenthesis,synthesis|A smart guess you can test.
architecture|ar-chi-tec-ture|archaeology,agriculture,architect|The art of planning buildings.
catastrophe|ca-tas-tro-phe|category,atrophy,apostrophe|A terrible disaster.
exaggerate|ex-ag-ger-ate|accelerate,execute,exonerate|To make it sound bigger than it is.
acceleration|ac-cel-er-a-tion|exaggeration,decoration,accusation|Speeding up.
responsibility|re-spon-si-bil-i-ty|respectability,possibility,reliability|Something you are trusted to do.
simultaneous|si-mul-ta-ne-ous|spontaneous,miscellaneous,simulator|Happening at the same time.
hydroelectric|hy-dro-e-lec-tric|hydraulic,electronic,electrical|Power made from moving water.||hydro=water
circumference|cir-cum-fer-ence|circumstance,conference,interference|The distance around something round.||circum=around` };
/* where the first words fit, easy to hard: 1 to 6 */
const EASY = 'invention direction collection solution rotation adventure creature capture structure volcano fantastic electric antenna gravity galaxy astronaut asteroid'.split(' ');
export const STEPSW = [['Two beats: split between two consonants, and two small words', '3'], ['Long or short first vowel, -le, and parts added to the front or end', '3 to 4'], ['Three beats, -tion and -ture', '4 to 5'], ['Harder endings and first Latin roots', '5'], ['Latin and Greek roots', '5 to 6'], ['Four, five and six beats', '6 to 7']];

const parse = (txt, set) => txt.trim().split('\n').map(T => { const [w, syl, look, clue, rule, root] = T.split('|'), L = set || (EASY.includes(w) ? 3 : syl.split('-').length > 2 ? 4 : /[vc]/.test(rule) ? 1 : 2); return { k: 'w:' + w, w, parts: syl.split('-'), look: look.split(','), clue, rule: rule || '', L, root: root ? root.split('=') : null, end: /^(creature|capture|posture|fracture|basement|adorable|portable|incredible|invincible|convertible)$/.test(w) ? '' : (/(tion|sion|ture|ment|mous|tance)$/.exec(w) || [''])[0].replace('mous', 'ous').replace('tance', 'ance') }; });
export const WORDS = [...parse(TWO, 0), ...parse(LONG, 0), ...Object.keys(MORE).flatMap(n => parse(MORE[n], +n))].sort((a, b) => a.L - b.L), WORD = Object.fromEntries(WORDS.map(q => [q.k, q]));
export const isWord = k => /^w:/.test(k);
const VOWEL = /[aeiouy]/;

/* what to do when he misses: first a place to look, then how it works */
const BOTH = 'Say it with a long first vowel, then a short one. Which is the word?', RULE = { v: 'Find the two consonants in the middle. Split between them.', o: BOTH, c: BOTH, l: 'It ends in -le. Count back three letters.', k: 'Two small words make this one. Split between them.', p: 'Find the part added to the front. Split after it.', s: 'Find the part added to the end. Split before it.' };
export const say = q => q.parts.join('-');
export function hintFor(kind, q) { return kind === 'split' ? RULE[q.rule] : kind === 'beats' ? 'Every beat has one vowel sound. Clap it.' : kind === 'end' ? 'Listen to the very end.' : kind === 'build' ? 'Clap it. What do you hear first?' : kind === 'root' ? 'Think about what the whole word means.' : kind === 'match' ? say(q) : 'Check the start, the middle and the end.'; }

const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
export const splitText = p => p.join('-');
/* every way to cut a two-part word that is wrong. Pieces with no vowel come first: they break the "every part needs a vowel" rule. */
export function badSplits(q) { const right = q.parts[0].length, out = []; for (let i = 1; i < q.w.length; i++) if (i !== right) out.push([q.w.slice(0, i), q.w.slice(i)]); return out; }

/* meanings too close to use against each other */
const MEANS = { under: ['far'], light: ['heat'], heat: ['light'], 'before': ['again'], undo: ['without', 'wrong'], without: ['undo', 'full of', 'wrong'], wrong: ['undo', 'without'], across: ['around'], around: ['across', 'turn', 'shape'], turn: ['around'], shape: ['build', 'around'], build: ['shape'] };
/* the choices for a question on the road. keep: the wrong one he did not pick the first time */
export function doors(kind, q, r = Math.random, avoid = [], keep = null) {
  if (kind === 'beats') { const n = q.parts.length, all = [n - 1, n, n + 1].filter(v => v > 0), first = n > 2 && r() < 0.5 ? n - 2 : n > 1 && r() < 0.5 ? n - 1 : Math.max(1, n - 1), L = r() < 0.34 ? [n, n + 1, n + 2] : first === n - 2 ? [n - 2, n - 1, n] : all; return { list: (L.length === 3 ? L : [1, 2, 3]).map(String), right: String(n) }; }
  let right, wrong;
  if (kind === 'split') { right = splitText(q.parts); const at = q.parts[0].length, near = badSplits(q).sort((a, b) => Math.abs(a[0].length - at) - Math.abs(b[0].length - at)); wrong = near.slice(0, 4).map(splitText); }
  else if (kind === 'end') { right = q.end; wrong = ['tion', 'ture', 'ment', 'ness', 'ous', 'ance'].filter(e => e !== (q.end === 'sion' ? 'tion' : q.end)); }
  else if (kind === 'root') { right = q.root[1]; const near = new Set(MEANS[right] || []); wrong = [...new Set(WORDS.filter(z => z.root).map(z => z.root[1]))].filter(z => z !== right && !near.has(z)); }
  else { right = q.w; wrong = q.look.filter(w => !/[ -]/.test(w)); }
  const pool = shuffle(wrong.filter(w => !avoid.includes(w) && w !== keep), r), two = keep !== null ? [keep, pool[0]] : pool.slice(0, 2);
  while (two.length < 2 || two[1] === undefined) two[1] = wrong.find(w => w !== two[0]);
  return { list: shuffle([right, ...two], r), right };
}
/* tiles for building a word: its parts plus two that do not belong */
const TWINS = [['el', 'al', 'le', 'ol'], ['er', 'or', 'ar', 'ur'], ['en', 'an', 'in', 'on', 'un']], twin = (a, b) => TWINS.some(g => g.some(z => a.endsWith(z)) && g.some(z => b.endsWith(z)) && a.slice(0, -2) === b.slice(0, -2));      // parts that sound alike never appear together
export function tiles(q, r = Math.random) { const others = shuffle(WORDS.filter(w => Math.abs(w.L - q.L) < 2 && w !== q).flatMap(w => w.parts).filter(p => p.length > 1 && !q.parts.includes(p) && !q.parts.some(z => twin(z, p))), r); return shuffle([...q.parts, ...new Set(others)].slice(0, q.parts.length + 2), r); }

/* what he has shown so far on each word */
export function wordStanding(log) {
  const by = {}, st = {}; for (const e of log) if (e.y === 'q' && WORD[e.k]) (by[e.k] = by[e.k] || []).push(e);
  for (const k in by) { const L = by[k].slice(-3); st[k] = L[L.length - 1].r !== 1 ? 'work' : L.filter(e => e.r === 1).length >= 2 && by[k].some(e => e.m === 'match' && e.r === 1) ? 'known' : 'slow'; } return st;
}
/* Mastered: read it with no help and picked the voice that said it, first try, on 3 different days. */
export function wordMastered(log) { const d = {}; for (const e of log) if (e.y === 'q' && WORD[e.k] && e.m === 'match' && e.r === 1 && !e.as) (d[e.k] = d[e.k] || new Set()).add(new Date(e.t).toDateString()); return Object.keys(d).filter(k => d[k].size >= 3); }
