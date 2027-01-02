// every preset set in the repo, with a function that renders one tap of a note at a given midi pitch. used by the silence audit.
import { renderNotes as tear } from '../../tear/engine/dsp.mjs'; import { PRESETS as TEAR } from '../../tear/engine/presets.mjs';
import { renderNotes as choir } from '../../choir/engine/dsp.mjs'; import { PRESETS as CHOIR } from '../../choir/engine/presets.mjs';
import { renderNotes as paper, ready } from '../../paper/engine/voice.mjs'; import { PRESETS as PAPER } from '../../paper/engine/presets.mjs';
const SR = 44100;
const rare = async (n) => { const d = await import(`../../${n}/engine/dsp.mjs`), { PRESETS } = await import(`../../${n}/engine/presets.mjs`); const stone = n === 'stone';
  return { name: n, presets: PRESETS, pitches: stone ? d.PADS.map((x) => x.midi) : [45, 57], render: (p, midi) => d.renderNotes([{ note: midi, startBeat: 0, beats: stone ? 0.1 : 1, velocity: 100 }], p.params, { bpm: 120, bars: stone ? 2 : 1, fold: false, sr: SR }) }; };
export async function instrumentSets() { await ready;
  const sets = [
    { name: 'tear', presets: TEAR, pitches: [45, 57], render: (p, m) => tear([{ note: m, startBeat: 0, beats: 1, velocity: 100 }], p.params, { bpm: 120, bars: 1, fold: false }) },
    { name: 'choir', presets: CHOIR, pitches: [45, 57], render: (p, m) => choir([{ note: m, startBeat: 0, beats: 3 }], p.params, { bpm: 120, bars: 2, fold: false }) },
    { name: 'paper', presets: PAPER, pitches: [45, 57], render: (p, m) => paper([{ note: m, startBeat: 0, beats: 1, velocity: 100 }], p.params, { bpm: 120, bars: 2, fold: false }) }];
  for (const n of ['thread', 'steps', 'timber', 'forest', 'turbulence', 'stone']) sets.push(await rare(n)); return sets; }
