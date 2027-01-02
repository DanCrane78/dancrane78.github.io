// shared effects (panel-slots PAR-11, effects.json). one implementation for every instrument; the rack panel is mounted by shell.mjs, routing is rack.mjs.
// this file is pure (no dom, no web audio) so the worklet, the offline renderer and the unit tests run the very same maths.
//
// shift. = single-sideband frequency shifter: a fixed offset in hz (not a musical ratio), -400..+400.
// maths, clean-room from free textbook sources (h. bode's 1950s ring-shifter idea; r. hartley's 1928 single-sideband phasing method; the windowed-sinc fir design is standard dsp):
//   analytic signal z = x + j*H{x}, shifted z*e^(j*theta), output = Re = x*cos(theta) - H{x}*sin(theta), theta advancing at 2*pi*hz/sr.
//   H is a blackman-windowed fir hilbert kernel: h[n] = 2/(pi n) for odd n.
//   low-end guard: a linkwitz-riley 4th-order split at the guard hz. only the band above it goes through the shifter; the band below is delayed by the same latency and
//   passes unshifted, so kick and sub do not smear. the split is 24 db per octave, so a 60 hz sub leaves a shifted ghost well under -25 db at the default 150 hz guard.
// no proprietary schematic, code or panel art is used. source-use log: docs/source-use/shift.md.
import { defaultPanelState, setSlot, routeFor } from './panels.mjs'; import { sessionExtras } from './session.mjs'; import { lossHooks } from './export.mjs';

export const SHIFT_RANGE = { hz: [-400, 400], mix: [0, 1], guard: [40, 400] };
export const SHIFT_DEFAULTS = { hz: 50, mix: 1, guard: 150 };
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : lo));
const TAU = Math.PI * 2;

// kernel half-length scales with the sample rate so the band edge sits at the same hz at 44.1k, 48k and 96k (capped so 96k stays cheap).
export const halfLength = (sr) => Math.min(256, Math.max(32, Math.round(sr * 0.0027)));
export const latencySamples = (sr) => halfLength(sr);
const blackman = (j, n) => 0.42 - 0.5 * Math.cos(TAU * j / (n - 1)) + 0.08 * Math.cos(2 * TAU * j / (n - 1));

// hilbert kernel: blackman-windowed h[n] = 2/(pi n) for odd n, zero elsewhere, stored reversed so the inner loop walks the history forwards.
export function buildKernels(sr) { const M = halfLength(sr), N = 2 * M + 1, q = new Float32Array(N);
  for (let j = 0; j < N; j++) { const n = j - M; q[j] = n & 1 ? (2 / (Math.PI * n)) * blackman(j, N) : 0; } return { M, N, q: Float32Array.from(q).reverse() }; }
// linkwitz-riley 4th order split (two cascaded 2nd-order butterworth sections, rbj cookbook coefficients). low + high sum to an allpass, so no level bump at the guard.
function biquad(type, fc, sr, Q = Math.SQRT1_2) { const w = TAU * Math.min(fc, sr * 0.45) / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * Q), a0 = 1 + al; const lp = type === 'lp';
  const b0 = (lp ? (1 - cs) / 2 : (1 + cs) / 2) / a0, b1 = (lp ? 1 - cs : -(1 + cs)) / a0; return { b0, b1, b2: b0, a1: -2 * cs / a0, a2: (1 - al) / a0, z1: 0, z2: 0 }; }
const run = (f, x) => { const y = f.b0 * x + f.z1; f.z1 = f.b1 * x - f.a1 * y + f.z2; f.z2 = f.b2 * x - f.a2 * y; return y; };
const split = (sr, fc) => ({ lp: [biquad('lp', fc, sr), biquad('lp', fc, sr)], hp: [biquad('hp', fc, sr), biquad('hp', fc, sr)] });

