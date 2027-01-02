// 128 original steps presets, eight staircase characters x sixteen stratified variations (shared/inkseam/stratify.mjs). no third-party patch data, no random.
import { makePreset } from '../../shared/inkseam/presets.mjs'; import { stratify } from '../../shared/inkseam/stratify.mjs';
// [name, tilt, count, parity, focus, peak, morph, drift, rate, tone, spread, atk, rel]
const BASE = [
  ['stair', 0.45, 0.5, 0.1, 0.25, 0.3, 0.1, 0.2, 0.3, 0.75, 0.5, 0.1, 0.4], ['tread', 0.3, 0.3, 0.5, 0.15, 0.5, 0.05, 0.1, 0.2, 0.6, 0.4, 0.05, 0.3], ['riser', 0.7, 0.8, 0.0, 0.6, 0.4, 0.2, 0.3, 0.4, 0.9, 0.6, 0.15, 0.45],
  ['landing', 0.25, 0.4, 0.3, 0.3, 0.2, 0.5, 0.4, 0.15, 0.55, 0.7, 0.4, 0.6], ['flight', 0.55, 0.6, 0.0, 0.45, 0.6, 0.15, 0.6, 0.55, 0.8, 0.5, 0.2, 0.4], ['newel', 0.2, 0.2, 0.7, 0.1, 0.3, 0.3, 0.1, 0.1, 0.5, 0.3, 0.1, 0.5],
  ['rail', 0.68, 0.9, 0.2, 0.8, 0.7, 0.05, 0.5, 0.7, 0.95, 0.8, 0.05, 0.25], ['attic', 0.35, 0.45, 0.4, 0.5, 0.35, 0.7, 0.3, 0.25, 0.65, 0.9, 0.5, 0.7],
];
const KEYS = ['tilt', 'count', 'parity', 'focus', 'peak', 'morph', 'drift', 'rate', 'tone', 'spread', 'atk', 'rel'];
const WORDS = { tilt: ['dark', 'bright'], count: ['sparse', 'dense'], parity: ['full', 'hollow'], focus: ['low', 'high'], peak: ['flat', 'peaked'], morph: ['hard', 'glass'], drift: ['still', 'moving'], rate: ['slow', 'quick'], tone: ['dull', 'clear'], spread: ['narrow', 'wide'], atk: ['pluck', 'swell'], rel: ['short', 'long'] };
const WIN = { tilt: 0.4, count: 0.45, parity: 0.5, focus: 0.5, peak: 0.45, morph: 0.6, drift: 0.5, rate: 0.4, tone: 0.4, spread: 0.45, atk: 0.4, rel: 0.4 };
const bases = BASE.map((b) => ({ name: b[0], ...Object.fromEntries(KEYS.map((k, i) => [k, b[i + 1]])) }));
export const PRESETS = stratify({ bases, keys: KEYS, words: WORDS, win: WIN }).map((s) => makePreset({ name: s.name, instrument: 'steps', tags: [s.family, s.params.morph > 0.5 ? 'glassy' : s.params.parity > 0.5 ? 'hollow' : 'stepped'], params: s.params }));
