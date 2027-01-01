// turbulence. the map drawn as fine ink, left to right: the sine map y = sin(r x) with its diagonal and a cobweb walked on it, then the iterate curves f^1..f^8 stacked, then one cycle of the wave.
// pure seeded geometry, no canvas, no Math.random. brick is drawn by the page, only for a sounding playhead. every mark maps to a sound control:
// drive -> how steep the map and every curve is, iter -> how many iterate curves are dark (the floor and ceil curves carry the crossfade weight, so a slider never pops a mark),
// bias -> the start of the cobweb and a tick in the margin, fold -> a second, fainter wave drawn for the right pickup. the wave is the table the voice plays.
import { table, iterate, mapParams, NMAX, TAB } from './dsp.mjs';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const hash = (...v) => { let h = 2166136261; for (const s of v.map(String).join('|')) { h ^= s.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export function turbDrawing({ seed = 1, params = {}, W = 1200, H = 320, detail = 1 } = {}) {
  const m = mapParams(params), strokes = [], S = (kind, pts, w, a, extra = {}) => strokes.push({ kind, pts, w, a, ...extra });
  const top = 24, bot = H - 28, mid = (top + bot) / 2, hh = (bot - top) / 2 * 0.92, pts = detail < 1 ? 120 : 220;
  S('ground', [[30, H * 0.95], [W - 30, H * 0.95]], 0.8, 0.45);
  // panel one: the map and its cobweb. x in -1.6..1.6 (the start is sin + bias/2, so it can leave -1..1 a little).
  const a0 = 50, a1 = 380, ax = (x) => a0 + (x + 1.6) / 3.2 * (a1 - a0), ay = (y) => mid - y * hh; const curve = (f, n, x0 = -1.6, x1 = 1.6) => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / n; return [ax(x), ay(clamp(f(x), -1.2, 1.2))]; });
  S('diag', [[ax(-1.2), ay(-1.2)], [ax(1.2), ay(1.2)]], 0.6, 0.3); S('map', curve((x) => Math.sin(m.r * x), pts), 1.2, 0.9);
  let x = Math.sin(0.9 + (seed % 7) * 0.3) * 0.9 + m.bias * 0.5; const web = [[ax(x), ay(0)]]; const steps = Math.round(m.n * 2); for (let i = 0; i < steps; i++) { const y = Math.sin(m.r * x); web.push([ax(x), ay(y)], [ax(y), ay(y)]); x = y; }
  S('web', web, 0.7, 0.55);
  // panel two: the iterate curves. floor and ceil share the fraction, the rest are faint, so the stack crossfades exactly as the sound does.
  const b0 = 430, b1 = 760, bx = (x) => b0 + (x + 1.6) / 3.2 * (b1 - b0), lo = Math.floor(m.n), fr = m.n - lo;
  for (let k = 1; k <= NMAX; k++) { const w = k === lo ? 1 - fr : k === lo + 1 ? fr : 0; const a = clamp(0.12 + 0.85 * w, 0, 1); S('row', Array.from({ length: pts + 1 }, (_, i) => { const x = -1.6 + 3.2 * i / pts; return [bx(x), mid - clamp(iterate(x, m.r, k), -1.2, 1.2) * hh]; }), k === lo ? 1.3 : 0.7, a, { n: k, weight: w }); }
  // panel three: one cycle of the wave the voice plays (left solid, right faint by how far fold has moved it).
  const x0 = 810, x1 = W - 40; const wv = (r) => { const t = table(r, m.n, m.bias).tab, pk = Math.max(1e-6, ...t.map(Math.abs)); return Array.from({ length: pts + 1 }, (_, i) => [x0 + (x1 - x0) * i / pts, mid - t[Math.min(TAB - 1, Math.floor(i / pts * TAB))] / pk * hh]); };
  S('wave', wv(m.r), 1.4, 0.95); S('waveR', wv(m.r * (1 + 0.35 * m.fold * m.spread)), 0.7, 0.1 + 0.6 * clamp(m.fold * m.spread, 0, 1)); S('zero', [[x0, mid], [x1, mid]], 0.5, 0.25);
  S('bias', [[30, mid - m.bias * 0.5 * hh], [46, mid - m.bias * 0.5 * hh]], 1.6, 0.2 + 0.7 * m.bias);
  const key = strokes.map((s) => Math.round(s.a * 100) + ':' + Math.round(s.pts[s.pts.length >> 1][0] * 10) + ',' + Math.round(s.pts[s.pts.length >> 1][1] * 10)).join(','); return { strokes, key: String(hash(key)), x0, x1, top, bottom: bot, W, H };
}
// where the brick playhead is for a phase 0..1 across one cycle of the wave.
export const headX = (d, phase) => d.x0 + phase * (d.x1 - d.x0);
