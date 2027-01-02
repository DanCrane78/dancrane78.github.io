// forty eight finds: twelve objects, four ways to wake each one. written by hand. six boxes of eight for the kit.
import { clean } from './dsp.mjs'; const P = (name, object, exciter, tune, ring, hard, o = {}) => ({ name, instrument: 'hollow', tags: o.tags || [exciter], params: clean({ object, exciter, tune, ring, hard, ...o }) });
export const PRESETS = [
  P('ribbed bowl', 0, 'tap', 0, 0.72, 0.5), P('bowl of gravel', 0, 'pebbles', -5, 0.45, 0.6, { buzz: 0.2 }), P('bowl, bent', 0, 'tap', -12, 0.5, 0.8, { warp: 0.9 }), P('bowl, rubbed', 0, 'bow', 7, 0.8, 0.35),
  P('fork on a plate', 1, 'tap', 0, 0.8, 0.6), P('fork and spring', 1, 'chirp', -7, 0.4, 0.5, { spring: 0.9 }), P('plate, brushed', 1, 'brush', 5, 0.35, 0.7), P('humming fork', 1, 'felt', -12, 0.85, 0.3, { buzz: 0.75 }),
  P('spiral shell', 2, 'tap', 0, 0.45, 0.45), P('shell, breathing', 2, 'scrape', -7, 0.5, 0.4), P('sand in a shell', 2, 'crackle', 7, 0.25, 0.8, { rattle: 0.5 }), P('shell drum', 2, 'felt', -19, 0.3, 0.5, { warp: 0.6 }),
  P('torn cymbal', 3, 'tap', 0, 0.75, 0.9), P('torn cymbal, dry', 3, 'brush', 12, 0.2, 0.9), P('rip', 3, 'scrape', 5, 0.55, 0.95, { buzz: 0.3 }), P('low tear', 3, 'felt', -7, 0.7, 0.6, { warp: 0.5, rattle: 0.25 }),
  P('hollow knot', 4, 'tap', 0, 0.6, 0.7), P('knot of pipes', 4, 'chirp', -12, 0.55, 0.3, { warp: 0.35 }), P('knot and tin', 4, 'tap', 9, 0.3, 0.85, { spring: 0.7 }), P('knot, rattling', 4, 'pebbles', 3, 0.55, 0.35),
  P('leaf gong', 5, 'felt', 0, 0.85, 0.55), P('leaf, struck hard', 5, 'tap', 3, 0.65, 0.95, { warp: 0.75 }), P('dry leaf', 5, 'crackle', 12, 0.15, 0.7), P('leaf on a wire', 5, 'bow', -3, 0.6, 0.6, { spring: 0.5 }),
  P('one sided ribbon', 6, 'tap', 0, 0.55, 0.55), P('ribbon snare', 6, 'crackle', 0, 0.28, 0.95, { buzz: 0.6, spring: 0.35 }), P('ribbon, pulled', 6, 'chirp', 5, 0.5, 0.8, { warp: 1 }), P('long ribbon', 6, 'felt', -12, 0.9, 0.25),
  P('square horn', 7, 'tap', 0, 0.65, 0.4), P('horn, coughing', 7, 'scrape', -10, 0.3, 0.6, { buzz: 0.5 }), P('horn bell', 7, 'tap', 14, 0.7, 0.75), P('horn kick', 7, 'felt', -24, 0.32, 0.7, { warp: 0.85 }),
  P('pleated sheet', 8, 'brush', 0, 0.4, 0.8), P('folded clap', 8, 'crackle', 5, 0.08, 1), P('sheet lightning', 8, 'chirp', -8, 0.6, 1, { rattle: 0.6 }), P('sheet, shaken', 8, 'pebbles', 10, 0.18, 0.9, { buzz: 0.4 }),
  P('stone with a hole', 9, 'tap', 0, 0.3, 0.7), P('two pebbles', 9, 'tap', 12, 0.12, 1, { rattle: 0.7 }), P('stone, singing', 9, 'bow', -5, 0.75, 0.5, { buzz: 0.25 }), P('stone in a tin', 9, 'chirp', -12, 0.22, 0.6, { spring: 1 }),
  P('uneven comb', 10, 'tap', 0, 0.5, 0.6), P('comb, run along', 10, 'scrape', 7, 0.4, 0.75), P('comb and bridge', 10, 'felt', -5, 0.62, 0.8, { buzz: 1 }), P('comb teeth', 10, 'crackle', -12, 0.5, 0.45, { rattle: 0.3 }),
  P('slatted lantern', 11, 'tap', 0, 0.5, 0.5), P('lantern, swinging', 11, 'pebbles', -9, 0.7, 0.25, { spring: 0.25 }), P('lantern frame', 11, 'brush', 9, 0.55, 0.5, { spring: 0.5 }), P('lantern drum', 11, 'felt', -14, 0.25, 0.35, { warp: 0.4, buzz: 0.35 }),
];
const B = (name, list) => ({ name, pads: list.map((n) => { const i = PRESETS.findIndex((p) => p.name === n); if (i < 0) throw new Error(`no find called ${n}`); return i; }) }); // pad order matches stone.: low drum, snap, tick, shut, open, low tom, high tom, clap
export const BOXES = [
  B('first box', ['horn kick', 'ribbon snare', 'two pebbles', 'folded clap', 'torn cymbal', 'shell drum', 'hollow knot', 'comb teeth']), B('tin box', ['lantern drum', 'knot and tin', 'comb teeth', 'sheet, shaken', 'plate, brushed', 'fork and spring', 'stone in a tin', 'sand in a shell']),
  B('warped box', ['bowl, bent', 'leaf, struck hard', 'stone with a hole', 'dry leaf', 'sheet lightning', 'knot of pipes', 'ribbon, pulled', 'folded clap']), B('slow box', ['long ribbon', 'low tear', 'horn bell', 'plate, brushed', 'leaf gong', 'humming fork', 'ribbed bowl', 'shell, breathing']),
  B('rattle box', ['bowl of gravel', 'comb teeth', 'two pebbles', 'sand in a shell', 'rip', 'lantern, swinging', 'knot, rattling', 'sheet, shaken']), B('rubbed box', ['horn, coughing', 'comb, run along', 'dry leaf', 'torn cymbal, dry', 'stone, singing', 'bowl, rubbed', 'leaf on a wire', 'rip']),
];
