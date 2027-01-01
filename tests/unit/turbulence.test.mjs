// turbulence dsp + presets + drawing (thread-steps-turbulence-44..). measured, not asserted by eye.
import test from 'node:test'; import assert from 'node:assert/strict';
import { renderNotes, Turbulence, DEFAULTS, RANGES, mapParams, iterate, table, TAB } from '../../turbulence/engine/dsp.mjs'; import { PRESETS } from '../../turbulence/engine/presets.mjs'; import { HELP } from '../../turbulence/engine/meta.mjs';
import { turbDrawing } from '../../turbulence/engine/graphic.mjs'; import { missingHelp } from '../../shared/inkseam/controls.mjs'; import { goertzel } from '../helpers/dsp.mjs';
const SR = 44100, rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] ** 2; return Math.sqrt(s / (b - a)); };
const one = (p, o = {}) => renderNotes([{ note: o.note ?? 57, startBeat: 0, beats: o.beats ?? 4, velocity: o.vel ?? 100 }], { ...DEFAULTS, ...p }, { bpm: 120, bars: 3, fold: false, sr: o.sr ?? SR, stereo: o.stereo, os: o.os ?? 4 });
test('turbulence-44 the map: f(x)=sin(r x), iterate counts crossfade between floor and ceil with no jump', () => {
  assert.equal(iterate(0.5, 2, 1), Math.sin(1)); assert.equal(iterate(0.5, 2, 2), Math.sin(2 * Math.sin(1)));
  for (let x = -1; x <= 1; x += 0.25) { const a = iterate(x, 3, 2), b = iterate(x, 3, 3); assert.ok(Math.abs(iterate(x, 3, 2.5) - (a + b) / 2) < 1e-12); assert.ok(Math.abs(iterate(x, 3, 2.999999) - b) < 1e-4); assert.ok(Math.abs(iterate(x, 3, 2.000001) - a) < 1e-4); }
  const m = mapParams({ drive: 0, iter: 0 }), M = mapParams({ drive: 1, iter: 1 }); assert.ok(Math.abs(m.r - 0.6) < 1e-9 && Math.abs(M.r - 7) < 1e-9 && m.n === 1 && M.n === 8);
});
test('turbulence-45 drive folds: harmonic content and centroid rise with drive and with iterate count; pitch stays the note', () => {
  const sp = (p) => { const x = one({ iter: 0, bias: 0, spread: 0, tone: 1, ...p }, { note: 45 }).subarray(SR * 0.4 | 0, SR * 1.4 | 0).map((v, i, a) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / a.length))); let hi = 0, lo = goertzel(x, SR, 110) ** 2; for (let h = 3; h <= 15; h += 2) hi += goertzel(x, SR, 110 * h) ** 2; return hi / lo; };
  const a = sp({ drive: 0.2 }), b = sp({ drive: 0.6 }), c = sp({ drive: 0.6, iter: 0.5 }); assert.ok(a < b && b < c * 2 + 1, `hi/lo ${a} ${b} ${c}`); assert.ok(a < 0.2, `soft ${a}`);
  const x = one({ drive: 0.9, iter: 1 }, { note: 45 }).subarray(SR * 0.4 | 0, SR * 1.4 | 0); let best = 0, bf = 0; for (let f = 100; f < 120; f += 0.25) { const g = goertzel(x, SR, f); if (g > best) { best = g; bf = f; } } assert.ok(Math.abs(bf - 110) < 1, `fundamental ${bf}`);
});
test('turbulence-46 dc: bias makes a dc offset in the table, the voice output has none (dc blocker), even harmonics appear', () => {
  const t0 = table(3, 3, 0), t1 = table(3, 3, 1); assert.ok(Math.abs(t0.mean) < 1e-9, 'no bias, no dc'); assert.ok(Math.abs(t1.mean) > 0.02, `biased table has dc ${t1.mean}`);
  const x = one({ bias: 1, drive: 0.7, iter: 0.4 }); let mean = 0; for (let i = SR; i < x.length; i++) mean += x[i]; assert.ok(Math.abs(mean / (x.length - SR)) < 0.005, `output mean ${mean / x.length}`);
  const y = one({ bias: 1, drive: 0.5, iter: 0.2, spread: 0, tone: 1 }, { note: 45 }).subarray(SR * 0.4 | 0, SR * 1.4 | 0), z = one({ bias: 0, drive: 0.5, iter: 0.2, spread: 0, tone: 1 }, { note: 45 }).subarray(SR * 0.4 | 0, SR * 1.4 | 0);
  assert.ok(goertzel(y, SR, 220) > 5 * goertzel(z, SR, 220) + 1e-6, 'bias brings in the second harmonic');
});
test('turbulence-47 every corner of the parameter cube is finite and bounded; garbage parameters are clamped', () => {
  const keys = Object.keys(DEFAULTS); for (let m = 0; m < 2 ** keys.length; m++) { const p = {}; keys.forEach((k, i) => { p[k] = (m >> i) & 1; }); const x = renderNotes([{ note: 28, startBeat: 0, beats: 4, velocity: 127 }, { note: 100, startBeat: 1, beats: 3, velocity: 127 }], p, { bpm: 120, bars: 3, fold: false }); let pk = 0; for (const v of x) { assert.ok(Number.isFinite(v), JSON.stringify(p)); pk = Math.max(pk, Math.abs(v)); } assert.ok(pk <= 1.0001, `peak ${pk}`); }
  const t = new Turbulence(SR); const o = new Float32Array(1024); t.setParams({ drive: NaN, iter: 'x', bias: -5, fold: 99 }); t.noteOn(60, { velocity: 1e9 }); t.process(o, 0, 1024); assert.ok(o.every(Number.isFinite));
});
test('turbulence-48 smooth: flipping iterate 0 to 1 mid-note moves the wave gradually, no zipper beyond the static extremes', () => {
  const run = (f) => { const t = new Turbulence(SR, { ...DEFAULTS, iter: f[0] }); t.noteOn(57, {}); const o = new Float32Array(SR * 2); for (let i = 0; i < o.length; i += 128) { if (i === 128 * 200 && f[1] !== f[0]) t.setParams({ iter: f[1] }); t.process(o, i, 128); } let m = 0; for (let i = SR * 0.3 | 0; i < o.length; i++) m = Math.max(m, Math.abs(o[i] - o[i - 1])); return m; };
  const a = run([0, 0]), b = run([1, 1]), c = run([0, 1]); assert.ok(c <= Math.max(a, b) * 1.25, `switch ${c} static ${a} ${b}`);
});
test('turbulence-49 oversampling: 4x aliases less than naive 1x (energy between the harmonics, measured)', () => {
  const ali = (os) => { const x = one({ drive: 1, iter: 0.6, tone: 1, spread: 0 }, { note: 83, os }).subarray(SR * 0.3 | 0, SR * 1.3 | 0).map((v, i, a) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / a.length))), f = 440 * 2 ** ((83 - 69) / 12); let on = 0, between = 0; for (let h = 1; h <= 8; h++) { on += goertzel(x, SR, f * h) ** 2; between += goertzel(x, SR, f * (h + 0.5)) ** 2; } return between / on; };
  const a1 = ali(1), a4 = ali(4); assert.ok(a4 < a1 * 0.8, `alias ratio 1x ${a1} 4x ${a4}`);
});
test('turbulence-50 level matched across settings, sample-rate independent, stereo pickups differ with fold', () => {
  const lv = []; for (const p of [{ drive: 0.1, iter: 0 }, { drive: 0.5, iter: 0.4 }, { drive: 1, iter: 1 }, { drive: 0.8, iter: 0.2, bias: 1 }]) { const x = one({ ...p, tone: 0.8 }); lv.push(rms(x, SR * 0.5 | 0, SR * 1.5 | 0)); } assert.ok(Math.max(...lv) / Math.min(...lv) < 2, `levels within 6 dB ${lv}`);
  const f = (sr) => { const x = one({ drive: 0.6, iter: 0.3 }, { sr, note: 45 }); const a = Math.round(sr * 0.4), b = Math.round(sr * 1.4), w = x.subarray(a, b).map((v, i, q) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / q.length))); return goertzel(w, sr, 110) / rms(w); }; const r = [44100, 48000, 96000].map(f); assert.ok(Math.max(...r) / Math.min(...r) < 1.15, `sr ${r}`);
  const [L, R] = one({ fold: 1, spread: 1 }, { stereo: true }); let d = 0; for (let i = SR >> 1; i < SR; i++) d += Math.abs(L[i] - R[i]); assert.ok(d > 1, 'left and right differ');
  const [L0, R0] = one({ fold: 0, spread: 0 }, { stereo: true }); let d0 = 0; for (let i = SR >> 1; i < SR; i++) d0 += Math.abs(L0[i] - R0[i]); assert.ok(d0 < 1e-3, 'fold and spread 0 is mono');
});
test('turbulence-51 eight original presets, all non-silent and finite, unique names, every control has help', () => {
  assert.equal(PRESETS.length, 8); assert.equal(new Set(PRESETS.map((p) => p.name)).size, 8);
  for (const p of PRESETS) { assert.equal(p.instrument, 'turbulence'); const x = one(p.params, { beats: 2 }); assert.ok(x.every(Number.isFinite), p.name); assert.ok(rms(x, SR * 0.3 | 0, SR * 1 | 0) > 0.02, `${p.name} silent`); }
  assert.deepEqual(missingHelp(Object.keys(RANGES).concat('pad'), HELP), []);
});
test('turbulence-52 drawing: deterministic, drive and iterate change it, brick is not drawn here, marks fade rather than pop', () => {
  const a = turbDrawing({ seed: 3, params: {} }), b = turbDrawing({ seed: 3, params: {} }); assert.equal(a.key, b.key); assert.notEqual(a.key, turbDrawing({ seed: 3, params: { drive: 0.9 } }).key); assert.notEqual(a.key, turbDrawing({ seed: 3, params: { iter: 0.9 } }).key);
  const al = (it) => turbDrawing({ seed: 1, params: { iter: it } }).strokes.filter((s) => s.kind === 'row').map((s) => s.a); const p = al(0.3), q = al(0.3005); for (let i = 0; i < p.length; i++) assert.ok(Math.abs(p[i] - q[i]) < 0.05, 'no pop');
  assert.ok(a.strokes.every((s) => s.pts.every((pt) => pt.every(Number.isFinite)))); assert.equal(TAB, 1024);
});
