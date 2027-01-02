// tiles. (utility part 1): wavelet-packet transient and tone shaper in the one shared rack. working name, staging only.
// maths, clean-room from free published sources (no code copied): s. mallat, "a theory for multiresolution signal decomposition" (1989); i. daubechies, "orthonormal bases of compactly supported wavelets" (1988): the 4-tap filter is (1+r3, 3+r3, 3-r3, 1-r3)/(4 r2), the 2-tap is the haar pair;
//   the stationary (undecimated, "a trous") transform of g. nason and b. silverman (1995): nothing is decimated, the filters are stretched by 2^j instead, so a moving control never changes which samples are kept and nothing wobbles.
//   analysis: L[n] = sum h[k] x[n - k s], H[n] = sum g[k] x[n - k s], g[k] = (-1)^k h[K-1-k], s = 2^j. synthesis: y[n - (K-1)s] = 1/2 sum h[k] L[n - (K-1-k)s] + g[k] H[n - (K-1-k)s]. perfect reconstruction because |H|^2 + |G|^2 = 2 (tested).
//   the tree splits the low branch six times (levels 0-2 four-tap, 3-5 haar): 7 dyadic tiles, about 0-375, 375-750, 750-1.5k, 1.5-3k, 3-6k, 6-12k, 12-24k hz at 48k. total delay 77 samples, causal: a transient is never smeared backwards (no fft pre-echo, only the filters' own short ringing).
//   per tile: static gain (db, smoothed), a fast/slow envelope ratio ("transientness") that punch pushes up or down, a soft downward expander under the threshold, and freeze, which holds the dynamic gain where it is.
//   weight moves the two lowest tiles (static gain, plus body where the tile is sustained). loudness: tile gains are matched by a static factor 1/rms(gains), exact for pink noise (equal power per octave tile) and never pumping; punch is dynamic and is left alone, so it changes the crest as asked.
// no proprietary schematic, code or panel art. source-use log: docs/source-use/tiles.md.
import { defaultPanelState, setSlot, routeFor } from './panels.mjs';
export const TILE_COUNT = 7;
export const TILES_RANGE = { punch: [-1, 1], weight: [-1, 1], threshold: [0, 1], mix: [0, 1], gain: [-12, 12] };
export const TILES_DEFAULTS = { punch: 0, weight: 0, threshold: 0, mix: 1, freeze: false, gains: [0, 0, 0, 0, 0, 0, 0] };
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : lo));
const R3 = Math.sqrt(3), R2 = Math.SQRT2;
const D4 = [(1 + R3) / (4 * R2), (3 + R3) / (4 * R2), (3 - R3) / (4 * R2), (1 - R3) / (4 * R2)], HAAR = [1 / R2, 1 / R2];
const hi = (h) => h.map((_, k) => ((k & 1) ? -1 : 1) * h[h.length - 1 - k]);
const LEVELS = [0, 1, 2, 3, 4, 5].map((j) => { const h = j < 3 ? D4 : HAAR; return { h, g: hi(h), s: 1 << j, K: h.length, D: (h.length - 1) << j }; });
export const tilesLatency = () => LEVELS.reduce((a, l) => a + l.D, 0); // 77 samples at any sample rate
const M = 127; // ring mask, rings hold 128
const safe = (y) => { if (!(y === y) || y === Infinity || y === -Infinity) return 0; const a = Math.abs(y); return a < 1e-20 ? 0 : a <= 0.95 ? y : Math.sign(y) * (0.95 + 0.05 * Math.tanh((a - 0.95) / 0.05)); };
class Bank { // one channel of the stationary packet tree
  constructor() { this.n = 0; this.x = LEVELS.map(() => new Float64Array(128)); this.lb = LEVELS.map(() => new Float64Array(128)); this.hb = LEVELS.map(() => new Float64Array(128));
    this.dl = LEVELS.map((_, j) => ({ b: new Float64Array(128), d: LEVELS.slice(j + 1).reduce((a, l) => a + l.D, 0) })); this.leaf = new Float64Array(TILE_COUNT); }
  analyse(x) { const n = this.n; let cur = x; // leaf order: 0 = lowest tile ... 6 = highest
    for (let j = 0; j < 6; j++) { const L = LEVELS[j], xb = this.x[j]; xb[n & M] = cur; let a = 0, b = 0; for (let k = 0; k < L.K; k++) { const v = xb[(n - k * L.s) & M]; a += L.h[k] * v; b += L.g[k] * v; } this.leaf[6 - j] = b; cur = a; }
    this.leaf[0] = cur; } // after level 5 the low branch is the lowest tile; level 5's high branch is tile 1
  synth() { const n = this.n; let y = this.leaf[0]; // y = reconstructed low branch so far
    for (let j = 5; j >= 0; j--) { const L = LEVELS[j], lb = this.lb[j], hb = this.hb[j], dl = this.dl[j]; let h = this.leaf[6 - j];
      if (dl.d) { dl.b[n & M] = h; h = dl.b[(n - dl.d) & M]; } lb[n & M] = y; hb[n & M] = h; let o = 0; for (let k = 0; k < L.K; k++) { const i = (n - (L.K - 1 - k) * L.s) & M; o += L.h[k] * lb[i] + L.g[k] * hb[i]; } y = 0.5 * o; }
    this.n = n + 1; return y; }
}
const dbToLin = (d) => 10 ** (d / 20);
export class TileShaper { // stereo: two banks, the dynamics are linked (one gain per tile for both channels) so the image never leans
  constructor(sr, params = {}) { this.sr = sr; this.b = [new Bank(), new Bank()]; this.p = { ...TILES_DEFAULTS, gains: [...TILES_DEFAULTS.gains], ...params }; this.setParams(this.p, true);
    const a = (ms) => 1 - Math.exp(-1 / (sr * ms / 1000)); this.kf = { att: a(0.15), rel: a(4) }; this.ks = { att: a(2.5), rel: a(90) }; this.kg = a(0.25); this.kp = a(15); this.kl = a(400);
    this.ef = new Float64Array(TILE_COUNT); this.es = new Float64Array(TILE_COUNT); this.gd = new Float64Array(TILE_COUNT).fill(1); this.gs = new Float64Array(TILE_COUNT).fill(1); this.mix = this.p.mix; this.comp = 1; this.pi = 1e-6; this.po = 1e-6;
    this.dry = new Float64Array(128 * 2); this.lat = tilesLatency(); this.n = 0; }
  setParams(p) { const q = this.p; q.punch = clamp(p.punch ?? q.punch, TILES_RANGE.punch); q.weight = clamp(p.weight ?? q.weight, TILES_RANGE.weight); q.threshold = clamp(p.threshold ?? q.threshold, TILES_RANGE.threshold); q.mix = clamp(p.mix ?? q.mix, TILES_RANGE.mix); q.freeze = !!(p.freeze ?? q.freeze);
    q.gains = (p.gains || q.gains).slice(0, TILE_COUNT).map((g) => clamp(g, TILES_RANGE.gain)); while (q.gains.length < TILE_COUNT) q.gains.push(0); return this; }
  process(inL, inR, outL, outR, n) { const q = this.p, sr = this.sr; const thr = 10 ** ((-72 + 60 * q.threshold) / 20); const [A, B] = this.b; const lv = new Float64Array(2); const M2 = 127;
    for (let i = 0; i < n; i++) { const xl = inL[i], xr = inR[i]; this.dry[(this.n & M2) * 2] = xl; this.dry[(this.n & M2) * 2 + 1] = xr; A.analyse(xl); B.analyse(xr);
      for (let t = 0; t < TILE_COUNT; t++) { const e = Math.max(Math.abs(A.leaf[t]), Math.abs(B.leaf[t]));
        this.ef[t] += (e > this.ef[t] ? this.kf.att : this.kf.rel) * (e - this.ef[t]); this.es[t] += (e > this.es[t] ? this.ks.att : this.ks.rel) * (e - this.es[t]);
        const low = t < 2, ratio = this.ef[t] / (this.es[t] + 1e-9), tr = Math.min(1.5, Math.max(0, ratio - 1)); // transientness 0..1.5
        let gdb = 0; if (!low || q.weight === 0) gdb += q.punch * 9 * (tr / 1.5) * (t >= 2 ? 1 : 0); else gdb += q.weight * 3 * (1 - Math.min(1, tr));
        if (q.threshold > 0 && this.ef[t] < thr) gdb += Math.max(-24, 20 * Math.log10(Math.max(this.ef[t], 1e-9) / thr));
        if (!q.freeze) this.gd[t] += this.kg * (dbToLin(gdb) - this.gd[t]);
        const tgt = dbToLin(q.gains[t] + (low ? q.weight * 6 : 0)); this.gs[t] += this.kp * (tgt - this.gs[t]); const g = this.gs[t] * this.gd[t]; A.leaf[t] *= g; B.leaf[t] *= g; }
      const wl = A.synth(), wr = B.synth(), di = ((this.n - this.lat) & M2) * 2, dl = this.dry[di], dr = this.dry[di + 1];
      let e2 = 0; for (let t = 0; t < TILE_COUNT; t++) e2 += this.gs[t] * this.gs[t]; this.comp = Math.min(2, Math.max(0.5, 1 / Math.sqrt(e2 / TILE_COUNT))); // static match: pink noise has equal power in every octave tile, so this is exact for it and never pumps
      this.mix += 0.002 * (q.mix - this.mix); const c = this.comp; outL[i] = safe(dl + this.mix * (c * wl - dl)); outR[i] = safe(dr + this.mix * (c * wr - dr)); this.n++; } }
}
export function renderTiles(samples, params = {}, sr = 44100, tail = 0) { const t = new TileShaper(sr, params); t.mix = t.p.mix; t.gs.fill(1); const n = samples.length + tail, inp = new Float32Array(n); inp.set(samples); const l = new Float32Array(n), r = new Float32Array(n); t.process(inp, inp, l, r, n); return l; }
export class StereoTiles extends TileShaper {}
// ---- rack state: one slot in the utility group, same fields and bypass contract as the effects.
const state = defaultPanelState(); const subs = new Set(); const slot = () => state.utility.find((s) => s.name === 'tiles');
const amountOf = (s) => Math.max(Math.abs(s.punch), Math.abs(s.weight), s.threshold, s.freeze ? 1 : 0, ...s.gains.map((g) => Math.abs(g) / 12));
Object.assign(slot(), { ...TILES_DEFAULTS, gains: [...TILES_DEFAULTS.gains], amount: 0, bypass: true });
export const tilesSlot = () => ({ ...slot(), gains: [...slot().gains] });
export const tilesRoute = () => (slot().mix === 0 ? 'bypass' : routeFor(slot())); // off, nothing changed or mix 0: no node in the path
export function setTiles(patch) { const n = {}; for (const k of ['punch', 'weight', 'threshold', 'mix']) if (patch[k] != null) n[k] = clamp(patch[k], TILES_RANGE[k]);
  if (patch.gains) n.gains = TILES_DEFAULTS.gains.map((_, i) => clamp(patch.gains[i] ?? slot().gains[i], TILES_RANGE.gain)); if (patch.freeze != null) n.freeze = !!patch.freeze; if (patch.bypass != null) n.bypass = !!patch.bypass;
  setSlot(state, 'utility', 'tiles', n); slot().amount = amountOf(slot()); subs.forEach((f) => f(tilesSlot())); return tilesSlot(); }
