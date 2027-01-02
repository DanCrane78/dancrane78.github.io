// loops played by the suite's own instruments, so scissors. and sheet. have something to cut and lay out before you bring anything in. original parts, written by hand. no samples.
import { padToMidi, NOTE_NAMES, SCALES } from './scale.mjs';
const D = { k: 36, s: 38, r: 37, h: 42, H: 46, l: 45, t: 50, c: 39 }, VEL = { x: 120, o: 92, '-': 58 };
// drum rows: sixteen characters a bar. tune rows: [beat, step of the scale, length, strength?].
const drum = (inst, preset, rows) => ({ inst, preset, drums: true, rows }), tune = (inst, preset, octave, notes, gate = 0.95) => ({ inst, preset, octave, notes, gate });
const chord = (b, steps, len, v = 84) => steps.map((s) => [b, s, len, v]);
export const SETS = [
  { name: 'fold', bpm: 92, bars: 2, parts: {
    k: drum('stone', 3, { k: 'x.......o.x.....x.......o.....o.' }), s: drum('stone', 36, { s: '....x.......x..-....x.......x...', r: '..........-...............-.....' }), h: drum('stone', 8, { h: 'o.-.o.-.o.-.o.--o.-.o.-.o.-.o.-.', H: '..............................o.' }),
    b: tune('tear', 16, 1, [[0, 0, 0.9, 110], [1.5, 0, 0.4], [2.5, 4, 0.5], [3.25, 6, 0.6], [4, 5, 0.9, 110], [5.5, 5, 0.4], [6.5, 4, 0.5], [7.25, 2, 0.6]]), c: tune('thread', 2, 3, [...chord(0, [0, 2, 4, 6], 3.6), ...chord(4, [5, 7, 9, 11], 3.6)]),
    v: tune('choir', 4, 3, [[0, 4, 3.5, 80], [4, 2, 1.8, 80], [6, 3, 1.8, 74]]), t: tune('steps', 13, 4, [[0.5, 7, 0.4], [1.25, 9, 0.4], [2.75, 11, 0.7], [4.5, 9, 0.4], [5.25, 7, 0.4], [6.75, 4, 0.9]]) } },
  { name: 'crease', bpm: 122, bars: 2, parts: {
    k: drum('stone', 8, { k: 'x...x...x...x...x...x...x...x..o' }), s: drum('stone', 4, { c: '....x.......x.......x.......x..-', s: '............-...............-.-.' }), h: drum('stone', 12, { H: '..o...o...o...o...o...o...o...o.', h: 'o--.o--.o--.o--.o--.o--.o--.o---' }),
    b: tune('tear', 48, 1, [[0.5, 0, 0.3], [1, 0, 0.3], [1.5, 7, 0.3], [2.5, 0, 0.3], [3.25, 2, 0.5], [4.5, 5, 0.3], [5, 5, 0.3], [5.5, 4, 0.3], [6.5, 2, 0.3], [7.25, 1, 0.5]]), c: tune('steps', 4, 3, [...chord(0, [0, 2, 4], 0.6), ...chord(1.5, [0, 2, 4], 0.6), ...chord(4, [3, 5, 7], 0.6), ...chord(5.5, [4, 6, 8], 1.4)]),
    v: tune('choir', 8, 4, [[0, 0, 1.8, 76], [2, 2, 1.8, 76], [4, 4, 3.6, 82]]), t: tune('thread', 16, 5, [[0, 0, 0.3], [0.75, 2, 0.3], [1.5, 4, 0.3], [2.25, 7, 0.3], [3, 4, 0.3], [4, 0, 0.3], [4.75, 2, 0.3], [5.5, 5, 0.3], [6.25, 8, 0.3], [7, 5, 0.3]]) } },
  { name: 'margin', bpm: 74, bars: 2, parts: {
    k: drum('stone', 1, { k: 'x.....o.........x.....o...x.....' }), s: drum('stone', 48, { s: '........x...............x.....-.', r: '...-......-....-...-......-.....' }), h: drum('stone', 88, { h: 'o.ooo.o.o.ooo.o-o.ooo.o.ooooo.--' }),
    b: tune('tear', 20, 1, [[0, 0, 2.6, 112], [3, 4, 0.9], [4, 3, 2.6, 112], [7, 1, 0.9]]), c: tune('choir', 20, 3, [...chord(0, [0, 4, 9], 3.7, 74), ...chord(4, [3, 7, 9], 3.7, 74)]),
    v: tune('choir', 28, 4, [[1, 2, 1.4, 84], [2.5, 1, 1.3, 78], [5, 0, 2.6, 84]]), t: tune('thread', 72, 4, [[0, 4, 1.4], [1.5, 6, 1.4], [3, 9, 0.9], [4, 8, 1.4], [5.5, 6, 2.3]]) } },
  { name: 'deckle', bpm: 104, bars: 2, parts: {
    k: drum('stone', 2, { k: 'x..o..x...o.....x..o..x.........', l: '..............o.............o.o.' }), s: drum('stone', 100, { s: '....x.......x.......x..-....x...', c: '............o...............o...' }), h: drum('stone', 24, { h: 'o-o-o-o-o-o-o-o-o-o-o-o-o-o-oooo', t: '..........o...............o.....' }),
    b: tune('tear', 96, 1, [[0, 0, 0.6, 112], [0.75, 0, 0.3], [1.5, 2, 0.6], [2.5, 3, 0.9], [4, 4, 0.6, 112], [4.75, 4, 0.3], [5.5, 6, 0.6], [6.5, 1, 1.2]]), c: tune('thread', 82, 3, [...chord(0, [0, 2, 6], 1.8), ...chord(2, [3, 5, 9], 1.8), ...chord(4, [4, 6, 8], 1.8), ...chord(6, [1, 3, 5], 1.8)]),
    v: tune('choir', 16, 3, [[0, 7, 1.3, 80], [1.5, 6, 1.3, 80], [3, 4, 0.9, 76], [4, 6, 3.4, 84]]), t: tune('steps', 64, 4, [[0, 7, 0.25], [0.5, 6, 0.25], [1, 4, 0.25], [1.5, 2, 0.25], [4, 8, 0.25], [4.5, 6, 0.25], [5, 4, 0.25], [5.5, 1, 0.25]]) } },
];
export const PART_NAMES = { k: 'low drum', s: 'snap', h: 'hats', b: 'bass', c: 'chords', v: 'voices', t: 'top line' };
const LEVEL = { k: 0.42, s: 0.36, h: 0.17, b: 0.27, c: 0.22, v: 0.2, t: 0.17 };
export function partNotes(set, id, key = { root: 'a', scale: 'minor' }) { const p = SETS[set].parts[id], out = []; if (p.drums) { for (const [d, row] of Object.entries(p.rows)) for (let i = 0; i < row.length; i++) if (VEL[row[i]]) out.push({ note: D[d], startBeat: i / 4, beats: 0.1, velocity: VEL[row[i]] }); return out.sort((a, b) => a.startBeat - b.startBeat); }
  const scale = SCALES[key.scale] ? key.scale : 'minor', len = SCALES[scale].length, rootPc = NOTE_NAMES.indexOf(key.root), low = rootPc > 7 ? -1 : 0; // keep the parts in the same register whatever the key
  return p.notes.map(([b, s, l, v = 92]) => ({ note: padToMidi(Math.round(s * len / 7), { rootPc, scale, octave: p.octave + low }), startBeat: b, beats: l * p.gate, velocity: v })); }
