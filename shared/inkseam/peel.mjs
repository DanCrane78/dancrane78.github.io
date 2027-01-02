// peel. (bus panel 3): take a sound apart in layers, fastest wiggle first. working name.
// maths, clean-room from the published paper (no code copied, the emd package is gpl and was not opened): n. e. huang et al, "the empirical mode decomposition and the hilbert spectrum for nonlinear and non-stationary time series analysis", proc. r. soc. a 454 (1998).
//   join the peaks with one smooth curve and the troughs with another, take away the average of the two, repeat a few times: what is left is the fastest layer. subtract it and start again on the rest. the last rest is the residue.
//   layers + residue = the input by construction, in every frame. frames are 1024 samples, half overlapped, and cross-faded with a window that sums to one, so with every layer at full level the output is the input, 1024 samples late.
//   the repeat count is capped, so the cost per frame is fixed and a strange signal can never hang the sound. frame ends are mirrored.
import { busState, safe, finite, clampTo, renderThrough, pen } from './bus-state.mjs';
export const PEEL_RANGE = { peel: [-1, 1], deharsh: [0, 1], layers: [2, 5], sifts: [1, 8], mix: [0, 1] };
export const PEEL_DEFAULTS = { peel: 0.35, deharsh: 0.3, layers: 4, sifts: 3, mix: 1 };
export const PEEL_FRAME = 1024, peelLatency = () => PEEL_FRAME; const N = PEEL_FRAME, HOP = N / 2, MAXL = 5;
// natural cubic spline through the knots, added into out. all scratch is made once.
class Spline { constructor(n) { this.x = new Float64Array(n + 8); this.y = new Float64Array(n + 8); this.m = new Float64Array(n + 8); this.c = new Float64Array(n + 8); this.d = new Float64Array(n + 8); this.k = 0; }
  add(x, y) { this.x[this.k] = x; this.y[this.k++] = y; }
  into(out, n) { const { x, y, m, c, d, k } = this; m[0] = m[k - 1] = 0; c[0] = d[0] = 0; for (let i = 1; i < k - 1; i++) { const a = x[i] - x[i - 1], b = x[i + 1] - x[i], den = 2 * (a + b) - a * c[i - 1]; c[i] = b / den; d[i] = (6 * ((y[i + 1] - y[i]) / b - (y[i] - y[i - 1]) / a) - a * d[i - 1]) / den; } for (let i = k - 2; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1];
    for (let s = 0; s < k - 1; s++) { const x0 = x[s], x1 = x[s + 1], h = x1 - x0, from = Math.max(0, Math.ceil(x0)), to = s === k - 2 ? n : Math.min(n, Math.ceil(x1)); for (let i = from; i < to; i++) { const a = (x1 - i) / h, b = (i - x0) / h; out[i] += a * y[s] + b * y[s + 1] + ((a * a * a - a) * m[s] + (b * b * b - b) * m[s + 1]) * h * h / 6; } } } }
export class Sifter { constructor(n = N) { this.n = n; this.up = new Spline(n); this.dn = new Spline(n); this.mean = new Float64Array(n); this.h = new Float64Array(n); this.sifted = 0; }
  // the smooth middle line of h. false when there are too few peaks to draw one.
  middle() { const { h, n, up, dn, mean } = this; let cu = 0, cd = 0, rise = 0; up.k = dn.k = 2; // two places are kept at the front for the mirrored peaks
    for (let i = 1; i < n; i++) { const d = h[i] - h[i - 1]; if (d > 0) { if (rise < 0) { dn.add(i - 1, h[i - 1]); cd++; } rise = 1; } else if (d < 0) { if (rise > 0) { up.add(i - 1, h[i - 1]); cu++; } rise = -1; } }
    if (cu < 2 || cd < 2) return false; for (const S of [up, dn]) { const k = S.k; S.x[1] = -S.x[2] - 1e-3; S.y[1] = S.y[2]; S.x[0] = -S.x[3] - 2e-3; S.y[0] = S.y[3]; const e = 2 * (n - 1); S.x[k] = e - S.x[k - 1] + 1e-3; S.y[k] = S.y[k - 1]; S.x[k + 1] = e - S.x[k - 2] + 2e-3; S.y[k + 1] = S.y[k - 2]; S.k = k + 2; }
    mean.fill(0); up.into(mean, n); dn.into(mean, n); return true; }
  // split x into out[0..layers-1] (fastest first) and out[layers], the residue.
  split(x, out, layers, sifts) { const { n, h, mean } = this, res = out[layers]; res.set(x); this.sifted = 0; for (let L = 0; L < layers; L++) { h.set(res); let ok = false; for (let s = 0; s < sifts; s++) { if (!this.middle()) break; ok = true; this.sifted++; for (let i = 0; i < n; i++) h[i] -= 0.5 * mean[i]; } if (!ok) { out[L].fill(0); continue; } for (let i = 0; i < n; i++) { const v = Number.isFinite(h[i]) ? h[i] : 0; out[L][i] = v; res[i] -= v; } } return out; } }
