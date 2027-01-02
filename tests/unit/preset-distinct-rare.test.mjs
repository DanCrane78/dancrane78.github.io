// preset distinctness for the rare engines: the same note rendered per preset must sound different. near-identical pairs fail the gate.
import test from 'node:test'; import assert from 'node:assert/strict';
import { describe, nearPairs } from '../helpers/presetdiff.mjs';
const SR = 44100;
const SETS = [['thread', 128], ['steps', 128], ['timber', 24], ['forest', 12], ['turbulence', 8], ['stone', 128]];
for (const [n, count] of SETS) test(`${n} presets: ${count} rendered notes, no two near-identical`, async () => {
  const d = await import(`../../${n}/engine/dsp.mjs`), { PRESETS } = await import(`../../${n}/engine/presets.mjs`); const stone = n === 'stone';
  assert.equal(PRESETS.length, count); assert.equal(new Set(PRESETS.map((p) => p.name)).size, count, 'names are unique');
  const ds = PRESETS.map((p) => describe(d.renderNotes([{ note: stone ? 36 : 57, startBeat: 0, beats: stone ? 0.1 : 1, velocity: 100 }], p.params, { bpm: 120, bars: stone ? 2 : 1, fold: false, sr: SR }), SR));
  const bad = nearPairs(ds, PRESETS.map((p) => p.name), 1.5); assert.deepEqual(bad, [], `near-identical ${n} presets: ` + JSON.stringify(bad));
});
test('no artist, band, song or genre names in any preset name', async () => {
  const banned = /\b(acid|303|tb-?303|jazz|techno|house|dubstep|metal|punk|rock|hip ?hop|trance|daft|kraftwerk|aphex|prince|bowie|beatles)\b/i;
  for (const [n] of SETS) { const { PRESETS } = await import(`../../${n}/engine/presets.mjs`); for (const p of PRESETS) assert.ok(!banned.test(p.name), `${n}: ${p.name}`); }
});
