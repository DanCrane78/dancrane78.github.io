// choir core: formant fallback (energy in band, no samples), ranges, safety, drawing mapping, credit string. measured, not asserted by eye.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { renderNotes, ChoirVoice, formants, clampNote, cleanParams, PART_RANGE, PARTS, DEFAULTS, RANGES } from '../../choir/engine/dsp.mjs'; import { PRESETS } from '../../choir/engine/presets.mjs';
import { drawingSpec, pointedArch, MARK_MAP } from '../../choir/engine/graphic.mjs'; import { CREDIT_STRING } from '../../choir/engine/credit.mjs';
import { fitToBars, wavBytes, midiBytes, parseMidi } from '../../shared/inkseam/export.mjs'; import { goertzel } from '../helpers/dsp.mjs';
const SR = 44100, root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), db = (x) => 20 * Math.log10(x + 1e-12);
const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] ** 2; return Math.sqrt(s / (b - a)); };
const bandRms = (x, lo, hi) => { let e = 0, n = 0; for (let f = lo; f <= hi; f *= 1.03) { const m = goertzel(x, SR, f); e += m * m; n++; } return Math.sqrt(e / n); };
test('choir-04 formant fallback: sounds with no samples, energy sits at the vowel formants, not above them', () => {
  for (const [part, note] of [['alto', 64], ['tenor', 55]]) { const f = formants(part, 0); // ah
    const x = renderNotes([{ note, startBeat: 0, beats: 3 }], { part, vowel: 0, attack: 60 }, { bpm: 120, bars: 2, fold: false }).subarray(SR * 0.5, SR * 1.5);
    const inBand = bandRms(x, f[0] * 0.8, f[1] * 1.2), above = bandRms(x, 6000, 12000); assert.ok(rms(x) > 0.01, `${part} silent`); assert.ok(db(inBand / above) > 20, `${part} formant band only ${db(inBand / above).toFixed(1)} dB over 6-12 kHz`); }
});
test('choir-04 vowels move the energy: ah puts f2 near 1.1 kHz, ee near 2 kHz', () => {
  const at = (v) => { const x = renderNotes([{ note: 60, startBeat: 0, beats: 3 }], { part: 'alto', vowel: v, attack: 60, vib: 0, spread: 0, size: 1 }, { bpm: 120, bars: 2, fold: false }).subarray(SR * 0.5, SR * 1.5); return [bandRms(x, 1500, 2300), bandRms(x, 900, 1300)]; };
  const ah = at(0), ee = at(2); assert.ok(db(ee[0] / ee[1]) > db(ah[0] / ah[1]) + 6, 'ee has relatively more 1.5-2.3 kHz than ah');
});
test('choir ranges clamp honestly: folded by octaves into the part, reported, never throws', () => {
  for (const part of PARTS) { const [lo, hi] = PART_RANGE[part]; for (let n = -20; n < 160; n++) { const c = clampNote(n, part); assert.ok(c.note >= lo && c.note <= hi, `${part} ${n}`); assert.equal(c.clamped, c.note !== n); assert.ok(Math.abs(c.note - n) % 12 === 0); } }
  assert.equal(clampNote(NaN, 'alto').clamped, true); const v = new ChoirVoice(SR); assert.equal(v.noteOn(20).clamped, true); assert.equal(v.clamped, 1);
});
test('choir safety: garbage params clamp, output finite, no runaway, after the shared limiter peak <= -1 dbfs', () => {
  const bad = cleanParams({ vowel: NaN, size: 1e9, spread: -5, vib: Infinity, attack: 0, release: 'x', gain: 99, part: 'nope' }); for (const [k, [lo, hi]] of Object.entries(RANGES)) assert.ok(bad[k] >= lo && bad[k] <= hi, k); assert.equal(bad.part, 'auto');
  const nine = Array.from({ length: 14 }, (_, i) => ({ note: 40 + i * 3, startBeat: 0, beats: 4 })); // more notes than voices
  for (const p of [{}, { size: 8, gain: 1.5, breath: 0.5 }, bad]) { const x = renderNotes(nine, p, { bpm: 120, bars: 2 }); let pk = 0; for (const v of x) { assert.ok(Number.isFinite(v)); pk = Math.max(pk, Math.abs(v)); } assert.ok(pk < 8, `runaway ${pk}`);
    const fx = fitToBars(x, { bpm: 120, bars: 2 }); let fp = 0; for (const v of fx) fp = Math.max(fp, Math.abs(v)); assert.ok(db(fp) <= -1 + 1e-6, `peak ${db(fp)} dbfs`); }
});
test('choir presets: 32 unique, in range, non-silent, finite', () => { assert.equal(PRESETS.length, 32); assert.equal(new Set(PRESETS.map((p) => p.name)).size, 32);
  for (const p of PRESETS) { for (const [k, [lo, hi]] of Object.entries(RANGES)) assert.ok(p.params[k] >= lo && p.params[k] <= hi, `${p.name} ${k}`); const x = renderNotes([{ note: 57, startBeat: 0, beats: 3 }], p.params, { bpm: 120, bars: 2 }); assert.ok(x.every(Number.isFinite)); assert.ok(rms(x, SR * 0.5 | 0, SR * 1.5 | 0) > 0.005, `${p.name} silent`); } });
