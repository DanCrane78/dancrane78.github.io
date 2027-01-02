// preset distinctness for the rack panels (shift, diffuse, space, tiles, magnet, throat, place, chaos): one test note goes through every preset and the
// rendered audio (log-band spectrum shape, envelope, loudness) must differ. near-identical pairs fail. chaos makes no sound itself, so its
// presets are compared on the control trajectories they would draw on every target.
import test from 'node:test'; import assert from 'node:assert/strict';
import { describe, nearPairs } from '../helpers/presetdiff.mjs';
import { renderShift, renderDiffuse, renderSpace, SHIFT_PRESETS, DIFFUSE_PRESETS, SPACE_PRESETS } from '../../shared/inkseam/effects.mjs';
import { renderMagnet, MAGNET_PRESETS } from '../../shared/inkseam/magnet.mjs'; import { renderThroat, THROAT_PRESETS } from '../../shared/inkseam/throat.mjs';
import { renderTiles, TILES_PRESETS } from '../../shared/inkseam/tiles.mjs'; import { renderPlace, PLACE_PRESETS } from '../../shared/inkseam/place.mjs';
import { renderChaos, CHAOS_PRESETS, TARGETS } from '../../shared/inkseam/chaos.mjs';
const SR = 44100;
// a plucked, harmonic note with a click at the start: gives every panel something to act on (pitch for shift/throat, a transient for tiles, a tail for space/diffuse).
function note() { const n = SR * 1.5, x = new Float32Array(n); let s = 7; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  for (let i = 0; i < n; i++) { const t = i / SR; let v = 0; for (let k = 1; k <= 14; k++) v += Math.sin(2 * Math.PI * 110 * k * t + k) / k; x[i] = 0.22 * v * Math.exp(-2.2 * t) + (t < 0.006 ? 0.5 * rnd() : 0) + 0.08 * Math.sin(2 * Math.PI * 440 * t) * Math.exp(-6 * t); } return x; }
const X = note();
const one = (y) => describe(y, SR);
const stereo = ([l, r]) => { const a = one(l), b = one(r); return { shape: [...a.shape, ...b.shape], env: [...a.env, ...b.env], level: (a.level + b.level) / 2 }; };
const SETS = [
  ['shift', SHIFT_PRESETS, (p) => one(renderShift(X, p, SR)), 1.5], ['diffuse', DIFFUSE_PRESETS, (p) => one(renderDiffuse(X, p, SR, 1)), 1.5], ['space', SPACE_PRESETS, (p) => one(renderSpace(X, p, SR, 1)), 1.5],
  ['tiles', TILES_PRESETS, (p) => one(renderTiles(X, p, SR, 0)), 1.0], ['magnet', MAGNET_PRESETS, (p) => one(renderMagnet(X, p, SR, 0)), 1.0], ['throat', THROAT_PRESETS, (p) => one(renderThroat(X, p, SR, 0)), 1.0],
  ['place', PLACE_PRESETS, (p) => stereo(renderPlace(X, p, SR, 0)), 1.0],
];
export const REPORT = [];
for (const [name, list, fn, min] of SETS) test(`${name}. presets: ${list.length} rendered, no two near-identical`, () => {
  assert.equal(new Set(list.map((p) => p.name)).size, list.length, 'names are unique'); const d = list.map(fn); const bad = nearPairs(d, list.map((p) => p.name), min); const all = nearPairs(d, list.map((p) => p.name), 1e9).sort((a, b) => a[2] - b[2]); console.log(`closest ${name} pair: ${JSON.stringify(all[0])}`);
  console.log(`preset-distinct ${name}: presets ${list.length}, near-identical pairs ${bad.length}`); assert.deepEqual(bad, [], `near-identical ${name} presets: ` + JSON.stringify(bad));
});
test('chaos. presets: distinct control trajectories on the routed targets', () => {
  const ids = Object.keys(TARGETS); const traj = CHAOS_PRESETS.map((p) => { const r = renderChaos(4, { ...p, routes: { 'shift.hz': 0, ...p.routes } }, 0.1); const v = [];
    ids.forEach((id, i) => { const t = TARGETS[id], amt = p.routes[id] || 0, span = t.octaves ? t.octaves : t.span; for (const row of r) v.push(row[i % 3] * amt * p.depth * span / (t.octaves ? 1 : (t.range[1] - t.range[0]))); }); return v; });
  const bad = []; for (let i = 0; i < traj.length; i++) for (let j = i + 1; j < traj.length; j++) { let s = 0; for (let k = 0; k < traj[i].length; k++) s += (traj[i][k] - traj[j][k]) ** 2; const d = Math.sqrt(s / traj[i].length); if (d < 0.01) bad.push([CHAOS_PRESETS[i].name, CHAOS_PRESETS[j].name, +d.toFixed(4)]); }
  console.log(`preset-distinct chaos: presets ${CHAOS_PRESETS.length}, near-identical pairs ${bad.length}`); assert.deepEqual(bad, []);
});
test('no artist, band, song or genre names in any rack preset name', () => {
  const banned = /\b(acid|303|tb-?303|jazz|techno|house|dubstep|punk|rock|hip ?hop|trance|daft|kraftwerk|aphex|prince|bowie|beatles)\b/i;
  for (const [n, list] of [...SETS, ['chaos', CHAOS_PRESETS]]) for (const p of list) assert.ok(!banned.test(p.name), `${n}: ${p.name}`);
});