// soft ceiling, not a hard clamp: linear up to 0.9 then tanh toward 1. non-finite becomes 0. tiny values flush to 0 (denormal safety).
export function safe(y) { if (!(y === y) || y === Infinity || y === -Infinity) return 0; const a = Math.abs(y); if (a < 1e-20) return 0; if (a <= 0.9) return y; return Math.sign(y) * (0.9 + 0.1 * Math.tanh((a - 0.9) / 0.1)); }

export class FreqShifter {
  constructor(sr, params = {}) { this.sr = sr; this.p = { ...SHIFT_DEFAULTS, ...params }; this.hz = this.p.hz; this.mix = this.p.mix; this.theta = 0; this.k = buildKernels(sr); this.sp = split(sr, this.p.guard);
    const N = this.k.N; this.bh = new Float32Array(2 * N); this.bl = new Float32Array(2 * N); this.bx = new Float32Array(2 * N); this.w = 0;
    this.cHz = 1 - Math.exp(-1 / (0.025 * sr)); this.cMix = 1 - Math.exp(-1 / (0.015 * sr)); }
  setParams(p = {}) { const n = { ...this.p };
    if (p.hz != null) n.hz = clamp(p.hz, SHIFT_RANGE.hz); if (p.mix != null) n.mix = clamp(p.mix, SHIFT_RANGE.mix); if (p.guard != null) n.guard = clamp(p.guard, SHIFT_RANGE.guard);
    if (Math.abs(n.guard - this.p.guard) > 0.5) { const z = split(this.sr, n.guard); for (const t of ['lp', 'hp']) z[t].forEach((f, i) => { f.z1 = this.sp[t][i].z1; f.z2 = this.sp[t][i].z2; }); this.sp = z; } this.p = n; }
  reset() { this.bh.fill(0); this.bl.fill(0); this.bx.fill(0); this.w = 0; this.theta = 0; this.hz = this.p.hz; this.mix = this.p.mix; this.sp = split(this.sr, this.p.guard); }
  // mono block. pass ph (a phase track) when two channels must share one phase.
  process(inp, out, n = inp.length, ph = null) { const { N, M, q } = this.k, bh = this.bh, bl = this.bl, bx = this.bx, s = this.sp, par = (M + 1) & 1; // first index whose tap offset is odd
    for (let i = 0; i < n; i++) {
      if (!ph) { this.hz += (this.p.hz - this.hz) * this.cHz; this.theta += TAU * this.hz / this.sr; if (this.theta > TAU) this.theta -= TAU; else if (this.theta < 0) this.theta += TAU; } this.mix += (this.p.mix - this.mix) * this.cMix;
      const th = ph ? ph[i] : this.theta; let x = inp[i]; if (!(x === x) || x === Infinity || x === -Infinity) x = 0;
      const lo = run(s.lp[1], run(s.lp[0], x)), hi = run(s.hp[1], run(s.hp[0], x)); const w = this.w; bh[w] = bh[w + N] = hi; bl[w] = bl[w + N] = lo; bx[w] = bx[w + N] = x; const o = w + 1; this.w = (w + 1) % N;
      let qq = 0; for (let k = par; k < N; k += 2) qq += q[k] * bh[o + k];
      const wet = bl[o + M] + bh[o + M] * Math.cos(th) - qq * Math.sin(th); out[i] = safe((1 - this.mix) * bx[o + M] + this.mix * wet); }
    return out; }
}

// stereo: both channels share one phase track so the image does not wander.
export class StereoShifter {
  constructor(sr, params) { this.l = new FreqShifter(sr, params); this.r = new FreqShifter(sr, params); this.ph = new Float32Array(128); }
  setParams(p) { this.l.setParams(p); this.r.setParams(p); }
  process(inL, inR, outL, outR, n) { if (this.ph.length < n) this.ph = new Float32Array(n); const L = this.l, ph = this.ph;
    for (let i = 0; i < n; i++) { L.hz += (L.p.hz - L.hz) * L.cHz; L.theta += TAU * L.hz / L.sr; if (L.theta > TAU) L.theta -= TAU; else if (L.theta < 0) L.theta += TAU; ph[i] = L.theta; }
    this.r.hz = L.hz; this.l.process(inL, outL, n, ph); this.r.process(inR || inL, outR, n, ph); }
}

