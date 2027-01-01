// timber. physical model, no samples. a bank of damped resonators (modal synthesis) excited by a pluck, a bow or a breath.
// original maths, written for inkseam from textbook beam and string theory (see docs/source-use/timber.md):
//  free bar (euler-bernoulli): mode k has frequency ratio ((2k+1)/3)^2, so 1, 2.78, 5.44, 8.99 ...
//  stiff string: f_k = k f0 sqrt(1 + B k^2).  tube closed at one end: odd partials 1, 3, 5 ...
//  decay: each mode is a two-pole resonator, r = exp(-6.9078 / (t60 * sr)), t60 falling as the mode frequency rises.
export const MATERIALS = ['wood', 'glass', 'steel', 'ice', 'gut', 'bamboo', 'bronze', 'stone'];
export const EXCITERS = ['pluck', 'bow', 'breath'];
export const DEFAULTS = { material: 0, exciter: 'pluck', pos: 0.3, bright: 0.6, damp: 1, pressure: 0.6, attack: 0.15 };
export const RANGES = { material: [0, 7], pos: [0.05, 0.5], bright: [0, 1], damp: [0.3, 3], pressure: [0, 1], attack: [0.01, 0.8] };
const N = 12, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, f) => a + (b - a) * f;
// per material: ratio law, stiffness/crack, decay at the fundamental (s), how fast decay shortens with frequency (tilt), spectral slope (bright).
const MAT = [
  { law: 'bar', t60: 0.45, tilt: 2.2, bright: 0.8 },                  // wood. close, uneven, dry
  { law: 'bar', st: 0.012, t60: 3.0, tilt: 0.5, bright: 0.9 },                   // glass. wide, smooth, long
  { law: 'string', B: 0.0004, t60: 4.0, tilt: 0.6, bright: 1.0 },     // steel. fine, regular
  { law: 'bar', crack: 0.025, t60: 1.5, tilt: 1.0, bright: 0.8 },     // ice. bar modes split by cracks
  { law: 'string', B: 0, t60: 0.8, tilt: 1.8, bright: 1.3 },          // gut. soft, few partials ring
  { law: 'tube', t60: 0.7, tilt: 1.2, bright: 1.0 },                  // bamboo. odd partials
  { law: 'plate', t60: 5.0, tilt: 0.4, bright: 0.7 },                 // bronze. dense, slow
  { law: 'stone', t60: 0.25, tilt: 2.5, bright: 0.5 },                // stone. heavy, short, inharmonic
];
const ratioOf = (d, k) => (d.law === 'bar' ? ((2 * k + 1) / 3) ** 2 * (1 + (d.crack || 0) * Math.sin(k * 2.3)) * (1 + (d.st || 0) * (k - 1)) : d.law === 'string' ? k * Math.sqrt(1 + d.B * k * k) : d.law === 'tube' ? 2 * k - 1 : d.law === 'plate' ? k ** 1.25 + 0.2 * (k - 1) : k ** 1.5);
const TABLE = MAT.map((d) => { const ratio = [], t60 = [], amp = []; for (let k = 1; k <= N; k++) { const r = ratioOf(d, k); ratio.push(r); t60.push(d.t60 / (1 + d.tilt * 0.15 * (r - 1))); amp.push(r ** -d.bright); } return { ratio, t60, amp }; });
// fractional material: the morph. per-mode log-ratio, log-decay and linear amplitude are interpolated between neighbours, so there is never a bitmap swap of the sound.
export function modeTable(m) { m = clamp(+m || 0, 0, 7); const i = Math.min(6, Math.floor(m)), f = m - i, a = TABLE[i], b = TABLE[i + 1], ratio = [], t60 = [], amp = [];
  for (let k = 0; k < N; k++) { ratio.push(Math.exp(lerp(Math.log(a.ratio[k]), Math.log(b.ratio[k]), f))); t60.push(Math.exp(lerp(Math.log(a.t60[k]), Math.log(b.t60[k]), f))); amp.push(lerp(a.amp[k], b.amp[k], f)); } return { ratio, t60, amp }; }
