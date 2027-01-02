// magnet. (utility part 2): preisach hysteresis tape/core saturator in the one shared rack. working name, staging only.
// maths, clean-room from free published sources (no code copied): f. preisach, "uber die magnetische nachwirkung" (1935); i. d. mayergoyz, "mathematical models of hysteresis" (1986, the hysteron picture);
//   the model is a weighted sum of relay hysterons. hysteron i has an "up" threshold a_i and a "down" threshold b_i, b_i < a_i. state s_i = +1 when x >= a_i, -1 when x <= b_i, and it HOLDS in between.
//   output y = sum mu_i s_i with sum mu_i = 1, so |y| <= 1 always. the output depends on the history of the input, not only its level: the same level gives different outputs on the way up and on the way down.
//   hysteron layout: (centre c, width w) from a fixed golden-ratio sequence, so it is deterministic. memory sets how wide the loops are (w), warmth sets the drive into the model and so how far it saturates.
//   weights: a gaussian in c, spread sets how narrow. bias adds a dc offset before the model (even harmonics); a one pole high pass after the model is the dc guard.
//   the model is run 4x oversampled (linear up, 4th order butterworth down), so the staircase edges do not fold back as aliasing. loudness: a static gain, 1/rms of the model's own response to a reference sine, recomputed when the settings change.
// no proprietary schematic, code or panel art. source-use log: docs/source-use/magnet.md.
import { defaultPanelState, setSlot, routeFor } from './panels.mjs';
export const MAGNET_DEFAULTS = { warmth: 0.3, memory: 0.3, bias: 0, count: 64, spread: 0.4, mix: 1 };
export const MAGNET_RANGE = { warmth: [0, 1], memory: [0, 1], bias: [-0.5, 0.5], count: [32, 128], spread: [0, 1], mix: [0, 1] };
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : lo));
const PHI1 = 0.6180339887498949, PHI2 = 0.7548776662466927, REF_AMP = 0.2;
const safe = (y) => { if (!(y === y) || y === Infinity || y === -Infinity) return 0; const a = Math.abs(y); return a < 1e-20 ? 0 : a <= 0.95 ? y : Math.sign(y) * (0.95 + 0.05 * Math.tanh((a - 0.95) / 0.05)); };
// the hysteron set for a setting. pure, so the drawing and the tests see exactly what the audio sees.
export function hysterons({ memory = 0.3, spread = 0.4, count = 64 } = {}) {
  const n = Math.round(clamp(count, MAGNET_RANGE.count)), a = new Float64Array(n), b = new Float64Array(n), mu = new Float64Array(n), sig = 0.25 + 0.65 * (1 - clamp(spread, MAGNET_RANGE.spread)); let tot = 0;
  for (let i = 0; i < n; i++) { const u = ((i + 1) * PHI1) % 1, v = ((i + 1) * PHI2) % 1, w = 0.004 + clamp(memory, MAGNET_RANGE.memory) * 0.9 * v, c = (2 * u - 1) * (1 - w / 2) * 0.95;
    a[i] = Math.min(1, c + w / 2); b[i] = Math.max(-1, c - w / 2); mu[i] = Math.exp(-0.5 * (c / sig) ** 2); tot += mu[i]; }
  for (let i = 0; i < n; i++) mu[i] /= tot; return { n, a, b, mu }; }
const drive = (warmth) => 1 + 6 * clamp(warmth, MAGNET_RANGE.warmth);
class Core { // one channel of relay states against a shared hysteron set
  constructor() { this.s = new Float64Array(128).fill(-1); this.y = 0; }
  step(x, H) { let y = 0; const { n, a, b, mu } = H, s = this.s; for (let i = 0; i < n; i++) { if (x >= a[i]) s[i] = 1; else if (x <= b[i]) s[i] = -1; y += mu[i] * s[i]; } return y; } }
// 4th order butterworth low pass as two biquads (rbj cookbook). cutoff 0.45 of the base rate, run at 4x.
function lowpass(fc, fs) { const w = 2 * Math.PI * fc / fs, cw = Math.cos(w), out = []; for (const q of [0.5412, 1.3066]) { const al = Math.sin(w) / (2 * q), a0 = 1 + al; out.push({ b0: (1 - cw) / 2 / a0, b1: (1 - cw) / a0, b2: (1 - cw) / 2 / a0, a1: -2 * cw / a0, a2: (1 - al) / a0, z1: 0, z2: 0 }); } return out; }
const bq = (f, x) => { const y = f.b0 * x + f.z1; f.z1 = f.b1 * x - f.a1 * y + f.z2; f.z2 = f.b2 * x - f.a2 * y; return y; };
// static loudness match: response of the bare model to a reference sine (two settled cycles, measured), as a gain that returns it to the reference rms.
const cache = new Map();
export function magnetMatch(p) { const key = `${p.warmth}|${p.memory}|${p.bias}|${p.count}|${p.spread}`; if (cache.has(key)) return cache.get(key);
  const H = hysterons(p), c = new Core(), g = drive(p.warmth), N = 1200; let e = 0, m = 0, dc = 0; const ys = new Float64Array(N);
  for (let i = 0; i < N; i++) { ys[i] = c.step(REF_AMP * g * Math.sin(2 * Math.PI * i / 400) + p.bias, H); } for (let i = 400; i < N; i++) dc += ys[i]; dc /= N - 400; for (let i = 400; i < N; i++) { e += (ys[i] - dc) ** 2; m += (REF_AMP * Math.sin(2 * Math.PI * i / 400)) ** 2; }
  const r = Math.min(3, Math.max(0.05, Math.sqrt(m / Math.max(e, 1e-12)))); if (cache.size > 200) cache.clear(); cache.set(key, r); return r; }
