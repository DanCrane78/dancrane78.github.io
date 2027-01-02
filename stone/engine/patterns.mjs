// 128 original patterns: 16 metres x 8 recipes, written as euclidean rhythms and hand chosen accents. no dataset, no midi file and no other person's groove is in here,
// so nothing needs a credit. (the groove midi and odd-metres datasets in LICENCES.md were not fetched and are not used; blocked libraries are not used.) see docs/source-use/stone-hide.md.
// grid: sixteenth notes (0.25 beat). a metre n/d is n*16/d steps, so 7/8 is 14 steps = 3.5 beats and 13/16 is 13 steps = 3.25 beats. the bar length is exact.
export const METRES = [[3, 4], [5, 8], [5, 4], [6, 8], [7, 8], [7, 4], [9, 8], [9, 16], [11, 8], [11, 16], [13, 8], [13, 16], [15, 8], [15, 16], [17, 16], [19, 16]];
const KICK = 36, SNARE = 38, RIM = 37, HATC = 42, HATO = 46, TOML = 45, TOMH = 50, CLAP = 39;
// euclid(k, n, rot): k onsets spread as evenly as possible over n steps (bjorklund by the bresenham form), rotated.
export const euclid = (k, n, rot = 0) => { const o = []; for (let i = 0; i < n; i++) if (((i + rot) * k) % n < k) o.push(i); return o; };
const RECIPES = [
  { id: 'spine', f: (n) => [[euclid(Math.ceil(n / 5), n), KICK, 112], [euclid(2, n, Math.round(n / 4)).map((s) => (s + Math.floor(n / 2)) % n), SNARE, 104], [euclid(Math.ceil(n / 2), n), HATC, 70]] },
  { id: 'scatter', f: (n) => [[euclid(3, n), KICK, 110], [euclid(Math.ceil(n / 3), n, 1), RIM, 84], [euclid(Math.ceil(n * 0.7), n, 2), HATC, 64]] },
  { id: 'heap', f: (n) => [[euclid(Math.max(2, Math.round(n / 3)), n), TOML, 104], [euclid(Math.max(2, Math.round(n / 4)), n, 1), TOMH, 96], [[0], KICK, 120]] },
  { id: 'lean', f: (n) => [[[0, Math.floor(n * 0.6)], KICK, 116], [[Math.floor(n / 2)], SNARE, 100], [euclid(n >> 1, n, 1), HATO, 56]] },
  { id: 'clatter', f: (n) => [[euclid(4, n, 1), CLAP, 100], [euclid(Math.ceil(n / 2), n), HATC, 66], [[0], KICK, 118]] },
  { id: 'drone', f: (n) => [[[0], KICK, 124], [euclid(2, n, 3), TOML, 90], [euclid(Math.ceil(n / 4), n, 2), HATO, 50]] },
  { id: 'knot', f: (n) => [[euclid(5, n), KICK, 108], [euclid(5, n, 2), SNARE, 92], [euclid(7, n, 1), RIM, 78], [euclid(Math.ceil(n * 0.8), n), HATC, 58]] },
  { id: 'hush', f: (n) => [[[0], KICK, 90], [euclid(3, n, 2), RIM, 70], [euclid(Math.ceil(n / 3), n), HATC, 48]] },
];
export const PATTERNS = []; for (const [num, den] of METRES) { const n = num * 16 / den; for (const r of RECIPES) { const hits = [], seen = new Set();
  for (const [steps, note, vel] of r.f(n)) for (const s of steps) { const k = s + ':' + note; if (s >= 0 && s < n && !seen.has(k)) { seen.add(k); hits.push({ step: s, note, velocity: vel }); } }
  hits.sort((a, b) => a.step - b.step || a.note - b.note); PATTERNS.push({ name: `${num}/${den} ${r.id}`, num, den, steps: n, beats: n / 4, hits }); } }
// the notes of a pattern repeated for `bars` bars, ready for the recorder / renderNotes. each hit is a short note.
export const patternNotes = (p, bars = 1) => { const out = []; for (let b = 0; b < bars; b++) for (const h of p.hits) out.push({ note: h.note, startBeat: b * p.beats + h.step / 4, beats: 0.1, velocity: h.velocity }); return out; };
