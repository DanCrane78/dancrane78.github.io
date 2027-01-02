// timber dsp + presets + drawing (timber-forest-06..11 at unit level). measured, not asserted by eye.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { renderNotes, Timber, MATERIALS, modeTable, DEFAULTS, RANGES, EXCITERS } from '../../timber/engine/dsp.mjs'; import { PRESETS } from '../../timber/engine/presets.mjs'; import { HELP } from '../../timber/engine/meta.mjs';
import { logDrawing, look, exciterHint } from '../../timber/engine/graphic.mjs'; import { fitToBars, wavBytes, midiBytes, parseMidi } from '../../shared/inkseam/export.mjs'; import { missingHelp } from '../../shared/inkseam/controls.mjs'; import { goertzel } from '../helpers/dsp.mjs';
const SR = 44100, rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] ** 2; return Math.sqrt(s / (b - a)); };
const one = (p, beats = 1, note = 57) => renderNotes([{ note, startBeat: 0, beats, velocity: 100 }], { ...DEFAULTS, ...p }, { bpm: 120, bars: 2, fold: false });
const centroid = (x) => { let num = 0, den = 0; for (let f = 100; f < 10000; f *= 1.06) { const m = goertzel(x, SR, f); num += f * m; den += m; } return num / den; };
const decayT = (x) => { const w = 2205, env = []; for (let i = 0; i + w < x.length; i += w) env.push(rms(x, i, i + w)); const pk = Math.max(...env), at = env.indexOf(pk); const k = env.findIndex((v, i) => i > at && v < pk / 10); return k < 0 ? env.length * w / SR : (k - at) * w / SR; }; // seconds to fall 20 db