export function toggleTiles(on = slot().bypass) { if (on && slot().mix === 0) setTiles({ mix: 1 }); return setTiles({ bypass: !on }); }
export const onTilesChange = (f) => { subs.add(f); return () => subs.delete(f); };
export const tilesParams = () => { const s = slot(); return { punch: s.punch, weight: s.weight, threshold: s.threshold, mix: s.mix, freeze: s.freeze, gains: [...s.gains] }; };
export const tilesSnapshot = () => ({ on: !slot().bypass, ...tilesParams() });
export const applyTilesSnapshot = (s) => (s ? setTiles({ punch: s.punch, weight: s.weight, threshold: s.threshold, mix: s.mix, freeze: s.freeze, gains: s.gains, bypass: !s.on }) : tilesSlot());
export const TILES_HELP = 'splits the sound into seven octave tiles in time and pitch, and reshapes each one: punch sharpens or softens the attack, weight moves the low end. off means the sound never touches it';
export const TILE_NAMES = ['sub', 'low', 'body', 'warmth', 'presence', 'air', 'sparkle'];
export const TILES_PRESETS = [
  { name: 'punch up', tags: ['drums'], punch: 0.7, weight: 0.1, threshold: 0, mix: 1, freeze: false, gains: [0, 0, 0, 0, 1, 2, 1] },
  { name: 'soft attack', tags: ['gentle'], punch: -0.6, weight: 0, threshold: 0, mix: 1, freeze: false, gains: [0, 0, 0, 0, -1, -2, -2] },
  { name: 'heavy low end', tags: ['bass'], punch: 0.2, weight: 0.8, threshold: 0, mix: 1, freeze: false, gains: [3, 2, 0, 0, 0, 0, 0] },
  { name: 'light low end', tags: ['bass'], punch: 0, weight: -0.7, threshold: 0, mix: 1, freeze: false, gains: [-4, -2, 0, 0, 0, 0, 0] },
  { name: 'tidy tails', tags: ['gate'], punch: 0.3, weight: 0, threshold: 0.55, mix: 1, freeze: false, gains: [0, 0, 0, 0, 0, 0, 0] },
  { name: 'air', tags: ['tone'], punch: 0, weight: 0, threshold: 0, mix: 1, freeze: false, gains: [0, 0, 0, 0, 0, 3, 5] },
  { name: 'hollow', tags: ['tone'], punch: 0, weight: 0, threshold: 0, mix: 1, freeze: false, gains: [0, 0, -6, -5, 0, 0, 0] },
  { name: 'held shape', tags: ['freeze'], punch: 0.5, weight: 0.3, threshold: 0.2, mix: 0.8, freeze: true, gains: [1, 1, 0, 0, 1, 1, 0] },
];
export function parseTilesPreset(text) { const p = JSON.parse(text); if (!p || typeof p !== 'object' || !Number.isFinite(+p.punch) || !Array.isArray(p.gains)) throw new Error('not a tiles. preset');
  return { name: String(p.name || 'untitled'), tags: Array.isArray(p.tags) ? p.tags.map(String) : [], punch: clamp(p.punch, TILES_RANGE.punch), weight: clamp(p.weight ?? 0, TILES_RANGE.weight), threshold: clamp(p.threshold ?? 0, TILES_RANGE.threshold), mix: clamp(p.mix ?? 1, TILES_RANGE.mix), freeze: !!p.freeze, gains: TILES_DEFAULTS.gains.map((_, i) => clamp(p.gains[i] ?? 0, TILES_RANGE.gain)) }; }
// the drawing: a time-frequency grid of hand-ruled cells. row = tile (low at the bottom), wider cells low down and narrower up high, as the tiles really are. weight of ink follows that tile's gain. deterministic.
export function tilesDrawing({ punch = 0, weight = 0, threshold = 0, gains = TILES_DEFAULTS.gains, freeze = false, on = false }, seed = 11) { let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const rows = []; for (let t = 0; t < TILE_COUNT; t++) { const cols = 2 ** (t + 1 > 6 ? 6 : t + 1) / 2 * 2, g = gains[t] + (t < 2 ? weight * 6 : 0), cells = [];
    for (let c = 0; c < cols; c++) cells.push({ c, cols, j: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], lift: t >= 2 ? Math.max(0, punch) * (0.3 + 0.7 * ((c * 7) % cols) / cols) : 0 });
    rows.push({ t, name: TILE_NAMES[t], cols, weight: Math.min(1, 0.25 + Math.abs(g) / 12 * 0.75), gain: g, cells, gated: threshold > 0 }); }
  return { on, freeze, rows, punch, weight, threshold }; }
