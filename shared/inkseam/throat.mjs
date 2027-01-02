// throat. (utility part 3): cepstral formant and quefrency processor in the one shared rack. working name, staging only.
// maths, clean-room from free published sources (no code copied): a. m. noll, "cepstrum pitch determination" (1967) and oppenheim and schafer, "discrete-time signal processing" (homomorphic analysis, the real cepstrum);
//   the lifter (cepstral window) idea is in the same texts. everything below is written from those equations:
//   frame x -> hann window -> fft X. log magnitude L[k] = ln|X[k]|. real cepstrum c[n] = ifft(L). a voice or a note is the pitch (fast ripple in L, a spike in c at the pitch period) times the body (slow curve in L, the low quefrency part of c).
//   lifter: keep only c[n] for n below a cutoff q (a window that is 1 up to q/2 and falls on a half cosine to 0 at q, mirrored for negative quefrency, so there is no hard edge to buzz or hollow). the envelope E = fft(c * lifter) is the formant curve.
//   move the body without moving the pitch: new envelope E'(k) = E(k / ratio) (frequency axis stretched by ratio, 2^(semitones/12)) plus a low-end weight for body. the gain applied to each bin is exp(E' - E), so the fine harmonic
//   structure (the pitch, the residual L - E) is untouched and the harmonics stay exactly where they were. phases are kept. overlap-add with hann analysis and synthesis at a quarter hop.
//   safety: gain limited to +-20 db, loudness matched each frame and smoothed, every control smoothed, non finite input read as 0, output soft limited. latency is one frame (reported by throatLatency).
// no proprietary schematic, code or panel art. source-use log: docs/source-use/throat.md.
import { defaultPanelState, setSlot, routeFor } from './panels.mjs';
export const THROAT_DEFAULTS = { vowel: 0, body: 0, lifter: 2, shift: 0, mix: 1 };
export const THROAT_RANGE = { vowel: [-1, 1], body: [-1, 1], lifter: [0.6, 4], shift: [-12, 12], mix: [0, 1] };
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : lo));
const safe = (y) => { if (!(y === y) || y === Infinity || y === -Infinity) return 0; const a = Math.abs(y); return a < 1e-20 ? 0 : a <= 0.95 ? y : Math.sign(y) * (0.95 + 0.05 * Math.tanh((a - 0.95) / 0.05)); };
export const VOWEL_SEMITONES = 7; // the vowel macro at its ends moves the formants this far, each way
export const formantRatio = (p) => 2 ** ((clamp(p.vowel ?? 0, THROAT_RANGE.vowel) * VOWEL_SEMITONES + clamp(p.shift ?? 0, THROAT_RANGE.shift)) / 12);
export const frameSize = (sr) => (sr > 60000 ? 2048 : 1024); // about 21 ms whatever the rate
export const throatLatency = (sr) => frameSize(sr);
// ---- radix-2 fft, in place on float64 arrays
const plans = new Map();
function plan(N) { let p = plans.get(N); if (p) return p; const rev = new Uint32Array(N), cos = new Float64Array(N / 2), sin = new Float64Array(N / 2), bits = Math.log2(N);
  for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; } for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sin[i] = -Math.sin(2 * Math.PI * i / N); }
  plans.set(N, (p = { rev, cos, sin })); return p; }
export function fft(re, im) { const N = re.length, { rev, cos, sin } = plan(N);
  for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) { const half = len >> 1, step = N / len; for (let s = 0; s < N; s += len) for (let k = 0; k < half; k++) { const wr = cos[k * step], wi = sin[k * step], a = s + k, b = a + half, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; } } }
