// steps. the walsh sheet drawn as fine stair lines, one row per step speed. pure seeded geometry, no canvas, no Math.random. brick is drawn by the page, only for a sounding playhead.
// every mark maps to a sound control: count -> how many rows are drawn, tilt + peak + focus + parity -> how dark each row is (its weight), morph -> stairs melt into sine curves,
// focus -> a short tick in the margin at the pushed row, drift -> a faint second tick where the focus wanders to. rows fade in by weight so a slider never makes a mark pop.
import { K, CELLS, WAL, SINT, TAB, mapParams, weights } from './dsp.mjs';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const hash = (...v) => { let h = 2166136261; for (const s of v.map(String).join('|')) { h ^= s.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function stepsDrawing({ seed = 1, params = {}, W = 1200, H = 320, detail = 1 } = {}) {
  const m = mapParams(params), strokes = [], S = (kind, pts, w, a, extra = {}) => strokes.push({ kind, pts, w, a, ...extra }), r = rng(hash(seed, 'steps'));
  const x0 = 70, x1 = W - 40, top = 26, rowH = (H - top - 30) / K, amp = rowH * 0.36, cw = (x1 - x0) / CELLS, wt = weights(m, m.focus), peakW = Math.max(...wt);
  S('ground', [[30, H * 0.95], [W - 30, H * 0.95]], 0.8, 0.45);
  for (let i = 0; i < K; i++) { const k = i + 1, yc = top + (i + 0.5) * rowH, w = wt[i] / peakW, a = clamp(Math.sqrt(w) * 1.15, 0, 1) * (detail < 1 && k > 16 ? 0.6 : 1), pts = [], j = () => (r() - 0.5) * 0.5;
    for (let c = 0; c < CELLS; c++) { const xa = x0 + c * cw, prev = WAL[i][(c + CELLS - 1) % CELLS], cur = WAL[i][c], sinAt = (f) => SINT[i][Math.floor(((c + f) / CELLS) * TAB) % TAB];
      const y = (v, sv) => yc - amp * ((1 - m.morph) * v + m.morph * sv) + j();
      if (c === 0 || prev !== cur || m.morph > 0.02) pts.push([xa, y(c === 0 ? cur : prev, sinAt(0))]); pts.push([xa, y(cur, sinAt(0))], [xa + cw * 0.5, y(cur, sinAt(0.5))]); }
    pts.push([x1, yc - amp * ((1 - m.morph) * WAL[i][CELLS - 1] + m.morph * SINT[i][TAB - 1])]); S('row', pts, k === 1 ? 1.3 : 0.8, a * 0.95, { n: k, weight: w }); }
  const fy = (f) => top + (1 + 31 * f - 0.5) * rowH; S('focus', [[30, fy(m.focus)], [56, fy(m.focus)]], 1.6, 0.4 + 0.5 * clamp(m.peakG / 8, 0, 1));
  const dr = m.drift * 0.5; S('wander', [[36, fy(clamp(m.focus - dr, 0, 1))], [36, fy(clamp(m.focus + dr, 0, 1))]], 0.7, 0.15 + 0.7 * clamp(m.drift, 0, 1));
  const key = strokes.map((s) => Math.round(s.a * 100) + ':' + Math.round(s.pts[s.pts.length >> 1][0] * 10) + ',' + Math.round(s.pts[s.pts.length >> 1][1] * 10)).join(','); return { strokes, key: String(hash(key)), x0, x1, top, bottom: top + K * rowH, W, H };
}
// where the brick playhead is for a phase 0..1 across one cycle.
export const headX = (d, phase) => d.x0 + phase * (d.x1 - d.x0);
