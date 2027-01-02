// 128 original thread presets: eight ring characters x sixteen stratified variations (shared/inkseam/stratify.mjs). no third-party patch data, no Math.random.
import { makePreset } from '../../shared/inkseam/presets.mjs'; import { stratify } from '../../shared/inkseam/stratify.mjs';
// [name, tension, damp, position, width, hardness, bow, simhz, tone, spread, ceiling, rel]
const BASE = [
  ['silk', 0.35, 0.55, 0.3, 0.6, 0.15, 0, 0.35, 0.5, 0.5, 0.5, 0.5], ['wire', 0.9, 0.3, 0.12, 0.1, 0.8, 0, 0.7, 0.8, 0.4, 0.6, 0.5], ['moth', 0.2, 0.7, 0.6, 0.8, 0.05, 0.2, 0.15, 0.3, 0.8, 0.4, 0.7],
  ['hemp', 0.55, 0.45, 0.4, 0.4, 0.4, 0, 0.5, 0.55, 0.5, 0.6, 0.4], ['gut', 0.65, 0.5, 0.2, 0.25, 0.55, 0.5, 0.45, 0.6, 0.3, 0.5, 0.45], ['web', 0.45, 0.25, 0.75, 0.3, 0.3, 0, 0.85, 0.7, 0.9, 0.7, 0.6],
  ['rope', 0.3, 0.8, 0.5, 0.9, 0.7, 0.8, 0.2, 0.35, 0.6, 0.3, 0.3], ['hair', 0.8, 0.2, 0.9, 0.15, 0.2, 0.4, 0.6, 0.9, 0.7, 0.8, 0.8],
];
const KEYS = ['tension', 'damp', 'position', 'width', 'hardness', 'bow', 'simhz', 'tone', 'spread', 'ceiling', 'rel'];
const WORDS = { tension: ['slack', 'taut'], damp: ['ringing', 'muted'], position: ['near', 'far'], width: ['narrow', 'wide'], hardness: ['soft', 'struck'], bow: ['plucked', 'bowed'], simhz: ['slow', 'quick'], tone: ['dark', 'bright'], spread: ['close', 'wide'], ceiling: ['soft', 'loud'], rel: ['short', 'long'] };
const WIN = { tension: 0.4, damp: 0.4, position: 0.45, width: 0.4, hardness: 0.6, bow: 0.7, simhz: 0.4, tone: 0.45, spread: 0.45, ceiling: 0.35, rel: 0.45 };
const bases = BASE.map((b) => ({ name: b[0], ...Object.fromEntries(KEYS.map((k, i) => [k, b[i + 1]])) }));
export const PRESETS = stratify({ bases, keys: KEYS, words: WORDS, win: WIN }).map((s) => makePreset({ name: s.name, instrument: 'thread', tags: [s.family, s.params.bow > 0.3 ? 'bowed' : s.params.hardness > 0.6 ? 'struck' : 'plucked'], params: { ...s.params, width: Math.min(s.params.width, 0.65) } })); // very wide excitation (>0.65) leaves almost nothing above 160 hz at low notes: inaudible on a phone speaker (rope loud)
