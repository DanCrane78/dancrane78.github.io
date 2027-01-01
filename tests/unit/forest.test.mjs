// forest dsp + presets + drawing (timber-forest-19..24 at unit level). measured, not asserted by eye.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { renderNotes, Forest, TREES, DEFAULTS, RANGES, partialLevels } from '../../forest/engine/dsp.mjs'; import { PRESETS } from '../../forest/engine/presets.mjs'; import { HELP } from '../../forest/engine/meta.mjs';
import { canopyDrawing, leafSpot } from '../../forest/engine/graphic.mjs'; import { fitToBars, wavBytes, midiBytes, parseMidi } from '../../shared/inkseam/export.mjs'; import { missingHelp } from '../../shared/inkseam/controls.mjs'; import { goertzel } from '../helpers/dsp.mjs';
const SR = 44100, rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] ** 2; return Math.sqrt(s / (b - a)); };
const one = (p, beats = 4, note = 57) => renderNotes([{ note, startBeat: 0, beats, velocity: 100 }], { ...DEFAULTS, ...p }, { bpm: 120, bars: 3, fold: false });
const centroid = (x) => { let num = 0, den = 0; for (let f = 100; f < 10000; f *= 1.06) { const m = goertzel(x, SR, f); num += f * m; den += m; } return num / den; };
const attack = (x) => { const w = 220, env = []; for (let i = 0; i + w < SR * 0.6; i += w) env.push(rms(x, i, i + w)); const pk = Math.max(...env); return env.findIndex((v) => v >= 0.5 * pk) * w / SR; }; // seconds until the note reaches half of its early peak
const cv = (x) => { const w = 2205, e = []; for (let i = SR * 0.4; i + w < SR * 1.8; i += w) e.push(rms(x, i, i + w)); const m = e.reduce((a, b) => a + b) / e.length; return Math.sqrt(e.reduce((a, b) => a + (b - m) ** 2, 0) / e.length) / m; };
const hf = (x) => { let s = 0, n = 0; for (let i = SR * 0.5; i < SR * 1.8; i++) { s += (x[i] - x[i - 1]) ** 2; n++; } return Math.sqrt(s / n); };