export const materialName = (m) => MATERIALS[clamp(Math.round(+m || 0), 0, 7)];
const mtof = (n) => 440 * 2 ** ((n - 69) / 12);
// deterministic noise (no Math.random anywhere in this file)
const lcg = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 * 2 - 1; };

class Voice {
  constructor(sr, seed) { this.sr = sr; this.noise = lcg(seed); this.y1 = new Float64Array(N); this.y2 = new Float64Array(N); this.a1 = new Float64Array(N); this.a2 = new Float64Array(N); this.g = new Float64Array(N); this.active = false; this.age = 0; this.note = -1; this.held = false; this.rel = 1; this.lp = 0; this.phase = 0; this.env = 0; this.t = 0; this.exc = 'pluck'; this.vel = 1; this.f0 = 110; this.sinceOff = 0; }
  start(note, vel, p) { this.note = note; this.vel = vel; this.f0 = mtof(note); this.active = true; this.held = true; this.rel = 1; this.t = 0; this.env = 0; this.phase = 0; this.lp = 0; this.exc = p.exciter; this.y1.fill(0); this.y2.fill(0); this.sinceOff = 0; }
  release() { this.held = false; this.sinceOff = 0; }
  coeffs(tab, p) { const sr = this.sr, pitchT = clamp((220 / this.f0) ** 0.35, 0.3, 2);
    for (let k = 0; k < N; k++) { const f = this.f0 * tab.ratio[k]; if (f > 0.45 * sr) { this.a1[k] = 0; this.a2[k] = 0; this.g[k] = 0; continue; }
      const t60 = Math.max(0.02, tab.t60[k] * pitchT * p.damp), r = Math.exp(-6.9078 / (t60 * sr)), w = 2 * Math.PI * f / sr; this.a1[k] = 2 * r * Math.cos(w); this.a2[k] = -r * r;
      const comb = 0.25 + 0.75 * Math.abs(Math.sin(Math.PI * (k + 1) * p.pos)); this.g[k] = tab.amp[k] * comb * (p.exciter === 'pluck' ? 0.0012 : (1 - r) * 2.2); } } // a struck mode rings at its own amplitude whatever its decay, a driven mode builds up by 1/(1-r), so the driven gain carries (1-r)
  excite(p) { const sr = this.sr, fc = clamp(400 * 2 ** (p.bright * 6), 200, 0.45 * sr), c = Math.exp(-2 * Math.PI * fc / sr), n = this.noise();
    if (p.exciter === 'pluck') { const e = Math.exp(-this.t / (sr * (0.0008 + 0.004 * (1 - p.bright)))); this.lp = c * this.lp + (1 - c) * n; this.t++; return this.lp * e * 9 * this.vel; }
    const att = Math.max(0.005, p.attack), up = 1 / (att * sr), tgt = this.held ? p.pressure * this.vel : 0; this.env += clamp(tgt - this.env, -1 / (0.12 * sr), up); this.t++;
    if (p.exciter === 'bow') { this.phase += this.f0 / sr; if (this.phase >= 1) this.phase -= 1; const saw = 2 * this.phase - 1; this.lp = c * this.lp + (1 - c) * (saw + 0.15 * n); return this.lp * this.env * 0.16; }
    this.lp = c * this.lp + (1 - c) * n; return this.lp * this.env * 1.0; }
  process(out, s, len, tab, p) { if (!this.active) return; const relTime = p.exciter === 'pluck' ? 0.5 : 0.15, relC = Math.exp(-1 / (relTime * this.sr)); let acc = 0;
    for (let i = 0; i < len; i++) { const e = this.excite(p); if (!this.held) { this.sinceOff++; } let sum = 0;
      for (let k = 0; k < N; k++) { const y = this.a1[k] * this.y1[k] + this.a2[k] * this.y2[k] + this.g[k] * e; this.y2[k] = this.y1[k]; this.y1[k] = y; sum += y; }
      if (!this.held) { this.rel *= relC; for (let k = 0; k < N; k++) { this.y1[k] *= relC; this.y2[k] *= relC; } }
      out[s + i] += sum; acc += sum * sum; }
    if (!this.held && (this.rel < 1e-4 || this.sinceOff > this.sr * 12)) this.active = false; this.energy = acc / len; }
}