export class MagnetStage {
  constructor(sr = 48000, params = {}) { this.sr = sr; this.p = { ...MAGNET_DEFAULTS }; this.t = { ...MAGNET_DEFAULTS }; this.c = [new Core(), new Core()]; this.lp = [lowpass(0.45 * sr, 4 * sr), lowpass(0.45 * sr, 4 * sr)]; this.prev = [0, 0]; this.dcx = [0, 0]; this.dcy = [0, 0]; this.k = 1 - Math.exp(-1 / (0.02 * sr));
    this.mix = null; this.setParams(params); this.p = { ...this.t }; this.mix = this.p.mix; this.H = hysterons(this.p); this.comp = magnetMatch(this.p); this.tick = 0; this.hp = Math.exp(-2 * Math.PI * 10 / sr); }
  setParams(q = {}) { for (const k of Object.keys(MAGNET_RANGE)) if (q[k] != null) this.t[k] = clamp(q[k], MAGNET_RANGE[k]); this.t.count = Math.round(this.t.count); }
  process(inL, inR, outL, outR, n) { const ins = [inL, inR], outs = [outL, outR];
    for (let i = 0; i < n; i++) {
      if ((this.tick++ & 15) === 0) { const p = this.p, t = this.t; let ch = p.count !== t.count; for (const k of ['warmth', 'memory', 'bias', 'spread']) { const d = t[k] - p[k]; if (Math.abs(d) > 1e-5) { p[k] += this.k * 16 * d; ch = true; } else if (d) { p[k] = t[k]; ch = true; } } p.count = t.count; p.mix = t.mix;
        if (ch) { this.H = hysterons(p); this.comp = magnetMatch({ ...p, warmth: Math.round(p.warmth * 100) / 100, memory: Math.round(p.memory * 100) / 100, bias: Math.round(p.bias * 100) / 100, spread: Math.round(p.spread * 100) / 100 }); } }
      this.mix += 0.002 * (this.p.mix - this.mix); const g = drive(this.p.warmth);
      for (let ch = 0; ch < 2; ch++) { const x = ins[ch][i], xs = Number.isFinite(x) ? x : 0, core = this.c[ch], lp = this.lp[ch]; let last = 0;
        for (let j = 1; j <= 4; j++) { const xi = this.prev[ch] + (xs - this.prev[ch]) * j / 4; let y = core.step(xi * g + this.p.bias, this.H); y = bq(lp[1], bq(lp[0], y)); if (j === 4) last = y; } // the filter runs every oversampled sample; every 4th is kept
        this.prev[ch] = xs; const w = last * this.comp, hpOut = w - this.dcx[ch] + this.hp * this.dcy[ch]; this.dcx[ch] = w; this.dcy[ch] = Math.abs(hpOut) < 1e-20 ? 0 : hpOut; // dc guard
        outs[ch][i] = safe(xs + this.mix * (hpOut - xs)); } } }
}
export function renderMagnet(samples, params = {}, sr = 44100, tail = 0) { const m = new MagnetStage(sr, params), n = samples.length + tail, inp = new Float32Array(n), o1 = new Float32Array(n), o2 = new Float32Array(n); inp.set(samples); m.process(inp, inp, o1, o2, n); return o1; }
export class StereoMagnet extends MagnetStage {}
// ---- rack state: one slot in the utility group, same fields and bypass contract as tiles.
const state = defaultPanelState(); const subs = new Set(); const slot = () => state.utility.find((s) => s.name === 'magnet');
const amountOf = (s) => Math.max(s.warmth, s.memory, Math.abs(s.bias) * 2);
Object.assign(slot(), { ...MAGNET_DEFAULTS, amount: 0, bypass: true }); slot().amount = amountOf(slot());
export const magnetSlot = () => ({ ...slot() });
export const magnetRoute = () => (slot().mix === 0 ? 'bypass' : routeFor(slot())); // off, nothing set or mix 0: no node in the path
export function setMagnet(patch) { const n = {}; for (const k of Object.keys(MAGNET_RANGE)) if (patch[k] != null) n[k] = clamp(patch[k], MAGNET_RANGE[k]); if (n.count != null) n.count = Math.round(n.count); if (patch.bypass != null) n.bypass = !!patch.bypass;
  setSlot(state, 'utility', 'magnet', n); slot().amount = amountOf(slot()); subs.forEach((f) => f(magnetSlot())); return magnetSlot(); }