// offline: same maths, latency removed so a rendered take lines up with its dry version sample for sample.
export function renderShift(samples, params = {}, sr = 44100) { const d = latencySamples(sr), f = new FreqShifter(sr, params); f.hz = f.p.hz; f.mix = f.p.mix; const n = samples.length; const inp = new Float32Array(n + d); inp.set(samples); const out = new Float32Array(n + d); f.process(inp, out, n + d); return out.subarray(d); }

// ---- diffuse. four modulated allpass filters in series with a damped feedback chain: glassy, slowly pitch-drifting tails.
// maths, clean-room from free published sources: m. schroeder's allpass section (1962), w. g. gardner's nested/feedback allpass diffusers (1992), j. dattorro's modulated-allpass "plate" tank (aes 1997).
//   one section: v[n] = x[n] + g*v[n-D], y[n] = -g*v[n] + v[n-D], unit magnitude at every frequency, so the chain colours phase, not level.
//   D is modulated by a sine lfo and read with linear interpolation; that moving delay is what drifts the pitch (ratio ~ 1 + 2*pi*rate*depth).
//   chain: x + fb * damp(tanh(y4)) goes into section 1. tanh keeps the loop gain at or below fb, the one-pole damper makes the tail darken as it dies, so it cannot run away.
//   loudness: the loop boosts power by 1/(1-fb^2) for broadband material, the wet path is scaled by sqrt(1-fb^2) to cancel it.
// one macro (0..1) sets rate and depth. 0..0.8 is the musical range (up to about 1 hz and about 20 cents of drift); the last fifth is the extreme end (to 6 hz, about 250 cents: out of tune on purpose).
// no proprietary schematic, code or panel art is used. source-use log: docs/source-use/diffuse.md.
export const DIFFUSE_RANGE = { macro: [0, 1], mix: [0, 1], feedback: [0, 0.85] };
export const DIFFUSE_DEFAULTS = { macro: 0.35, mix: 0.5, feedback: 0.45 };
const DIFFUSE_MS = [6.1, 8.9, 13.1, 19.7], DIFFUSE_G = 0.6, MUSICAL = 0.8;
export const diffuseRate = (m) => (m <= MUSICAL ? 0.05 + (m / MUSICAL) ** 2 * 1.0 : 1.05 + ((m - MUSICAL) / (1 - MUSICAL)) ** 2 * 5); // hz
export const diffuseDepth = (m) => (m <= MUSICAL ? 0.2 + (m / MUSICAL) * 1.6 : 1.8 + ((m - MUSICAL) / (1 - MUSICAL)) * 2.2); // ms, peak
export const driftCents = (m) => 1200 * Math.log2(1 + TAU * diffuseRate(m) * diffuseDepth(m) / 1000);
export class Diffuser {
  constructor(sr, params = {}, phase = 0) { this.sr = sr; this.p = { ...DIFFUSE_DEFAULTS, ...params }; this.macro = this.p.macro; this.mix = this.p.mix; this.fb = this.p.feedback; this.ph0 = phase; this.lfo = phase; this.damp = 0; this.fbS = 0; this.w = 0;
    this.len = Math.ceil(sr * 0.03) + 4; this.buf = DIFFUSE_MS.map(() => new Float32Array(this.len)); this.base = DIFFUSE_MS.map((ms) => ms * sr / 1000);
    this.c = 1 - Math.exp(-1 / (0.04 * sr)); this.cMix = 1 - Math.exp(-1 / (0.015 * sr)); this.cDamp = 1 - Math.exp(-TAU * 5500 / sr); }
  setParams(p = {}) { const n = { ...this.p }; for (const k of ['macro', 'mix', 'feedback']) if (p[k] != null) n[k] = clamp(p[k], DIFFUSE_RANGE[k]); this.p = n; }
  reset() { for (const b of this.buf) b.fill(0); this.w = 0; this.damp = 0; this.fbS = 0; this.lfo = this.ph0; this.macro = this.p.macro; this.mix = this.p.mix; this.fb = this.p.feedback; }
  process(inp, out, n = inp.length) { const L = this.len, g = DIFFUSE_G, buf = this.buf;
    for (let i = 0; i < n; i++) {
      this.macro += (this.p.macro - this.macro) * this.c; this.mix += (this.p.mix - this.mix) * this.cMix; this.fb += (this.p.feedback - this.fb) * this.c;
      const rate = diffuseRate(this.macro), depth = diffuseDepth(this.macro) * this.sr / 1000; this.lfo += rate / this.sr; if (this.lfo >= 1) this.lfo -= 1;
      let x = inp[i]; if (!(x === x) || x === Infinity || x === -Infinity) x = 0; const w = this.w; let s = x + this.fb * this.fbS; const dry = x;
      for (let k = 0; k < 4; k++) { const d = Math.max(1, this.base[k] + depth * Math.sin(TAU * (this.lfo + k * 0.25))); let r = w - d; if (r < 0) r += L; const i0 = Math.floor(r), f = r - i0, i1 = i0 + 1 >= L ? 0 : i0 + 1, b = buf[k];
        const del = b[i0] * (1 - f) + b[i1] * f; const v = s + g * del; b[w] = Math.abs(v) < 1e-20 ? 0 : v; s = -g * v + del; if (Math.abs(s) < 1e-20) s = 0; }
      this.w = (w + 1) % L; this.damp += (Math.tanh(s) - this.damp) * this.cDamp; this.fbS = this.damp;
      const wet = s * Math.sqrt(1 - this.fb * this.fb); out[i] = safe((1 - this.mix) * dry + this.mix * wet); }
    return out; }
}
// stereo: the right channel runs the same lfos half a cycle on, so the tail opens into a wide image without decorrelating the dry.
export class StereoDiffuser {
  constructor(sr, params) { this.l = new Diffuser(sr, params, 0); this.r = new Diffuser(sr, params, 0.5); }
  setParams(p) { this.l.setParams(p); this.r.setParams(p); }
  process(inL, inR, outL, outR, n) { this.l.process(inL, outL, n); this.r.process(inR || inL, outR, n); }
}
export function renderDiffuse(samples, params = {}, sr = 44100, tail = 0) { const f = new Diffuser(sr, params); f.macro = f.p.macro; f.mix = f.p.mix; f.fb = f.p.feedback; const n = samples.length + Math.round(tail * sr); const inp = new Float32Array(n); inp.set(samples); return f.process(inp, new Float32Array(n), n); }