// polyphonic timber. six voices, oldest stolen. realtime worklet and offline export both use this one class.
export class Timber {
  constructor(sr = 44100, params = {}) { this.sr = sr; this.p = { ...DEFAULTS, ...params }; this.m = this.p.material; this.voices = Array.from({ length: 6 }, (_, i) => new Voice(sr, 1234 + i * 77)); this.level = 0; this.tab = modeTable(this.m); this.tick = 0; this.dirty = true; }
  setParams(p) { this.p = { ...this.p, ...p }; this.dirty = true; }
  noteOn(note, o = {}) { let v = this.voices.find((x) => !x.active) || this.voices.reduce((a, b) => (a.age < b.age ? a : b)); v.age = ++this.tick; v.start(note, clamp((o.velocity ?? 100) / 127, 0.05, 1), this.p); this.dirty = true; }
  noteOff(note) { for (const v of this.voices) if (v.active && v.held && v.note === note) v.release(); }
  allOff() { for (const v of this.voices) if (v.active) v.release(); }
  process(out, start, len) { const B = 32, slew = 1 / (0.08 * this.sr / B), pp = { ...this.p, pressure: clamp(this.p.pressure, 0, 1), damp: clamp(this.p.damp, 0.3, 3), pos: clamp(this.p.pos, 0.05, 0.5), bright: clamp(this.p.bright, 0, 1) }; let acc = 0;
    for (let off = 0; off < len; off += B) { const n = Math.min(B, len - off), target = clamp(this.p.material, 0, 7);
      if (this.m !== target) { const d = target - this.m; this.m = Math.abs(d) < 1e-3 ? target : this.m + clamp(d, -slew * 7, slew * 7); this.tab = modeTable(this.m); this.dirty = true; }
      // coefficients follow the smoothed material every block, so a morph glides instead of stepping
      if (this.dirty) { for (const v of this.voices) if (v.active) { v.coeffs(this.tab, pp); } this.dirty = this.m !== target; }
      for (const v of this.voices) if (v.active) { if (v.exc !== pp.exciter && v.held) v.exc = pp.exciter; v.process(out, start + off, n, this.tab, pp); }
      for (let i = 0; i < n; i++) { const x = out[start + off + i]; out[start + off + i] = Math.tanh(x * 1.1) / 1.1; acc += out[start + off + i] ** 2; } }
    this.level = Math.sqrt(acc / Math.max(1, len)); }
}
// offline: same class, same maths, used by the bar-exact export.
export function renderNotes(notes, params, { bpm = 120, bars = 1, sr = 44100, beatsPerBar = 4, fold = true } = {}) {
  const spb = 60 / bpm * sr, n = Math.round(bars * beatsPerBar * spb), tailN = fold ? Math.round(sr * 2.0) : 0, total = n + tailN, out = new Float32Array(total); const ev = [];
  notes.forEach((x) => { ev.push({ at: Math.round(x.startBeat * spb), on: true, x }); ev.push({ at: Math.round((x.startBeat + x.beats) * spb), on: false, x }); }); ev.sort((a, b) => a.at - b.at || (a.on ? 1 : 0) - (b.on ? 1 : 0));
  const t = new Timber(sr, params); t.m = t.p.material; t.tab = modeTable(t.m); let pos = 0;
  for (const e of ev) { const at = Math.min(total, e.at); if (at > pos) { t.process(out, pos, at - pos); pos = at; } if (e.on) t.noteOn(e.x.note, { velocity: e.x.velocity }); else t.noteOff(e.x.note); }
  if (pos < total) t.process(out, pos, total - pos); if (!fold) return out; const res = out.slice(0, n); for (let i = 0; i < tailN; i++) res[i % n] += out[n + i]; return res;
}
