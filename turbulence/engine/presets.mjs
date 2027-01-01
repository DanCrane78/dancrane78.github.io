// eight original turbulence presets, written out by hand from the sine map. no third-party patch data, no random.
import { makePreset } from '../../shared/inkseam/presets.mjs';
// [name, tag, drive, iter, bias, fold, tone, spread, atk, rel]
const T = [
  ['calm', 'smooth', 0.2, 0.0, 0.0, 0.2, 0.6, 0.3, 0.1, 0.4], ['ripple', 'smooth', 0.38, 0.2, 0.0, 0.3, 0.8, 0.4, 0.1, 0.4], ['eddy', 'folded', 0.55, 0.35, 0.2, 0.5, 0.8, 0.5, 0.15, 0.5], ['swirl', 'folded', 0.65, 0.5, 0.0, 0.6, 0.75, 0.7, 0.3, 0.6],
  ['gust', 'bright', 0.75, 0.3, 0.3, 0.4, 1.0, 0.5, 0.05, 0.3], ['shear', 'bright', 0.85, 0.6, 0.1, 0.8, 0.9, 0.8, 0.05, 0.35], ['churn', 'wild', 0.9, 0.85, 0.4, 0.7, 0.7, 0.6, 0.1, 0.5], ['storm', 'wild', 1.0, 1.0, 0.5, 1.0, 0.85, 1.0, 0.2, 0.7],
];
const KEYS = ['drive', 'iter', 'bias', 'fold', 'tone', 'spread', 'atk', 'rel'];
export const PRESETS = T.map((b) => { const p = {}; KEYS.forEach((k, i) => { p[k] = b[i + 2]; }); return makePreset({ name: b[0], instrument: 'turbulence', tags: [b[1]], params: p }); });
