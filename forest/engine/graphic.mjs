// forest. the canopy, with weather (wood graphic v2, forest + c. weather). pure seeded geometry, no canvas, no Math.random.
// every mark maps to a sound parameter: tree -> which one is drawn heavy; wind -> lean; energy -> how many branches; sun -> leaves and a small open sun;
// rain -> drops; mist -> broken lines near the ground. counts fade in by weight so a slider never makes a mark pop. brick is drawn by the page, only for a sounding note.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const hash = (...v) => { let h = 2166136261; for (const s of v.map(String).join('|')) { h ^= s.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const NAMES = ['oak', 'birch', 'pine', 'willow', 'rowan', 'yew'];
// per tree: height as a share of the page, canopy centre height (share of tree), canopy radii (px at 320 high), leaf count, shape
const SHAPE = [{ h: 0.66, cy: 0.78, rx: 84, ry: 52, shape: 'blob' }, { h: 0.74, cy: 0.74, rx: 42, ry: 70, shape: 'blob' }, { h: 0.8, cy: 0.6, rx: 50, ry: 90, shape: 'cone' },
  { h: 0.62, cy: 0.82, rx: 78, ry: 40, shape: 'droop' }, { h: 0.54, cy: 0.8, rx: 52, ry: 44, shape: 'blob' }, { h: 0.5, cy: 0.74, rx: 62, ry: 38, shape: 'blob' }];
