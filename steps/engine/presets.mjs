// 128 original steps presets, generated from a small table of eight staircase characters x sixteen recipes. no third-party patch data, no random.
import { makePreset } from '../../shared/inkseam/presets.mjs';
const r3 = (x) => Math.round(Math.min(1, Math.max(0, x)) * 1000) / 1000;
// [name, tilt, count, parity, focus, peak, morph, drift, rate, tone, spread, atk, rel]
const BASE = [
  ['stair', 0.45, 0.5, 0.1, 0.25, 0.3, 0.1, 0.2, 0.3, 0.75, 0.5, 0.1, 0.4], ['tread', 0.3, 0.3, 0.5, 0.15, 0.5, 0.05, 0.1, 0.2, 0.6, 0.4, 0.05, 0.3], ['riser', 0.7, 0.8, 0.0, 0.6, 0.4, 0.2, 0.3, 0.4, 0.9, 0.6, 0.15, 0.45],
  ['landing', 0.25, 0.4, 0.3, 0.3, 0.2, 0.5, 0.4, 0.15, 0.55, 0.7, 0.4, 0.6], ['flight', 0.55, 0.6, 0.0, 0.45, 0.6, 0.15, 0.6, 0.55, 0.8, 0.5, 0.2, 0.4], ['newel', 0.2, 0.2, 0.7, 0.1, 0.3, 0.3, 0.1, 0.1, 0.5, 0.3, 0.1, 0.5],
  ['rail', 0.6, 0.9, 0.2, 0.8, 0.7, 0.05, 0.5, 0.7, 0.95, 0.8, 0.05, 0.25], ['attic', 0.35, 0.45, 0.4, 0.5, 0.35, 0.7, 0.3, 0.25, 0.65, 0.9, 0.5, 0.7],
];
const VAR = [['.'], ['hollow', { parity: 0.6 }], ['bright', { tilt: 0.3, tone: 0.15 }], ['dark', { tilt: -0.3, tone: -0.3 }], ['glass', { morph: 0.6 }], ['hard', { morph: -1, count: 0.2 }], ['moving', { drift: 0.5, rate: 0.2 }], ['still', { drift: -1 }],
  ['slow', { rate: -0.2, drift: 0.3 }], ['wide', { spread: 0.4 }], ['narrow', { spread: -0.4 }], ['sparse', { count: -0.4 }], ['dense', { count: 0.4 }], ['pluck', { atk: -1, rel: -0.2 }], ['swell', { atk: 0.5 }], ['long', { rel: 0.4 }]];
const KEYS = ['tilt', 'count', 'parity', 'focus', 'peak', 'morph', 'drift', 'rate', 'tone', 'spread', 'atk', 'rel'];
export const PRESETS = [];
BASE.forEach((b) => VAR.forEach(([tag, d = {}]) => { const p = {}; KEYS.forEach((k, i) => { p[k] = b[i + 1]; }); for (const k in d) p[k] = p[k] + d[k]; for (const k of KEYS) p[k] = r3(p[k]);
  PRESETS.push(makePreset({ name: tag === '.' ? b[0] : `${b[0]} ${tag}`, instrument: 'steps', tags: [b[0], p.morph > 0.5 ? 'glassy' : p.parity > 0.5 ? 'hollow' : 'stepped'], params: p })); }));
