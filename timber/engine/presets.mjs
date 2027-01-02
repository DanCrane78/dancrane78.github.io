// 24 original timber presets, set by hand (the wood graphic v2 pack asks for 24). no third-party patch data.
// [name, material 0-7, exciter, pos, bright, damp, pressure, attack]
import { makePreset } from '../../shared/inkseam/presets.mjs';
const T = [
  ['split log', 0, 'pluck', 0.3, 0.6, 1, 0.6, 0.15], ['dry plank', 0, 'pluck', 0.15, 0.8, 0.6, 0.6, 0.1], ['oak hollow', 0, 'pluck', 0.45, 0.35, 1.8, 0.6, 0.1], ['cello bow', 0, 'bow', 0.2, 0.4, 1, 0.7, 0.35],
  ['window', 1, 'pluck', 0.3, 0.85, 1, 0.6, 0.1], ['glass bow', 1, 'bow', 0.25, 0.7, 1, 0.55, 0.5], ['winter pane', 1, 'breath', 0.3, 0.8, 1.5, 0.5, 0.4], ['thin rim', 1, 'pluck', 0.1, 0.5, 2.4, 0.6, 0.1],
  ['wire', 2, 'pluck', 0.12, 0.7, 1, 0.6, 0.1], ['steel bow', 2, 'bow', 0.3, 0.5, 0.8, 0.65, 0.4], ['rail', 2, 'pluck', 0.4, 0.9, 1.4, 0.6, 0.1], ['fine cable', 2, 'breath', 0.2, 0.6, 1, 0.45, 0.3],
  ['cracked ice', 3, 'pluck', 0.3, 0.8, 1, 0.6, 0.1], ['frozen bow', 3, 'bow', 0.2, 0.6, 1.2, 0.6, 0.45], ['thaw breath', 3, 'breath', 0.35, 0.5, 1, 0.5, 0.5],
  ['gut string', 4, 'pluck', 0.25, 0.5, 1, 0.6, 0.1], ['soft gut bow', 4, 'bow', 0.2, 0.3, 1.2, 0.6, 0.3], ['low gut', 4, 'pluck', 0.45, 0.25, 0.7, 0.6, 0.1],
  ['bamboo tap', 5, 'pluck', 0.2, 0.55, 1, 0.6, 0.1], ['bamboo flute', 5, 'breath', 0.3, 0.45, 1, 0.55, 0.2], ['reed bow', 5, 'bow', 0.12, 0.7, 0.8, 0.5, 0.12],
  ['bronze bell', 6, 'pluck', 0.2, 0.7, 1.2, 0.6, 0.1], ['bronze bow', 6, 'bow', 0.12, 0.35, 1.4, 0.7, 0.3], ['quarry stone', 7, 'pluck', 0.3, 0.5, 1, 0.6, 0.1],
];
export const PRESETS = T.map(([name, material, exciter, pos, bright, damp, pressure, attack]) => makePreset({ name, instrument: 'timber', tags: [exciter, ['wood', 'glass', 'steel', 'ice', 'gut', 'bamboo', 'bronze', 'stone'][material]], params: { material, exciter, pos, bright, damp, pressure, attack } }));
