// 32 original choir presets: eight hand-set families, four variations each from a seeded generator (mulberry32). no third-party patch data.
import { makePreset } from '../../shared/inkseam/presets.mjs'; import { RANGES, DEFAULTS } from './dsp.mjs';
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const FAMILIES = [
  { words: ['nave', 'vault', 'aisle', 'apse'], tags: ['ah', 'wide'], base: { vowel: 0, size: 6, spread: 18, vib: 0.3, breath: 0.08, bright: 0.5, attack: 220, release: 900 } },
  { words: ['hush', 'veil', 'murmur', 'sigh'], tags: ['oo', 'soft'], base: { vowel: 4, size: 5, spread: 12, vib: 0.2, breath: 0.22, bright: 0.2, attack: 420, release: 1200 } },
  { words: ['glass', 'spire', 'lancet', 'light'], tags: ['ee', 'bright'], base: { vowel: 2, size: 4, spread: 10, vib: 0.35, breath: 0.05, bright: 0.85, attack: 120, release: 700 } },
  { words: ['stone', 'crypt', 'plinth', 'floor'], tags: ['oh', 'dark'], base: { vowel: 3, size: 8, spread: 22, vib: 0.2, breath: 0.1, bright: 0.15, attack: 300, release: 1500 } },
  { words: ['chant', 'psalm', 'office', 'vigil'], tags: ['eh', 'plain'], base: { vowel: 1, size: 3, spread: 8, vib: 0.1, breath: 0.06, bright: 0.4, attack: 60, release: 400 } },
  { words: ['bell', 'tower', 'toll', 'ring'], tags: ['bright', 'short'], base: { vowel: 0.5, size: 2, spread: 6, vib: 0.5, breath: 0.03, bright: 0.95, attack: 15, release: 250 } },
  { words: ['swell', 'tide', 'rise', 'bloom'], tags: ['slow', 'wide'], base: { vowel: 2.5, size: 7, spread: 30, vib: 0.4, breath: 0.15, bright: 0.45, attack: 900, release: 2200 } },
  { words: ['solo', 'cantor', 'voice', 'lone'], tags: ['solo'], base: { vowel: 1.2, size: 1, spread: 0, vib: 0.55, breath: 0.12, bright: 0.6, attack: 90, release: 350 } },
];
export function buildPresets() { const list = [];
  FAMILIES.forEach((f, fi) => f.words.forEach((w, i) => { const r = rng(7000 + fi * 31 + i * 5), p = { ...DEFAULTS, ...f.base };
    if (i) { for (const k of ['vowel', 'spread', 'vib', 'breath', 'bright']) { const [lo, hi] = RANGES[k]; p[k] = Math.min(hi, Math.max(lo, p[k] + (r() - 0.5) * (hi - lo) * 0.2)); } p.attack = Math.min(1500, Math.max(5, p.attack * 2 ** ((r() - 0.5) * 1.5))); p.size = Math.max(1, Math.min(8, p.size + Math.round((r() - 0.5) * 3))); }
    for (const k of Object.keys(p)) if (typeof p[k] === 'number') p[k] = Math.round(p[k] * 1000) / 1000;
    list.push(makePreset({ name: `${w} ${['one', 'two', 'three', 'four'][i]}`, instrument: 'choir', tags: [...f.tags, i ? 'variation' : 'reference'], params: p })); }));
  return list; }
export const PRESETS = buildPresets();
