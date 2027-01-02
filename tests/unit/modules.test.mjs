import test from 'node:test'; import assert from 'node:assert/strict';
import { fitToBars, wavBytes, midiBytes, parseMidi, exportName, manifest, barSamples } from '../../shared/inkseam/export.mjs';
import { Recorder, nextBarStart } from '../../shared/inkseam/recording.mjs';
import { makePreset, parsePreset, serialisePreset, search, step, AB } from '../../shared/inkseam/presets.mjs';
import { HOTKEYS, dropdown, match, label } from '../../shared/inkseam/hotkeys.mjs';
import { PANELS, defaultPanelState, routeFor, setSlot } from '../../shared/inkseam/panels.mjs';
import { creditsHtml, STATES } from '../../shared/inkseam/platform.mjs';
import { parseWav } from '../helpers/dsp.mjs'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
test('PAR-09 wav is bar-exact for 1/2/4 bars and peak <= -1 dbfs', () => { for (const bars of [1, 2, 4]) for (const bpm of [90, 120, 133]) {
  const x = new Float32Array(44100 * 20).fill(0.99); const w = fitToBars(x, { bpm, bars }); assert.equal(w.length, barSamples(bpm, bars));
  const p = path.join(os.tmpdir(), `t${bars}${bpm}.wav`); fs.writeFileSync(p, wavBytes(w)); const r = parseWav(p);
  assert.ok(Math.abs(r.duration - bars * 240 / bpm) < 0.005); assert.ok(r.peak <= 0.892); } });
test('PAR-09 midi parse-back: tempo, notes, and exact bar length', () => {
  const notes = [{ note: 33, startBeat: 0, beats: 1, velocity: 100 }, { note: 36, startBeat: 2.5, beats: 0.5, velocity: 80 }];
  const m = parseMidi(midiBytes(notes, { bpm: 120, bars: 2 })); assert.equal(Math.round(m.bpm), 120); assert.equal(m.endBeat, 8); assert.deepEqual(m.notes, notes); });
test('export names carry bpm + key; manifest lists losses', () => { assert.equal(exportName({ instrument: 'tear', bpm: 120, root: 'a', scale: 'minor', bars: 4, ext: 'wav' }), 'tear_120bpm_a-minor_4bars.wav');
  assert.equal(manifest({ tempo: 120, key: {} }, [], ['mpe']).loss[0].what, 'mpe'); });
test('PAR-06 recorder starts on next bar line, clips to take length, undo/redo', () => {
  assert.equal(nextBarStart(4), 4); assert.equal(nextBarStart(4.01), 8); const r = new Recorder(); r.arm(5.2, 2);
  assert.equal(r.note(7, { note: 33, beats: 1 }), false); assert.equal(r.note(8.5, { note: 33, beats: 20 }), true); assert.equal(r.note(16, { note: 33, beats: 1 }), false);
  const t = r.stop(); assert.equal(t.notes[0].startBeat, 0.5); assert.equal(t.notes[0].beats, 7.5); assert.ok(r.undo()); assert.ok(r.redo()); assert.throws(() => r.arm(0, 3)); });
test('PAR-07 preset format round-trips, search + wrap', () => { const p = makePreset({ name: 'wet wire', tags: ['bass', 'acid'], params: { cutoff: 0.4 } });
  assert.deepEqual(parsePreset(serialisePreset(p)), p); assert.throws(() => parsePreset('{}')); assert.equal(search([p], 'wire acid').length, 1); assert.equal(search([p], 'nope').length, 0);
  assert.equal(step(5, 4, 1), 0); assert.equal(step(5, 0, -1), 4); const ab = new AB(p); ab.toggle(); assert.equal(ab.cur, 'b'); });
test('PAR-10 hotkeys: unique ids and keys, mac vs other labels, matcher', () => { assert.equal(new Set(HOTKEYS.map((h) => h.keys)).size, HOTKEYS.length);
  assert.equal(label('mod+z', true), '⌘z'); assert.equal(label('mod+z', false), 'ctrl+z'); assert.equal(dropdown(true).length, HOTKEYS.length);
  assert.ok(match({ key: 'z', metaKey: true, ctrlKey: false, shiftKey: false }, 'mod+z')); assert.ok(!match({ key: 'z', metaKey: true, ctrlKey: false, shiftKey: true }, 'mod+z')); });
test('PAR-11 panel slots: fixed order, all default to true bypass', () => { assert.deepEqual(PANELS.bus, ['bloom', 'pocket', 'peel', 'unmix']); const s = defaultPanelState();
  for (const g of Object.values(s)) for (const x of g) assert.equal(routeFor(x), 'bypass'); setSlot(s, 'effects', 'space', { bypass: false, amount: 0.5 }); assert.equal(routeFor(s.effects[2]), 'process'); assert.throws(() => setSlot(s, 'bus', 'x', {})); });
test('PAR-12 platform: credits escape html, states have roles', () => { assert.ok(!creditsHtml([{ item: '<b>', source: 's', licence: 'l' }]).includes('<b>')); assert.equal(STATES.error('export', 'try again').role, 'alert'); });
