/* makes draft/rhymes.txt, the rhyming dictionary draft. looks words up in, and draft/rhymes-licence.txt, which has to travel with it.
   the sounds: the CMU Pronouncing Dictionary, Carnegie Mellon University (bsd, two clauses). which words are everyday ones: SCOWL, Kevin Atkinson.
   both allow any use, selling included, with their notices kept. nothing is scraped and nobody is asked at run time.
   only run it again to change the dictionary: node stitch-src/rhymes.js <folder with cmudict.dict and its LICENSE> <folder of the npm package wordlist-english>
   a line is a rhyme: its sounds from the last stressed vowel on, a tab, then its words, commonest first. word:syllables:first sound of the rhyming syllable, + for a rarer word */
const fs = require('fs'), path = require('path'), [cmu, lists] = process.argv.slice(2), out = path.join(__dirname, '../draft');
if (!lists) { console.error('see the note at the top'); process.exit(1) }
const level = new Map();
for (const n of [10, 20, 35, 40, 50, 55, 60]) for (const k of ['english', 'british', 'american']) for (const w of JSON.parse(fs.readFileSync(path.join(lists, `${k}-words-${n}.json`), 'utf8'))) if (!level.has(w)) level.set(w, n);
// slurs: never offered to anyone as a rhyme. plain swearing stays, it's their song
const NO = /^(nigg(er|a|ah)s?|fag(got)?s?|kikes?|spics?|chinks?|gooks?|wops?|cripples?|retard(ed|s)?|tranny|trannies|dykes?|coons?|pakis?|darky|darkies|wetbacks?|whores?|sluts?|rapes?|raped|rapists?|raping)$/;
const by = new Map();
for (const raw of fs.readFileSync(path.join(cmu, 'cmudict.dict'), 'utf8').split('\n')) {
  const line = raw.replace(/#.*/, '').trim(); if (!line) continue;
  const [head, ...ph] = line.split(/\s+/), w = head.replace(/\(\d+\)$/, '').toLowerCase();
  if (!/^[a-z][a-z']*$/.test(w) || !level.has(w) || NO.test(w)) continue;
  const v = ph.map((p, i) => /\d$/.test(p) ? i : -1).filter(i => i >= 0); if (!v.length) continue;
  // the last main stress, or the last lesser one after it: butterfly rhymes with sky
  const one = v.filter(i => ph[i].endsWith('1')).pop(), two = v.filter(i => /[12]$/.test(ph[i])).pop(), keys = new Set([one ?? two ?? v[v.length - 1], two ?? one ?? v[v.length - 1]]);
  for (const at of keys) { const key = ph.slice(at).map(p => p.replace(/\d/, '')).join(' '), lead = at ? ph[at - 1].replace(/\d/, '') : ''; if (!by.has(key)) by.set(key, new Map()); const m = by.get(key); if (!m.has(w)) m.set(w, [w, v.length, lead, level.get(w)]) }
}
const text = [...by].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, m]) => k + '\t' + [...m.values()].sort((a, b) => a[3] - b[3] || (a[0] < b[0] ? -1 : 1)).map(([w, n, l, c]) => `${w}:${n}:${l}${c > 40 ? '+' : ''}`).join(' ')).join('\n') + '\n';
fs.writeFileSync(path.join(out, 'rhymes.txt'), text);
fs.writeFileSync(path.join(out, 'rhymes-licence.txt'), `draft.'s rhyming dictionary is made from two free ones. how: stitch-src/rhymes.js.\n\n\n1. the sounds: the CMU Pronouncing Dictionary. https://github.com/cmusphinx/cmudict\n\n${fs.readFileSync(path.join(cmu, 'LICENSE'), 'utf8').trim()}\n\n\n2. which words are everyday ones: SCOWL. http://wordlist.aspell.net\n\n${fs.readFileSync(path.join(lists, 'Copyright'), 'utf8').trim()}\n`);
console.log([...new Set([...by.values()].flatMap(m => [...m.keys()]))].length + ' words, ' + by.size + ' rhymes, ' + Math.round(require('zlib').gzipSync(text).length / 1024) + ' kb squeezed.');
