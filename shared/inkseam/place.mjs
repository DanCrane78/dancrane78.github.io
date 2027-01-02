// place. (utility part 4): binaural pinna-notch and itd panner in the one shared rack. working name, staging only.
// maths, clean-room from free published sources (no code, figures or tables copied, no measured hrtf dataset shipped):
//   rayleigh, duplex theory (1907): a source to one side reaches the near ear first and louder, and the head shadows the far ear's high end.
//   woodworth, spherical head: itd = (a / c) * (theta + sin theta), a = head radius (8.75 cm default), c = 343 m/s, theta = azimuth 0..pi/2. kuhn (1977) shows the low-frequency version is larger; the plain woodworth value is used.
//   jeffress (1948): the delay line idea, here a fractional delay read with a 4 point cubic (catmull-rom) from a ring buffer, its length smoothed, so moving the source makes no click.
//   head shadow: a one pole low-pass on the far ear whose cutoff falls from 20 khz to about 1.6 khz (scaled by 8.75 / head size) as the source goes to that side. level: a constant power pan law, sqrt2*cos(pi/4 -+ 0.6 t).
//   pinna: two movable peaking-filter notches (rbj cookbook biquad, negative gain), the second at 1.7x the first and shallower, standing in for the ear ridge. height moves them up, back lowers and darkens them (front/back on headphones).
//   distance: air absorption, a low-pass falling from 20 khz to 3.5 khz. level is kept by the loudness match below, not changed by distance.
//   speaker mode: a plain constant power pan, none of the above.
//   loudness: a slow power tracker (120 ms) on the mono input and on the two ear outputs; the smoothed gain sqrt(pin / pout) is limited to +-6 db.
// safety: every control smoothed over 30 ms, non finite input read as 0, output soft limited, denormals flushed. latency is 2 samples (the base of the delay line); the dry path is delayed to match.
// source-use log: docs/source-use/place.md. no proprietary schematic, code or panel art.
import { defaultPanelState, setSlot, routeFor } from './panels.mjs';
export const PLACE_DEFAULTS = { pos: 0, distance: 0, front: 1, height: 0, notch: 7500, depth: 0.6, head: 8.75, speaker: 0, mix: 1 };
export const PLACE_RANGE = { pos: [-1, 1], distance: [0, 1], front: [-1, 1], height: [-1, 1], notch: [4000, 12000], depth: [0, 1], head: [7, 10.5], speaker: [0, 1], mix: [0, 1] };
const clamp = (v, [lo, hi], d = lo) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : d));
const safe = (y) => { if (!(y === y) || y === Infinity || y === -Infinity) return 0; const a = Math.abs(y); return a < 1e-20 ? 0 : a <= 0.95 ? y : Math.sign(y) * (0.95 + 0.05 * Math.tanh((a - 0.95) / 0.05)); };
export const BASE = 2; export const placeLatency = () => BASE;
export const SPEED = 343;
// woodworth itd in seconds for a signed position (-1 left .. 1 right, 1 = 90 degrees) and head radius in cm
export const woodworthItd = (pos, headCm = 8.75) => { const th = Math.min(1, Math.abs(clamp(pos, PLACE_RANGE.pos))) * Math.PI / 2; return Math.sign(pos || 0) * ((headCm / 100) / SPEED) * (th + Math.sin(th)); };
const lg = (a, b, t) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * t);
const RING = 512, MASK = RING - 1;
// rbj peaking biquad, returns normalised [b0,b1,b2,a1,a2]
export function peaking(f, Q, dB, sr) { const A = 10 ** (dB / 40), w = 2 * Math.PI * Math.min(f, 0.45 * sr) / sr, al = Math.sin(w) / (2 * Q), c = Math.cos(w), a0 = 1 + al / A; return [(1 + al * A) / a0, -2 * c / a0, (1 - al * A) / a0, -2 * c / a0, (1 - al / A) / a0]; }
class Ear { constructor() { this.d = BASE; this.lp = 0; this.z = new Float64Array(4); this.g = 1; this.a = 1; this.c1 = [1, 0, 0, 0, 0]; this.c2 = [1, 0, 0, 0, 0]; } }
export class PlaceStage {
  constructor(sr = 48000, params = {}) { this.sr = sr; this.p = { ...PLACE_DEFAULTS }; this.t = { ...PLACE_DEFAULTS }; this.setParams(params); this.p = { ...this.t };
    this.buf = new Float64Array(RING); this.w = 0; this.dry = [new Float64Array(8), new Float64Array(8)]; this.n = 0; this.L = new Ear(); this.R = new Ear();
    this.sa = 1 - Math.exp(-1 / (0.03 * sr)); this.ta = 1 - Math.exp(-1 / (0.12 * sr)); this.pin = 0; this.pout = 0; this.gg = 1; this.derive(); this.L.d = this.dL; this.R.d = this.dR; }
  setParams(q = {}) { for (const k of Object.keys(PLACE_RANGE)) if (q[k] != null) this.t[k] = clamp(q[k], PLACE_RANGE[k], PLACE_DEFAULTS[k]); }
  // everything that depends on the smoothed controls. filters are recomputed every 16 samples, the delays every sample.
  derive(full = true) { const p = this.p, sr = this.sr, s = Math.sin(p.pos * Math.PI / 2), itd = woodworthItd(p.pos, p.head) * sr; this.dL = BASE + Math.max(0, itd); this.dR = BASE + Math.max(0, -itd);
    if (!full) return; const t = s * Math.PI / 4; this.gR = Math.SQRT2 * Math.cos(Math.PI / 4 - 0.6 * t); this.gL = Math.SQRT2 * Math.cos(Math.PI / 4 + 0.6 * t);
    const back = (1 - p.front) / 2, fcBack = lg(20000, 4500, back), fcAir = lg(20000, 3500, p.distance), hs = 8.75 / p.head, cap = 0.49 * sr;
    const shL = Math.max(0, s), shR = Math.max(0, -s); const fc = (sh) => Math.min(cap, 1 / (1 / lg(20000, 1600 * hs, sh) + 1 / fcAir + 1 / fcBack - 2 / 20000));
    this.L.a = 1 - Math.exp(-2 * Math.PI * fc(shL) / sr); this.R.a = 1 - Math.exp(-2 * Math.PI * fc(shR) / sr);
    const fn = p.notch * 2 ** (0.5 * p.height) * (back > 0.5 ? 0.85 : 1), dp = Math.min(1, p.depth * (1 + 0.5 * back)), c1 = peaking(fn, 2.2, -20 * dp, sr), c2 = peaking(Math.min(1.7 * fn, 0.45 * sr), 2.8, -12 * dp, sr);
    this.L.c1 = this.R.c1 = c1; this.L.c2 = this.R.c2 = c2; }
  read(D) { const n = this.w, i = Math.floor(D), f = D - i, b = this.buf, y0 = b[(n - i) & MASK], ym = b[(n - i + 1) & MASK], y1 = b[(n - i - 1) & MASK], y2 = b[(n - i - 2) & MASK]; // newest sample is at index n
    return y0 + 0.5 * f * (y1 - ym + f * (2 * ym - 5 * y0 + 4 * y1 - y2 + f * (3 * (y0 - y1) + y2 - ym))); }
  ear(e, D, x) { let y = this.read(D); const c1 = e.c1, c2 = e.c2, z = e.z;
    let o = c1[0] * y + z[0]; z[0] = c1[1] * y - c1[3] * o + z[1]; z[1] = c1[2] * y - c1[4] * o; y = o;
    o = c2[0] * y + z[2]; z[2] = c2[1] * y - c2[3] * o + z[3]; z[3] = c2[2] * y - c2[4] * o; y = o;
    e.lp += e.a * (y - e.lp); return e.lp; }
  process(inL, inR, outL, outR, n) { const p = this.p, t = this.t, keys = Object.keys(PLACE_RANGE);
    for (let i = 0; i < n; i++) { for (const k of keys) p[k] += this.sa * (t[k] - p[k]); if ((this.n++ & 15) === 0) { this.derive(true); const F = (z) => { for (let j = 0; j < z.length; j++) if (Math.abs(z[j]) < 1e-20) z[j] = 0; }; F(this.L.z); F(this.R.z); if (Math.abs(this.L.lp) < 1e-20) this.L.lp = 0; if (Math.abs(this.R.lp) < 1e-20) this.R.lp = 0; } else this.derive(false);
      const xl = Number.isFinite(inL[i]) ? inL[i] : 0, xr = Number.isFinite(inR[i]) ? inR[i] : 0, m = 0.5 * (xl + xr);
      this.w = (this.w + 1) & MASK; this.buf[this.w] = m; const dl = this.dry[0], dr = this.dry[1], wi = this.n & 7; dl[wi] = xl; dr[wi] = xr;
      const ml = Math.min(200, this.dL), mr = Math.min(200, this.dR); const bl = this.ear(this.L, ml, m) * this.gL, br = this.ear(this.R, mr, m) * this.gR;
      const k = this.ta; this.pin += k * (2 * m * m - this.pin); this.pout += k * (bl * bl + br * br - this.pout);
      const want = this.pin > 1e-10 && this.pout > 1e-12 ? Math.min(2, Math.max(0.5, Math.sqrt(this.pin / this.pout))) : 1; this.gg += 0.0005 * (want - this.gg);
      const sp = p.speaker, a = Math.PI / 4 + p.pos * Math.PI / 4, pl = Math.SQRT2 * Math.cos(a), pr = Math.SQRT2 * Math.sin(a);
      const wl = (1 - sp) * bl * this.gg + sp * m * pl, wr = (1 - sp) * br * this.gg + sp * m * pr;
      const d0 = dl[(wi - BASE) & 7], d1 = dr[(wi - BASE) & 7]; outL[i] = safe(d0 + p.mix * (wl - d0)); outR[i] = safe(d1 + p.mix * (wr - d1)); } }
}
export class StereoPlace extends PlaceStage {}
export function renderPlace(samples, params = {}, sr = 44100, tail = 0, right = samples) { const m = new PlaceStage(sr, params), n = samples.length + tail, a = new Float32Array(n), b = new Float32Array(n), o1 = new Float32Array(n), o2 = new Float32Array(n); a.set(samples); b.set(right); m.process(a, b, o1, o2, n); return [o1, o2]; }
// ---- rack state: one slot in the utility group, same fields and bypass contract as tiles, magnet and throat.
const state = defaultPanelState(); const subs = new Set(); const slot = () => state.utility.find((s) => s.name === 'place');
const amountOf = (s) => Math.max(Math.abs(s.pos), s.distance, Math.abs(s.height), (1 - s.front) / 2, s.speaker);
Object.assign(slot(), { ...PLACE_DEFAULTS, amount: 0, bypass: true }); slot().amount = amountOf(slot());
export const placeSlot = () => ({ ...slot() });
export const placeRoute = () => (slot().mix === 0 ? 'bypass' : routeFor(slot())); // off, nothing set or mix 0: no node in the path
export function setPlace(patch) { const n = {}; for (const k of Object.keys(PLACE_RANGE)) if (patch[k] != null) n[k] = clamp(patch[k], PLACE_RANGE[k], PLACE_DEFAULTS[k]); if (patch.bypass != null) n.bypass = !!patch.bypass;
  setSlot(state, 'utility', 'place', n); slot().amount = amountOf(slot()); subs.forEach((f) => f(placeSlot())); return placeSlot(); }
