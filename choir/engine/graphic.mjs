// cathedral arches, matched to the sound. pure geometry here (testable); ink is laid down in choir.mjs.
// every mark maps to one named sound parameter or state. MARK_MAP is that contract, and tests/unit/choir.test.mjs proves each row moves the drawing.
export const MARK_MAP = {
  'nave ribs': 'size (singers in the section): one nested rib per singer',
  'nave rise': 'vowel: closed vowels (oo, ee) draw a tall lancet, open ah a broad low arch',
  'nave height': 'part: bass sits low and heavy, soprano tall',
  'rib wobble': 'spread (detune in cents): the hand shakes more when the singers are further apart',
  'rib ripple': 'vib (vibrato depth): a slow wave runs along every rib',
  'ink drops': 'breath: stipple of ink drops in the vault, one drop per breath grain',
  'tracery foils': 'bright: circles of tracery in the head of the nave, one to five',
  'floor echoes': 'release: hairlines on the floor, one per half second of tail',
  'aisle bays': 'attack: slow attack opens more aisle bays either side',
  'brick lancets': 'held notes (state): one brick lancet per sounding note, x = pitch class, height = octave, brick is active state only',
};
const hash = (p) => { let h = 2166136261; for (const k of Object.keys(p).sort()) { const s = k + p[k]; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } } return h >>> 0; };
const mul = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const PART_H = { bass: 0.55, tenor: 0.7, alto: 0.85, soprano: 1 };
// a pointed arch as two circular arcs: half width w, rise h above the springing line y0. R = (w^2 + h^2) / 2w, centres on the springing line.
export function pointedArch(cx, y0, w, h, n = 24) {
  const R = (w * w + h * h) / (2 * w), c = R - w, ph = Math.atan2(h, -c), pts = [];
  for (let i = 0; i <= n; i++) { const a = Math.PI + (ph - Math.PI) * (i / n); pts.push([cx + c + R * Math.cos(a), y0 - R * Math.sin(a)]); } // left arc, its centre sits right of the axis at cx + c
  for (let i = n - 1; i >= 0; i--) { const a = Math.PI + (ph - Math.PI) * (i / n); pts.push([cx - c - R * Math.cos(a), y0 - R * Math.sin(a)]); } // mirrored right arc
  return pts;
}
// hand: wobble the polyline with a seeded low-frequency wander plus a vibrato ripple. returns [[x,y],..]
function hand(pts, r, wobble, ripple, ph) { return pts.map(([x, y], i) => [x + (r() - 0.5) * wobble + Math.sin(i * 0.55 + ph) * ripple, y + (r() - 0.5) * wobble + Math.cos(i * 0.5 + ph) * ripple]); }
// spec(params, held midi notes, W, H) -> { strokes:[{kind, pts, w, ink:'ink'|'brick'}], drops:[{x,y,r,ink}], kinds:Set }
export function drawingSpec(params, held = [], W = 1200, H = 360, part = 'alto') {
  const p = { vowel: 0, size: 4, spread: 14, vib: 0.3, breath: 0.08, bright: 0.5, attack: 140, release: 450, ...params }, r = mul(hash({ ...p, part }) ^ 0x51ab), strokes = [], drops = [];
  const base = H * 0.9, ph = r() * 6, wob = 0.6 + p.spread * 0.14, rip = p.vib * 3.2;
  const openness = 1 - Math.min(4, Math.max(0, p.vowel)) / 4 * 0.0; // vowel 0 ah = broad, 4 oo = tall lancet
  const ratio = 0.55 + (Math.min(4, Math.max(0, p.vowel)) / 4) * 1.15; // rise / half width
  const wN = W * 0.17, hN = wN * ratio * (PART_H[part] ?? 0.85) * 1.5, cxN = W / 2;
  const drop = (x, y, s, ink = 'ink') => drops.push({ x, y, r: s, ink }); // ink-drop splodge: where every stroke is set down
  // nave ribs: one per singer, nested inward
  for (let i = 0; i < p.size; i++) { const k = i / Math.max(1, p.size); const w = wN * (1 - k * 0.62), h = Math.min(base - 8, hN * (1 - k * 0.6)); const pts = hand(pointedArch(cxN, base, w, h), r, wob, rip, ph + i);
    strokes.push({ kind: 'nave ribs', pts, w: i === 0 ? 1.6 : 1, ink: 'ink' }); drop(pts[0][0], pts[0][1], 1.6 + r() * 1.2); }
  // springing piers of the nave (structure, not a parameter of its own: they carry the ribs)
  const top = base - Math.min(base - 8, hN);
  // aisle bays: attack. slower attack opens more bays out to each side
  const bays = Math.round(Math.min(3, p.attack / 400)); for (let b = 1; b <= bays; b++) for (const sgn of [-1, 1]) { const w = wN * 0.5, h = hN * 0.62, cx = cxN + sgn * (wN * 1.05 + (b - 1) * wN * 1.0) ; if (cx - w < 2 || cx + w > W - 2) continue;
    const pts = hand(pointedArch(cx, base, w, h), r, wob * 0.7, rip * 0.6, ph + b); strokes.push({ kind: 'aisle bays', pts, w: 1, ink: 'ink' }); drop(pts[0][0], pts[0][1], 1.4 + r()); }
  // tracery foils in the head of the nave: bright, one to five
  const foils = 1 + Math.round(p.bright * 4); for (let f = 0; f < foils; f++) { const cy = top + (hN * 0.34) + f * 0, rad = wN * 0.12 * (1 - f * 0.1), cx = cxN + (f - (foils - 1) / 2) * rad * 2.4, pts = [];
    for (let i = 0; i <= 20; i++) pts.push([cx + Math.cos(i / 20 * 6.2832) * rad, cy + Math.sin(i / 20 * 6.2832) * rad]); strokes.push({ kind: 'tracery foils', pts: hand(pts, r, wob * 0.4, 0, ph), w: 1, ink: 'ink' }); drop(pts[0][0], pts[0][1], 1.2 + r() * 0.8); }
  // ink drops in the vault: breath
  const dots = Math.round(p.breath * 220); for (let i = 0; i < dots; i++) { const x = cxN + (r() - 0.5) * wN * 1.7, y = top + r() * (base - top) * 0.7; drop(x, y, 0.5 + r() * 0.9); }
  // floor echoes: release
  const echoes = Math.max(1, Math.round(p.release / 500)); for (let e = 0; e < echoes; e++) { const y = base + 6 + e * 8; if (y > H - 2) break; const x0 = W * (0.12 + e * 0.02), x1 = W * (0.88 - e * 0.02); strokes.push({ kind: 'floor echoes', pts: hand([[x0, y], [(x0 + x1) / 2, y], [x1, y]], r, 1.2, 0, ph), w: 1, ink: 'ink' }); }
  strokes.push({ kind: 'floor echoes', pts: [[W * 0.05, base], [W * 0.95, base]], w: 1.4, ink: 'ink' });
  // brick lancets: held notes only (state). hairline brick, a small fill at the apex
  const seen = new Set(); for (const m of held) { if (seen.has(m)) continue; seen.add(m); const pc = m % 12, oct = Math.floor(m / 12) - 2; const cx = W * (0.08 + 0.84 * (pc / 11)), h = H * (0.12 + 0.07 * Math.max(0, Math.min(5, oct))), w = Math.min(14, h * 0.3);
    strokes.push({ kind: 'brick lancets', pts: pointedArch(cx, base - 2, w, h, 12), w: 1.6, ink: 'brick' }); drops.push({ x: cx, y: base - 2 - h, r: 3.2, ink: 'brick' }); }
  return { strokes, drops, kinds: new Set(strokes.map((s) => s.kind).concat(dots ? ['ink drops'] : [])) };
}