// ---- rack state. one module-level state, shared by the panel, every routing context, the session and the tests.
// slots come from panels.mjs so diffuse, space and chaos plug in later with the same fields. only shift. has dsp in this slice.
export const EFFECT_SLOTS = { shift: { label: 'shift.', built: true, help: 'moves every frequency up or down by the same number of hz, so harmonics stop lining up. below the guard nothing moves', ranges: SHIFT_RANGE, defaults: SHIFT_DEFAULTS } };
const state = defaultPanelState(); const subs = new Set();
const slot = () => state.effects.find((s) => s.name === 'shift');
Object.assign(slot(), { ...SHIFT_DEFAULTS, amount: 0, mix: SHIFT_DEFAULTS.mix, bypass: true });
export const shiftSlot = () => ({ ...slot() });
export const shiftRoute = () => (slot().mix === 0 ? 'bypass' : routeFor(slot())); // true bypass: off, amount 0 or mix 0 all leave no node in the path
export function setShift(patch) { const n = {}; for (const k of ['hz', 'mix', 'guard']) if (patch[k] != null) n[k] = clamp(patch[k], SHIFT_RANGE[k]);
  if (patch.bypass != null) n.bypass = !!patch.bypass; if (n.hz != null) n.amount = Math.abs(n.hz) / 400; setSlot(state, 'effects', 'shift', n); subs.forEach((f) => f(shiftSlot())); return shiftSlot(); }
