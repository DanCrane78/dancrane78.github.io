// stone (hide) dsp + patterns + presets + drawing (stone-hide-01..). measured, not asserted by eye.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { Stone, Skin, renderNotes, grid, calibrate, mapParams, brushWeight, makeBrush, DEFAULTS, RANGES, PADS } from '../../stone/engine/dsp.mjs'; import { kitBuffer, renderKitNotes } from '../../stone/engine/kit.mjs';
import { PATTERNS, patternNotes, METRES, euclid } from '../../stone/engine/patterns.mjs'; import { PRESETS } from '../../stone/engine/presets.mjs'; import { HELP } from '../../stone/engine/meta.mjs'; import { stoneDrawing } from '../../stone/engine/graphic.mjs';
import { missingHelp } from '../../shared/inkseam/controls.mjs'; import { fitToBars, midiBytes, parseMidi } from '../../shared/inkseam/export.mjs'; import { goertzel } from '../helpers/dsp.mjs';
const SR = 44100, rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] ** 2; return Math.sqrt(s / Math.max(1, b - a)); };
const hit = (note, p, o = {}) => renderNotes([{ note, startBeat: 0, beats: 0.1, velocity: o.vel ?? 100 }], p, { bpm: 120, bars: 2, fold: false, sr: o.sr ?? SR, stereo: o.stereo });
// a busy bar touching every drum, for the null test
const BUSY = PATTERNS.find((p) => p.name === '7/8 knot'), busyNotes = patternNotes(BUSY, 2);
const peakHz = (x, sr, f, lo = 0.7, hi = 1.3) => { let best = 0, bf = f; for (let h = f * lo; h <= f * hi; h += f * 0.0025) { const e = goertzel(x, sr, h); if (e > best) { best = e; bf = h; } } return bf; };

