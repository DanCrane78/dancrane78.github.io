// space. maths, measured. see shared/inkseam/effects.mjs and docs/source-use/space.md.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Space, StereoSpace, renderSpace, velvetTable, pulseCount, setSpace, toggleSpace, spaceRoute, spaceSlot, rackSnapshot, applySnapshot, parseSpacePreset, SPACE_PRESETS, spaceDrawing, SPACE_RANGE } from '../../shared/inkseam/effects.mjs';
let seed = 11; const noise = (n, a = 0.3) => Float32Array.from({ length: n }, () => a * (((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1));
const rms = (x, a = 0, b = x.length) => Math.sqrt(x.slice(a, b).reduce((s, v) => s + v * v, 0) / (b - a)); const db = (x) => 20 * Math.log10(Math.max(x, 1e-12));
const imp = (n) => { const x = new Float32Array(n); x[0] = 0.8; return x; };
const P = (o) => ({ mix: 1, ring: 0, ...o });
const goertzel = (x, f, sr, a = 0, b = x.length) => { const w = 2 * Math.PI * f / sr; let re = 0, im = 0; for (let i = a; i < b; i++) { re += x[i] * Math.cos(w * i); im += x[i] * Math.sin(w * i); } return Math.hypot(re, im) / (b - a); };

test('effects-38 velvet table: +1/-1 pulses only, one per grid cell, count = size x density, deterministic, grain vs smooth', () => { const sr = 48000;
  const t = velvetTable(sr, 0.3, 2000, 1), n = t.pos.reduce((s, a) => s + a.length, 0) + t.neg.reduce((s, a) => s + a.length, 0); assert.equal(n, pulseCount(0.3, 2000)); assert.equal(n, 600);
  const all = [...t.pos, ...t.neg].flatMap((a) => [...a]).sort((a, b) => a - b), td = t.len / t.M; all.forEach((p, j) => { assert.ok(p >= 1 && p < t.len); assert.equal(Math.floor(p / td) <= j + 1 && Math.floor(p / td) >= j - 1, true); });
  const u = velvetTable(sr, 0.3, 2000, 1); assert.deepEqual([...u.pos[3]], [...t.pos[3]]); const v = velvetTable(sr, 0.3, 2000, 2); assert.notDeepEqual([...v.pos[3]], [...t.pos[3]]);
  assert.ok(pulseCount(0.3, 80) < 30 && pulseCount(0.3, 2000) >= 450); const a = velvetTable(44100, 0.2, 1500, 1), b = velvetTable(96000, 0.2, 1500, 1); assert.equal(a.M, b.M); });
test('effects-39 loudness: noise in, noise out within 1.5 db across size, density, decay', () => { const sr = 48000, x = noise(sr * 3, 0.3), ref = rms(x, sr, sr * 3);
  for (const o of [{ size: 0.05, density: 3000, decay: 0.2 }, { size: 0.3, density: 2000, decay: 1.2 }, { size: 0.3, density: 100, decay: 4 }, { size: 0.15, density: 60, decay: 0.1 }]) { const y = renderSpace(x, P(o), sr); const d = db(rms(y, sr, sr * 3)) - db(ref); assert.ok(Math.abs(d) < 1.5, `${JSON.stringify(o)} ${d}`); } });
test('effects-40 decay, safety, sample-rate independence', () => { const sr = 48000;
  const fast = renderSpace(imp(sr * 2), P({ size: 0.3, density: 2000, decay: 0.2 }), sr), slow = renderSpace(imp(sr * 2), P({ size: 0.3, density: 2000, decay: 3 }), sr);
  assert.ok(rms(slow, sr * 0.2, sr * 0.3) > 1.5 * rms(fast, sr * 0.2, sr * 0.3), 'longer decay keeps the tail louder'); assert.ok(rms(slow, 0, sr * 0.05) > rms(slow, sr * 0.25, sr * 0.3), 'tail falls');
  assert.ok(fast.every(Number.isFinite) && slow.every(Number.isFinite)); for (let i = sr * 0.31 | 0; i < fast.length; i++) assert.equal(fast[i], 0);
  for (const x of [Float32Array.from({ length: sr * 2 }, (_, i) => (i % 5 === 0 ? 30 : -30) * Math.sin(i)), new Float32Array(sr * 2).fill(0.9)]) { const y = renderSpace(x, { mix: 1, ring: 0.92, size: 0.3, density: 3000, decay: 4 }, sr); assert.ok(y.every((v) => Number.isFinite(v) && Math.abs(v) <= 1)); }
  const bad = new Float32Array(9000); bad[10] = NaN; bad[30] = Infinity; assert.ok(renderSpace(bad, P({}), sr, 0.5).every(Number.isFinite));
  const last = (rate) => { const y = renderSpace(imp(rate * 0.6), P({ size: 0.2, density: 1500, decay: 1 }), rate); let k = 0; for (let i = 0; i < y.length; i++) if (Math.abs(y[i]) > 1e-6) k = i; return k / rate; };
  for (const r of [44100, 48000, 96000]) assert.ok(Math.abs(last(r) - 0.2) < 0.01, `${r}: ${last(r)}`); });
test('effects-41 resonator: rings at the tune hz, bounded at 0.92, absent at ring 0', () => { const sr = 48000, x = noise(sr * 2, 0.3);
  const on = renderSpace(x, P({ size: 0.05, density: 1500, decay: 0.2, tune: 440, ring: 0.9 }), sr), off = renderSpace(x, P({ size: 0.05, density: 1500, decay: 0.2, tune: 440, ring: 0 }), sr);
  const at = (y, f) => goertzel(y, f, sr, sr, sr * 2); assert.ok(at(on, 440) > 3 * at(on, 440 * 1.5), 'peak at tune'); assert.ok(at(on, 440) > 2 * at(off, 440)); assert.ok(on.every((v) => Math.abs(v) <= 1));
  assert.ok(Math.abs(db(rms(on, sr, sr * 2)) - db(rms(off, sr, sr * 2))) < 6, 'loudness roughly matched'); });
test('effects-42 state: off by default, true bypass, snapshot round-trips, presets, junk refused, size change has no step', () => { const s0 = spaceSlot(); assert.equal(s0.bypass, true); assert.equal(spaceRoute(), 'bypass');
  setSpace({ size: 0.2, density: 900, decay: 2, mix: 0.4, tune: 330, ring: 0.5 }); toggleSpace(true); assert.equal(spaceRoute(), 'process'); const snap = rackSnapshot(); assert.deepEqual(snap.space, { on: true, size: 0.2, density: 900, decay: 2, mix: 0.4, tune: 330, ring: 0.5 });
  toggleSpace(false); setSpace({ size: 0.1 }); applySnapshot(snap); assert.equal(spaceSlot().size, 0.2); assert.equal(spaceRoute(), 'process'); toggleSpace(false); setSpace({ mix: 0 }); toggleSpace(true); assert.ok(spaceSlot().mix > 0); toggleSpace(false);
  assert.equal(SPACE_PRESETS.length, 8); for (const p of SPACE_PRESETS) for (const k of Object.keys(SPACE_RANGE)) assert.ok(p[k] >= SPACE_RANGE[k][0] && p[k] <= SPACE_RANGE[k][1], `${p.name} ${k}`);
  assert.equal(parseSpacePreset(JSON.stringify({ name: 'x', size: 9, density: 1 })).size, SPACE_RANGE.size[1]); assert.throws(() => parseSpacePreset('{"nope":1}')); assert.throws(() => parseSpacePreset('nope'));
  const sr = 48000, x = noise(sr, 0.3), run = (change) => { const f = new Space(sr, P({ size: 0.1, density: 2000 })), a = new Float32Array(sr / 2), b = new Float32Array(sr / 2); f.process(x.subarray(0, sr / 2), a); if (change) f.setParams({ size: 0.3 }); f.process(x.subarray(sr / 2), b); let w = 0; for (let i = 1; i < b.length; i++) w = Math.max(w, Math.abs(b[i] - b[i - 1])); return { w, b }; };
  const ctl = run(false), chg = run(true); assert.ok(chg.w < ctl.w * 1.5 + 0.05, `step ${chg.w} vs steady ${ctl.w}`); const b = chg.b; assert.ok(b.every(Number.isFinite)); });
test('effects-42b stereo: different seeds give a wide tail, drawing data deterministic', () => { const sr = 48000, s = new StereoSpace(sr, P({})), x = imp(sr / 2), l = new Float32Array(sr / 2), r = new Float32Array(sr / 2); s.process(x, x, l, r, sr / 2); let diff = 0; for (let i = 0; i < l.length; i++) diff += Math.abs(l[i] - r[i]); assert.ok(diff > 0.01);
  const d = spaceDrawing({ size: 0.3, density: 2000, decay: 1, ring: 0.5, tune: 220, on: true }); assert.deepEqual(d, spaceDrawing({ size: 0.3, density: 2000, decay: 1, ring: 0.5, tune: 220, on: true })); assert.equal(d.rings, 3); assert.equal(spaceDrawing({ size: 0.3, density: 80, decay: 1, ring: 0, tune: 220, on: false }).grain, true); });