// the lifter: 1 up to q/2, half cosine down to 0 at q, mirrored. q is in samples.
export function lifterWindow(N, q) { const w = new Float64Array(N), q0 = q / 2; for (let n = 0; n <= N / 2; n++) { const v = n <= q0 ? 1 : n >= q ? 0 : 0.5 * (1 + Math.cos(Math.PI * (n - q0) / (q - q0))); w[n] = v; if (n > 0 && n < N / 2) w[N - n] = v; } return w; }
const HANN = new Map(); const hann = (N) => { let w = HANN.get(N); if (!w) { w = new Float64Array(N); for (let i = 0; i < N; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N); HANN.set(N, w); } return w; };
// the spectral envelope (natural log of the magnitude, smooth) of one frame of N samples. used by the processor, the tests and the drawing, so all three see the same curve.
export function cepstralEnvelope(frame, sr, lifterMs = 2) { const N = frame.length, w = hann(N), re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = frame[i] * w[i]; fft(re, im); const L = new Float64Array(N); for (let k = 0; k < N; k++) L[k] = 0.5 * Math.log(re[k] * re[k] + im[k] * im[k] + 1e-12);
  const cr = Float64Array.from(L), ci = new Float64Array(N); fft(cr, ci); const lw = lifterWindow(N, Math.min(N / 2 - 1, Math.max(4, lifterMs * 1e-3 * sr))); for (let n = 0; n < N; n++) { cr[n] = cr[n] / N * lw[n]; ci[n] = 0; } fft(cr, ci);
  return { env: cr.subarray(0, N / 2 + 1), logMag: L.subarray(0, N / 2 + 1) }; }
