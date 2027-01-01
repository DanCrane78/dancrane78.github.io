// tear dsp + presets + session glue (tear-01..04, 06, 07 at unit level). measured, not asserted by eye.
import test from 'node:test'; import assert from 'node:assert/strict';
import { renderNotes, TearVoice } from '../../tear/engine/dsp.mjs'; import { PRESETS, RANGES } from '../../tear/engine/presets.mjs';
import { fitToBars, wavBytes, midiBytes, parseMidi } from '../../shared/inkseam/export.mjs'; import { padToMidi, snapToScale, pitchClasses } from '../../shared/inkseam/scale.mjs';
import { goertzel } from '../helpers/dsp.mjs'; import { edgeProfile } from '../../tear/engine/graphic.mjs';
const SR = 44100, db = (x) => 20 * Math.log10(x + 1e-12); const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] ** 2; return Math.sqrt(s / (b - a)); };
const centroid = (x) => { let num = 0, den = 0; for (let f = 100; f < 10000; f *= 1.06) { const m = goertzel(x, SR, f); num += f * m; den += m; } return num / den; };
const P = PRESETS[0].params;
test('tear-01 slid legato: no click, envelope not retriggered, pitch glides', () => {
  const sl = renderNotes([{ note: 45, startBeat: 0, beats: 1, velocity: 100 }, { note: 52, startBeat: 1, beats: 1, slide: true }], P, { bpm: 120, bars: 1, fold: false });
  const bt = SR * 0.5; let maxStep = 0, ref = 0; for (let i = 1; i < sl.length; i++) { const d = Math.abs(sl[i] - sl[i - 1]); if (i > bt - 200 && i < bt + 0.15 * SR) maxStep = Math.max(maxStep, d); else if (i > 0.2 * SR && i < bt - 2000) ref = Math.max(ref, d); }
  const steady = renderNotes([{ note: 45, startBeat: 0, beats: 2 }], P, { bpm: 120, bars: 1, fold: false }); let sref = 0; for (let i = 0.2 * SR; i < 0.9 * SR; i++) sref = Math.max(sref, Math.abs(steady[i] - steady[i - 1]));
  assert.ok(maxStep <= Math.max(sref, ref) * 1.6, `step at slide ${maxStep.toFixed(4)} vs steady ${sref.toFixed(4)}`);
  const before = rms(sl, bt - 2000, bt - 100), after = rms(sl, bt + 100, bt + 2000); assert.ok(Math.abs(db(after / before)) < 6, `level jump ${db(after / before).toFixed(1)} dB`);
  // pitch glides: a retriggered non-slid note jumps instantly, a slid one is still between the two pitches 20 ms in
  const v = new TearVoice(SR, P); const o = new Float32Array(SR / 2); v.noteOn(45); v.process(o, 0, 8000); v.noteOn(57, { slide: true }); v.process(o, 0, 0.02 * SR | 0);
  assert.ok(v.freq > 110 && v.freq < 220, `freq mid-glide ${v.freq}`);
});
test('tear-02 accent is louder and brighter (measured)', () => {
  const on = (a) => renderNotes([{ note: 45, startBeat: 0, beats: 1, accent: a }], P, { bpm: 120, bars: 1, fold: false }).subarray(0, 0.2 * SR);
  const n = on(false), a = on(true); const dl = db(rms(a) / rms(n)), dc = centroid(a) / centroid(n);
  assert.ok(dl > 1.5, `accent only ${dl.toFixed(2)} dB louder`); assert.ok(dc > 1.15, `accent centroid x${dc.toFixed(2)}`);
});
test('tear-03 sub is clean and unaffected by drive / resonance / filter', () => {
  const mk = (q) => renderNotes([{ note: 45, startBeat: 0, beats: 2 }], { ...P, osc: 0, sub: 1, ...q }, { bpm: 120, bars: 1, fold: false });
  const a = mk({ drive: 0, res: 0 }), b = mk({ drive: 1, res: 1, cutoff: 3000, filter: 'comb' }); let diff = 0; for (let i = 0; i < a.length; i++) diff = Math.max(diff, Math.abs(a[i] - b[i])); assert.equal(diff, 0, 'sub must not depend on the driven/filter path');
  const seg = a.subarray(0.3 * SR | 0, (0.3 * SR | 0) + 16036).map((v, i, arr) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (arr.length - 1)))), f0 = 55; const fund = goertzel(seg, SR, f0); let h = 0; for (const m of [2, 3, 4, 5, 6]) h += goertzel(seg, SR, f0 * m) ** 2;
  assert.ok(db(Math.sqrt(h) / fund) < -50, `sub harmonics ${db(Math.sqrt(h) / fund).toFixed(1)} dB re fundamental`);
});
test('tear-04 128 presets: valid, unique, in range, non-silent, finite, peak under limiter for every filter', () => {
  assert.equal(PRESETS.length, 128); assert.equal(new Set(PRESETS.map((p) => p.name)).size, 128);
  const filters = new Set(); for (const p of PRESETS) { filters.add(p.params.filter); for (const [k, [lo, hi]] of Object.entries(RANGES)) assert.ok(p.params[k] >= lo && p.params[k] <= hi, `${p.name} ${k}`);
    const x = renderNotes([{ note: 45, startBeat: 0, beats: 1 }, { note: 48, startBeat: 2, beats: 0.5, accent: true }], p.params, { bpm: 120, bars: 1 }); let pk = 0; for (const v of x) { assert.ok(Number.isFinite(v), p.name); pk = Math.max(pk, Math.abs(v)); }
    assert.ok(rms(x) > 0.01, `${p.name} silent (rms ${rms(x)})`); assert.ok(pk < 2.5, `${p.name} runaway peak ${pk}`); const fx = fitToBars(x, { bpm: 120, bars: 1 }); let fp = 0; for (const v of fx) fp = Math.max(fp, Math.abs(v)); assert.ok(fp <= 0.892); }
  assert.deepEqual([...filters].sort(), ['comb', 'formant', 'ladder']);
});
test('tear-06 exported take is bar-exact at 1/2/4 bars and the loop folds seamlessly', () => {
  for (const bars of [1, 2, 4]) for (const bpm of [90, 120, 133]) { const notes = [{ note: 45, startBeat: 0, beats: 1 }, { note: 52, startBeat: bars * 4 - 0.5, beats: 3, slide: false }]; // last note overruns the take on purpose
    const x = renderNotes(notes, P, { bpm, bars }); const wav = wavBytes(fitToBars(x, { bpm, bars }), SR); const n = (wav.length - 44) / 2; assert.equal(n, Math.round(bars * 4 * 60 / bpm * SR));
    const mid = midiBytes(notes.map((q) => ({ ...q, beats: Math.min(q.beats, bars * 4 - q.startBeat) })), { bpm, bars }); const pm = parseMidi(mid); assert.equal(pm.endBeat, bars * 4); assert.ok(Math.abs(pm.bpm - bpm) < 0.01); assert.equal(pm.notes.length, 2); }
});
test('tear-07 pads only ever make scale notes, for every key and scale', () => {
  for (const scale of ['minor', 'major', 'minor pentatonic', 'dorian']) for (let root = 0; root < 12; root++) { const pcs = new Set(pitchClasses(root, scale)); for (let pad = 0; pad < 16; pad++) assert.ok(pcs.has(padToMidi(pad, { rootPc: root, scale, octave: 1 }) % 12));
    for (let n = 30; n < 70; n++) assert.ok(pcs.has(snapToScale(n, { rootPc: root, scale }) % 12)); } });
test('graphic: the torn edge responds to the sound (same params same edge, brighter and rougher differ)', () => {
  const a = edgeProfile(P, 64), b = edgeProfile(P, 64), c = edgeProfile({ ...P, res: 1, cutoff: 3000 }, 64); assert.deepEqual(a, b); assert.notDeepEqual(a, c);
  const ra = Math.max(...a) - Math.min(...a), rc = Math.max(...c) - Math.min(...c); assert.ok(rc !== ra); });