test('timber-forest-06 eight materials: ratios differ, glass rings longer than wood, stone is shorter than steel, brightness differs (measured)', () => {
  assert.equal(MATERIALS.length, 8); const tabs = MATERIALS.map((_, i) => modeTable(i)); const sig = new Set(tabs.map((t) => t.ratio.slice(0, 4).map((r) => r.toFixed(3)).join())); assert.equal(sig.size, 8, 'every material has its own mode ratios');
  assert.ok(Math.abs(tabs[0].ratio[1] - 2.7778) < 0.01, 'free bar second mode is 2.78'); tabs[5].ratio.slice(0, 3).forEach((r, i) => assert.ok(Math.abs(r - [1, 3, 5][i]) < 1e-9, 'tube is odd partials'));
  const d = (m) => decayT(one({ material: m }, 1)), glass = d(1), wood = d(0), steel = d(2), stone = d(7); assert.ok(glass > wood * 1.8, `glass ${glass}s wood ${wood}s`); assert.ok(steel > stone * 2, `steel ${steel}s stone ${stone}s`);
  const cg = centroid(one({ material: 1 }).subarray(0, 0.3 * SR)), cw = centroid(one({ material: 0 }).subarray(0, 0.3 * SR)), cb = centroid(one({ material: 6 }).subarray(0, 0.3 * SR)); assert.ok(Math.abs(cg - cw) / cw > 0.1 || Math.abs(cb - cw) / cw > 0.1, `centroids ${cg | 0} ${cw | 0} ${cb | 0}`);
});
test('timber-forest-07 morph sweep: no zipper, no click, finite. a 0 to 7 sweep on a ringing note stays within 1.5x of the static step', () => {
  const run = (sweep) => { const t = new Timber(SR, { material: 2, exciter: 'bow', pressure: 0.6 }); const out = new Float32Array(SR * 2); t.noteOn(57, { velocity: 100 }); let pos = 0; for (let b = 0; b < out.length / 512; b++) { if (sweep && b * 512 > SR * 0.5 && b * 512 < SR * 1.5) t.setParams({ material: 2 + 5 * ((b * 512 - SR * 0.5) / SR) }); t.process(out, pos, 512); pos += 512; } return out; };
  const stat = run(false), sw = run(true); const maxStep = (x) => { let m = 0; for (let i = SR * 0.4; i < SR * 1.8; i++) { assert.ok(Number.isFinite(x[i])); m = Math.max(m, Math.abs(x[i] - x[i - 1])); } return m; };
  const a = maxStep(stat), b = maxStep(sw); assert.ok(b < a * 1.5 + 0.02, `sweep step ${b.toFixed(4)} vs static ${a.toFixed(4)}`); let pk = 0; for (const v of sw) pk = Math.max(pk, Math.abs(v)); assert.ok(pk < 1.0);
  const m1 = modeTable(2.5).ratio[1], lo = Math.min(modeTable(2).ratio[1], modeTable(3).ratio[1]), hi = Math.max(modeTable(2).ratio[1], modeTable(3).ratio[1]); assert.ok(m1 >= lo && m1 <= hi, 'table morph is between neighbours');
});
test('timber-forest-08 exciters: pluck is instant and dies, bow builds slowly and sustains, breath builds and is noisy', () => {
  const att = (x) => { const pk = Math.max(...x.subarray(0, SR * 1.5).map(Math.abs)); const i = x.findIndex((v) => Math.abs(v) >= 0.9 * pk); return i / SR; };
  const pl = one({ material: 0, exciter: 'pluck' }, 2), bw = one({ material: 0, exciter: 'bow', attack: 0.4 }, 2), br = one({ material: 0, exciter: 'breath', attack: 0.4 }, 2);
  assert.ok(att(pl) < 0.03, `pluck attack ${att(pl)}`); assert.ok(att(bw) > 0.15, `bow attack ${att(bw)}`); assert.ok(att(br) > 0.15, `breath attack ${att(br)}`);
  assert.ok(rms(pl, 0.9 * SR, SR) < 0.05 * rms(pl, 0, 0.1 * SR), 'pluck has died away'); assert.ok(rms(bw, 0.9 * SR, SR) > 0.1, 'bow sustains'); assert.ok(rms(br, 0.9 * SR, SR) > 0.05, 'breath sustains');
  const fund = (x) => goertzel(x.subarray(0.5 * SR | 0, 0.5 * SR + 16384 | 0), SR, 220) / (rms(x, 0.5 * SR, SR) + 1e-9); assert.ok(fund(bw) > fund(br), 'bow is more pitched than breath');
  const rel = one({ material: 0, exciter: 'bow', attack: 0.05 }, 1); assert.ok(rms(rel, 1.3 * SR | 0, 1.4 * SR | 0) < 0.05 * rms(rel, 0.8 * SR, 0.9 * SR), 'bow stops after release');
});
test('timber-forest-09 no samples: no fetch, decode, audio file or Math.random in timber dsp, worklet, audio, drawing, presets', () => {
  const dir = path.resolve(import.meta.dirname, '../../timber/engine'); for (const f of ['dsp.mjs', 'worklet.js', 'audio.mjs', 'graphic.mjs', 'presets.mjs']) { const s = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\/.*$/gm, ''); assert.ok(!/Math\.random|fetch\(|decodeAudioData|new Audio\(|\.wav['"]|\.mp3['"]|\.ogg['"]|AudioBuffer\b/.test(s), f); }
  assert.ok(!fs.readdirSync(path.resolve(dir, '..')).some((f) => /\.(wav|mp3|ogg|flac)$/.test(f)), 'no audio files in timber/');
});
test('timber-forest-10 24 presets: valid, unique, in range, non-silent, finite, under limiter, every material and exciter used, help words valid', () => {
  assert.equal(PRESETS.length, 24); assert.equal(new Set(PRESETS.map((p) => p.name)).size, 24); const mats = new Set(), exs = new Set();
  for (const p of PRESETS) { mats.add(Math.round(p.params.material)); exs.add(p.params.exciter); assert.ok(EXCITERS.includes(p.params.exciter)); for (const [k, [lo, hi]] of Object.entries(RANGES)) assert.ok(p.params[k] >= lo && p.params[k] <= hi, `${p.name} ${k}`);
    const x = renderNotes([{ note: 57, startBeat: 0, beats: 1.5 }, { note: 64, startBeat: 2, beats: 1 }], p.params, { bpm: 120, bars: 2 }); let pk = 0; for (const v of x) { assert.ok(Number.isFinite(v), p.name); pk = Math.max(pk, Math.abs(v)); } assert.ok(rms(x) > 0.01, `${p.name} silent ${rms(x)}`); assert.ok(pk < 1.0, `${p.name} peak ${pk}`); const fx = fitToBars(x, { bpm: 120, bars: 2 }); let fp = 0; for (const v of fx) fp = Math.max(fp, Math.abs(v)); assert.ok(fp <= 0.892); }
  assert.equal(mats.size, 8); assert.equal(exs.size, 3); assert.deepEqual(missingHelp(Object.keys(HELP), HELP), []);
});
test('timber-forest-11 ring drawing: deterministic, 7-11 eccentric rings, broken, not circles, material changes spacing, same family across seeds', () => {
  const a = logDrawing({ seed: 7, material: 0 }), b = logDrawing({ seed: 7, material: 0 }); assert.deepEqual(a, b, 'same seed same drawing'); assert.notDeepEqual(a.strokes, logDrawing({ seed: 8, material: 0 }).strokes, 'different seed differs');
  const small = logDrawing({ seed: 7, material: 0, detail: 0.6 }); assert.deepEqual(small.strokes.filter((s) => s.kind !== 'grain'), a.strokes.filter((s) => s.kind !== 'grain'), 'size bucket changes grain detail only, never composition');
  for (const seed of [1, 7, 42, 99]) for (let m = 0; m < 8; m++) { const d = logDrawing({ seed, material: m }); assert.ok(d.ringCount >= 7 && d.ringCount <= 11, `${m} rings ${d.ringCount}`);
    const bark = d.strokes.find((s) => s.kind === 'bark'), rad = bark.pts.map(([x, y]) => Math.hypot(x - d.cx, y - d.cy)), mn = Math.min(...rad), mx = Math.max(...rad); assert.ok((mx - mn) / ((mx + mn) / 2) > 0.05, `bark is not a circle (${m}, ${seed})`);
    const ringIds = new Set(d.strokes.filter((s) => s.kind === 'ring').map((s) => s.ring)); const pieces = {}; d.strokes.filter((s) => s.kind === 'ring' && !s.split).forEach((s) => { pieces[s.ring] = (pieces[s.ring] || 0) + 1; }); assert.ok(Object.values(pieces).filter((n) => n > 1).length >= 2 || ringIds.size < 3, `at least two rings are broken (${m}, ${seed})`);
    const cs = d.strokes.filter((s) => s.kind === 'check'); assert.equal(cs.length, 2); assert.equal(d.strings.length, 8); assert.ok(d.strokes.filter((s) => s.kind === 'grain').length >= 3); }
  assert.ok(look(3).crack > look(0).crack * 1.5, 'ice has longer cracks'); assert.ok(look(2).rings > look(1).rings, 'steel has finer rings than glass'); const mid = logDrawing({ seed: 7, material: 0.5 }); assert.ok(mid.ringCount >= 7 && mid.ringCount <= 11, 'morph gives a valid drawing between materials');
  assert.equal(exciterHint('pluck', a).length, 0); assert.equal(exciterHint('bow', a).length, 1); assert.equal(exciterHint('breath', a).length, 3);
});
test('timber export is bar-exact at 1/2/4 bars (wav length, midi parse-back)', () => {
  for (const bars of [1, 2, 4]) for (const bpm of [90, 120, 133]) { const notes = [{ note: 57, startBeat: 0, beats: 1 }, { note: 64, startBeat: bars * 4 - 0.5, beats: 3 }]; const x = renderNotes(notes, PRESETS[0].params, { bpm, bars }); const wav = wavBytes(fitToBars(x, { bpm, bars }), SR); assert.equal((wav.length - 44) / 2, Math.round(bars * 4 * 60 / bpm * SR));
    const pm = parseMidi(midiBytes(notes.map((q) => ({ ...q, beats: Math.min(q.beats, bars * 4 - q.startBeat) })), { bpm, bars })); assert.equal(pm.endBeat, bars * 4); assert.equal(pm.notes.length, 2); }
});
