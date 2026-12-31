/* Spelling words he types. Short words first. Every word has a sentence, so he knows which word it is. No drawing in here.
   word | what to know about it | sentence. A dash marks the beats in longer words. */
const LIST = { 1: `
crash|sh|The waves crash on the beach.
stick|ck|The dog ran after the stick.
shift|sh|Shift into a higher gear.
brick|ck|The wall is made of brick.
trust|each|I trust my best buddy.
fresh|sh|The bread is warm and fresh.
stomp|each|Stomp your boots to get the snow off.
blink|nk|Do not blink or you will miss it.
swing|ng|Swing the bat hard.
truck|ck|A big truck went by.
clock|ck|The clock says it is noon.
shelf|sh|Put the book on the shelf.
print|each|Print your name at the top.
grass|double|The grass is wet today.
cliff|double|We stood far back from the cliff.
spill|double|Try not to spill your drink.
block|ck|Walk one block and turn left.
chest|ch|The gold was in an old chest.
drift|each|The boat began to drift away.
think|nk|Think before you jump.
twist|each|Twist the lid to open the jar.
plant|each|Water the plant each day.
skunk|nk|We smelled a skunk last night.
bench|ch|Sit on the bench and rest.`, 2: `
flame|magic|The flame was orange and blue.
stripe|magic|My shirt has one red stripe.
globe|magic|Spin the globe and pick a place.
brave|magic|The brave cat stood up to the dog.
slide|magic|The slide at the pool is fast.
smoke|magic|Smoke came from the campfire.
scale|magic|Step on the scale.
trail|ai|The trail goes up the hill.
paint|ai|Paint the fence white.
spray|ay|Spray the mud off your bike.
beach|ea|We ran along the beach.
speed|ee|Watch your speed on the hill.
coach|oa|The coach drew up a new play.
float|oa|The raft will float down the river.
night|igh|We saw stars last night.
bright|igh|The sun is so bright.
sleep|ee|Bears sleep all winter.
queen|ee|The queen wore a gold crown.
wheel|ee|The front wheel is flat.
clean|ea|Clean your room first.
toast|oa|I had toast with jam.
steam|ea|Steam came out of the pot.
flight|igh|Our flight leaves at noon.
snack|ck|I ate a snack after school.`, 3: `
storm|or|The storm knocked out the lights.
shark|ar|A shark has rows of teeth.
first|ir|She came in first.
burst|ur|The balloon burst.
north|or|The arrow points north.
cloud|ou|That cloud looks like a duck.
mouth|ou|Close your mouth when you chew.
point|oi|We won by one point.
crown|ow|The king took off his crown.
match|tch|Your socks do not match.
stretch|tch|Stretch before you run.
bridge|dge|Drive over the bridge.
badge|dge|She earned a new badge.
fudge|dge|Grandma makes the best fudge.
space|softc|A rocket flew into space.
fence|softc|The dog jumped the fence.
giant|softg|A giant wave rolled in.
knife|kn|Cut it with a knife.
knock|kn|Knock on the door.
wrist|wr|I hurt my wrist.
wrong|wr|We took a wrong turn.
chair|air|Pull up a chair.
thirst|ir|Water helps with thirst.
board|oar|Write it on the board.`, 4: `
rab-bit|mid|The rabbit hid in the bush.
bas-ket|beats|She made the basket at the buzzer.
kit-ten|mid|The kitten fell asleep in my lap.
sun-set|two|We watched the sunset at the lake.
ten-nis|mid|They play tennis after school.
pic-nic|beats|We had a picnic at the park.
ti-ger|open|The tiger has black stripes.
ro-bot|open|The robot can climb stairs.
pi-lot|open|The pilot landed the plane.
pa-per|open|I need one more sheet of paper.
mu-sic|open|Turn up the music.
riv-er|er|The river is full of fish.
lem-on|beats|This lemon is so sour.
win-ter|er|It snows here in winter.
cor-ner|er|Turn at the next corner.
mon-ster|er|There is no monster under the bed.
ham-mer|mid|Hit the nail with a hammer.
but-ter|mid|Put butter on the corn.
soc-cer|mid|We won our soccer game.
num-ber|er|Pick a number from one to ten.
un-der|er|The cat is under the table.
rock-et|ck|The rocket shot into the sky.
hel-met|beats|Buckle your helmet before you ride.
pock-et|ck|My keys are in my pocket.`, 5: `
run-ning|dbl|She is running up the hill.
swim-ming|dbl|We went swimming in the lake.
stopped|dbl|The bus stopped at our street.
planned|dbl|We planned a trip to the lake.
hop-ping|dbl|The frog is hopping away.
big-gest|dbl|That is the biggest fish I have seen.
rid-ing|drop|He is riding down the trail.
mak-ing|drop|We are making pizza tonight.
hoped|drop|I hoped it would snow.
smiled|drop|She smiled at the camera.
shin-ing|drop|The sun is shining.
car-ried|yi|He carried the bag upstairs.
cried|yi|The baby cried all night.
fun-ni-er|yi|This joke is even funnier.
ba-bies|yi|The babies are asleep.
hur-ried|yi|We hurried in from the rain.
ta-ble|le|Set the table for dinner.
puz-zle|le|The puzzle has a missing piece.
lit-tle|le|A little bird sat on the roof.
jun-gle|le|Parrots live in the jungle.
sim-ple|le|The answer was simple.
bot-tle|le|Fill your water bottle.
pur-ple|le|Her bike is purple.
mid-dle|le|He stood in the middle.`, 6: `
care-ful|ful|Be careful on the ice.
help-ful|ful|The map was helpful.
kind-ness|ness|Thank you for your kindness.
un-lock|pre|Use the key to unlock it.
re-play|pre|They showed the goal on replay.
pre-view|pre|We saw a preview of the movie.
sud-den|schwa|There was a sudden loud noise.
les-son|schwa|My guitar lesson is at four.
cot-ton|schwa|This shirt is soft cotton.
pen-cil|schwa|Bring a sharp pencil.
an-i-mal|al|What animal has a long trunk?
met-al|al|The gate is made of metal.
lev-el|schwa|I made it to the next level.
trav-el|schwa|We travel in the summer.
but-ton|schwa|Push the red button.
drag-on|schwa|The dragon breathed fire.
gar-den|schwa|Tomatoes grow in the garden.
fa-mous|ous|A famous singer lives here.
ner-vous|ous|I was nervous before the game.
ac-tion|tion|The movie is full of action.
mo-tion|tion|The motion of the boat made me sleepy.
na-ture|ture|We took a walk in nature.
pic-ture|ture|Smile for the picture.
fu-ture|ture|In the future, cars may fly.`, 7: `
ma-chine|chsh|The machine makes ice.
sci-ence|sc|We grew crystals in science.
weath-er|ea|The weather is warm today.
fa-vor-ite|hear|Blue is my favorite color.
sep-a-rate|hear|Put them in separate piles.
spe-cial|ci|Today is a special day.
cal-en-dar|ar2|Mark it on the calendar.
neigh-bor|eigh|Our neighbor has a big dog.
sur-prise|hear|The party was a surprise.
be-lieve|ie|I believe you.
re-ceive|cei|Did you receive my note?
al-though|ough|We went, although it was raining.
strength|hear|It took all my strength to lift it.
knowl-edge|kn|A library is full of knowledge.
sched-ule|chk|Check the bus schedule.
li-brar-y|hear|Get a book from the library.
va-ca-tion|tion|We go on vacation in July.
dis-tance|ance|It is a long distance to run.
bal-ance|ance|Keep your balance on the beam.
au-di-ence|ence|The audience stood and cheered.
ex-plore|beats|Let's explore the cave.
gov-ern-ment|hear|The government makes laws.
or-ches-tra|chk|She plays the flute in the orchestra.
rhythm|hear|Clap to the rhythm of the song.` };
/* what to say after a miss. It points at the tricky part and never spells the word. */
export const TIPS = {
  each: 'Say it slowly. Write a letter for each sound.', sh: 'Two letters make the shh sound.', ch: 'Two letters make the sound you hear in chin.', ck: 'After a short vowel, the k sound is spelled c k.', nk: 'Listen for n k at the end.', ng: 'It ends with n g.', double: 'After a short vowel, double the last letter.', magic: 'Silent e makes the vowel say its name.', ai: 'The long a in the middle is spelled a i.', ay: 'The long a at the end is spelled a y.', ea: 'The vowel sound is spelled e a.', ee: 'The long e is spelled e e.', oa: 'The long o is spelled o a.', igh: 'The long i is spelled i g h.',
  or: 'Listen for o r.', ar: 'Listen for a r.', ir: 'This one is spelled with i r.', ur: 'This one is spelled with u r.', ou: 'This one is spelled with o u.', oi: 'In the middle, it is spelled o i.', ow: 'This one is spelled with o w.', tch: 'After a short vowel, it is spelled t c h.', dge: 'After a short vowel, it is spelled d g e.', softc: 'It sounds like s, but it is a soft c.', softg: 'It sounds like j, but it is a soft g.', kn: 'It starts with a silent k.', wr: 'It starts with a silent w.', air: 'It ends with a i r.', oar: 'It sounds like or, but it is spelled o a r.',
  mid: 'There are two of the same letter in the middle.', beats: 'Clap the beats. Spell one beat at a time.', two: 'It is two small words.', open: 'The first beat ends with a long vowel.', er: 'It ends with e r.', dbl: 'Short vowel. Double the letter before the ending.', drop: 'Drop the silent e before the ending.', yi: 'Change the y to i before the ending.', le: 'It ends with l e.',
  ful: 'The ending -ful has just one l.', ness: 'It ends with n e s s.', pre: 'Spell the front part. Then the small word.', schwa: 'The last vowel is quiet. Think about how the word looks.', al: 'It ends with a l.', ous: 'It ends with o u s.', tion: 'It ends with t i o n.', ture: 'It ends with t u r e.',
  chsh: 'The shh sound is spelled c h.', sc: 'It starts with s c.', hear: 'There are letters you can hardly hear. Say every beat.', ci: 'The shh sound is spelled c i.', ar2: 'It ends with a r.', eigh: 'The long a is spelled e i g h.', ie: 'The long e is spelled i e.', cei: 'After c, it is e i.', ough: 'It ends with o u g h.', chk: 'The k sound is spelled c h.', ance: 'It ends with a n c e.', ence: 'It ends with e n c e.'
};
export const STEPSS = [['Short vowels, sh, ch and ck', '1 to 2'], ['Silent e and vowel pairs', '2 to 3'], ['Vowels with r, tch, dge, soft c and g, silent letters', '2 to 3'], ['Two beats', '3'], ['Endings that change the word, and -le', '3 to 4'], ['Quiet vowels, -tion, -ture, -ous', '4 to 5'], ['Tricky words people often miss', '5 to 7']];
export const SPELL = Object.keys(LIST).flatMap(L => LIST[L].trim().split('\n').map(T => { const [p, tip, s] = T.split('|'), w = p.replace(/-/g, ''); return { k: 's:' + w, w, parts: p.split('-'), tip, s, L: +L }; })), SPELLS = Object.fromEntries(SPELL.map(q => [q.k, q]));

/* which of his letters fit. Returns the word's letters, each one kept or left open, so he only fixes what is off. */
export function fit(word, said) {
  const n = word.length, m = said.length, D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i][j] = word[i] === said[j] ? 1 + D[i + 1][j + 1] : Math.max(D[i + 1][j], D[i][j + 1]);
  const keep = new Array(n).fill(false); let i = 0, j = 0; while (i < n && j < m) { if (word[i] === said[j]) { keep[i] = true; i++; j++; } else if (D[i + 1][j] >= D[i][j + 1]) i++; else j++; } return keep;
}
export const clean = t => String(t).toLowerCase().replace(/[^a-z']/g, '');
