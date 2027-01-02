// 12 original forest presets, set by hand (the wood graphic v2 pack says twelve open presets for tree/forest). no third-party patch data.
// [name, tree 0-5, rain, wind, sun, mist, energy]
import { makePreset } from '../../shared/inkseam/presets.mjs';
const T = [
  ['still oak', 0, 0, 0.1, 0.6, 0.1, 0.5], ['oak in wind', 0, 0.1, 0.7, 0.6, 0.2, 0.6], ['birch morning', 1, 0, 0.3, 0.9, 0.1, 0.7], ['birch shower', 1, 0.6, 0.4, 0.7, 0.3, 0.6],
  ['pine hush', 2, 0.1, 0.2, 0.4, 0.5, 0.3], ['pine gale', 2, 0.3, 0.9, 0.5, 0.2, 0.9], ['willow mist', 3, 0.1, 0.3, 0.3, 0.9, 0.2], ['willow rain', 3, 0.8, 0.4, 0.3, 0.6, 0.4],
  ['rowan berries', 4, 0.2, 0.2, 0.8, 0.1, 0.6], ['rowan frost', 4, 0, 0.5, 1, 0.3, 0.8], ['yew shade', 5, 0, 0.1, 0.2, 0.6, 0.3], ['yew storm', 5, 0.9, 0.8, 0.2, 0.7, 0.7],
];
export const PRESETS = T.map(([name, tree, rain, wind, sun, mist, energy]) => makePreset({ name, instrument: 'forest', tags: [['oak', 'birch', 'pine', 'willow', 'rowan', 'yew'][tree], rain > 0.5 ? 'rain' : wind > 0.6 ? 'wind' : 'calm'], params: { tree, rain, wind, sun, mist, energy } }));