export function toggleShift(on = slot().bypass) { if (on && slot().amount === 0) setShift({ hz: slot().hz || SHIFT_DEFAULTS.hz }); return setShift({ bypass: !on }); }
export const onRackChange = (f) => { subs.add(f); return () => subs.delete(f); };
export const shiftParams = () => { const s = slot(); return { hz: s.hz, mix: s.mix, guard: s.guard }; };
// what goes into the session and the preset file.
export const rackSnapshot = () => ({ shift: { on: !slot().bypass, hz: slot().hz, mix: slot().mix, guard: slot().guard }, diffuse: { on: !dslot().bypass, macro: dslot().macro, mix: dslot().mix, feedback: dslot().feedback } });
export function applySnapshot(s) { const d = s?.diffuse; if (d) setDiffuse({ macro: d.macro, mix: d.mix, feedback: d.feedback, bypass: !d.on }); const x = s?.shift; if (!x) return shiftSlot(); return setShift({ hz: x.hz, mix: x.mix, guard: x.guard, bypass: !x.on }); }

// open presets, none locked: tweak, save, open. 8 factory starting points.
export const SHIFT_PRESETS = [
  { name: 'drift', tags: ['slow', 'detune'], hz: 3, mix: 0.5, guard: 120 }, { name: 'detune', tags: ['thick'], hz: 7, mix: 0.5, guard: 120 },
  { name: 'bell', tags: ['metal'], hz: 120, mix: 0.6, guard: 150 }, { name: 'shade', tags: ['dark'], hz: -60, mix: 0.5, guard: 120 },
  { name: 'inharmonic', tags: ['strange'], hz: 210, mix: 1, guard: 160 }, { name: 'sway', tags: ['wide'], hz: -180, mix: 0.7, guard: 160 },
  { name: 'glass', tags: ['bright'], hz: 400, mix: 0.35, guard: 200 }, { name: 'undertow', tags: ['dark'], hz: -400, mix: 0.35, guard: 200 },
];
export function parseShiftPreset(text) { const p = JSON.parse(text); if (!p || typeof p !== 'object' || !Number.isFinite(+p.hz)) throw new Error('not a shift. preset'); return { name: String(p.name || 'opened'), tags: p.tags || [], hz: clamp(p.hz, SHIFT_RANGE.hz), mix: clamp(p.mix ?? 1, SHIFT_RANGE.mix), guard: clamp(p.guard ?? 120, SHIFT_RANGE.guard) }; }

// generative drawing data: a deterministic comb of partials (dry, ink) and the same comb moved by hz (shifted, brick only while on). pure, so it is testable.
export function shiftDrawing({ hz, mix, guard, on }, seed = 3) { let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const f0 = 110, lines = []; for (let k = 1; k <= 24; k++) { const f = f0 * k * (1 + (rnd() - 0.5) * 0.004); lines.push({ f, shifted: f > guard ? f + hz : f, weight: 1 / Math.sqrt(k), moved: f > guard }); }
  return { lines, guard, mix, on, span: 3200 }; }