// one channel of overlap-add processing
class Chan {
  constructor(N) { this.N = N; this.hop = N / 4; this.inb = new Float64Array(N); this.pos = 0; this.acc = new Float64Array(2 * N); this.outq = new Float64Array(N); this.oq = 0; this.cnt = 0; this.re = new Float64Array(N); this.im = new Float64Array(N); this.lr = new Float64Array(N); this.li = new Float64Array(N);
    this.g = new Float64Array(N / 2 + 1); this.cs = 1; this.emit = new Float64Array(this.hop); this.have = false; }
}
export class ThroatStage {
  constructor(sr = 48000, params = {}) { this.sr = sr; this.N = frameSize(sr); this.hop = this.N / 4; this.p = { ...THROAT_DEFAULTS }; this.t = { ...THROAT_DEFAULTS }; this.setParams(params); this.p = { ...this.t }; this.mix = this.p.mix; this.ch = [new Chan(this.N), new Chan(this.N)];
    this.a = 1 - Math.exp(-this.hop / (0.04 * sr)); this.win = hann(this.N); this.lw = null; this.lq = -1; this.tilt = null; }
  setParams(q = {}) { for (const k of Object.keys(THROAT_RANGE)) if (q[k] != null) this.t[k] = clamp(q[k], THROAT_RANGE[k]); }
  // one frame: the gain curve for this channel, applied to the spectrum, then back to time and added into the output
  frame(c) { const N = this.N, H = N / 2, p = this.p, re = c.re, im = c.im, win = this.win, sr = this.sr;
    for (let i = 0; i < N; i++) { re[i] = c.inb[(c.pos + i) % N] * win[i]; im[i] = 0; } fft(re, im);
    const lr = c.lr, li = c.li; for (let k = 0; k < N; k++) { lr[k] = 0.5 * Math.log(re[k] * re[k] + im[k] * im[k] + 1e-12); li[k] = 0; } fft(lr, li);
    const q = Math.min(N / 2 - 1, Math.max(4, p.lifter * 1e-3 * sr)); if (this.lq !== q) { this.lw = lifterWindow(N, q); this.lq = q; } const lw = this.lw; for (let n = 0; n < N; n++) { lr[n] = lr[n] / N * lw[n]; li[n] = 0; } fft(lr, li); // lr[0..H] = envelope E
    const ratio = formantRatio(p), bodyAmt = p.body * 0.9, binHz = sr / N; let e0 = 0, e1 = 0;
    for (let k = 0; k <= H; k++) { const s = k / ratio, i0 = Math.min(H, Math.floor(s)), i1 = Math.min(H, i0 + 1), fr = Math.min(1, s - i0), Ew = lr[i0] + (lr[i1] - lr[i0]) * fr, f = k * binHz;
      let g = Ew + bodyAmt / (1 + (f / 700) ** 2) - lr[k]; g = g > 2.3 ? 2.3 : g < -2.3 ? -2.3 : g; const x2 = re[k] * re[k] + im[k] * im[k]; e0 += x2; e1 += x2 * Math.exp(2 * g); c.g[k] += 0.6 * (g - c.g[k]); }
    const want = e1 > 1e-18 ? Math.sqrt(e0 / e1) : 1, target = Math.min(4, Math.max(0.25, want)); c.cs += 0.4 * (target - c.cs);
    for (let k = 0; k <= H; k++) { const m = Math.exp(c.g[k]) * c.cs; re[k] *= m; im[k] *= m; if (k > 0 && k < H) { re[N - k] *= m; im[N - k] *= m; } }
    for (let i = 0; i < N; i++) im[i] = -im[i]; fft(re, im); // inverse via conjugate
    const sc = 1 / (N * 1.5); for (let i = 0; i < N; i++) c.acc[i] += re[i] * win[i] * sc; }
  process(inL, inR, outL, outR, n) { const ins = [inL, inR], outs = [outL, outR], N = this.N, hop = this.hop;
    for (let i = 0; i < n; i++) { this.mix += 0.002 * (this.p.mix - this.mix);
      for (let ch = 0; ch < 2; ch++) { const c = this.ch[ch], x = ins[ch][i], xs = Number.isFinite(x) ? x : 0;
        const dry = c.inb[c.pos]; c.inb[c.pos] = xs; c.pos = (c.pos + 1) % N; // the oldest sample is the dry signal delayed by one frame
        const wet = c.oq < c.emit.length && c.have ? c.emit[c.oq++] : 0;
        outs[ch][i] = safe(dry + this.mix * (wet - dry));
        if (++c.cnt === hop) { c.cnt = 0; for (const k of Object.keys(THROAT_RANGE)) this.p[k] += (k === 'mix' ? 1 : this.a) * (this.t[k] - this.p[k]);
          this.frame(c); for (let j = 0; j < hop; j++) c.emit[j] = c.acc[j]; c.oq = 0; c.have = true; c.acc.copyWithin(0, hop); c.acc.fill(0, 2 * N - hop); } } } }
}
export function renderThroat(samples, params = {}, sr = 44100, tail = 0) { const m = new ThroatStage(sr, params), n = samples.length + tail, inp = new Float32Array(n), o1 = new Float32Array(n), o2 = new Float32Array(n); inp.set(samples); m.process(inp, inp, o1, o2, n); return o1; }
export class StereoThroat extends ThroatStage {}
// ---- rack state: one slot in the utility group, same fields and bypass contract as tiles and magnet.
const state = defaultPanelState(); const subs = new Set(); const slot = () => state.utility.find((s) => s.name === 'throat');
const amountOf = (s) => Math.max(Math.abs(s.vowel), Math.abs(s.body), Math.abs(s.shift) / 12);
Object.assign(slot(), { ...THROAT_DEFAULTS, amount: 0, bypass: true }); slot().amount = amountOf(slot());
export const throatSlot = () => ({ ...slot() });
export const throatRoute = () => (slot().mix === 0 ? 'bypass' : routeFor(slot())); // off, nothing set or mix 0: no node in the path
export function setThroat(patch) { const n = {}; for (const k of Object.keys(THROAT_RANGE)) if (patch[k] != null) n[k] = clamp(patch[k], THROAT_RANGE[k]); if (patch.bypass != null) n.bypass = !!patch.bypass;
  setSlot(state, 'utility', 'throat', n); slot().amount = amountOf(slot()); subs.forEach((f) => f(throatSlot())); return throatSlot(); }