test('choir-06 take export: bar-exact at 1/2/4 bars, midi round-trips, loop folds seamlessly', () => {
  for (const bars of [1, 2, 4]) for (const bpm of [90, 120, 133]) { const notes = [{ note: 57, startBeat: 0, beats: 2 }, { note: 64, startBeat: bars * 4 - 1, beats: 1 }]; const x = renderNotes(notes, PRESETS[0].params, { bpm, bars });
    const wav = wavBytes(fitToBars(x, { bpm, bars }), SR); assert.equal((wav.length - 44) / 2, Math.round(bars * 4 * 60 / bpm * SR)); const pm = parseMidi(midiBytes(notes, { bpm, bars })); assert.equal(pm.endBeat, bars * 4); assert.ok(Math.abs(pm.bpm - bpm) < 0.01); assert.equal(pm.notes.length, 2); } });
test('choir-01 arches: pointed arch meets its feet and apex; every mark kind has a named sound parameter and moves when it moves', () => {
  const a = pointedArch(100, 200, 50, 120); assert.ok(Math.abs(a[0][0] - 50) < 1e-9 && Math.abs(a[24][1] - 80) < 1e-9 && Math.abs(a.at(-1)[0] - 150) < 1e-9);
  const base = drawingSpec(DEFAULTS, [], 1200, 360, 'alto'), again = drawingSpec(DEFAULTS, [], 1200, 360, 'alto'); assert.deepEqual(base, again); // same sound, same drawing
  const sig = (s) => JSON.stringify(s.strokes.map((k) => [k.kind, k.pts.length, Math.round(k.pts[Math.floor(k.pts.length / 2)][0] * 10), Math.round(k.pts[Math.floor(k.pts.length / 2)][1] * 10)])) + s.drops.length;
  const moves = { 'nave ribs': { size: 8 }, 'nave rise': { vowel: 4 }, 'rib wobble': { spread: 50 }, 'rib ripple': { vib: 1 }, 'ink drops': { breath: 0.5 }, 'tracery foils': { bright: 1 }, 'floor echoes': { release: 2500 }, 'aisle bays': { attack: 1200 } };
  for (const [mark, change] of Object.entries(moves)) { assert.ok(MARK_MAP[mark], `${mark} has a named parameter`); assert.notEqual(sig(drawingSpec({ ...DEFAULTS, ...change }, [], 1200, 360, 'alto')), sig(base), `${mark} does not respond`); }
  assert.notEqual(sig(drawingSpec(DEFAULTS, [], 1200, 360, 'soprano')), sig(drawingSpec(DEFAULTS, [], 1200, 360, 'bass'))); // nave height <- part
  const lit = drawingSpec(DEFAULTS, [57, 64], 1200, 360, 'alto'); assert.equal(lit.strokes.filter((s) => s.ink === 'brick').length, 2); assert.equal(base.strokes.filter((s) => s.ink === 'brick').length, 0, 'brick only for sounding notes');
  for (const k of lit.kinds) assert.ok(k in MARK_MAP, `unmapped mark kind ${k}`);
});
test('choir-02 credit string: exact, in the licence file, the about page, the source-use log, and the choir page source', () => {
  const want = 'Choir samples derived from VocalSet (Wilkins, Seetharaman, Wahl, Pardo 2018), CC BY 4.0, https://doi.org/10.5281/zenodo.1442513 — epic-choir by thepok'; assert.equal(CREDIT_STRING, want);
  for (const f of ['choir/samples/LICENCE.txt', 'choir/about/index.html', 'docs/source-use/choir.md']) assert.ok(fs.readFileSync(path.join(root, f), 'utf8').includes(want), `${f} lacks the credit string`);
  const page = fs.readFileSync(path.join(root, 'choir/choir.mjs'), 'utf8'); assert.ok(page.includes('CREDIT_STRING')); const lic = fs.readFileSync(path.join(root, 'choir/samples/LICENCE.txt'), 'utf8'); for (const w of ['modifications', 'no endorsement', 'not exclusive']) assert.ok(lic.includes(w));
});
test('choir PAR-01: choir re-implements no shared module', () => { for (const f of fs.readdirSync(path.join(root, 'choir'), { recursive: true })) { if (!/\.(m?js|html)$/.test(f)) continue; const s = fs.readFileSync(path.join(root, 'choir', f), 'utf8'); assert.ok(!/const\s+SCALES\s*=|function\s+snapToScale|function\s+padToMidi|function\s+wavBytes|function\s+midiBytes|class\s+Recorder/.test(s), f); } });
// ---- choir 2 of 2: own vocal, lazy samples
import { detectPitch, OwnChoir, renderOwn, RATIO_RANGE } from '../../choir/engine/own.mjs'; import { SampleStore, chunkName, sha256 } from '../../choir/engine/samples.mjs'; import { VOWELS } from '../../choir/engine/dsp.mjs';
const voiceLike = (hz, secs = 1.5) => Float32Array.from({ length: Math.round(SR * secs) }, (_, i) => { let s = 0; for (let h = 1; h <= 6; h++) s += Math.sin(2 * Math.PI * hz * h * i / SR) / h; return s * 0.3; });
test('choir own vocal: pitch found within 0.3 semitone; silence and noise say no pitch', () => {
  for (const hz of [110, 196, 261.63, 440]) { const p = detectPitch(voiceLike(hz), SR); assert.ok(p, `${hz}`); assert.ok(Math.abs(p.midi - (69 + 12 * Math.log2(hz / 440))) < 0.3, `${hz} -> ${p.midi}`); }
  assert.equal(detectPitch(new Float32Array(8192), SR), null); let a = 1; const nz = Float32Array.from({ length: 8192 }, () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5)); assert.equal(detectPitch(nz, SR), null);
});
test('choir own vocal: plays at the asked pitch, ratio clamped to one octave and reported, finite, peak <= -1 dbfs after the shared limiter', () => {
  const src = voiceLike(220), root = Math.round(69 + 12 * Math.log2(220 / 440)), v = new OwnChoir(SR, src, SR, root, { part: 'soprano', size: 4 });
  const ok = v.noteOn(root + 5); assert.equal(ok.clamped, false); assert.ok(Math.abs(ok.ratio - 2 ** (5 / 12)) < 1e-9);
  const hi = new OwnChoir(SR, src, SR, 40, { part: 'soprano' }).noteOn(84); assert.equal(hi.clamped, true); assert.ok(hi.ratio <= RATIO_RANGE[1] && hi.ratio >= RATIO_RANGE[0]);
  const notes = [{ note: 57, startBeat: 0, beats: 2 }, { note: 64, startBeat: 1, beats: 3 }, { note: 5, startBeat: 0, beats: 4 }, { note: 200, startBeat: 0, beats: 4 }];
  const x = renderOwn(src, SR, root, notes, { size: 8, gain: 1.5 }, { bpm: 120, bars: 2 }); let pk = 0; for (const s of x) { assert.ok(Number.isFinite(s)); pk = Math.max(pk, Math.abs(s)); } assert.ok(pk > 0.01 && pk < 8);
  const fx = fitToBars(x, { bpm: 120, bars: 2 }); let fp = 0; for (const s of fx) fp = Math.max(fp, Math.abs(s)); assert.ok(db(fp) <= -1 + 1e-6, `peak ${db(fp)}`);
  const bad = new OwnChoir(SR, Float32Array.of(NaN, Infinity, 1, -1), SR, NaN, { size: 1e9, gain: 1e9 }); bad.noteOn(60); const o = new Float32Array(2048); bad.process(o, 0, 2048); for (const s of o) assert.ok(Number.isFinite(s)); new OwnChoir(SR, new Float32Array(0), SR, 60).process(o, 0, 16);
});
test('choir samples: manifest covers 4 parts x 5 vowels, within budget; nothing bulky committed, and what is committed matches its hash', async () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, 'choir/samples/manifest.json'), 'utf8')); const want = PARTS.flatMap((p) => VOWELS.map((v) => `${p}-${v}`)); assert.deepEqual(Object.keys(m.chunks).sort(), want.sort());
  let committed = 0; for (const [n, c] of Object.entries(m.chunks)) { const f = path.join(root, 'choir/samples', c.file), there = fs.existsSync(f); assert.equal(there, c.committed, `${n} committed flag`); if (there) { const b = fs.readFileSync(f); committed += b.length; assert.ok(b.length <= m.budget.perChunkBytesMax); assert.equal(await sha256(b), c.sha256, `${n} hash`); } }
  assert.ok(committed <= m.budget.committedBytesMax, `committed ${committed}`); assert.ok(m.budget.fullPackFetchedBytesApprox > 1e8); // the full pack is fetched, never committed
  for (const f of fs.readdirSync(path.join(root, 'choir/samples'), { recursive: true })) assert.ok(fs.statSync(path.join(root, 'choir/samples', f)).size < 2e6, `${f} too big`);
});
test('choir samples: lazy by part+vowel only, first use loads nothing, failure/hash mismatch/offline fall back to null (the formant pad)', async () => {
  const bytes = new Uint8Array([1, 2, 3]).buffer, hash = await sha256(bytes), man = { chunks: { 'alto-ah': { file: 'chunks/alto-ah.ogg', sha256: hash }, 'alto-ee': { file: 'chunks/alto-ee.ogg', sha256: 'deadbeef' } } }, reqs = [];
  const f = async (u) => { reqs.push(u.replace('http://x/', '')); return u.endsWith('manifest.json') ? { ok: true, json: async () => man } : u.includes('missing') ? { ok: false, status: 404 } : { ok: true, arrayBuffer: async () => bytes }; };
  const st = new SampleStore({ base: 'http://x/', fetchFn: f, decode: async (b) => ({ len: b.byteLength }) }); assert.deepEqual(reqs, [], 'constructing loads nothing');
  assert.deepEqual(await st.get('alto', 0), { len: 3 }); assert.deepEqual(reqs, ['manifest.json', 'chunks/alto-ah.ogg']); await st.get('alto', 0); assert.equal(reqs.length, 2, 'cached, no refetch');
  assert.equal(await st.get('alto', 2), null, 'hash mismatch refused'); assert.equal(await st.get('bass', 0), null, 'not in manifest'); assert.equal(await st.get('nope', 0), null);
  assert.ok(reqs.every((r) => r === 'manifest.json' || /^chunks\/alto-(ah|ee)\.ogg$/.test(r)), 'only requested chunks fetched'); assert.equal(chunkName('tenor', 3), 'tenor-oh');
  const off = new SampleStore({ base: 'http://x/', fetchFn: async () => { throw new Error('offline'); }, decode: async () => 1 }); assert.equal(await off.get('alto', 0), null);
});