export function togglePlace(on = slot().bypass) { if (on && slot().mix === 0) setPlace({ mix: 1 }); if (on && amountOf(slot()) === 0) setPlace({ pos: 0.5 }); return setPlace({ bypass: !on }); }
export const onPlaceChange = (f) => { subs.add(f); return () => subs.delete(f); };
export const placeParams = () => { const s = slot(), o = {}; for (const k of Object.keys(PLACE_RANGE)) o[k] = s[k]; return o; };
export const placeSnapshot = () => ({ on: !slot().bypass, ...placeParams() });
export const applyPlaceSnapshot = (s) => (s ? setPlace({ ...Object.fromEntries(Object.keys(PLACE_RANGE).map((k) => [k, s[k]])), bypass: !s.on }) : placeSlot());
export const PLACE_HELP = 'where the sound sits around your head, for headphones. drag the dot on the drawing, or use position and distance. off means the sound never touches the effect';
export const PLACE_PRESETS = [
  { name: 'left ear', tags: ['side'], pos: -0.9, distance: 0.1, front: 1, height: 0, notch: 7500, depth: 0.6, head: 8.75, speaker: 0, mix: 1 },
  { name: 'right ear', tags: ['side'], pos: 0.9, distance: 0.1, front: 1, height: 0, notch: 7500, depth: 0.6, head: 8.75, speaker: 0, mix: 1 },
  { name: 'front left', tags: ['front'], pos: -0.4, distance: 0.3, front: 1, height: 0, notch: 7500, depth: 0.6, head: 8.75, speaker: 0, mix: 1 },
  { name: 'behind', tags: ['back'], pos: 0.15, distance: 0.3, front: -1, height: 0, notch: 7500, depth: 0.7, head: 8.75, speaker: 0, mix: 1 },
  { name: 'above', tags: ['up'], pos: 0, distance: 0.3, front: 0.4, height: 1, notch: 8500, depth: 0.7, head: 8.75, speaker: 0, mix: 1 },
  { name: 'far room', tags: ['distance'], pos: -0.3, distance: 0.9, front: 1, height: 0, notch: 7500, depth: 0.4, head: 8.75, speaker: 0, mix: 1 },
  { name: 'small head', tags: ['head'], pos: 0.7, distance: 0.2, front: 1, height: 0, notch: 9500, depth: 0.6, head: 7, speaker: 0, mix: 1 },
  { name: 'plain pan', tags: ['speakers'], pos: 0.5, distance: 0, front: 1, height: 0, notch: 7500, depth: 0.6, head: 8.75, speaker: 1, mix: 1 },
];
export function parsePlacePreset(text) { const p = JSON.parse(text); if (!p || typeof p !== 'object' || !Number.isFinite(+p.pos)) throw new Error('not a place. preset');
  const o = { name: String(p.name || 'untitled'), tags: Array.isArray(p.tags) ? p.tags.map(String) : [] }; for (const k of Object.keys(PLACE_RANGE)) o[k] = clamp(p[k] ?? PLACE_DEFAULTS[k], PLACE_RANGE[k], PLACE_DEFAULTS[k]); return o; }