test('timber-forest-19 six trees differ: willow is slower than birch, yew is darker than birch, pine has weaker even partials than oak (measured)', () => {
  assert.equal(TREES.length, 6); const x = TREES.map((_, t) => one({ tree: t, rain: 0, wind: 0 })); const a = x.map(attack), c = x.map((y) => centroid(y.subarray(SR * 0.3 | 0, SR * 0.8 | 0)));
  assert.ok(a[3] > a[1] + 0.05, `willow ${a[3]} birch ${a[1]}`); assert.ok(c[5] < c[1] * 0.85, `yew ${c[5] | 0} birch ${c[1] | 0}`);
  const ev = (y) => goertzel(y.subarray(SR * 0.5 | 0, SR * 1.0 | 0), SR, 440) / goertzel(y.subarray(SR * 0.5 | 0, SR * 1.0 | 0), SR, 660); assert.ok(ev(x[2]) < ev(x[0]) * 0.6, `pine 2nd/3rd ${ev(x[2])} oak ${ev(x[0])}`);
  assert.ok(partialLevels(4, 0.6).length === 8 && partialLevels(0, 1)[3] > partialLevels(0, 0)[3], 'sun lifts high partials');
  assert.equal(new Set(c.map((v) => Math.round(v / 20))).size >= 4, true, `centroids ${c.map((v) => v | 0)}`);
});
test('timber-forest-20 weather is measured: sun brightens, wind moves the level, rain adds drops, mist slows the attack', () => {
  const base = { tree: 0, rain: 0, wind: 0, sun: 0.5, mist: 0, energy: 0.8 };
  const dark = centroid(one({ ...base, sun: 0 }).subarray(SR * 0.5 | 0, SR * 1.0 | 0)), bright = centroid(one({ ...base, sun: 1 }).subarray(SR * 0.5 | 0, SR * 1.0 | 0)); assert.ok(bright > dark * 1.3, `sun ${dark | 0} -> ${bright | 0}`);
  assert.ok(cv(one({ ...base, wind: 1 })) > cv(one({ ...base, wind: 0 })) * 1.5, `wind cv ${cv(one({ ...base, wind: 1 }))} vs ${cv(one({ ...base, wind: 0 }))}`);
  assert.ok(hf(one({ ...base, rain: 1 })) > hf(one({ ...base, rain: 0 })) * 1.3, 'rain adds high drops'); assert.ok(attack(one({ ...base, tree: 3, mist: 1 })) > attack(one({ ...base, tree: 3, mist: 0 })) + 0.05, 'mist slows');
  const dry = one({ ...base, rain: 0 }), x2 = renderNotes([], { ...base, rain: 1 }, { bpm: 120, bars: 1 }); assert.ok(rms(x2) === 0, 'no note, no rain, no sound'); assert.ok(rms(dry) > 0.01);
});
test('timber-forest-21 weather sweep: no zipper, no click, finite. sun, wind and mist swept (rain drops are content, not a step) on a held note stay within 1.5x of the static step', () => {
  const run = (sweep) => { const t = new Forest(SR, { tree: 3, energy: 0.6, rain: 0 }); const out = new Float32Array(SR * 2); t.noteOn(57, { velocity: 100 }); let pos = 0; for (let b = 0; b < out.length / 512; b++) { if (sweep && b * 512 > SR * 0.5 && b * 512 < SR * 1.5) { const f = (b * 512 - SR * 0.5) / SR; t.setParams({ sun: f, wind: f, mist: 1 - f }); } t.process(out, pos, 512); pos += 512; } return out; };
  const stat = run(false), sw = run(true); const maxStep = (x) => { let m = 0; for (let i = SR * 0.4; i < SR * 1.8; i++) { assert.ok(Number.isFinite(x[i])); m = Math.max(m, Math.abs(x[i] - x[i - 1])); } return m; }; const a = maxStep(stat), b = maxStep(sw); assert.ok(b < a * 1.5 + 0.02, `sweep step ${b.toFixed(4)} vs static ${a.toFixed(4)}`); let pk = 0; for (const v of sw) pk = Math.max(pk, Math.abs(v)); assert.ok(pk < 1.0);
});
test('timber-forest-22 no samples: no fetch, decode, audio file or Math.random in forest dsp, worklet, audio, drawing, presets', () => {
  const dir = path.resolve(import.meta.dirname, '../../forest/engine'); for (const f of ['dsp.mjs', 'worklet.js', 'audio.mjs', 'graphic.mjs', 'presets.mjs']) { const s = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\/.*$/gm, ''); assert.ok(!/Math\.random|fetch\(|decodeAudioData|new Audio\(|\.wav['"]|\.mp3['"]|\.ogg['"]|AudioBuffer\b/.test(s), f); }
  assert.ok(!fs.readdirSync(path.resolve(dir, '..')).some((f) => /\.(wav|mp3|ogg|flac)$/.test(f)), 'no audio files in forest/');
});
test('timber-forest-23 12 presets: valid, unique, in range, non-silent, finite, under limiter, every tree used, help words valid', () => {
  assert.equal(PRESETS.length, 12); assert.equal(new Set(PRESETS.map((p) => p.name)).size, 12); const trees = new Set();
  for (const p of PRESETS) { trees.add(p.params.tree); for (const [k, [lo, hi]] of Object.entries(RANGES)) assert.ok(p.params[k] >= lo && p.params[k] <= hi, `${p.name} ${k}`);
    const x = renderNotes([{ note: 57, startBeat: 0, beats: 1.5 }, { note: 64, startBeat: 2, beats: 1 }], p.params, { bpm: 120, bars: 2 }); let pk = 0; for (const v of x) { assert.ok(Number.isFinite(v), p.name); pk = Math.max(pk, Math.abs(v)); } assert.ok(rms(x) > 0.01, `${p.name} silent ${rms(x)}`); assert.ok(pk < 1.0, `${p.name} peak ${pk}`); const fx = fitToBars(x, { bpm: 120, bars: 2 }); let fp = 0; for (const v of fx) fp = Math.max(fp, Math.abs(v)); assert.ok(fp <= 0.892); }
  assert.equal(trees.size, 6); assert.deepEqual(missingHelp(Object.keys(HELP), HELP), []);
});
test('timber-forest-24 canopy drawing: deterministic, six trees, selected heavier, weather fades in by weight, detail changes leaves only, energy changes no composition', () => {
  const a = canopyDrawing({ seed: 7, tree: 0 }), b = canopyDrawing({ seed: 7, tree: 0 }); assert.deepEqual(a, b); assert.notDeepEqual(a.strokes, canopyDrawing({ seed: 8, tree: 0 }).strokes); assert.equal(a.trees.length, 6);
  const w = (d, i) => d.strokes.find((s) => s.kind === 'trunk' && s.tree === i).w; assert.ok(w(a, 0) > w(canopyDrawing({ seed: 7, tree: 2 }), 0) * 1.3, 'selected tree is drawn heavy');
  const small = canopyDrawing({ seed: 7, tree: 0, detail: 0.6 }); assert.deepEqual(small.strokes.filter((s) => s.kind !== 'leaf'), a.strokes.filter((s) => s.kind !== 'leaf'), 'detail changes leaves only');
  const fix = (d) => d.strokes.filter((s) => ['trunk', 'canopy', 'bark', 'berry'].includes(s.kind) || (s.kind === 'branch' && s.lvl === 1)); assert.deepEqual(fix(canopyDrawing({ seed: 7, energy: 0.1 })), fix(canopyDrawing({ seed: 7, energy: 0.95 })), 'energy adds branches, moves nothing');
  const n = (k, o) => canopyDrawing({ seed: 7, ...o }).strokes.filter((s) => s.kind === k && s.a > 0).length; assert.ok(n('rain', { rain: 0.9 }) > n('rain', { rain: 0.2 }) && n('rain', { rain: 0 }) === 0); assert.ok(n('mist', { mist: 0.9 }) > n('mist', { mist: 0.1 })); assert.ok(n('leaf', { sun: 1 }) > n('leaf', { sun: 0 }));
  assert.ok(n('branch', { energy: 1 }) > n('branch', { energy: 0 }), 'energy adds branches'); const lean = (o) => canopyDrawing({ seed: 7, ...o }).trees[0].cx; assert.ok(lean({ wind: 1 }) > lean({ wind: 0 }) + 5, 'wind leans the canopy');
  for (let t = 0; t < 6; t++) for (let p = 0; p < 8; p++) { const [x, y] = leafSpot(canopyDrawing({ seed: 7, tree: t }), p); assert.ok(x > 0 && x < 1200 && y > 0 && y < 320); } assert.ok(!a.strokes.some((s) => s.kind === 'sun' && s.brick), 'the sun is never brick');
});
test('forest export is bar-exact at 1/2/4 bars (wav length, midi parse-back)', () => {
  for (const bars of [1, 2, 4]) for (const bpm of [90, 120, 133]) { const notes = [{ note: 57, startBeat: 0, beats: 1 }, { note: 64, startBeat: bars * 4 - 0.5, beats: 3 }]; const x = renderNotes(notes, PRESETS[0].params, { bpm, bars }); const wav = wavBytes(fitToBars(x, { bpm, bars }), SR); assert.equal((wav.length - 44) / 2, Math.round(bars * 4 * 60 / bpm * SR));
    const pm = parseMidi(midiBytes(notes.map((q) => ({ ...q, beats: Math.min(q.beats, bars * 4 - q.startBeat) })), { bpm, bars })); assert.equal(pm.endBeat, bars * 4); assert.equal(pm.notes.length, 2); }
});
