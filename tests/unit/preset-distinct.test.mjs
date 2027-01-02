// preset distinctness (tear + choir): the same note rendered per preset must sound different. near-identical pairs fail the gate.
import test from 'node:test'; import assert from 'node:assert/strict';
import { renderNotes as tearRender } from '../../tear/engine/dsp.mjs'; import { PRESETS as TEAR } from '../../tear/engine/presets.mjs';
import { renderNotes as choirRender, ChoirVoice } from '../../choir/engine/dsp.mjs'; import { PRESETS as CHOIR } from '../../choir/engine/presets.mjs';
import { describe, nearPairs } from '../helpers/presetdiff.mjs';
const SR = 44100;
test('tear presets: 128 rendered notes, no two near-identical', () => {
  const d = TEAR.map((p) => describe(tearRender([{ note: 45, startBeat: 0, beats: 1, velocity: 100 }], p.params, { bpm: 120, bars: 1, fold: false }), SR));
  const bad = nearPairs(d, TEAR.map((p) => p.name), 0.9); assert.deepEqual(bad, [], 'near-identical tear presets: ' + JSON.stringify(bad));
  const sig = new Set(TEAR.map((p) => JSON.stringify(Object.entries(p.params).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 20) / 20 : v])))); assert.ok(sig.size >= 126, 'parameter sets collapse: ' + sig.size);
});
test('choir presets: 32 rendered chords, no two near-identical', () => {
  const d = CHOIR.map((p) => describe(choirRender([{ note: 57, startBeat: 0, beats: 3 }], p.params, { bpm: 120, bars: 2, fold: false }), SR, { from: Math.floor(SR * 1.2), len: Math.floor(SR * 0.5) }));
  const bad = nearPairs(d, CHOIR.map((p) => p.name), 1.5); assert.deepEqual(bad, [], 'near-identical choir presets: ' + JSON.stringify(bad));
});
test('choir: a held note sustains without gaps or steps while others are played and released', () => {
  const v = new ChoirVoice(SR, CHOIR[0].params); v.noteOn(66); const out = new Float32Array(SR * 3); let pos = 0;
  for (let k = 0; k < 24; k++) { const n = Math.floor(SR * 3 / 24); if (k % 2 === 0) v.noteOn(40 + (k * 7) % 20); else v.noteOff(40 + ((k - 1) * 7) % 20); v.process(out, pos, n); pos += n; }
  assert.ok(v.active.includes(66), 'held note was stolen'); let peak = 0, maxStep = 0; for (let i = SR * 0.5 | 0; i < out.length; i++) { peak = Math.max(peak, Math.abs(out[i])); maxStep = Math.max(maxStep, Math.abs(out[i] - out[i - 1])); }
  assert.ok(peak > 0.02 && peak < 1.2 && maxStep < 0.35, `peak ${peak} step ${maxStep}`);
});
test('choir cpu: worst case (10 notes x 8 singers) renders far faster than realtime', () => {
  const v = new ChoirVoice(SR, { ...CHOIR[0].params, size: 8 }); for (let i = 0; i < 10; i++) v.noteOn(48 + i * 2); const out = new Float32Array(128); const blocks = SR * 2 / 128, t = performance.now();
  for (let b = 0; b < blocks; b++) { out.fill(0); v.process(out, 0, 128); } const ms = performance.now() - t; console.log(`choir worst case: ${(ms / 2000).toFixed(3)}x realtime load`);
  assert.ok(ms / 2000 < 0.12, `load ${(ms / 2000).toFixed(3)} of realtime`);
});