const ease = (v) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };
// how loud each layer is. right peels from the fastest down, left from the slowest up. one layer always stays.
export const peelGains = (peel, layers) => Array.from({ length: layers + 1 }, (_, k) => 1 - ease(Math.abs(peel) * layers - (peel >= 0 ? k : layers - k)));
class Side { constructor() { this.s = new Sifter(N); this.in = new Float64Array(N); this.x = new Float64Array(N); this.out = new Float64Array(N); this.l = Array.from({ length: MAXL + 1 }, () => new Float64Array(N)); this.g = new Float64Array(MAXL + 1).fill(1); this.H = new Float64Array(N); this.makeup = 1; this.rms = new Float64Array(MAXL + 1); }
  frame(p, win) { const { in: x, l, out } = this; this.s.split(x, l, p.layers, p.sifts); const G = peelGains(p.peel, p.layers); let all = 1e-9; for (let i = 0; i < N; i++) all += x[i] * x[i]; let kept = 1e-9; const H = this.H.fill(0);
    for (let k = 0; k <= p.layers; k++) { let e = 0; const a = l[k]; for (let i = 0; i < N; i++) e += a[i] * a[i]; this.rms[k] = Math.sqrt(e / N); let g = G[k]; if (p.deharsh > 0 && k < 2 && k < p.layers) { const share = Math.sqrt(e / all), lim = 0.5 * (1 - 0.92 * p.deharsh) * (k ? 1.5 : 1); if (share > lim) g *= 1 + p.deharsh * (lim / share - 1); } for (let i = 0; i < N; i++) H[i] += g * a[i]; }
    for (let i = 0; i < N; i++) kept += H[i] * H[i]; const flat = p.deharsh === 0 && p.peel === 0, want = flat ? 1 : Math.min(2.8, Math.sqrt(all / kept)); this.makeup = flat ? 1 : this.makeup + (want > this.makeup ? 0.12 : 0.8) * (want - this.makeup); const m = p.mix, mk = 1 + 0.8 * (this.makeup - 1); for (let i = 0; i < N; i++) out[i] += win[i] * (x[i] + m * (H[i] * mk - x[i])); } }
export class StereoPeel { constructor(sr = 48000, params = {}) { this.sr = sr; this.p = { ...PEEL_DEFAULTS }; this.setParams(params); this.c = [new Side(), new Side()]; this.win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); this.q = [new Float64Array(HOP), new Float64Array(HOP)]; this.n = 0; this.mono = false; }
  setParams(o = {}) { for (const k of Object.keys(PEEL_RANGE)) if (o[k] != null) this.p[k] = clampTo(o[k], PEEL_RANGE[k], this.p[k]); this.p.layers = Math.round(this.p.layers); this.p.sifts = Math.round(this.p.sifts); }
  process(l, r, a, b, n) { for (let i = 0; i < n; i++) { const [c, d] = this.c, k = this.n; a[i] = safe(this.q[0][k]); b[i] = safe(this.q[1][k]); c.in[HOP + k] = finite(l[i]); d.in[HOP + k] = finite(r[i]);
      if (++this.n === HOP) { this.n = 0; let same = true; for (let j = 0; j < N; j++) if (c.in[j] !== d.in[j]) { same = false; break; } // a mono sound is taken apart once, not twice
        c.frame(this.p, this.win); if (same && this.mono) { d.out.set(c.out); d.makeup = c.makeup; } else d.frame(this.p, this.win); this.mono = same;
        for (const [j, s] of this.c.entries()) { this.q[j].set(s.out.subarray(0, HOP)); s.out.copyWithin(0, HOP); s.out.fill(0, HOP); s.in.copyWithin(0, HOP); } } } }
  meter() { return { rms: Array.from(this.c[0].rms.subarray(0, this.p.layers + 1)) }; } }
