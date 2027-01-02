// the four bus panels, listed once. the rack, the worklet, the export renderer and the hotkeys all read this list, so a panel is the same everywhere.
import { bloom, StereoBloom, BLOOM_PRESETS, BLOOM_HELP } from './bloom.mjs'; import { pocket, StereoPocket, POCKET_PRESETS, POCKET_HELP } from './pocket.mjs'; import { peel, StereoPeel, peelLatency, PEEL_PRESETS, PEEL_HELP } from './peel.mjs'; import { unmix, StereoUnmix, UNMIX_PRESETS, UNMIX_HELP } from './unmix.mjs';
const none = () => 0; // macros show first. x and y are what a drag across the drawing moves.
export const BUS = {
  bloom: { ...bloom, Stage: StereoBloom, latency: none, presets: BLOOM_PRESETS, help: BLOOM_HELP, macros: ['push', 'warmth', 'bloom'], depth: ['tone', 'mix'], x: 'push', y: 'bloom' },
  pocket: { ...pocket, Stage: StereoPocket, latency: none, presets: POCKET_PRESETS, help: POCKET_HELP, macros: ['pocket', 'pull', 'elastic'], depth: ['swing', 'lean'], x: 'pocket', y: 'pull' },
  peel: { ...peel, Stage: StereoPeel, latency: peelLatency, presets: PEEL_PRESETS, help: PEEL_HELP, macros: ['peel', 'deharsh', 'layers'], depth: ['sifts', 'mix'], x: 'peel', y: 'deharsh' },
  unmix: { ...unmix, Stage: StereoUnmix, latency: none, presets: UNMIX_PRESETS, help: UNMIX_HELP, macros: ['unmix', 'centre', 'wide'], depth: ['tilt', 'spread', 'gate'], x: 'wide', y: 'centre' } };
export const BUS_NAMES = Object.keys(BUS);
export const busSnapshot = () => Object.fromEntries(BUS_NAMES.map((n) => [n, BUS[n].snapshot()]));
export const applyBusSnapshot = (s) => { for (const n of BUS_NAMES) if (s?.[n]) BUS[n].apply(s[n]); };