// ---- diffuse state, same shape and behaviour as shift: off by default, true bypass, open presets.
export const DIFFUSE_HELP = 'four slowly moving allpass filters in a feedback loop. the tail goes glassy and drifts in pitch. slow is lush, the far end pulls out of tune';
EFFECT_SLOTS.diffuse = { label: 'diffuse.', built: true, help: DIFFUSE_HELP, ranges: DIFFUSE_RANGE, defaults: DIFFUSE_DEFAULTS };
const dslot = () => state.effects.find((x) => x.name === 'diffuse');
Object.assign(dslot(), { ...DIFFUSE_DEFAULTS, amount: 0, bypass: true });
export const diffuseSlot = () => ({ ...dslot() });
export const diffuseRoute = () => (dslot().mix === 0 ? 'bypass' : routeFor(dslot())); // off, amount 0 or mix 0 leave no node in the path
export function setDiffuse(patch) { const n = {}; for (const k of ['macro', 'mix', 'feedback']) if (patch[k] != null) n[k] = clamp(patch[k], DIFFUSE_RANGE[k]);
  if (patch.bypass != null) n.bypass = !!patch.bypass; if (n.mix != null) n.amount = n.mix; setSlot(state, 'effects', 'diffuse', n); subs.forEach((f) => f(diffuseSlot())); return diffuseSlot(); }
export function toggleDiffuse(on = dslot().bypass) { if (on && dslot().mix === 0) setDiffuse({ mix: DIFFUSE_DEFAULTS.mix }); else if (on && dslot().amount === 0) setDiffuse({ mix: dslot().mix }); return setDiffuse({ bypass: !on }); }
export const diffuseParams = () => { const s = dslot(); return { macro: s.macro, mix: s.mix, feedback: s.feedback }; };
export const DIFFUSE_PRESETS = [
  { name: 'haze', tags: ['slow', 'lush'], macro: 0.15, mix: 0.4, feedback: 0.35 }, { name: 'glass', tags: ['clear'], macro: 0.3, mix: 0.5, feedback: 0.55 },
  { name: 'bloom', tags: ['wide'], macro: 0.45, mix: 0.6, feedback: 0.65 }, { name: 'breath', tags: ['slow'], macro: 0.08, mix: 0.5, feedback: 0.5 },
  { name: 'shimmer', tags: ['drift'], macro: 0.7, mix: 0.45, feedback: 0.5 }, { name: 'wander', tags: ['drift'], macro: 0.8, mix: 0.5, feedback: 0.7 },
  { name: 'warp', tags: ['extreme'], macro: 0.95, mix: 0.5, feedback: 0.6 }, { name: 'seasick', tags: ['extreme'], macro: 1, mix: 0.7, feedback: 0.8 },
];
export function parseDiffusePreset(text) { const p = JSON.parse(text); if (!p || typeof p !== 'object' || !Number.isFinite(+p.macro)) throw new Error('not a diffuse. preset'); return { name: String(p.name || 'opened'), tags: p.tags || [], macro: clamp(p.macro, DIFFUSE_RANGE.macro), mix: clamp(p.mix ?? 0.5, DIFFUSE_RANGE.mix), feedback: clamp(p.feedback ?? 0.45, DIFFUSE_RANGE.feedback) }; }
// generative drawing data: four hand lines (one per allpass), each wobbling at the lfo's rate and depth; fainter echoes follow as feedback grows. the last line is brick only while on. deterministic and pure.
export function diffuseDrawing({ macro, mix, feedback, on }, seed = 5) { let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const rate = diffuseRate(macro), depth = diffuseDepth(macro); const rows = DIFFUSE_MS.map((ms, k) => ({ k, amp: 4 + 14 * (depth / 4), cycles: 0.6 + 7 * Math.sqrt(rate / 6.05) * (1 + (rnd() - 0.5) * 0.08), phase: k * 0.25 * TAU + rnd() * 0.2, echoes: Math.round(feedback * 5) }));
  return { rows, rate, depth, cents: driftCents(macro), mix, feedback, on, extreme: macro > MUSICAL }; }

// session + export: the effects state travels with every saved session. stem export (wet + dry) is not in the shared export layer yet, so the wav stays the dry render and the manifest says so.
sessionExtras.effects = rackSnapshot;
lossHooks.push(() => (slot().bypass ? [] : ['shift. is on: the exported wav is the dry render. the effect settings are saved in the session so the take can be re-shifted']));

lossHooks.push(() => (dslot().bypass ? [] : ['diffuse. is on: the exported wav is the dry render. the effect settings are saved in the session so the take can be re-diffused']));