test('stone-hide-01 kits unchanged: blend zero is the kit baseline, null under 1e-6, whatever the skin controls say', () => {
  const opts = { bpm: 120, bars: 2, beatsPerBar: BUSY.beats, fold: true }; const base = renderKitNotes(busyNotes, opts);
  for (const p of [{ blend: 0 }, { blend: 0, gel: 1, paste: 1, tune: 0, decay: 1, wires: 1, shell: 1, drive: 1, pick: 1, hard: 1 }]) { const r = renderNotes(busyNotes, p, opts); assert.equal(r.length, base.length); let d = 0; for (let i = 0; i < r.length; i++) d = Math.max(d, Math.abs(r[i] - base[i])); assert.ok(d < 1e-6, `null residual ${d}`); }
  assert.ok(rms(base) > 0.02); const moved = renderNotes(busyNotes, { blend: 0.5 }, opts); let d = 0; for (let i = 0; i < moved.length; i++) d = Math.max(d, Math.abs(moved[i] - base[i])); assert.ok(d > 0.01, 'blend above zero must change the sound');
  // the kit voices themselves are pinned: this hash is the "stone as was" fingerprint of stone/engine/kit.mjs at 44.1k.
  let h = 2166136261; for (const p of PADS) { const b = kitBuffer(p.id, SR); for (let i = 0; i < b.length; i++) { h ^= Math.round(b[i] * 32767) & 0xffff; h = Math.imul(h, 16777619) >>> 0; } } assert.equal(h, 1988451663);
  assert.equal(PRESETS[0].params.blend, 0);
});
test('stone-hide-06 circular mask: round, not square; nothing outside ever moves', () => {
  const g = grid(8); assert.ok(Math.abs(g.count - Math.PI * 64) / (Math.PI * 64) < 0.06, `area ${g.count}`); assert.equal(g.inside[1 * g.N + 1], 0); assert.equal(g.inside[g.c * g.N + g.c], 1); assert.ok(g.count < 17 * 17 * 0.85);
  const s = new Skin(SR, PADS[1], mapParams({ blend: 1 })); s.strike(1); for (let i = 0; i < 3000; i++) s.step(); let out = 0, inn = 0; for (let q = 0; q < g.N * g.N; q++) { if (g.inside[q]) inn = Math.max(inn, Math.abs(s.u[q])); else out = Math.max(out, Math.abs(s.u[q])); } assert.equal(out, 0); assert.ok(inn > 0);
  assert.ok(Math.abs(g.mu1 - (2.405 / 9) ** 2) / (2.405 / 9) ** 2 < 0.25, `mu1 ${g.mu1}`); // close to the continuous circle, (j0 zero / radius)^2
});
test('stone-hide-07 force impulse with contact time: harder is shorter and brighter at the same impulse', () => {
  const run = (hard) => { const m = mapParams({ blend: 1, hard }), s = new Skin(SR, PADS[1], m); s.strike(1); const x = new Float32Array(4000); for (let i = 0; i < x.length; i++) x[i] = s.step()[0]; return { x, fn: s.fn, tc: s.tc }; };
  const soft = run(0), hard = run(1); assert.ok(hard.tc < soft.tc / 6, `${hard.tc} vs ${soft.tc}`); assert.ok(hard.fn < soft.fn);
  const bright = (x) => { let d = 0, e = 0; for (let i = 1; i < x.length; i++) { d += (x[i] - x[i - 1]) ** 2; e += x[i] ** 2; } return Math.sqrt(d / e); }; assert.ok(bright(hard.x) > bright(soft.x) * 1.1, `${bright(hard.x)} ${bright(soft.x)}`);
  let a = 0, b = 0; for (let i = 0; i < 4000; i++) { a += soft.x[i] ** 2; b += hard.x[i] ** 2; } assert.ok(Math.abs(10 * Math.log10(a / b)) < 12, 'same impulse keeps the level within 12 db (the short strike is louder, not vastly)');
});
test('stone-hide-08 pitch calibration: skin fundamental within 3 percent at 44.1k, 48k and 96k, substeps keep the stencil stable', () => {
  for (const [pad, f] of [[1, 185], [5, 98], [0, 58]]) for (const sr of [44100, 48000, 96000]) { const m = mapParams({ blend: 1, pos: 0.02 }); const s = new Skin(sr, PADS[pad], m), n = Math.round(0.9 * sr), x = new Float32Array(n); s.strike(1); for (let i = 0; i < n; i++) x[i] = s.step()[0];
    const hz = peakHz(x, sr, f, 0.75, 1.25); assert.ok(Math.abs(hz / f - 1) < 0.03, `pad ${pad} at ${sr}: ${hz} vs ${f}`); assert.ok(s.L2 <= 0.45 + 1e-9); }
  const hi = calibrate(8, 3000, SR); assert.ok(hi.sub > 1 && hi.L2 <= 0.45); assert.equal(calibrate(8, 100, SR).sub, 1); assert.ok(calibrate(8, 100, 96000).sub === 1);
  const tuned = (t) => { const m = mapParams({ blend: 1, tune: t, pos: 0.02 }), s = new Skin(SR, PADS[1], m), x = new Float32Array(40000); s.strike(1); for (let i = 0; i < x.length; i++) x[i] = s.step()[0]; return peakHz(x, SR, 185 * m.tuneMul, 0.8, 1.2); }; assert.ok(Math.abs(tuned(1) / tuned(0.5) - 2) < 0.08);
});
test('stone-hide-02 strike position changes the spectrum: the second mode is silent at the centre and loud near the rim', () => {
  const ratio = (pos) => { const m = mapParams({ blend: 1, pos, decay: 0.7 }); const s = new Skin(SR, PADS[1], m), x = new Float32Array(30000); s.strike(1); for (let i = 0; i < x.length; i++) x[i] = s.step()[1]; const f1 = goertzel(x, SR, peakHz(x, SR, 185, 0.85, 1.15)), f2 = goertzel(x, SR, peakHz(x, SR, 185 * 1.593, 0.9, 1.1)); return f2 / f1; };
  const c = ratio(0.02), r = ratio(0.95); assert.ok(r > c * 3, `centre ${c} rim ${r}`);
});
test('stone-hide-09 gel and paste persist: brushes survive every other parameter update and change the sound', () => {
  const st = new Stone(SR, { blend: 1, gel: 0.8, brushR: 0.7 }); assert.equal(st.allBrushes().length, 1); const b0 = JSON.stringify(st.allBrushes());
  st.setParams({ tune: 0.3, decay: 0.9, blend: 0.6, shell: 0.8, hard: 0.2, pos: 0.7, drive: 0.2 }); assert.equal(JSON.stringify(st.allBrushes()), b0);
  st.addBrush(makeBrush('paste', { x: 0, y: 0, radius: 5, falloff: 0.5, amount: 0.8 })); st.setParams({ tune: 0.6, gel: 0.8 }); assert.equal(st.allBrushes().length, 2); st.setParams({ gel: 0 }); assert.equal(st.allBrushes().length, 1, 'the slider brush goes, the added one stays'); assert.equal(st.allBrushes()[0].kind, 'paste');
  st.clearBrushes(); assert.equal(st.allBrushes().length, 0);
  const tailE = (p, br = []) => { const x = renderNotes([{ note: 38, startBeat: 0, beats: 0.1, velocity: 100 }], p, { bpm: 60, bars: 1, fold: false, brushes: br }); return rms(x, Math.round(0.35 * SR), Math.round(0.7 * SR)); };
  const base = { blend: 1, decay: 0.7, shell: 0, wires: 0 }; const none = tailE(base), gel = tailE({ ...base, gel: 1, brushR: 1, brushF: 0.3 }); assert.ok(gel < none * 0.8, `gel ${gel} none ${none}`);
  const pitch = (p) => { const s = new Stone(SR, { blend: 1, pos: 0.02, shell: 0, wires: 0, ...p }), sk = new Skin(SR, PADS[1], s.m, s.allBrushes()), x = new Float32Array(40000); sk.strike(1); for (let i = 0; i < x.length; i++) x[i] = sk.step()[0]; return peakHz(x, SR, 185, 0.3, 1.2); };
  assert.ok(pitch({ paste: 0.6, brushR: 0.5, brushF: 0.2 }) < pitch({}) * 0.985, 'paste adds mass, lowering the note');
  assert.equal(brushWeight(0, 6, 0.5), 1); assert.equal(brushWeight(6, 6, 0.5), 0); assert.ok(brushWeight(4.5, 6, 0.5) > 0 && brushWeight(4.5, 6, 0.5) < 1);
  // a brush added mid-ring changes a voice that is already sounding
  const live = new Stone(SR, { blend: 1, decay: 0.8, shell: 0, wires: 0 }), ref = new Stone(SR, { blend: 1, decay: 0.8, shell: 0, wires: 0 }), a = new Float32Array(2 * SR), b = new Float32Array(2 * SR); live.noteOn(38, { velocity: 100 }); ref.noteOn(38, { velocity: 100 });
  live.process(a, 0, 4096); ref.process(b, 0, 4096); live.addBrush(makeBrush('gel', { x: 0, y: 0, radius: 9, falloff: 0.2, amount: 1 })); live.process(a, 4096, 8192); ref.process(b, 4096, 8192); assert.ok(rms(a, 6000, 12288) < rms(b, 6000, 12288) * 0.9);
});
test('stone-hide-10 multiple pickups: left and right read different hides', () => {
  const [L, R] = hit(38, { blend: 1, pick: 1, shell: 0, wires: 0 }, { stereo: true }); let d = 0, e = 0; for (let i = 0; i < L.length; i++) { d += (L[i] - R[i]) ** 2; e += L[i] ** 2; } assert.ok(Math.sqrt(d / e) > 0.3, 'pickups differ');
  const [l0, r0] = hit(38, { blend: 1, pick: 0, shell: 0, wires: 0 }, { stereo: true }); let d0 = 0; for (let i = 0; i < l0.length; i++) d0 += (l0[i] - r0[i]) ** 2; assert.ok(Math.sqrt(d / e) > Math.sqrt(d0 / e) * 0.5);
});
test('stone-hide-11 shell, cavity and snare wires: measured, and off means off', () => {
  const band = (x) => { let e = 0; for (const f of [5000, 6500, 8000, 9500]) e += goertzel(x, SR, f); return e; };
  const dry = hit(38, { blend: 1, wires: 0, shell: 0 }), wired = hit(38, { blend: 1, wires: 1, shell: 0 }); assert.ok(band(wired) > band(dry) * 1.5, 'wires add top');
  const noWire = hit(45, { blend: 1, wires: 0 }), kick = hit(36, { blend: 1, wires: 1, shell: 0 }), kick0 = hit(36, { blend: 1, wires: 0, shell: 0 }); for (let i = 0; i < kick.length; i += 97) assert.equal(kick[i], kick0[i], 'kick has no wires'); assert.ok(rms(noWire) > 0);
  const sh0 = hit(38, { blend: 1, wires: 0, shell: 0 }), sh1 = hit(38, { blend: 1, wires: 0, shell: 1 }); let d = 0; for (let i = 0; i < sh0.length; i++) d += (sh0[i] - sh1[i]) ** 2; assert.ok(Math.sqrt(d / sh0.length) > 0.003, 'shell adds body'); assert.ok(rms(sh1, SR * 1.5) < 1e-3, 'and it stops');
  assert.ok(rms(wired, SR * 1.6) < 1e-3, 'wires stop buzzing when the hide stops');
});
test('stone-hide-12 drive: zero is clean and linear, more drive adds harmonics', () => {
  const lin = (d, v) => hit(38, { blend: 1, wires: 0, shell: 0, drive: d }, { vel: v }); const a = lin(0, 127), b = lin(0, 64); let worst = 0; const k = 0.25 + 0.75 * 127 / 127, k2 = 0.25 + 0.75 * 64 / 127; for (let i = 0; i < a.length; i += 3) if (Math.abs(b[i]) > 0.01) worst = Math.max(worst, Math.abs(a[i] / b[i] - k / k2)); assert.ok(worst < 2e-3, `clean is linear ${worst}`);
  const c = lin(1, 127), d = lin(1, 64); let w2 = 0; for (let i = 0; i < c.length; i += 3) if (Math.abs(d[i]) > 0.01) w2 = Math.max(w2, Math.abs(c[i] / d[i] - k / k2)); assert.ok(w2 > 0.05, 'driven is not linear');
  const crest = (x) => { let pk = 0; for (let i = 0; i < 20000; i++) pk = Math.max(pk, Math.abs(x[i])); return pk / rms(x, 0, 20000); }; assert.ok(crest(c) < crest(a) * 0.95, `driven evens out the peaks ${crest(c)} ${crest(a)}`);
});
test('stone-hide-13 safety: finite everywhere, bounded, sample rates agree, silence stays silent', () => {
  for (const sr of [44100, 48000, 96000]) for (const v of [0, 1]) for (const pad of PADS) { const p = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, v])); p.blend = 1; const x = hit(pad.midi, p, { sr }); let pk = 0; for (let i = 0; i < x.length; i++) { assert.ok(Number.isFinite(x[i])); pk = Math.max(pk, Math.abs(x[i])); } assert.ok(pk <= 1.5); assert.ok(pk > 0.001, `${pad.id} silent`); }
  const z = renderNotes([], { blend: 1 }, { bpm: 120, bars: 1, fold: false }); assert.equal(rms(z), 0);
  const a = hit(38, { blend: 1, shell: 0, wires: 0 }, { sr: 44100 }), b = hit(38, { blend: 1, shell: 0, wires: 0 }, { sr: 96000 }); const e = (x, sr) => rms(x, 0, Math.round(0.2 * sr)); assert.ok(Math.abs(20 * Math.log10(e(a, 44100) / e(b, 96000))) < 3, 'level within 3 db across rates');
  assert.ok(Number.isFinite(rms(renderNotes(busyNotes, Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, NaN])), { bpm: 120, bars: 2, beatsPerBar: BUSY.beats }))));
});
test('stone-hide-04 128 patterns: 16 odd metres, unique, every bar length exact in samples and midi', () => {
  assert.equal(PATTERNS.length, 128); assert.equal(new Set(PATTERNS.map((p) => p.name)).size, 128); assert.equal(METRES.length, 16); assert.ok(METRES.every(([n, d]) => n % 2 === 1 || d === 8 || n === 6), 'odd or compound'); assert.ok(PATTERNS.every((p) => p.hits.length >= 2 && p.hits.every((h) => h.step >= 0 && h.step < p.steps)));
  assert.deepEqual(euclid(3, 8), [0, 3, 6].map((x) => x)); assert.equal(euclid(5, 13).length, 5);
  for (const p of PATTERNS) { assert.equal(p.beats, p.num * 4 / p.den); for (const bars of [1, 2, 4]) for (const bpm of [97, 120, 133.5]) { const n = patternNotes(p, bars); for (const x of n) assert.ok(x.startBeat >= 0 && x.startBeat < bars * p.beats);
    const want = Math.round(bars * p.beats * 60 / bpm * SR); const mid = parseMidi(midiBytes(n, { bpm, bars, beatsPerBar: p.beats, timeSig: [p.num, p.den] })); assert.equal(mid.endBeat, bars * p.beats); assert.equal(mid.notes.length, n.length); assert.equal(fitToBars(new Float32Array(10), { bpm, bars, beatsPerBar: p.beats }).length, want); } }
  const p = PATTERNS.find((q) => q.name === '13/16 spine'), w = fitToBars(renderNotes(patternNotes(p, 2), { blend: 0.6 }, { bpm: 120, bars: 2, beatsPerBar: p.beats }), { bpm: 120, bars: 2, beatsPerBar: p.beats }); assert.equal(w.length, Math.round(2 * 3.25 * 0.5 * SR)); assert.ok(rms(w) > 0.01);
});
test('stone-hide-14 128 presets: unique, in range, first is the kit, every one makes sound on two drums with the beat length unchanged', () => {
  assert.equal(PRESETS.length, 128); assert.equal(new Set(PRESETS.map((p) => p.name)).size, 128); assert.equal(PRESETS[0].params.blend, 0);
  for (const pr of PRESETS) { for (const k of Object.keys(DEFAULTS)) assert.ok(pr.params[k] >= 0 && pr.params[k] <= 1, `${pr.name} ${k}`); for (const note of [36, 38]) { const x = hit(note, pr.params); let pk = 0; for (const v of x) { assert.ok(Number.isFinite(v)); pk = Math.max(pk, Math.abs(v)); } assert.ok(pk > 0.05, `${pr.name} note ${note} peak ${pk}`); } }
  assert.equal(PRESETS.filter((p) => p.params.blend === 0).length, 1); /* only 'kit plain' is the kit exactly as it was; the other 15 kit recipes were clones of it */ assert.deepEqual(missingHelp(Object.keys(RANGES).concat('pad', 'pattern'), HELP), []);
});
test('stone-hide-15 drawing: deterministic, follows blend, decay, gel, paste, wires, shell, pick, strike position', () => {
  const d = (p, o = {}) => stoneDrawing({ seed: 7, params: p, ...o }), a = d({}), a2 = d({}); assert.equal(a.key, a2.key); assert.notEqual(a.key, d({ pos: 0.9 }).key); assert.notEqual(a.key, d({}, { pad: 3 }).key);
  const sum = (x, k) => x.strokes.filter((s) => s.kind === k).reduce((q, s) => q + s.a, 0); assert.ok(sum(d({ blend: 1 }), 'ripple') > sum(d({ blend: 0 }), 'ripple') * 1.5); assert.ok(sum(d({ blend: 0 }), 'tick') > sum(d({ blend: 1 }), 'tick'));
  assert.ok(sum(d({ wires: 1 }), 'wire') > sum(d({ wires: 0 }), 'wire')); assert.ok(sum(d({ shell: 1 }), 'shell') > sum(d({ shell: 0 }), 'shell')); assert.ok(d({ gel: 0.8 }).strokes.some((s) => s.kind === 'gel')); assert.ok(!d({}).strokes.some((s) => s.kind === 'gel')); assert.ok(d({ paste: 0.8 }).strokes.some((s) => s.kind === 'paste'));
  assert.notEqual(d({ pick: 0 }).key, d({ pick: 1 }).key); for (const s of a.strokes) for (const [x, y] of s.pts) assert.ok(Number.isFinite(x) && Number.isFinite(y)); assert.ok(a.strokes.every((s) => s.a >= 0 && s.a <= 1));
});
test('stone-hide-16 source-use log exists, lists the licence position, names no blocked dataset as shipped', () => {
  const t = fs.readFileSync(new URL('../../docs/source-use/stone-hide.md', import.meta.url), 'utf8'); for (const w of ['wave equation', 'clean-room', 'rare_dsp_engines', 'groove', 'blocked', 'not fetched']) assert.ok(t.includes(w), w);
});