export const shapeOf = (i) => SHAPE[i];
function bend(a, b, r, bow, n = 10, wob = 0.6) { const mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * bow, my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * bow, pts = []; for (let k = 0; k <= n; k++) { const u = k / n, x = (1 - u) ** 2 * a[0] + 2 * u * (1 - u) * mx + u * u * b[0], y = (1 - u) ** 2 * a[1] + 2 * u * (1 - u) * my + u * u * b[1]; pts.push([x + (r() - 0.5) * wob, y + (r() - 0.5) * wob]); } return pts; }
export function canopyDrawing({ seed = 1, tree = 0, rain = 0, wind = 0, sun = 0.5, mist = 0, energy = 0.5, W = 1200, H = 320, detail = 1 } = {}) {
  const strokes = [], S = (kind, pts, w, a, extra = {}) => strokes.push({ kind, pts, w, a, ...extra }), ground = H * 0.88, trees = [], sel = Math.round(clamp(tree, 0, 5));
  const lean = (pt, x0, h) => { const u = clamp((ground - pt[1]) / h, 0, 1.3); return [pt[0] + wind * 16 * u * u, pt[1]]; };
  S('ground', bend([20, ground], [W - 20, ground], rng(hash(seed, 'g')), 0.004, 40, 1.2), 0.9, 0.5);
  for (let i = 0; i < 6; i++) { const r = rng(hash(seed, 'tree', i)), sh = SHAPE[i], x = 100 + i * 200 + (r() - 0.5) * 30, h = H * sh.h, top = ground - h, cy = ground - h * sh.cy, isSel = i === sel, wv = isSel ? 1.5 : 1, av = isSel ? 1 : 0.62, L = (p) => lean(p, x, h);
    const T = (pts, w, a, kind, extra) => S(kind, pts.map(L), w * wv, a * av, { tree: i, ...extra });
    T(bend([x, ground], [x + (r() - 0.5) * 8, cy + h * 0.1], r, (r() - 0.5) * 0.08), 2.2, 0.9, 'trunk'); if (i === 1) for (let k = 0; k < 5; k++) { const y = ground - h * (0.1 + 0.12 * k); T([[x - 3, y], [x + 3, y + 1]], 0.8, 0.5, 'bark'); }
    // branches: two levels always, a third fades in with energy. each is a bent line, none straight.
    const nb = 5; for (let b = 0; b < nb; b++) { const side = b % 2 ? 1 : -1, y0 = ground - h * (0.3 + 0.13 * b), len = sh.rx * (0.5 + 0.4 * r()), a = [x, y0], e = [x + side * len * 0.8, y0 - len * 0.5]; T(bend(a, e, r, side * 0.12, 8), 1.2, 0.8, 'branch', { lvl: 1 });
      const wgt = clamp(energy * 3 - 0.4 - b * 0.2, 0, 1), l2 = bend(e, [e[0] + side * len * 0.3, e[1] - len * 0.35], r, side * 0.2, 6); if (wgt > 0) T(l2, 0.8, 0.7 * wgt, 'branch', { lvl: 2 }); }
    // canopy outline by shape
    const cx = x, gap = r() * 6.28, gl = 0.5 + r() * 0.5;
    if (sh.shape === 'blob') { let run = []; for (let t = 0; t <= 6.2832; t += 0.09) { const gg = (((t - gap) % 6.2832) + 6.2832) % 6.2832 < gl; if (gg) { if (run.length > 3) T(run, 1.1, 0.75, 'canopy'); run = []; continue; } const k = 1 + 0.09 * Math.sin(3 * t + i) + 0.05 * Math.sin(5 * t + 2 * i) + (r() - 0.5) * 0.02; run.push([cx + sh.rx * k * Math.cos(t), cy + sh.ry * k * Math.sin(t)]); } if (run.length > 3) T(run, 1.1, 0.75, 'canopy'); }
    else if (sh.shape === 'cone') for (let t = 0; t < 3; t++) { const y = top + sh.ry * (0.35 + 0.33 * t) * 0.9, w = sh.rx * (0.5 + 0.3 * t); T(bend([cx - w, y + 22], [cx, y - 20], r, 0.05, 6), 1.1, 0.75, 'canopy'); T(bend([cx, y - 20], [cx + w, y + 22], r, 0.05, 6), 1.1, 0.75, 'canopy'); T(bend([cx - w, y + 22], [cx + w, y + 22], r, -0.05, 8), 0.8, 0.5, 'canopy'); }
    else for (let k = 0; k < 9; k++) { const u = (k + 0.5) / 9, x0 = cx - sh.rx + 2 * sh.rx * u, y0 = cy - sh.ry * 0.7 * Math.sin(Math.PI * u) ** 0.5; T(bend([x0, y0], [x0 + (r() - 0.5) * 10, y0 + sh.ry * (1 + 0.6 * r())], r, (r() - 0.5) * 0.2, 8), 0.9, 0.7, 'canopy'); }
    // leaves: short curved ticks in the canopy. more sun, more leaves (weights, so it never pops). fewer on small screens, composition unchanged.
    const rl = rng(hash(seed, 'leaf', i)), nl = Math.round(18 * clamp(detail, 0.6, 1)); for (let l = 0; l < nl; l++) { const t = rl() * 6.28, rr = Math.sqrt(rl()), px = cx + sh.rx * rr * Math.cos(t) * 0.9, py = cy + sh.ry * rr * Math.sin(t) * 0.9, wgt = clamp((0.3 + sun) * 18 - l, 0, 1), an = rl() * 3.14; if (wgt > 0 && sh.shape !== 'droop') T(bend([px, py], [px + 6 * Math.cos(an), py + 6 * Math.sin(an)], rl, 0.3, 4, 0.2), 0.7, 0.6 * wgt, 'leaf'); }
    if (i === 4) for (let k = 0; k < 5; k++) { const a = r() * 6.28, rr = 0.3 + 0.5 * r(), bx = cx + sh.rx * rr * Math.cos(a), by = cy + sh.ry * rr * Math.sin(a); const c = []; for (let t = 0; t <= 6.3; t += 0.9) c.push([bx + 2.6 * Math.cos(t), by + 2.6 * Math.sin(t)]); T(c, 0.8, 0.7, 'berry'); }
    trees.push({ i, name: NAMES[i], x: L([x, ground])[0], cx: L([cx, cy])[0], cy, rx: sh.rx, ry: sh.ry, top, ground }); }
  const r2 = rng(hash(seed, 'weather'));
  // rain: 40 short drops, the first n visible where n follows rain. never brick.
  for (let d = 0; d < 40; d++) { const x = r2() * W, y = H * 0.05 + r2() * H * 0.6, len = 7 + r2() * 8, wgt = clamp(rain * 40 - d, 0, 1); if (wgt > 0) S('rain', [[x, y], [x - wind * 6, y + len]], 0.6, 0.4 * wgt, { d }); }
  // mist: six broken horizontal lines near the ground, count follows mist
  for (let m = 0; m < 6; m++) { const y = ground - 6 - m * 14 - r2() * 6, x0 = r2() * W * 0.7, wgt = clamp(mist * 6 - m, 0, 1); if (wgt > 0) S('mist', bend([x0, y], [x0 + 160 + r2() * 200, y + (r2() - 0.5) * 4], r2, 0.01, 10, 0.4), 0.7, 0.3 * wgt, { m }); }
  // sun: a small open hand-drawn ring top right, rays follow sun
  const sx = W - 50, sy = 44, sr = 8 + 12 * sun; const ring = []; for (let t = 0; t <= 6.5; t += 0.4) ring.push([sx + sr * (1 + 0.05 * Math.sin(3 * t)) * Math.cos(t), sy + sr * (1 + 0.05 * Math.sin(3 * t)) * Math.sin(t)]); S('sun', ring, 1, 0.55 * (0.4 + 0.6 * sun));
  for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.2, wgt = clamp(sun * 9 - k, 0, 1); if (wgt > 0) S('sun', [[sx + (sr + 4) * Math.cos(a), sy + (sr + 4) * Math.sin(a)], [sx + (sr + 9 + 5 * sun) * Math.cos(a), sy + (sr + 9 + 5 * sun) * Math.sin(a)]], 0.7, 0.45 * wgt, { ray: k }); }
  return { W, H, trees, strokes, sel, ground, key: hash(seed, sel, Math.round(rain * 20), Math.round(wind * 20), Math.round(sun * 20), Math.round(mist * 20), Math.round(energy * 20), detail < 1 ? 1 : 0) };
}
// where a sounding pad's brick leaf sits: on the chosen tree's canopy, one spot per pad (8), never random.
export function leafSpot(d, pad) { const t = d.trees[d.sel], a = -1.2 + pad * 0.5, rr = 0.55 + 0.25 * (pad % 2); return [t.cx + t.rx * rr * Math.cos(a), t.cy + t.ry * rr * Math.sin(a) - (pad % 2) * 4]; }
