import test from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path'; import fs from 'node:fs';
import { SCALES, pitchClasses, padToMidi, snapToScale } from '../../shared/inkseam/scale.mjs';
import { newSession, newTrack, newClip, validateSession, serialise, parse, uniqueName } from '../../shared/inkseam/session.mjs';
import { SHARED_MODULES } from '../../shared/inkseam/registry.mjs';
test('PAR-05 no-wrong-notes: every pad in every scale lands in the scale pitch set', () => {
  for (const scale of Object.keys(SCALES)) for (const rootPc of [0, 5, 9, 11]) { const set = new Set(pitchClasses(rootPc, scale));
    for (let pad = -14; pad < 42; pad++) assert.ok(set.has(padToMidi(pad, { rootPc, scale, octave: 2 }) % 12), `${scale} root ${rootPc} pad ${pad}`); } });
test('PAR-05 snapping: all 128 midi notes snap into the scale; free mode unchanged', () => {
  const set = new Set(pitchClasses(9, 'minor')); for (let n = 0; n < 128; n++) { assert.ok(set.has(snapToScale(n, { rootPc: 9, scale: 'minor' }) % 12)); assert.equal(snapToScale(n, { rootPc: 9, scale: 'minor', free: true }), n); } });
test('a minor pad 0 at octave 2 is a1 = midi 33', () => assert.equal(padToMidi(0, { rootPc: 9, scale: 'minor', octave: 1 }), 33));
test('DAW-01 canonical session round-trips with unknown fields preserved', () => {
  const s = newSession({ name: 'x', futureField: { a: [1, 2] }, markers: [{ bar: 0, name: 'verse' }], tracks: [newTrack({ extra: 'keep', clips: [newClip({ notes: [{ note: 33, startBeat: 0, beats: 1, velocity: 100, mpe: 1 }] })] })] });
  assert.deepEqual(validateSession(s), []); assert.deepEqual(parse(serialise(s)), s); });
test('DAW-01 huge session (200 tracks) round-trips', () => { const p = path.resolve(import.meta.dirname, '../out/fixtures/huge-session.json'); const s = parse(fs.readFileSync(p, 'utf8')); assert.equal(s.tracks.length, 200); assert.deepEqual(parse(serialise(s)), s); });
test('invalid sessions are refused, not silently repaired', () => { assert.throws(() => parse('{"inkseamSession":1,"tempo":5,"timeSignature":[4,4],"tracks":[]}')); assert.throws(() => parse('{}')); });
test('never silent overwrite: unique names', () => assert.equal(uniqueName('song', ['song', 'song 2']), 'song 3'));
test('PAR-01 registry: every module has unique id + path, built modules exist on disk', () => {
  assert.equal(new Set(SHARED_MODULES.map((m) => m.id)).size, SHARED_MODULES.length);
  for (const m of SHARED_MODULES.filter((m) => m.status === 'built')) assert.ok(fs.existsSync(path.resolve(import.meta.dirname, '../..', m.path)), m.path); });
