// silence audit: every preset of every instrument must render audible, finite sound from one tap, including on a phone speaker (little below ~160 hz).
// the tear sub family was silent on iphone ("cellar six"): nearly all its energy sat under 160 hz. it now keeps a filtered oscillator above the sub sine.
import test from 'node:test'; import assert from 'node:assert/strict';
import { instrumentSets } from '../helpers/audit-sets.mjs'; import { audible } from '../helpers/audible.mjs';
import { renderShift, renderDiffuse, renderSpace, SHIFT_PRESETS, DIFFUSE_PRESETS, SPACE_PRESETS } from '../../shared/inkseam/effects.mjs';
import { renderMagnet, MAGNET_PRESETS } from '../../shared/inkseam/magnet.mjs'; import { renderThroat, THROAT_PRESETS } from '../../shared/inkseam/throat.mjs';
import { renderTiles, TILES_PRESETS } from '../../shared/inkseam/tiles.mjs'; import { renderPlace, PLACE_PRESETS } from '../../shared/inkseam/place.mjs';
const SR = 44100, FLOOR_DB = -40, TEAR_SUB_HI_DB = -26; // floors are audibility, not loudness matching
export const TABLE = []; const ALL = [];
test('every instrument preset renders finite, audible sound on a first tap (total and above 160 hz)', async () => {
  for (const s of await instrumentSets()) { let silent = 0; const bad = [];
    for (const p of s.presets) for (const m of s.pitches) { let o = s.render(p, m); if (Array.isArray(o)) o = o[0]; const a = audible(o, SR, { from: 0, len: SR >> 1 });
      const floor = s.name === 'tear' && p.tags?.includes('sub') && m >= 45 ? TEAR_SUB_HI_DB : FLOOR_DB; if (!Number.isFinite(a.total) || a.totalDb < FLOOR_DB || a.hiDb < floor) { silent++; bad.push(`${p.name}@${m} total ${a.totalDb.toFixed(1)} hi ${a.hiDb.toFixed(1)}`); } }
    console.log(`preset-audible ${s.name}: presets ${s.presets.length}, silent or phone-inaudible ${silent}`); ALL.push(...bad.map((b) => `${s.name}: ${b}`)); }
  assert.deepEqual(ALL, [], ALL.length + ' silent/inaudible: ' + ALL.slice(0, 40).join('; ')); });
test('tear "cellar six" (sub family) keeps energy a phone speaker can play', async () => {
  const s = (await instrumentSets())[0], p = s.presets.find((x) => x.name === 'cellar six'); assert.ok(p, 'cellar six exists');
  for (const m of [45, 57]) { const a = audible(s.render(p, m), SR, { from: 0, len: SR >> 1 }); assert.ok(a.hiDb > TEAR_SUB_HI_DB, `hi ${a.hiDb.toFixed(1)} at ${m}`); } });
// effect panels: a tap through every panel preset must stay audible (not gated to silence) relative to the dry note.
function note() { const n = SR * 1.5, x = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR; let v = 0; for (let k = 1; k <= 14; k++) v += Math.sin(2 * Math.PI * 220 * k * t + k) / k; x[i] = 0.22 * v * Math.exp(-2.2 * t); } return x; }
const X = note(), dry = audible(X, SR, { from: 0, len: SR >> 1 });
const FX = [['shift', SHIFT_PRESETS, (p) => renderShift(X, p, SR)], ['diffuse', DIFFUSE_PRESETS, (p) => renderDiffuse(X, p, SR, 1)], ['space', SPACE_PRESETS, (p) => renderSpace(X, p, SR, 1)], ['tiles', TILES_PRESETS, (p) => renderTiles(X, p, SR, 0)],
  ['magnet', MAGNET_PRESETS, (p) => renderMagnet(X, p, SR, 0)], ['throat', THROAT_PRESETS, (p) => renderThroat(X, p, SR, 0)], ['place', PLACE_PRESETS, (p) => renderPlace(X, p, SR, 0)]];
for (const [name, list, fn] of FX) test(`${name}. presets: ${list.length} stay audible and finite (within 24 db of the dry note)`, () => { const bad = [];
  for (const p of list) { let y = fn(p); const ch = Array.isArray(y) ? y : [y]; for (const c of ch) { const a = audible(c, SR, { from: 0, len: SR >> 1 }); if (!Number.isFinite(a.total) || a.totalDb < dry.totalDb - 24 || a.totalDb > 6) bad.push(`${p.name} ${a.totalDb.toFixed(1)} (dry ${dry.totalDb.toFixed(1)})`); } }
  console.log(`preset-audible ${name}: presets ${list.length}, silent ${bad.length}`); assert.deepEqual(bad, [], bad.join('; ')); });