export function toggleThroat(on = slot().bypass) { if (on && slot().mix === 0) setThroat({ mix: 1 }); if (on && amountOf(slot()) === 0) setThroat({ vowel: 0.3 }); return setThroat({ bypass: !on }); }
export const onThroatChange = (f) => { subs.add(f); return () => subs.delete(f); };
export const throatParams = () => { const s = slot(); return { vowel: s.vowel, body: s.body, lifter: s.lifter, shift: s.shift, mix: s.mix }; };
export const throatSnapshot = () => ({ on: !slot().bypass, ...throatParams() });
export const applyThroatSnapshot = (s) => (s ? setThroat({ vowel: s.vowel, body: s.body, lifter: s.lifter, shift: s.shift, mix: s.mix, bypass: !s.on }) : throatSlot());
export const THROAT_HELP = 'the shape of the sound, moved apart from its pitch. vowel slides the formants, the bright and dark humps that make an ah or an ee, and the note stays where it is. body weights the low end of that shape. off means the sound never touches the effect';
export const THROAT_PRESETS = [
  { name: 'small mouth', tags: ['vowel'], vowel: 0.5, body: 0, lifter: 2, shift: 0, mix: 1 },
  { name: 'big throat', tags: ['vowel'], vowel: -0.5, body: 0.3, lifter: 2, shift: 0, mix: 1 },
  { name: 'chest', tags: ['body'], vowel: 0, body: 0.8, lifter: 2.5, shift: 0, mix: 1 },
  { name: 'hollow', tags: ['body'], vowel: 0, body: -0.7, lifter: 2, shift: 0, mix: 1 },
  { name: 'nasal', tags: ['vowel'], vowel: 0.8, body: -0.3, lifter: 1.2, shift: 0, mix: 1 },
  { name: 'child', tags: ['shift'], vowel: 0.2, body: 0, lifter: 1.8, shift: 5, mix: 1 },
  { name: 'giant', tags: ['shift'], vowel: -0.2, body: 0.4, lifter: 2.5, shift: -8, mix: 1 },
  { name: 'a little', tags: ['gentle'], vowel: 0.25, body: 0.15, lifter: 2, shift: 0, mix: 0.5 },
];
export function parseThroatPreset(text) { const p = JSON.parse(text); if (!p || typeof p !== 'object' || !Number.isFinite(+p.vowel) || !Number.isFinite(+p.body)) throw new Error('not a throat. preset');
  return { name: String(p.name || 'untitled'), tags: Array.isArray(p.tags) ? p.tags.map(String) : [], vowel: clamp(p.vowel, THROAT_RANGE.vowel), body: clamp(p.body, THROAT_RANGE.body), lifter: clamp(p.lifter ?? 2, THROAT_RANGE.lifter), shift: clamp(p.shift ?? 0, THROAT_RANGE.shift), mix: clamp(p.mix ?? 1, THROAT_RANGE.mix) }; }
// the drawing: formant arches. the envelope of a fixed bright and dark test spectrum is built from three arches; the same warp and body weight the audio uses move them. arches are drawn as hand-ruled curves, heavier with more vowel and body.
export function throatDrawing({ vowel = 0, body = 0, shift = 0, lifter = 2, on = false } = {}, seed = 7) { let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) - 0.5;
  const ratio = formantRatio({ vowel, shift }), base = [[0.14, 0.2, 1], [0.34, 0.16, 0.8], [0.6, 0.2, 0.55]], arches = [], W = 120;
  for (const [c, w, h] of base) { const cc = Math.min(0.96, c * ratio), ww = w * Math.min(1.6, Math.max(0.6, ratio ** 0.5)), pts = []; for (let i = 0; i <= W; i++) { const x = cc - ww + (2 * ww * i) / W, u = (x - cc) / ww, y = h * Math.max(0, 1 - u * u) ** 1.5 * (1 + 0.5 * body * (c < 0.3 ? 1 : -0.4)); pts.push([x, y, rnd() * 0.01, rnd() * 0.01]); } arches.push({ centre: cc, pts }); }
  return { on, arches, ratio, weight: Math.min(1, 0.3 + 0.5 * Math.abs(vowel) + 0.3 * Math.abs(body) + 0.2 * Math.abs(shift) / 12), lifter }; }