// one part -> { channels, notes, bars, drums }. the loop is rendered twice round and the second turn kept, so its end rings into its start. drums fold their own tails.
export async function renderPart(set, id, { bpm = SETS[set].bpm, key, sr = 44100 } = {}) { const S = SETS[set], p = S.parts[id], [{ renderNotes }, { PRESETS }] = await Promise.all([import(`../../${p.inst}/engine/dsp.mjs`), import(`../../${p.inst}/engine/presets.mjs`)]), notes = partNotes(set, id, key), beats = S.bars * 4, n = Math.round(beats * 60 / bpm * sr), params = PRESETS[p.preset].params;
  const got = [].concat(p.drums ? renderNotes(notes, params, { bpm, bars: S.bars, sr, stereo: true }) : renderNotes([...notes, ...notes.map((x) => ({ ...x, startBeat: x.startBeat + beats }))], params, { bpm, bars: S.bars * 2, sr, stereo: true })), from = p.drums ? 0 : n; let pk = 0; const ch = got.map((c) => { const o = new Float32Array(n); o.set(c.subarray(from, from + n)); for (const v of o) pk = Math.max(pk, Math.abs(v)); return o; });
  const g = LEVEL[id] / (pk || 1); for (const c of ch) for (let i = 0; i < n; i++) c[i] *= g; return { channels: ch, notes, bars: S.bars, drums: !!p.drums, name: PART_NAMES[id], sound: `${p.inst}. ${PRESETS[p.preset].name}` }; }
// off the page when the browser can, so nothing stutters while the parts are being played in.
let worker = null, seq = 0; const waits = new Map(), done = new Map();
export function ownPart(set, id, o = {}) { const k = JSON.stringify([set, id, o.bpm, o.key?.root, o.key?.scale, o.sr]); if (done.has(k)) return done.get(k); const here = () => renderPart(set, id, o); let p;
  if (typeof Worker === 'undefined' || worker === false) p = here(); else { try { if (!worker) { worker = new Worker(new URL('./own-loops-worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { const w = waits.get(data.id); waits.delete(data.id); data.ok ? w?.ok(data.part) : w?.no(new Error(data.error)); }; worker.onerror = () => { worker = false; for (const w of waits.values()) w.no(new Error('worker')); waits.clear(); }; }
      const i = ++seq; p = new Promise((ok, no) => waits.set(i, { ok, no })).catch(here); worker.postMessage({ id: i, set, part: id, o }); } catch { worker = false; p = here(); } }
  if (done.size > 60) done.delete(done.keys().next().value); done.set(k, p); p.catch(() => done.delete(k)); return p; }
