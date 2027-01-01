// 128 original thread presets, generated from a small table of eight ring characters x sixteen variations. no third-party patch data.
// the variation is a fixed recipe (no Math.random), so the list is the same every time.
import { makePreset } from '../../shared/inkseam/presets.mjs';
const r3 = (x) => Math.round(Math.min(1, Math.max(0, x)) * 1000) / 1000;
// [name, tension, damp, position, width, hardness, bow, simhz, tone, spread, ceiling, rel]
const BASE = [
  ['silk', 0.35, 0.55, 0.3, 0.6, 0.15, 0, 0.35, 0.5, 0.5, 0.5, 0.5], ['wire', 0.9, 0.3, 0.12, 0.1, 0.8, 0, 0.7, 0.8, 0.4, 0.6, 0.5], ['moth', 0.2, 0.7, 0.6, 0.8, 0.05, 0.2, 0.15, 0.3, 0.8, 0.4, 0.7],
  ['hemp', 0.55, 0.45, 0.4, 0.4, 0.4, 0, 0.5, 0.55, 0.5, 0.6, 0.4], ['gut', 0.65, 0.5, 0.2, 0.25, 0.55, 0.5, 0.45, 0.6, 0.3, 0.5, 0.45], ['web', 0.45, 0.25, 0.75, 0.3, 0.3, 0, 0.85, 0.7, 0.9, 0.7, 0.6],
  ['rope', 0.3, 0.8, 0.5, 0.9, 0.7, 0.8, 0.2, 0.35, 0.6, 0.3, 0.3], ['hair', 0.8, 0.2, 0.9, 0.15, 0.2, 0.4, 0.6, 0.9, 0.7, 0.8, 0.8],
];
const VAR = [['.', 0, 0, 0, 0], ['slack', -0.2, 0.1, 0, 0], ['taut', 0.2, -0.1, 0, 0], ['long', 0, -0.2, 0, 0.1], ['short', 0, 0.25, 0, -0.1], ['bowed', 0, 0, 0.5, 0], ['struck', 0, 0, 0, 0], ['wide', 0, 0, 0, 0.2],
  ['narrow', 0, 0, 0, -0.2], ['slow', 0, 0, 0, 0], ['quick', 0, 0, 0, 0], ['dark', 0, 0, 0, 0], ['bright', 0, 0, 0, 0], ['near', 0, 0, 0, 0], ['far', 0, 0, 0, 0], ['wet', 0, 0, 0, 0]];
export const PRESETS = [];
BASE.forEach((b, bi) => VAR.forEach((v, vi) => { const [nm, t, d, bw, w] = [b[0], ...v.slice(1)]; const p = { tension: b[1] + t, damp: b[2] + d, position: b[3], width: b[4] + w, hardness: b[5], bow: b[6] + bw, simhz: b[7], tone: b[8], spread: b[9], ceiling: b[10], rel: b[11] };
  const tag = v[0]; if (tag === 'struck') p.hardness = 0.95; if (tag === 'slow') p.simhz -= 0.3; if (tag === 'quick') p.simhz += 0.3; if (tag === 'dark') p.tone -= 0.3; if (tag === 'bright') p.tone += 0.3; if (tag === 'near') p.position = (p.position + 0.05) % 1; if (tag === 'far') p.position = (p.position + 0.5) % 1; if (tag === 'wet') { p.rel += 0.3; p.spread += 0.3; }
  for (const k in p) p[k] = r3(p[k]); PRESETS.push(makePreset({ name: tag === '.' ? `${nm}` : `${nm} ${tag}`, instrument: 'thread', tags: [nm, p.bow > 0.3 ? 'bowed' : p.hardness > 0.6 ? 'struck' : 'plucked'], params: p })); }));
