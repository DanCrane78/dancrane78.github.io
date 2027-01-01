// steps dsp + presets + drawing (thread-steps-turbulence-23..). measured, not asserted by eye.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { renderNotes, Steps, DEFAULTS, RANGES, K, CELLS, WAL, wal, mapParams, weights, tables } from '../../steps/engine/dsp.mjs'; import { PRESETS } from '../../steps/engine/presets.mjs'; import { HELP } from '../../steps/engine/meta.mjs';
import { stepsDrawing, headX } from '../../steps/engine/graphic.mjs'; import { fitToBars, wavBytes, midiBytes, parseMidi } from '../../shared/inkseam/export.mjs'; import { missingHelp } from '../../shared/inkseam/controls.mjs'; import { goertzel } from '../helpers/dsp.mjs';
const SR = 44100, rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] ** 2; return Math.sqrt(s / (b - a)); };
const one = (p, o = {}) => renderNotes([{ note: o.note ?? 57, startBeat: 0, beats: o.beats ?? 4, velocity: o.vel ?? 100 }], { ...DEFAULTS, drift: 0, ...p }, { bpm: 120, bars: 3, fold: false, sr: o.sr ?? SR, stereo: o.stereo, os: o.os ?? 4 });
const centroid = (x, sr = SR) => { let num = 0, den = 0; for (let f = 100; f < 10000; f *= 1.06) { const m = goertzel(x, sr, f); num += f * m; den += m; } return num / den; };
const SINGLE = { count: 0, parity: 0, peak: 0, morph: 0, spread: 0 }; // only sequency 1
test('steps-23 walsh maths: wal(k) has k sign changes, rows are orthogonal, sequency 0 is excluded so no dc', () => {
  assert.equal(K, 32); for (const k of [1, 2, 3, 4, 5, 7, 8, 15, 16, 31, 32]) { let c = 0; for (let i = 1; i < CELLS; i++) if (WAL[k - 1][i] !== WAL[k - 1][i - 1]) c++; assert.equal(c, k, `sequency ${k}`); }
  for (let a = 0; a < K; a++) for (let b = a; b < K; b++) { let d = 0; for (let c = 0; c < CELLS; c++) d += WAL[a][c] * WAL[b][c]; assert.equal(d, a === b ? CELLS : 0, `${a + 1},${b + 1}`); }
  for (let k = 1; k <= K; k++) { let s = 0; for (let c = 0; c < CELLS; c++) s += WAL[k - 1][c]; assert.equal(s, 0, `wal(${k}) has dc`); }
  const m = mapParams({}); for (let t = 0; t < 40; t++) { const w = weights(m, Math.random() * 0 + t / 40); const { cells } = tables(w, 0); let s = 0; for (const v of cells) s += v; assert.ok(Math.abs(s) < 1e-9, 'any weights, no dc'); }
  const x = one({}); let mean = 0; for (let i = SR; i < x.length; i++) mean += x[i]; assert.ok(Math.abs(mean / (x.length - SR)) < 0.01, `rendered mean ${mean / x.length}`);
});
test('steps-24 walsh-sine morph: one sequency is a square at morph 0 (3rd harmonic about 1/3) and a clean sine at morph 1', () => {
  const h = (p) => { const x = one({ ...SINGLE, ...p, tone: 1 }, { note: 45 }).subarray(SR * 0.4 | 0, SR * 1.4 | 0).map((v, i, a) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / a.length))), f = 110; return goertzel(x, SR, 3 * f) / goertzel(x, SR, f); };
  const sq = h({ morph: 0 }), sn = h({ morph: 1 }), mid = h({ morph: 0.5 }); assert.ok(sq > 0.25 && sq < 0.42, `square h3/h1 ${sq}`); assert.ok(sn < 0.05, `sine h3/h1 ${sn}`); assert.ok(mid < sq && mid > sn, `mid ${mid}`);
});
test('steps-25 ring of the extremes: every corner of the parameter cube stays finite and bounded; garbage parameters are clamped', () => {
  const keys = Object.keys(DEFAULTS); for (let m = 0; m < 2 ** 6; m++) { const p = {}; for (let i = 0; i < 6; i++) p[keys[i]] = (m >> i) & 1; const x = renderNotes([{ note: 28, startBeat: 0, beats: 4, velocity: 127 }, { note: 100, startBeat: 1, beats: 3, velocity: 127 }], p, { bpm: 120, bars: 3, fold: false }); let pk = 0; for (const v of x) { assert.ok(Number.isFinite(v), JSON.stringify(p)); pk = Math.max(pk, Math.abs(v)); } assert.ok(pk <= 1, `peak ${pk}`); }
  const t = new Steps(SR); const o = new Float32Array(2048); t.setParams({ tilt: NaN, count: 'x', parity: -5, morph: 99 }); t.noteOn(60, { velocity: 1e9 }); t.process(o, 0, 2048); assert.ok(o.every(Number.isFinite));
});
test('steps-26 smooth weights: flipping count 0 to 1 mid-note moves the wave gradually, no zipper step beyond the static extremes', () => {
  const run = (f) => { const t = new Steps(SR, { ...DEFAULTS, drift: 0, count: f[0] }); t.noteOn(57, {}); const o = new Float32Array(SR * 2); for (let i = 0; i < o.length; i += 128) { if (i === 128 * 200 && f[1] !== f[0]) t.setParams({ count: f[1] }); t.process(o, i, 128); } let m = 0; for (let i = SR * 0.3 | 0; i < o.length; i++) m = Math.max(m, Math.abs(o[i] - o[i - 1])); return m; };
  const a = run([0, 0]), b = run([1, 1]), c = run([0, 1]); assert.ok(c <= Math.max(a, b) * 1.25, `switch ${c} static ${a} ${b}`);
});
test('steps-27 oversampling: 4x with band-limited edges aliases less than naive 1x (energy between the harmonics, measured), and pitch is the same', () => {
  const ali = (os) => { const x = one({ count: 1, tilt: 1, parity: 0, morph: 0, peak: 0, tone: 1 }, { note: 83, os }).subarray(SR * 0.3 | 0, SR * 1.3 | 0).map((v, i, a) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / a.length))), f = 440 * 2 ** ((83 - 69) / 12); let on = 0, between = 0; for (let h = 1; h <= 8; h++) { on += goertzel(x, SR, f * h) ** 2; between += goertzel(x, SR, f * (h + 0.5)) ** 2; } return between / on; };
  const a1 = ali(1), a4 = ali(4); assert.ok(a4 < a1 * 0.5, `alias ratio 1x ${a1} 4x ${a4}`);
});
test('steps-28 pitch follows the note: partials sit on whole multiples of f0 (hann window), notes 36 to 69', () => {
  for (const note of [36, 48, 57, 64, 69]) { const x = one({ tone: 1 }, { note }).subarray(SR * 0.3 | 0, SR * 1.3 | 0).map((v, i, a) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / a.length))), f = 440 * 2 ** ((note - 69) / 12); let on = 0, between = 0; for (const h of [1, 2, 3]) { on += goertzel(x, SR, f * h) ** 2; between += goertzel(x, SR, f * (h + 0.5)) ** 2; } assert.ok(on > 5 * between, `note ${note}: on ${on} between ${between}`); }
});
test('steps-29 weights do what they say: count widens the spectrum, parity removes even sequencies, focus moves the peak, tilt darkens; measured', () => {
  const c = (p) => centroid(one(p).subarray(SR * 0.3 | 0, SR * 1.2 | 0)); assert.ok(c({ count: 1 }) > c({ count: 0 }) + 50, 'count'); assert.ok(c({ tilt: 1 }) > c({ tilt: 0 }) + 200, 'tilt'); assert.ok(c({ focus: 1, peak: 1 }) > c({ focus: 0, peak: 1 }) + 20, 'focus');
  const w = weights(mapParams({ parity: 1, count: 1 }), 0.5); for (let i = 0; i < K; i += 2) assert.ok(w[i + 1] < 1e-12, `even ${i + 2} removed`); assert.ok(w[0] > 0 && w[2] > 0);
  const lo = weights(mapParams({ count: 0.5 }), 0.5), hi = weights(mapParams({ count: 0.5 }), 0.5); assert.deepEqual(Array.from(lo), Array.from(hi), 'deterministic');
});
test('steps-30 rms compensation + loudness: every setting of the weight controls lands within 6 dB (rms, left channel), drift never silences', () => {
  const lv = [{ count: 0 }, { count: 1 }, { tilt: 0 }, { tilt: 1 }, { parity: 1 }, { morph: 0 }, { morph: 1 }, { peak: 1, focus: 0 }, { peak: 1, focus: 1 }, { spread: 0 }, { spread: 1 }].map((p) => rms(one({ tone: 1, ...p }, { stereo: true })[0], SR * 0.3, SR * 1.5)); assert.ok(Math.max(...lv) / Math.min(...lv) < 2, `levels ${lv.map((v) => v.toFixed(4))}`);
  const d = one({ drift: 1, rate: 1 }); assert.ok(rms(d, SR * 0.3, SR * 1.5) > 0.01);
});
test('steps-31 stereo: left and right read the staircase at different phases (differ at spread 1, equal at 0); mono is their mean', () => {
  const [l0, r0] = one({ spread: 0 }, { stereo: true }), [l1, r1] = one({ spread: 1 }, { stereo: true }); let d0 = 0, d1 = 0; for (let i = SR * 0.6 | 0; i < SR * 1.3; i++) { d0 += (l0[i] - r0[i]) ** 2; d1 += (l1[i] - r1[i]) ** 2; } assert.ok(d0 < 1e-6 && d1 > 1e-3, `spread 0 ${d0}, spread 1 ${d1}`);
  const m = one({ spread: 1 }), [L, R] = one({ spread: 1 }, { stereo: true }); for (const i of [5000, 20000, 60000]) assert.ok(Math.abs(m[i] - 0.5 * (L[i] + R[i])) < 1e-6);
});
test('steps-32 sample-rate independence: 44.1k, 48k and 96k land on the same level and brightness; envelopes are in seconds', () => {
  const r = [44100, 48000, 96000].map((sr) => { const x = one({}, { sr }).subarray(sr * 0.3 | 0, sr * 1.3 | 0); return { lvl: rms(x), c: centroid(x, sr) }; });
  for (const q of r.slice(1)) { assert.ok(Math.abs(q.lvl / r[0].lvl - 1) < 0.2, `level ${q.lvl} vs ${r[0].lvl}`); assert.ok(Math.abs(q.c / r[0].c - 1) < 0.2, `centroid ${q.c} vs ${r[0].c}`); }
  const tail = (sr) => { const x = renderNotes([{ note: 57, startBeat: 0, beats: 1 }], DEFAULTS, { bpm: 120, bars: 3, sr, fold: false }); return rms(x, sr * 1.2, sr * 1.4) / rms(x, sr * 0.2, sr * 0.4); }; assert.ok(Math.abs(tail(44100) - tail(48000)) < 0.1, 'release is in seconds');
});
test('steps-33 envelope: attack is slower at high atk, no click on a retrigger, release decays; no samples, no fetch, no Math.random in steps dsp, worklet, audio, drawing, presets', () => {
  const a = (atk) => rms(one({ atk }, { beats: 2 }), 0, SR * 0.02 | 0); assert.ok(a(1) < a(0) * 0.5, 'slow attack is quieter at the start');
  const x = renderNotes([{ note: 57, startBeat: 0, beats: 0.5 }, { note: 57, startBeat: 0.5, beats: 0.5 }, { note: 57, startBeat: 1, beats: 1 }], { ...DEFAULTS, drift: 0 }, { bpm: 120, bars: 2, fold: false }); let m = 0; for (let i = 1; i < x.length; i++) m = Math.max(m, Math.abs(x[i] - x[i - 1])); assert.ok(m < 0.35, `retrigger step ${m}`);
  const dir = path.resolve(import.meta.dirname, '../../steps/engine'); for (const f of ['dsp.mjs', 'worklet.js', 'audio.mjs', 'graphic.mjs', 'presets.mjs']) { const s = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*.*?\*\//g, ''); assert.ok(!/Math\.random|fetch\(|decodeAudioData|new Audio\(|\.wav['"]|\.mp3['"]|\.ogg['"]|AudioBuffer\b/.test(s), f); }
});
test('steps-34 128 presets: valid, unique, in range, non-silent, finite, under limiter; help words valid; denormals flushed', () => {
  assert.equal(PRESETS.length, 128); assert.equal(new Set(PRESETS.map((p) => p.name)).size, 128);
  for (const p of PRESETS) { for (const [k, [lo, hi]] of Object.entries(RANGES)) assert.ok(p.params[k] >= lo && p.params[k] <= hi, `${p.name} ${k}`);
    const x = renderNotes([{ note: 57, startBeat: 0, beats: 1.5 }, { note: 64, startBeat: 2, beats: 1 }], p.params, { bpm: 120, bars: 2 }); let pk = 0; for (const v of x) { assert.ok(Number.isFinite(v), p.name); pk = Math.max(pk, Math.abs(v)); } assert.ok(rms(x) > 0.01, `${p.name} silent ${rms(x)}`); assert.ok(pk < 1, `${p.name} peak ${pk}`); let fp = 0; for (const v of fitToBars(x, { bpm: 120, bars: 2 })) fp = Math.max(fp, Math.abs(v)); assert.ok(fp <= 0.892, p.name); }
  assert.deepEqual(missingHelp(Object.keys(HELP), HELP), []); assert.deepEqual(Object.keys(RANGES).filter((k) => !HELP[k]), []); const t = new Steps(SR); t.noteOn(60, {}); const o = new Float32Array(SR); for (let i = 0; i < SR; i += 128) { t.noteOff(60); t.process(o, i, 128); } for (const v of t.voices) for (const q of v.s) assert.ok(q === 0 || Math.abs(q) > 1e-20, 'denormal');
});
test('steps-35 drawing: deterministic, one row per step speed, every mark maps to a control and fades in by weight, brick is never in the geometry', () => {
  const a = stepsDrawing({ seed: 7 }), b = stepsDrawing({ seed: 7 }); assert.deepEqual(a, b); assert.notEqual(stepsDrawing({ seed: 8 }).key, a.key, 'seed changes the hand'); assert.equal(a.strokes.filter((s) => s.kind === 'row').length, K); assert.ok(!a.strokes.some((s) => s.brick));
  const n = (p) => stepsDrawing({ seed: 7, params: p }).strokes.filter((s) => s.kind === 'row' && s.a > 0.05).length; assert.ok(n({ count: 1 }) > n({ count: 0 }) && n({ count: 0 }) <= 3); assert.ok(n({ count: 1, parity: 1 }) < n({ count: 1, parity: 0 }));
  const mk = (p) => stepsDrawing({ seed: 7, params: p }).strokes.find((s) => s.kind === 'row' && s.n === 3).pts; assert.notDeepEqual(mk({ morph: 0 }), mk({ morph: 1 }), 'morph melts stairs');
  const w = (p) => stepsDrawing({ seed: 7, params: p }).strokes.filter((s) => s.kind === 'row').map((s) => s.a); const w1 = w({ count: 0.5 }), w2 = w({ count: 0.52 }); assert.ok(w1.every((v, i) => Math.abs(v - w2[i]) < 0.2), 'no mark pops on a small move');
  for (let p = 0; p <= 1; p += 0.25) { const x = headX(a, p); assert.ok(x >= 0 && x <= 1200); } for (const s of a.strokes) for (const [x, y] of s.pts) assert.ok(x >= 0 && x <= 1200 && y >= 0 && y <= 320, `${s.kind} ${x},${y}`);
});
test('steps export is bar-exact at 1/2/4 bars (wav length, midi parse-back)', () => {
  for (const bars of [1, 2, 4]) for (const bpm of [90, 120, 133]) { const notes = [{ note: 57, startBeat: 0, beats: 1 }, { note: 64, startBeat: bars * 4 - 0.5, beats: 3 }]; const x = renderNotes(notes, PRESETS[0].params, { bpm, bars }); const wav = wavBytes(fitToBars(x, { bpm, bars }), SR); assert.equal((wav.length - 44) / 2, Math.round(bars * 4 * 60 / bpm * SR));
    const pm = parseMidi(midiBytes(notes.map((q) => ({ ...q, beats: Math.min(q.beats, bars * 4 - q.startBeat) })), { bpm, bars })); assert.equal(pm.endBeat, bars * 4); assert.equal(pm.notes.length, 2); }
});
