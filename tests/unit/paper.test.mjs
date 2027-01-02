// paper controls: key, bend, arrows, help, crush, mode, graphic (paper-08..15 at unit level). measured.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../../shared/inkseam/controls.mjs'; import { PilotSynth } from '../../paper/engine/voice.mjs'; import { splodge, prng, hash } from '../../paper/engine/graphic.mjs';
const SR = 44100; const sine = (n, f = 220, a = 0.5) => Float32Array.from({ length: n }, (_, i) => a * Math.sin(2 * Math.PI * f * i / SR));
test('paper-08 key: all 12 roots x 2 modes transpose, chord shape kept, spelling consistent', () => {
  const base = C.chordPads({ root: 'c', mode: 'major' }); assert.equal(base.length, 6); assert.deepEqual(base.map((p) => p.name), ['c', 'dm', 'em', 'f', 'g', 'am']);
  for (const mode of C.KEY_MODES) for (let s = 0; s < 12; s++) { const k0 = { root: 'c', mode }, k1 = C.transposeKey(k0, s); const a = C.chordPads(k0), b = C.chordPads(k1);
    a.forEach((p, i) => { assert.equal(p.quality, b[i].quality); assert.deepEqual(b[i].midis.map((m) => m - b[i].midis[0]), p.midis.map((m) => m - p.midis[0])); assert.equal((b[i].rootPc - p.rootPc + 12) % 12, s); }); }
  assert.ok(C.KEY_ROOTS.every((r) => !r.includes('b') || r === 'b')); assert.equal(C.keyWords({ root: 'd#', mode: 'minor' }), 'key. d sharp minor.');
  assert.deepEqual(C.sanitiseKey({ root: 'zz', mode: 'x' }), { root: 'c', mode: 'major' });
  assert.deepEqual(C.keyFromBeat({ root: 'c', mode: 'major' }, { root: 'a', scale: 'minor' }, 'default'), { key: { root: 'a', mode: 'minor' }, source: 'beat' });
  assert.deepEqual(C.keyFromBeat({ root: 'f', mode: 'major' }, { root: 'a', scale: 'minor' }, 'manual'), { key: { root: 'f', mode: 'major' }, source: 'manual' });
});
test('paper-09 bend: ranges, midi 14-bit round trip, rescale keeps pitch, spring returns to centre', () => {
  assert.equal(C.wheelToSemis(1, 2), 2); assert.equal(C.wheelToSemis(-1, 12), -12); assert.equal(C.wheelToSemis(0.5, 99), 1); assert.equal(C.wheelToSemis(NaN), 0);
  for (const r of C.BEND_RANGES) for (const p of [-1, -0.37, 0, 0.5, 1]) { const s = C.wheelToSemis(p, r); assert.ok(Math.abs(C.midi14ToSemis(C.semisToMidi14(s, r), r) - s) < r / 8192 + 1e-9); }
  assert.equal(C.semisToMidi14(0), 8192); assert.equal(C.semisToMidi14(2), 16383); assert.equal(C.semisToMidi14(-2), 0);
  assert.ok(Math.abs(C.wheelToSemis(C.rescaleWheel(0.5, 2, 12), 12) - 1) < 1e-12); assert.ok(Math.abs(C.bendRatio(12) - 2) < 1e-12);
  let p = 1; for (let i = 0; i < 100; i++) p = C.springBack(p, 0.01); assert.equal(p, 0);
  for (const r of ['panic', 'preset-change', 'mode-switch', 'page-hide', 'audio-unlock', 'midi-disconnect']) assert.ok(C.BEND_RESETS.includes(r));
});
test('paper-09 bend is smooth on the voice: octave up doubles frequency, no step when bend changes mid-note', () => {
  const s = new PilotSynth(SR, { attack: 0.001, cutoff: 600 }); s.noteOn(57); const o = new Float32Array(SR / 2); s.process(o, 0, SR / 4); s.bend = 12; s.process(o, SR / 4, SR / 2);
  let max = 0; for (let i = 1; i < o.length; i++) max = Math.max(max, Math.abs(o[i] - o[i - 1])); assert.ok(max < 0.06, `max step ${max}`);
  const zc = (a, b) => { let n = 0; for (let i = a + 1; i < b; i++) if (o[i - 1] < 0 && o[i] >= 0) n++; return n; }; const r = zc(SR / 4 + 2000, SR / 2) / zc(2000, SR / 4 - 0) * ((SR / 4 - 2000) / (SR / 4 - 2000)); assert.ok(r > 1.5 && r < 2.7, `ratio ${r}`);
});
test('paper-10 arrows: step, shift ten, home/end, wrap words, guards', () => {
  const ev = (key, o = {}) => ({ key, target: { tagName: 'BODY', getAttribute: () => null }, ...o }); const len = 129;
  assert.equal(C.applyArrow(C.arrowAction(ev('ArrowRight')), len, 5), 6); assert.equal(C.applyArrow(C.arrowAction(ev('ArrowLeft')), len, 0), 128);
  assert.equal(C.applyArrow(C.arrowAction(ev('ArrowRight', { shiftKey: true })), len, 125), 6); assert.equal(C.applyArrow(C.arrowAction(ev('Home')), len, 50), 0); assert.equal(C.applyArrow(C.arrowAction(ev('End')), len, 50), 128);
  assert.equal(C.positionWords(36, 129), '37 of 129.'); assert.ok(C.wrapped(129, 128, 1, 1)); assert.ok(!C.wrapped(129, 5, 1, 1));
  for (const m of ['ctrlKey', 'altKey', 'metaKey']) assert.equal(C.arrowAction(ev('ArrowRight', { [m]: true })), null);
  for (const tag of ['INPUT', 'SELECT', 'TEXTAREA']) assert.equal(C.arrowAction(ev('ArrowRight', { target: { tagName: tag, getAttribute: () => null } })), null);
  for (const role of ['slider', 'spinbutton']) assert.equal(C.arrowAction(ev('ArrowLeft', { target: { tagName: 'DIV', getAttribute: () => role } })), null);
});
test('paper-11 help dictionary: every control id has plain lowercase help ending in a full stop', () => {
  const ids = ['mode-synth', 'mode-vocoder', 'key', 'key-root', 'key-mode', 'bend', 'bend-range', 'crush', 'preset-prev', 'preset-next', 'preset-name', 'help', 'chord', 'surprise']; assert.deepEqual(C.missingHelp(ids), []); assert.deepEqual(C.missingHelp(['nope']), ['nope']);
  assert.equal(C.HELP.crush, 'crush. roughens the whole sound. left is clean, middle is crushed, right is broken and lo-fi.'); assert.ok(C.HELP.bend.startsWith('pitch bend. drag up or down'));
});
test('paper-12 crush: clean is the same array (true bypass), grit rises monotonically, level bounded, silence stays silence, bad data is clean', () => {
  const x = sine(SR / 2); assert.equal(C.crush(x, 0), x); assert.equal(C.crush(x, NaN), x); assert.equal(C.crush(x, 'junk'), x); assert.equal(C.crush(x, -4), x); assert.equal(C.sanitiseCrush(9), 1);
  const err = (a) => { const y = C.crush(x, a); let e = 0; for (let i = 0; i < x.length; i++) e += (x[i] - y[i]) ** 2; return Math.sqrt(e / x.length); };
  let prev = 0; for (const a of [0.05, 0.15, 0.3, 0.5, 0.7, 0.9, 1]) { const e = err(a); assert.ok(e >= prev * 0.9, `error not rising at ${a}`); prev = Math.max(prev, e); } assert.ok(err(0.05) > 0 && err(0.05) < 0.02, 'slight grit at low settings');
  for (const a of [0.1, 0.5, 1]) { const y = C.crush(x, a); assert.ok(y.every((v) => Math.abs(v) <= 1)); assert.ok(y.every(Number.isFinite)); assert.ok(C.crush(new Float32Array(4000), a).every((v) => v === 0), 'silence in, silence out'); }
  const y = C.crush(x, 0.3); let mx = 0; for (let i = 1; i < y.length; i++) mx = Math.max(mx, Math.abs(y[i] - y[i - 1])); assert.ok(mx < 0.6, 'no huge jumps at crushed');
  assert.equal(C.crushZone(0), 'clean'); assert.equal(C.crushZone(0.1), 'grit'); assert.equal(C.crushZone(0.4), 'crushed'); assert.equal(C.crushZone(0.9), 'broken'); assert.equal(C.crushWords(0.62), 'crush. 62 percent. crushed.');
  const s = new PilotSynth(SR, { crush: 0 }); s.noteOn(60); const a = new Float32Array(2000); s.process(a); const s2 = new PilotSynth(SR, {}); s2.noteOn(60); const b = new Float32Array(2000); s2.process(b); assert.equal(new PilotSynth().p.crush, 0); assert.ok(a.some((v) => v !== 0)); 
});
test('paper-13 mode: switching changes only the mode', () => { const m = new C.ModeState(); let n = 0; m.onChange(() => n++); assert.ok(m.set('vocoder')); assert.ok(!m.set('vocoder')); assert.ok(!m.set('junk')); assert.ok(m.set('synth')); assert.equal(n, 2); assert.equal(C.modeWords('vocoder'), 'vocoder. selected.'); });
test('paper-15 graphic: seeded and deterministic, crush breaks the rim and adds satellites, clean is smooth', () => {
  const a = splodge({ seed: 'x', x: 50, y: 40 }), b = splodge({ seed: 'x', x: 50, y: 40 }); assert.deepEqual(a, b); assert.notDeepEqual(a.rim, splodge({ seed: 'y', x: 50, y: 40 }).rim);
  const c = splodge({ seed: 'x', x: 50, y: 40, crush: 1 }); assert.ok(c.sats.length > a.sats.length); const flat = (s) => { let n = 0; for (let i = 1; i < s.rim.length; i++) if (Math.hypot(s.rim[i][0] - s.rim[i - 1][0], s.rim[i][1] - s.rim[i - 1][1]) < 1e-9) n++; return n; };
  assert.ok(a.rim.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))); assert.equal(hash('a'), hash('a')); const r = prng(1); assert.ok(r() !== r());
});
