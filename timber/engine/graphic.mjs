// timber. the ring, redrawn (wood graphic v2, option b). pure seeded geometry, no canvas, no Math.random.
// every mark maps to a sound parameter. material -> ring count/spacing, grain, cracks, bark roughness (morph interpolates these numbers, never swaps a bitmap);
// damp -> how dry the line is (gap length); exciter -> one hint mark; sounding notes -> strings + the brick seed at the heart. nothing else is drawn.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, f) => a + (b - a) * f;
export const hash = (...v) => { let h = 2166136261; for (const s of v.map(String).join('|')) { h ^= s.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// how each material looks: rings, ring spacing unevenness, grain curves, crack length, bark roughness. (wood close and uneven, glass wide and smooth, steel fine, ice long cracks, gut soft and few)
export const LOOK = [
  { rings: 9, uneven: 0.5, grain: 8, crack: 0.34, rough: 0.07 }, { rings: 7, uneven: 0.15, grain: 5, crack: 0.3, rough: 0.03 }, { rings: 11, uneven: 0.2, grain: 9, crack: 0.3, rough: 0.05 }, { rings: 8, uneven: 0.35, grain: 6, crack: 0.62, rough: 0.06 },
  { rings: 7, uneven: 0.3, grain: 5, crack: 0.28, rough: 0.04 }, { rings: 8, uneven: 0.3, grain: 7, crack: 0.34, rough: 0.05 }, { rings: 10, uneven: 0.25, grain: 6, crack: 0.3, rough: 0.05 }, { rings: 8, uneven: 0.55, grain: 5, crack: 0.4, rough: 0.09 },
];
export function look(m) { m = clamp(+m || 0, 0, 7); const i = Math.min(6, Math.floor(m)), f = m - i, a = LOOK[i], b = LOOK[i + 1], o = {}; for (const k of Object.keys(a)) o[k] = lerp(a[k], b[k], f); return o; }
const blob = (r, ph) => (t) => 1 + r * (Math.sin(2 * t + ph[0]) + 0.6 * Math.sin(3 * t + ph[1]) + 0.3 * Math.sin(5 * t + ph[2]));
function arc(cx, cy, R, fn, t0, t1, step = 0.06) { const pts = []; for (let t = t0; t <= t1 + 1e-9; t += step) { const r = R * fn(t); pts.push([+(cx + r * Math.cos(t)).toFixed(2), +(cy + r * Math.sin(t)).toFixed(2)]); } return pts; }
// logDrawing: deterministic for the same seed + material + damp. size bucket scales detail (grain count) only, never composition.
export function logDrawing({ seed = 1, material = 0, damp = 1, W = 1200, H = 320, detail = 1 } = {}) {
  const r = rng(hash(seed)), L = look(material), cx = W * 0.3, cy = H * 0.5, R = H * 0.38, dir = r() * 6.28, ph = () => [r() * 6.28, r() * 6.28, r() * 6.28];
  // bark: one irregular closed curve, radius varies about +-6%, one flattened side, one small notch
  const bf = blob(0.045 + L.rough * 0.3, ph()), flat = r() * 6.28, notch = r() * 6.28;
  const barkFn = (t) => { let k = bf(t); const c = Math.cos(t - flat); if (c > 0.3) k = Math.min(k, 0.93 / c); const dn = Math.atan2(Math.sin(t - notch), Math.cos(t - notch)); return k - 0.07 * Math.exp(-(dn * dn) / (2 * 0.05 * 0.05)); };
  const strokes = []; const S = (kind, pts, w, a, extra = {}) => strokes.push({ kind, pts, w, a, ...extra });
  S('bark', arc(cx, cy, R, barkFn, 0, 6.2832, 0.04), 1.9, 0.9);
  const bark2 = r() * 6.28; S('bark', arc(cx, cy, R * 1.02, barkFn, bark2, bark2 + 1.5, 0.05), 0.9, 0.5); // second line only where the bark thickens
  // rings: up to 11 are generated, count crossfades in by weight so a morph never pops
  const heart = [cx + Math.cos(dir) * R * 0.09, cy + Math.sin(dir) * R * 0.09]; let sAcc = 0; const sizes = []; for (let i = 0; i < 11; i++) { sAcc += 1 + (r() - 0.5) * 2 * L.uneven; sizes.push(sAcc); }
  const ringGeo = []; const gapScale = 0.7 + 0.3 * clamp(damp, 0.3, 3); const ringWeights = [];
  for (let i = 0; i < 11; i++) { const wgt = clamp(L.rings - i, 0, 1); ringWeights.push(wgt); if (wgt <= 0) continue; const s = 0.14 + 0.78 * sizes[i] / sAcc, drift = 0.09 * R * (1 - s) * (0.3 + r() * 0.7), rc = [cx + Math.cos(dir) * drift, cy + Math.sin(dir) * drift], fn = blob(0.02 + r() * 0.02, ph());
    ringGeo[i] = { c: rc, r: R * s }; const broken = i === 2 || i === 5 || r() < 0.25; const gaps = []; if (broken) { const n = 1 + (r() < 0.4 ? 1 : 0); for (let g = 0; g < n; g++) gaps.push([r() * 6.28, (0.22 + r() * 0.4) * gapScale]); }
    const inGap = (t) => gaps.some(([g0, gl]) => ((t - g0) % 6.2832 + 6.2832) % 6.2832 < gl); let run = []; const w = (i % 3 === 0 ? 1.3 : 0.9) * (0.7 + 0.3 * wgt), a = (0.35 + 0.5 * r()) * wgt;
    for (let t = 0; t <= 6.2832; t += 0.05) { if (inGap(t)) { if (run.length > 3) S('ring', run, w, a, { ring: i }); run = []; } else { const rr = R * s * fn(t); run.push([+(rc[0] + rr * Math.cos(t)).toFixed(2), +(rc[1] + rr * Math.sin(t)).toFixed(2)]); } } if (run.length > 3) S('ring', run, w, a, { ring: i });
    if (i === 3) { const t0 = r() * 6.28; S('ring', arc(rc[0], rc[1], R * s * 0.965, fn, t0, t0 + 2.4, 0.05), 0.7, 0.4 * wgt, { ring: i, split: true }); } }  // one ring splits
  // two checks from the bark toward the heart, tapered and curved, not lightning. ice = long
  for (let c = 0; c < 2; c++) { const t = dir + 0.5 + c * (2.2 + r()), pts = []; const len = R * L.crack * (0.8 + 0.4 * r()); for (let k = 0; k <= 10; k++) { const u = k / 10, rad = R * 0.97 - len * u; pts.push([+(cx + rad * Math.cos(t + 0.08 * Math.sin(u * 5 + c))).toFixed(2), +(cy + rad * Math.sin(t + 0.08 * Math.sin(u * 5 + c))).toFixed(2)]); } S('check', pts, 1.0, 0.7); }
  // heart: a tiny irregular knot, offset. brick only when a note sounds (the drawing code colours it)
  const hf = blob(0.25, ph()); const knot = arc(heart[0], heart[1], R * 0.05, hf, 0, 6.2832, 0.3); S('heart', knot, 1.2, 0.9, { closed: true });
  // strings: eight, one per pad. uneven spacing, they pass behind and through the log, a little sag
  const ys = []; let acc = 0; const gaps = Array.from({ length: 8 }, () => 0.7 + r() * 0.6); const tot = gaps.reduce((x, y) => x + y, 0); for (const g of gaps) { acc += g; ys.push(+(H * 0.1 + (H * 0.8) * (acc - gaps[0] / 2) / tot).toFixed(2)); }
  const sag = ys.map(() => (r() - 0.5) * 5), strings = ys.map((y, i) => ({ y, sag: sag[i], x0: 30, x1: W - 30 }));
  // grain (drawn last so the size bucket can never shift the composition): long sparse curves following the ring flow, fading out. fewer on a small screen, composition unchanged
  const ng = Math.round(L.grain * clamp(detail, 0.6, 1)); for (let g = 0; g < ng; g++) { const s = 0.2 + 0.7 * r(), t0 = r() * 6.28, len = 1.0 + r() * 1.6, fn = blob(0.02, ph()); S('grain', arc(heart[0], heart[1], R * s, fn, t0, t0 + len, 0.08), 0.55, 0.28 + 0.2 * r(), { fade: true }); }
  // oak rays: fine straight lines running out from the heart toward the bark, wood only (fade out as the material leaves wood). bark ticks: short cuts across the bark edge. drawn last so nothing earlier moves.
  const rayW = clamp(1 - material, 0, 1), nRay = Math.round(9 * rayW); for (let k = 0; k < nRay; k++) { const t = r() * 6.28, a0 = R * (0.18 + 0.2 * r()), a1 = R * (0.55 + 0.35 * r()); S('ray', [0, 1, 2, 3, 4].map((u) => [+(heart[0] + Math.cos(t) * (a0 + (a1 - a0) * u / 4)).toFixed(2), +(heart[1] + Math.sin(t) * (a0 + (a1 - a0) * u / 4)).toFixed(2)]), 0.5, 0.22 * rayW, { fade: true }); }
  for (let k = 0; k < 14; k++) { const t = r() * 6.28, rr = R * barkFn(t), len = R * (0.03 + 0.04 * r()); S('tick', [[+(cx + rr * Math.cos(t)).toFixed(2), +(cy + rr * Math.sin(t)).toFixed(2)], [+(cx + (rr - len) * Math.cos(t + 0.05)).toFixed(2), +(cy + (rr - len) * Math.sin(t + 0.05)).toFixed(2)]], 0.7, 0.5); }
  // which string each ring plays: outer rings are low, inner rings high. ring spacing is the pitch spacing. (pad 0 = lowest = outermost.)
  const live = ringGeo.map((g, i) => ({ g, i })).filter((o) => ringWeights[o.i] > 0).sort((a, b) => b.g.r - a.g.r), ringPad = {}; live.forEach((o, k) => { ringPad[o.i] = Math.min(7, Math.floor(k * 8 / live.length)); });
  return { ringGeo, ringPad, W, H, cx, cy, R, heart, strokes, strings, ringWeights, ringCount: ringWeights.filter((w) => w > 0).length, key: hash(seed, Math.round(material * 20), Math.round(damp * 10), detail < 1 ? 1 : 0) };
}
// the exciter hint. no exciter, no mark. pluck = one string displaced (drawn live, so nothing static), bow = one long slow line at the bark edge, breath = three faint curved lines.
export function exciterHint(exciter, d, pressure = 0.6) { if (exciter === 'bow') { const t0 = 0.4, pts = arc(d.cx, d.cy, d.R * 1.1, () => 1, t0, t0 + 1.2 + pressure * 1.2, 0.06); return [{ kind: 'hint', pts, w: 0.8 + pressure * 1.4, a: 0.45 }]; }
  if (exciter === 'breath') return [0, 1, 2].map((i) => ({ kind: 'hint', pts: Array.from({ length: 12 }, (_, k) => [d.cx + d.R * 1.25 + k * 14, d.cy - 40 + i * 40 + 10 * Math.sin(k * 0.6 + i)]), w: 0.6, a: 0.12 + pressure * 0.3 })); return []; }
// a string's displaced shape while it sounds: amplitude follows the note's level, the phase is a function of time only (no random).
export const stringY = (s, x, amp, phase) => s.y + s.sag * Math.sin(Math.PI * (x - s.x0) / (s.x1 - s.x0)) + amp * Math.sin(Math.PI * (x - s.x0) / (s.x1 - s.x0)) * Math.sin(phase);

// which string a touch at canvas point (x,y) plucks: the ring whose line is nearest. outside the bark or in the heart it still picks the nearest ring, so a tap never falls silent.
export function ringAt(d, x, y) { let best = -1, bd = 1e9; for (let i = 0; i < d.ringGeo.length; i++) { if (!(d.ringWeights[i] > 0)) continue; const g = d.ringGeo[i], dist = Math.abs(Math.hypot(x - g.c[0], y - g.c[1]) - g.r); if (dist < bd) { bd = dist; best = i; } } return best < 0 ? { ring: -1, pad: 0 } : { ring: best, pad: d.ringPad[best] }; }