export function toggleMagnet(on = slot().bypass) { if (on && slot().mix === 0) setMagnet({ mix: 1 }); if (on && amountOf(slot()) === 0) setMagnet({ warmth: MAGNET_DEFAULTS.warmth }); return setMagnet({ bypass: !on }); }
export const onMagnetChange = (f) => { subs.add(f); return () => subs.delete(f); };
export const magnetParams = () => { const s = slot(); return { warmth: s.warmth, memory: s.memory, bias: s.bias, count: s.count, spread: s.spread, mix: s.mix }; };
export const magnetSnapshot = () => ({ on: !slot().bypass, ...magnetParams() });
export const applyMagnetSnapshot = (s) => (s ? setMagnet({ warmth: s.warmth, memory: s.memory, bias: s.bias, count: s.count, spread: s.spread, mix: s.mix, bypass: !s.on }) : magnetSlot());
export const MAGNET_HELP = 'a tape or iron core, modelled as a crowd of tiny magnets that each flip at their own level and remember which way they last went. warmth drives it into saturation, memory makes the sound depend on where the signal has just been. off means the sound never touches the effect';
export const MAGNET_PRESETS = [
  { name: 'gentle tape', tags: ['tape'], warmth: 0.25, memory: 0.2, bias: 0, count: 64, spread: 0.4, mix: 1 },
  { name: 'warm glue', tags: ['bus'], warmth: 0.45, memory: 0.35, bias: 0, count: 96, spread: 0.5, mix: 0.7 },
  { name: 'old reel', tags: ['tape'], warmth: 0.6, memory: 0.6, bias: 0.05, count: 64, spread: 0.35, mix: 1 },
  { name: 'iron core', tags: ['transformer'], warmth: 0.5, memory: 0.1, bias: 0, count: 128, spread: 0.6, mix: 1 },
  { name: 'sticky', tags: ['memory'], warmth: 0.35, memory: 0.9, bias: 0, count: 48, spread: 0.3, mix: 1 },
  { name: 'lopsided', tags: ['bias'], warmth: 0.4, memory: 0.3, bias: 0.25, count: 64, spread: 0.4, mix: 1 },
  { name: 'crushed', tags: ['hard'], warmth: 0.95, memory: 0.5, bias: 0, count: 32, spread: 0.2, mix: 0.8 },
  { name: 'just a touch', tags: ['gentle'], warmth: 0.15, memory: 0.15, bias: 0, count: 128, spread: 0.5, mix: 0.5 },
];
export function parseMagnetPreset(text) { const p = JSON.parse(text); if (!p || typeof p !== 'object' || !Number.isFinite(+p.warmth) || !Number.isFinite(+p.memory)) throw new Error('not a magnet. preset');
  return { name: String(p.name || 'untitled'), tags: Array.isArray(p.tags) ? p.tags.map(String) : [], warmth: clamp(p.warmth, MAGNET_RANGE.warmth), memory: clamp(p.memory, MAGNET_RANGE.memory), bias: clamp(p.bias ?? 0, MAGNET_RANGE.bias), count: Math.round(clamp(p.count ?? 64, MAGNET_RANGE.count)), spread: clamp(p.spread ?? 0.4, MAGNET_RANGE.spread), mix: clamp(p.mix ?? 1, MAGNET_RANGE.mix) }; }
// the drawing: the hysteresis loop itself, as one hand-ruled closed curve. a sine of fixed size is run through the same model (settled), and (input, output) is drawn. wider loop with more memory, flatter top with more warmth.
export function magnetDrawing({ warmth = 0.3, memory = 0.3, bias = 0, count = 64, spread = 0.4, on = false } = {}, seed = 5) { let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) - 0.5;
  const H = hysterons({ memory, spread, count }), c = new Core(), g = drive(warmth), N = 96, pts = []; for (let i = 0; i < 2 * N; i++) c.step(0.5 * Math.sin(2 * Math.PI * i / N) * g + bias, H);
  for (let i = 0; i <= N; i++) { const x = 0.5 * Math.sin(2 * Math.PI * i / N); pts.push([x * 2, c.step(x * g + bias, H), rnd() * 0.012, rnd() * 0.012]); }
  return { on, pts, weight: Math.min(1, 0.3 + 0.5 * warmth + 0.3 * memory), count: H.n }; }
