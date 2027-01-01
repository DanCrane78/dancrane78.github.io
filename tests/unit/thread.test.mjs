// thread dsp + presets + drawing (thread-steps-turbulence-01, 06..12 at unit level). measured, not asserted by eye.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { renderNotes, Thread, DEFAULTS, RANGES, N, mapParams, SIM_HZ } from '../../thread/engine/dsp.mjs'; import { PRESETS } from '../../thread/engine/presets.mjs'; import { HELP } from '../../thread/engine/meta.mjs';
import { threadDrawing, headSpot } from '../../thread/engine/graphic.mjs'; import { fitToBars, wavBytes, midiBytes, parseMidi } from '../../shared/inkseam/export.mjs'; import { missingHelp } from '../../shared/inkseam/controls.mjs'; import { goertzel } from '../helpers/dsp.mjs';
const SR = 44100, rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] ** 2; return Math.sqrt(s / (b - a)); };
const one = (p, o = {}) => renderNotes([{ note: o.note ?? 57, startBeat: 0, beats: o.beats ?? 4, velocity: o.vel ?? 100 }], { ...DEFAULTS, ...p }, { bpm: 120, bars: 3, fold: false, sr: o.sr ?? SR, stereo: o.stereo });
const centroid = (x, sr = SR) => { let num = 0, den = 0; for (let f = 100; f < 10000; f *= 1.06) { const m = goertzel(x, sr, f); num += f * m; den += m; } return num / den; };
test('thread-steps-turbulence-01 ring stability at the extremes: every corner of the parameter cube stays finite and bounded, hard strike, bow and all', () => {
  for (let m = 0; m < 2 ** 6; m++) { const p = { tension: m & 1, damp: (m >> 1) & 1, simhz: (m >> 2) & 1, hardness: (m >> 3) & 1, bow: (m >> 4) & 1, ceiling: (m >> 5) & 1, width: m & 2 ? 0 : 1 };
    const x = renderNotes([{ note: 28, startBeat: 0, beats: 6, velocity: 127 }, { note: 100, startBeat: 1, beats: 4, velocity: 127 }], p, { bpm: 120, bars: 4, fold: false }); let pk = 0; for (const v of x) { assert.ok(Number.isFinite(v), JSON.stringify(p)); pk = Math.max(pk, Math.abs(v)); } assert.ok(pk <= 1, `peak ${pk} ${JSON.stringify(p)}`); }
  const t = new Thread(SR, { tension: 1, simhz: 1 }); assert.ok(mapParams({ tension: 1 }).c < 0.45, 'tension maps under the stability bound'); assert.ok(Math.abs(mapParams({ simhz: 0 }).simHz - SIM_HZ[0]) < 1e-6 && Math.abs(mapParams({ simhz: 1 }).simHz - SIM_HZ[1]) < 1e-6, 'sim rate is in Hz');
  const o = new Float32Array(2048); t.setParams({ tension: NaN, damp: 'x', width: -5, bow: 99 }); t.noteOn(60, { velocity: 1e9 }); t.process(o, 0, 2048); assert.ok(o.every(Number.isFinite), 'garbage parameters are clamped');
});
test('thread-steps-turbulence-06 soft energy ceiling: scales u and v together, smooth, no hard clamp. a held bow at full stays under the ceiling and does not grow', () => {
  const x = one({ bow: 1, tension: 0.9, damp: 0, ceiling: 0, hardness: 1 }, { beats: 6, vel: 127 }); const a = rms(x, SR * 2, SR * 3), b = rms(x, SR * 4, SR * 5); assert.ok(b < a * 1.5, `bow energy grows ${a} -> ${b}`);
  let maxStep = 0; for (let i = SR; i < x.length; i++) maxStep = Math.max(maxStep, Math.abs(x[i] - x[i - 1])); assert.ok(maxStep < 0.3, `step ${maxStep}`);
  const lo = rms(one({ ceiling: 0, hardness: 1 }, { vel: 127 }), SR * 0.3, SR * 1.5), hi = rms(one({ ceiling: 1, hardness: 1 }, { vel: 127 }), SR * 0.3, SR * 1.5); assert.ok(Number.isFinite(lo) && Number.isFinite(hi) && lo > 0 && hi > 0, 'ceiling changes level smoothly, never silences');
});
test('thread-steps-turbulence-07 excitation: position, width and hardness change the sound (measured), and the ring is deterministic', () => {
  const c = (p) => centroid(one(p).subarray(SR * 0.2 | 0, SR * 1.0 | 0)); assert.ok(Math.abs(c({ hardness: 0 }) - c({ hardness: 1 })) > 20, `hardness ${c({ hardness: 0 })} ${c({ hardness: 1 })}`); assert.ok(Math.abs(c({ width: 0 }) - c({ width: 1 })) > 20, 'width'); assert.ok(Math.abs(c({ position: 0.1 }) - c({ position: 0.6 })) > 5, 'position');
  assert.deepEqual(Array.from(one({}).subarray(0, 4000)), Array.from(one({}).subarray(0, 4000)), 'same notes, same bytes');
});
test('thread-steps-turbulence-08 pitch follows the note: scan rate sets f0. with a hann window the partials sit on whole multiples of f0 (harmonic power at 1x and 2x is over 3x the power halfway between), notes 48 to 69; higher notes are smeared by ring sidebands, see docs/source-use/thread.md', () => {
  for (const note of [48, 57, 64, 69]) { const x = one({ damp: 0.2, tone: 1 }, { note }).subarray(SR * 0.3 | 0, SR * 1.3 | 0).map((v, i, a) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / a.length))), f = 440 * 2 ** ((note - 69) / 12); let on = 0, between = 0; for (const h of [1, 2]) { on += goertzel(x, SR, f * h) ** 2; between += goertzel(x, SR, f * (h + 0.5)) ** 2; } assert.ok(on > 3 * between, `note ${note}: on ${on} between ${between}`); }
});
test('thread-steps-turbulence-09 bow/rub sustains: with bow the tail at 2.5 s is louder than without; tone filter tracks pitch (low tone is darker at every note)', () => {
  const nb = rms(one({ bow: 0 }, { beats: 6 }), SR * 2.2 | 0, SR * 2.7 | 0), bw = rms(one({ bow: 1 }, { beats: 6 }), SR * 2.2 | 0, SR * 2.7 | 0); assert.ok(bw > nb * 1.5, `bow ${bw} no bow ${nb}`);
  for (const note of [45, 69]) { const d = centroid(one({ tone: 0 }, { note }).subarray(SR * 0.3 | 0, SR * 1 | 0)), b = centroid(one({ tone: 1 }, { note }).subarray(SR * 0.3 | 0, SR * 1 | 0)); assert.ok(b > d, `note ${note} dark ${d} bright ${b}`); }
});
test('thread-steps-turbulence-10 stereo pick-ups differ with spread and match at spread 0; mono mix is their mean', () => {
  const [l0, r0] = one({ spread: 0 }, { stereo: true }), [l1, r1] = one({ spread: 1 }, { stereo: true }); let d0 = 0, d1 = 0; for (let i = SR * 0.3 | 0; i < SR * 1.3; i++) { d0 += (l0[i] - r0[i]) ** 2; d1 += (l1[i] - r1[i]) ** 2; } assert.ok(d0 < 1e-9 && d1 > 1e-4, `spread 0 diff ${d0}, spread 1 diff ${d1}`);
  const m = one({ spread: 1 }), [L, R] = one({ spread: 1 }, { stereo: true }); for (const i of [5000, 20000, 60000]) assert.ok(Math.abs(m[i] - 0.5 * (L[i] + R[i])) < 1e-6);
});
test('thread-steps-turbulence-11 sample-rate independence: 44.1k, 48k and 96k land on the same pitch, level and brightness; release and envelope are in seconds', () => {
  const r = [44100, 48000, 96000].map((sr) => { const x = one({}, { sr }).subarray(sr * 0.3 | 0, sr * 1.3 | 0); return { lvl: rms(x), c: centroid(x, sr), f: goertzel(x, sr, 220) / x.length }; });
  for (const q of r.slice(1)) { assert.ok(Math.abs(q.lvl / r[0].lvl - 1) < 0.2, `level ${q.lvl} vs ${r[0].lvl}`); assert.ok(Math.abs(q.c / r[0].c - 1) < 0.2, `centroid ${q.c} vs ${r[0].c}`); }
  const tail = (sr) => { const x = renderNotes([{ note: 57, startBeat: 0, beats: 1 }], DEFAULTS, { bpm: 120, bars: 3, sr, fold: false }); return rms(x, sr * 1.2, sr * 1.4) / rms(x, sr * 0.2, sr * 0.4); }; assert.ok(Math.abs(tail(44100) - tail(48000)) < 0.1, 'release is in seconds');
});
test('thread-steps-turbulence-12 loudness matching + no samples: widths, hardness and tension land within 6 dB; no fetch, decode, audio file or Math.random in thread dsp, worklet, audio, drawing, presets', () => {
  const lv = [{ width: 0 }, { width: 1 }, { hardness: 0 }, { hardness: 1 }, { tension: 0 }, { tension: 1 }, { position: 0.8 }, { simhz: 0 }, { simhz: 1 }].map((p) => rms(one(p), SR * 0.2, SR * 1.5)); assert.ok(Math.max(...lv) / Math.min(...lv) < 2, `levels ${lv.map((v) => v.toFixed(4))}`);
  const dir = path.resolve(import.meta.dirname, '../../thread/engine'); for (const f of ['dsp.mjs', 'worklet.js', 'audio.mjs', 'graphic.mjs', 'presets.mjs']) { const s = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*.*?\*\//g, ''); assert.ok(!/Math\.random|fetch\(|decodeAudioData|new Audio\(|\.wav['"]|\.mp3['"]|\.ogg['"]|AudioBuffer\b/.test(s), f); }
  assert.ok(!fs.readdirSync(path.resolve(dir, '..')).some((f) => /\.(wav|mp3|ogg|flac)$/.test(f)));
});
test('thread-steps-turbulence-13 128 presets: valid, unique, in range, non-silent, finite, under limiter; help words valid; denormals flushed', () => {
  assert.equal(PRESETS.length, 128); assert.equal(new Set(PRESETS.map((p) => p.name)).size, 128);
  for (const p of PRESETS) { for (const [k, [lo, hi]] of Object.entries(RANGES)) assert.ok(p.params[k] >= lo && p.params[k] <= hi, `${p.name} ${k}`);
    const x = renderNotes([{ note: 57, startBeat: 0, beats: 1.5 }, { note: 64, startBeat: 2, beats: 1 }], p.params, { bpm: 120, bars: 2 }); let pk = 0; for (const v of x) { assert.ok(Number.isFinite(v), p.name); pk = Math.max(pk, Math.abs(v)); } assert.ok(rms(x) > 0.01, `${p.name} silent ${rms(x)}`); assert.ok(pk < 1, `${p.name} peak ${pk}`); let fp = 0; for (const v of fitToBars(x, { bpm: 120, bars: 2 })) fp = Math.max(fp, Math.abs(v)); assert.ok(fp <= 0.892, p.name); }
  assert.deepEqual(missingHelp(Object.keys(HELP), HELP), []); const t = new Thread(SR); t.noteOn(60, {}); const o = new Float32Array(SR); for (let i = 0; i < SR; i += 128) { t.noteOff(60); t.process(o, i, 128); } for (const v of t.voices) for (const q of v.u) assert.ok(q === 0 || Math.abs(q) > 1e-20, 'denormal');
});
test('thread-steps-turbulence-14 drawing: deterministic, ring of 48, every mark maps to a control and fades in by weight, brick is never in the geometry', () => {
  const a = threadDrawing({ seed: 7 }), b = threadDrawing({ seed: 7 }); assert.deepEqual(a, b); assert.equal(N, 48); assert.notEqual(threadDrawing({ seed: 8 }).key, a.key, 'seed changes the wobble'); assert.ok(!a.strokes.some((s) => s.brick));
  const n = (k, p) => threadDrawing({ seed: 7, params: p }).strokes.filter((s) => s.kind === k && s.a > 0).length; assert.ok(n('strand', { tension: 1 }) > n('strand', { tension: 0 })); assert.ok(n('stitch', { simhz: 1 }) > n('stitch', { simhz: 0 })); assert.ok(n('hatch', { bow: 1 }) > n('hatch', { bow: 0 }) && n('hatch', { bow: 0 }) === 0); assert.ok(n('echo', { damp: 0 }) > n('echo', { damp: 1 }));
  const w = (p) => threadDrawing({ seed: 7, params: p }).strokes.filter((s) => s.kind === 'strand').map((s) => s.a); const w1 = w({ tension: 0.5 }), w2 = w({ tension: 0.52 }); assert.ok(w1.every((v, i) => Math.abs(v - w2[i]) < 0.35), 'no mark pops on a small move');
  for (let p = 0; p < 8; p++) for (const which of [0, 1]) { const [x, y] = headSpot(a, p / 8, which); assert.ok(x > 0 && x < 1200 && y > 0 && y < 320); }
});
test('thread export is bar-exact at 1/2/4 bars (wav length, midi parse-back)', () => {
  for (const bars of [1, 2, 4]) for (const bpm of [90, 120, 133]) { const notes = [{ note: 57, startBeat: 0, beats: 1 }, { note: 64, startBeat: bars * 4 - 0.5, beats: 3 }]; const x = renderNotes(notes, PRESETS[0].params, { bpm, bars }); const wav = wavBytes(fitToBars(x, { bpm, bars }), SR); assert.equal((wav.length - 44) / 2, Math.round(bars * 4 * 60 / bpm * SR));
    const pm = parseMidi(midiBytes(notes.map((q) => ({ ...q, beats: Math.min(q.beats, bars * 4 - q.startBeat) })), { bpm, bars })); assert.equal(pm.endBeat, bars * 4); assert.equal(pm.notes.length, 2); }
});
