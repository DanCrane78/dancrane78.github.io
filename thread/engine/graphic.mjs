// thread. the ring drawn as a fine thread loop. pure seeded geometry, no canvas, no Math.random. brick is drawn by the page, only for a scan head that is sounding.
// every mark maps to a sound control: position -> where the loop is plucked out, width -> how wide the bulge, hardness -> how sharp the kink,
// tension -> how many taut strands lie along the loop, damp -> how faint the outer echoes, simhz -> how many stitch ticks round the ring, bow -> rub hatching at the bow point,
// tone -> how long the scan arm is, spread -> the angle between the two pick-up arms. counts fade in by weight so a slider never makes a mark pop.
import { N, shapeAt, mapParams } from './dsp.mjs';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const hash = (...v) => { let h = 2166136261; for (const s of v.map(String).join('|')) { h ^= s.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function threadDrawing({ seed = 1, params = {}, W = 1200, H = 320, detail = 1 } = {}) {
  const p = { tension: 0.5, damp: 0.5, position: 0.3, width: 0.35, hardness: 0.4, bow: 0, simhz: 0.5, tone: 0.6, spread: 0.5, ...params }, m = mapParams(p), strokes = [], S = (kind, pts, w, a, extra = {}) => strokes.push({ kind, pts, w, a, ...extra });
  const cx = W / 2, cy = H * 0.5, R = H * 0.3, ang = (i) => (i / N) * Math.PI * 2 - Math.PI / 2, r = rng(hash(seed, 'thread'));
  const bulge = (i) => shapeAt(i, p.position, m.wid) * (1 - 0.5 * p.hardness); // the plucked shape, as the ring starts
  const ringPts = (scale, ph, wob) => { const o = []; for (let i = 0; i <= N; i++) { const k = i % N, a = ang(k), rr = R * scale * (1 + 0.32 * bulge(k) * Math.cos(ph) ) + (r() - 0.5) * wob; o.push([cx + Math.cos(a) * rr * 1.7, cy + Math.sin(a) * rr]); } return o; };
  S('ground', [[30, H * 0.9], [W - 30, H * 0.9]], 0.8, 0.45);
  const strands = 1 + Math.round(5 * p.tension * detail); for (let s = 0; s < 6; s++) { const wgt = clamp(1 + 5 * p.tension * detail - s, 0, 1); S('strand', ringPts(1 - s * 0.012, s * 0.45, 0.5 + p.hardness * 0.9), s === 0 ? 1.6 : 0.8, (s === 0 ? 0.95 : 0.55) * wgt, { n: s }); }
  for (let e = 0; e < 3; e++) { const wgt = clamp(3 * (1 - p.damp) - e, 0, 1); S('echo', ringPts(1.18 + e * 0.17, 1.3 + e, 1.2), 0.6, 0.38 * wgt, { n: e }); }
  const ticks = Math.round((6 + 30 * p.simhz) * detail); for (let t = 0; t < 36; t++) { const a = ang(t / 36 * N), wgt = clamp(ticks - t, 0, 1); S('stitch', [[cx + Math.cos(a) * R * 1.7 * 1.42, cy + Math.sin(a) * R * 1.42], [cx + Math.cos(a) * R * 1.7 * 1.5, cy + Math.sin(a) * R * 1.5]], 0.9, 0.6 * wgt, { n: t }); }
  const ba = ang(p.position * N), bx = cx + Math.cos(ba) * R * 1.7, by = cy + Math.sin(ba) * R; for (let h = 0; h < 8; h++) { const wgt = clamp(p.bow * 8 - h, 0, 1), o = (h - 3.5) * 5; S('hatch', [[bx + o - 5, by - 9], [bx + o + 5, by + 9]], 0.8, 0.7 * wgt, { n: h }); }
  const arm = R * (0.35 + 0.6 * p.tone), sp = Math.PI * p.spread; S('guide', [[cx, cy], [cx + arm * 1.7, cy]], 0.6, 0.35); S('guide', [[cx, cy], [cx + Math.cos(sp) * arm * 1.7, cy + Math.sin(sp) * arm]], 0.6, 0.35);
  const key = strokes.map((s) => Math.round(s.a * 100) + ':' + Math.round(s.pts[s.pts.length >> 1][0] * 10) + ',' + Math.round(s.pts[s.pts.length >> 1][1] * 10)).join(','); return { strokes, key: String(hash(key)), cx, cy, R, arm, spread: sp, W, H };
}
// where a scan head is on the page for a given phase 0..1 round the ring (brick dot). arm 0 = left pick-up, 1 = right.
export function headSpot(d, phase, which = 0) { const a = (phase + (which ? 0.5 * d.spread / Math.PI * 0.5 : 0)) * Math.PI * 2 - Math.PI / 2; return [d.cx + Math.cos(a) * d.R * 1.7, d.cy + Math.sin(a) * d.R]; }