export const renderPeel = (x, p = {}, sr = 44100, tail = 0) => renderThrough(new StereoPeel(sr, p), x, tail);
export const peel = busState({ name: 'peel', range: PEEL_RANGE, defaults: PEEL_DEFAULTS, whole: ['layers', 'sifts'], amount: (s) => (s.mix === 0 ? 0 : Math.max(Math.abs(s.peel), s.deharsh)), wake: { peel: 0.35, mix: 1 } });
export const PEEL_PRESETS = [
  { name: 'soft skin', tags: ['gentle'], peel: 0, deharsh: 0.55, layers: 4, sifts: 3, mix: 1 },
  { name: 'one layer off', tags: ['smooth'], peel: 0.25, deharsh: 0, layers: 4, sifts: 4, mix: 1 },
  { name: 'down to the wood', tags: ['dark'], peel: 0.62, deharsh: 0, layers: 4, sifts: 3, mix: 1 },
  { name: 'only the root', tags: ['dark'], peel: 1, deharsh: 0, layers: 3, sifts: 2, mix: 1 },
  { name: 'only the skin', tags: ['thin'], peel: -1, deharsh: 0, layers: 3, sifts: 4, mix: 1 },
  { name: 'no floor', tags: ['thin'], peel: -0.45, deharsh: 0, layers: 5, sifts: 2, mix: 1 },
  { name: 'tamed', tags: ['smooth'], peel: 0.12, deharsh: 1, layers: 3, sifts: 6, mix: 1 },
  { name: 'half peeled', tags: ['blend'], peel: 0.8, deharsh: 0.2, layers: 5, sifts: 3, mix: 0.5 } ];
export const PEEL_HELP = { toggle: 'switch peel. on or off. off means the sound never touches it', draw: 'tap to hear it. drag right to peel the top away, left to peel the bottom, up to soften harsh parts', peel: 'right takes away the fastest, brightest layers first. left takes away the slowest, deepest', deharsh: 'turns the top two layers down only when they take over', layers: 'how many layers the sound is split into', sifts: 'how carefully each layer is separated. more is cleaner and uses more of your device', mix: 'how much of the peeled sound replaces the original. it plays 1024 samples late, about 21 to 23 ms' };
// the layers as hand-ruled lines, fastest at the top, each lifting off the paper as it is peeled. they are real: a small fixed sound taken apart by the same maths.
const demo = Float64Array.from({ length: 256 }, (_, i) => Math.sin(i * 0.05) + 0.6 * Math.sin(i * 0.17 + 1) + 0.4 * Math.sin(i * 0.52 + 2) * (0.6 + 0.4 * Math.sin(i * 0.03)) + 0.28 * Math.sin(i * 1.45)); const shapes = new Map();
export function peelDrawing(p, { rms = [], seed = 3, w: wide = 900 } = {}) { const key = `${p.layers},${p.sifts}`; if (!shapes.has(key)) shapes.set(key, new Sifter(256).split(demo, Array.from({ length: p.layers + 1 }, () => new Float64Array(256)), p.layers, p.sifts)); const s = shapes.get(key), g = peelGains(p.peel, p.layers), r = pen(seed), gap = 150 / (p.layers + 1), top = Math.max(1e-6, ...rms);
  return g.map((v, k) => { const lift = 1 - v, live = rms[k] ? 0.5 * Math.sqrt(rms[k] / top) * Math.min(1, top * 12) : 0, y0 = 26 + gap * k, soft = k < 2 ? 1 - 0.6 * p.deharsh : 1, w = r() * 6; return { kept: v, k, pts: Array.from({ length: 128 }, (_, i) => { const u = i / 127, c = lift * Math.max(0, u - 0.25 + 0.05 * k) ** 2; return [wide * (0.045 + u * 0.91) - c * wide * 0.21, y0 + s[k][i * 2] * gap * (0.34 + live) * soft + Math.sin(u * 9 + w) * 0.8 - c * 120]; }) }; }); }