// the drawing: the head from above, ear ridges, the source dot where the sound sits, rings for distance, the two paths to the ears (their lengths differ by the itd), and the pinna notch as a small dip on a frequency line.
// head units: head radius 1, x right, y up (front). the dot is at (pos * 2.6, front * 1.7), so dragging the dot is the same linear map the panel uses.
export const DRAW_X = 2.6, DRAW_Y = 1.7;
export function placeDrawing({ pos = 0, distance = 0, front = 1, height = 0, notch = 7500, depth = 0.6, head = 8.75, speaker = 0, on = false } = {}, seed = 7) { let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) - 0.5;
  const r = head / 8.75, outline = []; for (let i = 0; i <= 72; i++) { const a = (i / 72) * 2 * Math.PI, k = 1 + 0.01 * rnd(); outline.push([Math.sin(a) * r * k, Math.cos(a) * r * 1.08 * k]); }
  const ears = [-1, 1].map((sd) => { const pts = []; for (let i = 0; i <= 16; i++) { const a = -0.9 + (i / 16) * 1.8, rad = 0.2 + 0.05 * Math.sin(i * 0.7); pts.push([sd * (r + 0.09 + rad * Math.cos(a) * 0.5 - 0.04), 0.12 + rad * Math.sin(a) + 0.01 * rnd()]); } return { side: sd, pts }; });
  const nose = [[-0.13 * r, 1.07 * r], [0, 1.3 * r], [0.13 * r, 1.07 * r]], src = { x: pos * DRAW_X, y: front * DRAW_Y }, rings = 1 + Math.round(distance * 3);
  const itdUs = woodworthItd(pos, head) * 1e6; const fn = notch * 2 ** (0.5 * height), curve = []; for (let i = 0; i <= 60; i++) { const f = i / 60, lf = Math.log2(2000) + f * (Math.log2(16000) - Math.log2(2000)), d = depth * (Math.exp(-0.5 * ((lf - Math.log2(fn)) / 0.3) ** 2) + 0.5 * Math.exp(-0.5 * ((lf - Math.log2(1.7 * fn)) / 0.3) ** 2)); curve.push([f, Math.min(1, d) + 0.01 * rnd()]); }
  return { on, outline, ears, nose, src, rings, ringStep: 0.16 + 0.1 * distance, itdUs, curve, speaker, weight: Math.min(1, 0.35 + 0.35 * Math.abs(pos) + 0.3 * distance) };
}
