// shared playing controls (paper controls pack v3): key., pitch bend, arrow preset scroll, help dictionary, crush., synth|vocoder mode.
// pure logic, no dom, so paper, timber and forest import the same maths and the same words. never re-implement per instrument.
import { NOTE_NAMES, SCALES } from './scale.mjs';
import { step } from './presets.mjs';

// ---- help dictionary. one place, keyed by control id. a control without an entry fails paper-11.
export const HELP = {
  'mode-synth': 'synth. vocoder. switches between playing the synth and singing through it. your sound and settings stay as they are.',
  'mode-vocoder': 'synth. vocoder. switches between playing the synth and singing through it. your sound and settings stay as they are.',
  key: 'key. chooses the key the chord pads play in. the chords keep their shape and move together.',
  'key-root': 'key. chooses the key the chord pads play in. the chords keep their shape and move together.',
  'key-mode': 'major or minor. changes the mood of the chord pads. the root stays where it is.',
  bend: 'pitch bend. drag up or down to bend every note. let go and it springs back to centre.',
  'bend-range': 'bend range. how far the wheel bends, in semitones. two is gentle, twelve is a whole octave.',
  crush: 'crush. roughens the whole sound. left is clean, middle is crushed, right is broken and lo-fi.',
  bloom: 'bloom. how far the ink drop opens, and how bright the note is. drag across the drawing to pull it.',
  grain: 'grain. turns the steady sound into a cloud of tiny grains. left is the synth, right is all grain.',
  room: 'room. how much echo and space is around the note.',
  feather: 'feather. how long the drop soaks away after you let go. drag up the drawing for a longer soak.',
  'preset-prev': 'previous sound. the left arrow key does the same.',
  'preset-next': 'next sound. the right arrow key does the same. it wraps round at the end.',
  'preset-name': 'the sound playing now, with its place in the list.',
  help: 'help. on, tap any control to hear what it does instead of playing it. tap again to go back to playing.',
  chord: 'chord pad. press and hold to play this chord. it moves with the key.',
  surprise: 'surprise. makes a new sound by chance, inside musical limits. undo brings the old one back.',
};
export const missingHelp = (ids, dict = HELP) => ids.filter((id) => !dict[id] || !/^[a-z0-9 ,.'\-]+$/.test(dict[id]) || !dict[id].endsWith('.'));

// ---- key. one spelling set (sharps), twelve roots, major or minor. the default is stated by the instrument, not guessed here.
export const KEY_ROOTS = NOTE_NAMES; export const KEY_MODES = ['major', 'minor'];
export const sanitiseKey = (k, def = { root: 'c', mode: 'major' }) => ({ root: KEY_ROOTS.includes(k?.root) ? k.root : def.root, mode: KEY_MODES.includes(k?.mode) ? k.mode : def.mode });
export const keyWords = (k) => `key. ${k.root.replace('#', ' sharp')} ${k.mode}.`;
// six diatonic triads per key (major: I ii iii IV V vi, minor: i III iv v VI VII). shape of each triad is fixed, only the root moves.
const DEG = { major: [[0, 'maj'], [2, 'min'], [4, 'min'], [5, 'maj'], [7, 'maj'], [9, 'min']], minor: [[0, 'min'], [3, 'maj'], [5, 'min'], [7, 'min'], [8, 'maj'], [10, 'maj']] };
const TRI = { maj: [0, 4, 7], min: [0, 3, 7] };
export function chordPads(key, octaveBase = 48) { const r = KEY_ROOTS.indexOf(key.root);
  return DEG[key.mode].map(([d, q]) => { const pc = (r + d) % 12; return { name: `${KEY_ROOTS[pc]}${q === 'min' ? 'm' : ''}`, quality: q, rootPc: pc, midis: TRI[q].map((i) => octaveBase + ((r + d) % 12) + i) }; }); }
export const transposeKey = (k, semis) => ({ root: KEY_ROOTS[(((KEY_ROOTS.indexOf(k.root) + semis) % 12) + 12) % 12], mode: k.mode });
// the beat engine feeds detection in; a manual change always wins. source 'manual' is sticky until the player clears it.
export function keyFromBeat(current, detected, source) { if (source === 'manual' || !detected) return { key: current, source };
  const mode = detected.scale === 'major' ? 'major' : detected.scale === 'minor' ? 'minor' : current.mode; return { key: sanitiseKey({ root: detected.root, mode }, current), source: 'beat' }; }

// ---- pitch bend. wheel position -1..1 -> semitones, spring back, 14-bit midi both ways.
export const BEND_RANGES = [2, 5, 12];
export const clampRange = (r) => (BEND_RANGES.includes(r) ? r : 2);
export const wheelToSemis = (pos, range = 2) => Math.max(-1, Math.min(1, +pos || 0)) * clampRange(range);
export const bendRatio = (semis) => 2 ** (semis / 12);
export const semisToMidi14 = (semis, range = 2) => Math.max(0, Math.min(16383, Math.round(8192 + (semis / clampRange(range)) * 8192)));
export const midi14ToSemis = (v, range = 2) => ((Math.max(0, Math.min(16383, v | 0)) - 8192) / 8192) * clampRange(range);
// changing range while bent keeps the pitch: the wheel position is rescaled so semitones stay identical (clamped to the new reach).
export const rescaleWheel = (pos, oldRange, newRange) => Math.max(-1, Math.min(1, (pos * clampRange(oldRange)) / clampRange(newRange)));
export const springBack = (pos, dtSec, tau = 0.06) => { const v = pos * Math.exp(-dtSec / tau); return Math.abs(v) < 0.002 ? 0 : v; };
export const BEND_RESETS = ['panic', 'preset-change', 'mode-switch', 'page-hide', 'audio-unlock', 'midi-disconnect'];

// ---- arrows. returns an action or null. never while typing / select / focused slider / radio (on, bypass, off) / wheel; never with ctrl, alt or meta.
export function arrowAction(e) { if (e.ctrlKey || e.altKey || e.metaKey) return null; const t = e.target; const tag = (t?.tagName || '').toLowerCase();
  if (['input', 'textarea', 'select'].includes(tag) || t?.isContentEditable || ['slider', 'spinbutton', 'textbox', 'radio'].includes(t?.getAttribute?.('role'))) return null;
  const k = e.key; if (k === 'ArrowRight' || k === 'ArrowLeft') return { type: 'step', dir: k === 'ArrowRight' ? 1 : -1, n: e.shiftKey ? 10 : 1 };
  if (k === 'Home') return { type: 'first' }; if (k === 'End') return { type: 'last' }; return null; }
export function applyArrow(a, len, i) { if (!a) return i; if (a.type === 'first') return 0; if (a.type === 'last') return len - 1; return step(len, i, a.dir * a.n); }
export const positionWords = (i, len, wrapped = false) => `${i + 1} of ${len}.${wrapped ? ' wrapped round.' : ''}`;
export const wrapped = (len, i, dir, n) => (dir > 0 ? i + n >= len : i - n < 0);

// ---- crush. one dial 0..1. clean = true bypass (same array returned, zero work). bits fall 16 -> 3, sample-hold rises 1 -> 24, smooth curve.
export const sanitiseCrush = (v) => { const x = Number(v); return Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0; };
export const crushZone = (a) => { a = sanitiseCrush(a); return a === 0 ? 'clean' : a < 0.2 ? 'grit' : a < 0.7 ? 'crushed' : 'broken'; };
export const crushWords = (a) => `crush. ${Math.round(sanitiseCrush(a) * 100)} percent. ${crushZone(a)}.`;
export function crushParams(a) { a = sanitiseCrush(a); if (a === 0) return { bypass: true, bits: 16, hold: 1 };
  const c = a ** 1.4; return { bypass: false, bits: 16 - 13 * c, hold: 1 + 23 * a ** 2.2 }; }
// process in place-free: returns the input array itself when bypassed. state {n,last} lets a streaming caller keep the hold across blocks.
export function crush(input, a, state = { n: 0, last: 0 }) { const p = crushParams(a); if (p.bypass) return input; const out = new Float32Array(input.length); const lv = 2 ** (p.bits - 1);
  for (let i = 0; i < input.length; i++) { if (state.n <= 0) { state.last = Math.round(Math.max(-1, Math.min(1, input[i])) * lv) / lv; state.n += p.hold; } state.n -= 1; out[i] = state.last; } return out; }

// ---- mode. synth | vocoder. switching touches nothing but the mode: preset, tweaks, key, crush, tempo, help all stay.
export class ModeState { constructor(mode = 'synth') { this.mode = mode; this.listeners = []; }
  set(m) { if (!['synth', 'vocoder'].includes(m) || m === this.mode) return false; this.mode = m; this.listeners.forEach((f) => f(m)); return true; }
  onChange(f) { this.listeners.push(f); } }
export const modeWords = (m) => `${m}. selected.`;
export const SCALES_USED = SCALES;
