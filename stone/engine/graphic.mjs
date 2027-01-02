// stone. the hide drawn as fine ink: a round skin seen from above with ripples spreading from where it is struck. pure seeded geometry, no canvas, no Math.random.
// brick is drawn by the page, only for a sounding ring. every mark maps to a sound control, and fades in by weight so nothing pops:
// blend -> ripple rings (skin) against straight rim ticks (kit), decay -> how many rings, pos -> where they spread from, gel -> a hatched patch, paste -> a stippled patch,
// shell -> a second ring around the hide, wires -> fine lines across the lower hide, drive -> how ragged the rings get, pick -> two pickup ticks.
import { mapParams, brushWeight } from './dsp.mjs';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const hash = (...v) => { let h = 2166136261; for (const s of v.map(String).join('|')) { h ^= s.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rnd = (seed) => { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
export function stoneDrawing({ seed = 1, params = {}, pad = 0, W = 1200, H = 320, detail = 1 } = {}) {
  const m = mapParams(params), strokes = [], r = rnd(seed * 97 + pad), S = (kind, pts, w, a, extra = {}) => strokes.push({ kind, pts, w, a, ...extra });
  const cx = W / 2, cy = H / 2 + 4, R = H * 0.40, seg = detail < 1 ? 48 : 96, ang0 = pad * 0.37 + 0.6, sx = cx + m.posR * R * Math.cos(ang0 + 0.9), sy = cy + m.posR * R * Math.sin(ang0 + 0.9);
  S('ground', [[30, H * 0.95], [W - 30, H * 0.95]], 0.8, 0.45);
  const wob = Array.from({ length: 12 }, () => (r() - 0.5) * 2); const edge = (rad, k = 1) => Array.from({ length: seg + 1 }, (_, i) => { const a = i / seg * Math.PI * 2, w = wob[(i * 12 / seg | 0) % 12], rr = rad * (1 + 0.012 * k * w); return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; });
  S('hide', edge(R), 1.5, 0.95); S('hide2', edge(R * 0.985, 0.6), 0.6, 0.5);
  S('shell', edge(R * 1.12, 1.4), 0.9, clamp(0.08 + 0.85 * m.shell, 0, 1));
  // ripples: rings centred on the strike point, clipped to the hide. count follows decay, spacing follows pitch (tune), ragged with drive.
  const nRing = 9, gap = R * 0.16 / m.tuneMul ** 0.5, skin = clamp(m.blend, 0, 1);
  for (let k = 1; k <= nRing; k++) { const rad = k * gap, live = clamp(1 - Math.abs(k - 2 - m.decayMul * 2.4) / 5, 0.1, 1) * (1 - k / (nRing + 2)); const pts = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, jag = 1 + m.drive * 0.09 * Math.sin(a * (5 + k) + seed), x = sx + rad * jag * Math.cos(a), y = sy + rad * jag * Math.sin(a); if ((x - cx) ** 2 + (y - cy) ** 2 <= (R * 0.985) ** 2) pts.push([x, y]); else if (pts.length > 1) { S('ripple', pts.splice(0), 0.5 + 0.7 * live, clamp(0.06 + 0.8 * skin * live, 0, 1), { k }); } else pts.length = 0; }
    if (pts.length > 1) S('ripple', pts, 0.5 + 0.7 * live, clamp(0.06 + 0.8 * skin * live, 0, 1), { k }); }
  // kit ticks: straight marks around the rim, stronger as blend falls.
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2 + 0.05 * (r() - 0.5); S('tick', [[cx + R * 1.03 * Math.cos(a), cy + R * 1.03 * Math.sin(a)], [cx + R * 1.09 * Math.cos(a), cy + R * 1.09 * Math.sin(a)]], 0.7, clamp(0.08 + 0.7 * (1 - skin), 0, 1)); }
  S('strike', [[sx - 5, sy], [sx + 5, sy]], 1.1, 0.9); S('strike2', [[sx, sy - 5], [sx, sy + 5]], 1.1, 0.9);
  // wires: fine parallel lines across the lower third, more of them and darker as wires rises.
  const nW = 14; for (let i = 0; i < nW; i++) { const y = cy + R * (0.32 + 0.6 * i / nW) * 0.9, dx = Math.sqrt(Math.max(0, (R * 0.985) ** 2 - (y - cy) ** 2)); if (dx > 4) S('wire', [[cx - dx, y], [cx + dx, y]], 0.5, clamp(m.wires * 0.75 - 0.02 * i, 0, 0.8) * (0.4 + 0.6 * skin)); }
  // brush patches (from the sliders), drawn where the sound puts them.
  const rc = 8, bR = (rc * m.brushR * 1.2 + 1.5) / rc * R; const patch = (kind, px, py, amt) => { const n = Math.round(60 * (detail < 1 ? 0.6 : 1)); const pts = []; for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * bR, w = brushWeight(d / R * rc, bR / R * rc, m.brushF); if (r() < w) pts.push([px + d * Math.cos(a), py + d * Math.sin(a)]); }
    if (kind === 'gel') for (const [x, y] of pts) S('gel', [[x - 3, y + 3], [x + 3, y - 3]], 0.6, clamp(0.85 * amt, 0, 0.9)); else for (const [x, y] of pts) S('paste', [[x, y], [x + 0.6, y + 0.6]], 1.6, clamp(0.9 * amt, 0, 0.9)); };
  if (m.gel > 0.001) patch('gel', cx + 0.45 * R, cy, m.gel); if (m.paste > 0.001) patch('paste', cx - 0.3 * R, cy + 0.35 * R, m.paste);
  const pa = [cx + 0.25 * R * Math.cos(0.2), cy + 0.25 * R * Math.sin(0.2)], pb = (() => { const rr = (0.35 + 0.5 * m.pick) * R, a = 2.6 + 1.2 * m.pick; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; })();
  for (const [x, y] of [pa, pb]) S('pickup', [[x, y - 5], [x, y + 5]], 1.2, 0.9);
  const key = strokes.map((s) => Math.round(s.a * 100) + ':' + s.kind + Math.round(s.pts[s.pts.length >> 1][0] * 10) + ',' + Math.round(s.pts[s.pts.length >> 1][1] * 10)).join(','); return { strokes, key: String(hash(key)), cx, cy, R, sx, sy, W, H };
}
