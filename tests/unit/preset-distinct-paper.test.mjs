// paper pilot presets: the same chord rendered per preset must sound different; near-identical pairs fail.
import test from 'node:test'; import assert from 'node:assert/strict';
import { describe, nearPairs } from '../helpers/presetdiff.mjs'; import { PilotSynth } from '../../paper/engine/voice.mjs'; import { PRESETS } from '../../paper/engine/presets.mjs';
const SR = 44100;
test('paper presets: rendered chord per preset, no two near-identical', () => {
  const ds = PRESETS.map((p) => { const s = new PilotSynth(SR, p.params); [45, 52, 57].forEach((n) => s.noteOn(n)); const out = new Float32Array(SR); s.process(out, 0, SR / 2); s.allOff(); s.process(out, SR / 2, SR); return describe(out, SR); });
  assert.equal(new Set(PRESETS.map((p) => p.name)).size, PRESETS.length);
  const bad = nearPairs(ds, PRESETS.map((p) => p.name), 2.0); console.log('paper presets', PRESETS.length, 'near pairs', bad.length, JSON.stringify(bad));
  assert.deepEqual(bad, []);
});
test('paper presets: crush stays clean by default, no artist or genre names', () => { for (const p of PRESETS) { assert.equal(p.params.crush, undefined); assert.ok(!/\b(acid|techno|house|jazz|rock|metal|punk)\b/i.test(p.name)); } });
