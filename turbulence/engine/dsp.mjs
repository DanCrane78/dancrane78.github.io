// turbulence. functional iteration synthesis, clean-room from the textbook sine map. no code, patch data or samples from anyone. see docs/source-use/turbulence.md.
//  the sine map is f(x) = sin(r x). iterate it: f^n(x) = f(f(...f(x))). the oscillator phase gives x0 = sin(2 pi ph) + bias/2, and the voice plays f^n(x0) for the same phase,
//  so the wave is always exactly periodic at the note's pitch, however wild the map is. a small r (under 1) collapses to a flat line, r near 1.6 is a soft sine, and larger r folds the wave
//  over and over: the route into turbulence. n need not be whole: the table is crossfaded between the floor(n) and ceil(n) iterates, so the iterate control never jumps.
//  the wave is built as a 1024 point table, rebuilt once a block from smoothed r, n, bias (no per-sample sin chains). reads are linear, at 4x oversample, through a 4th order butterworth.
//  dc: sin is odd, so a zero bias gives no dc, but bias moves x0 off centre and dc appears. a one pole dc blocker (about 9 hz) sits on every voice, and the table mean is taken out before the level is measured.
//  loudness: the table energy in its first 12 harmonics is measured each block and the gain set from it, so every setting lands at the same level. finite/denormal safe; rates are in hz/seconds so 44.1k, 48k, 96k agree.
export const TAB = 1024, NMAX = 8;
export const DEFAULTS = { drive: 0.4, iter: 0.3, bias: 0.0, fold: 0.5, tone: 0.8, spread: 0.4, atk: 0.1, rel: 0.4 };
export const RANGES = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, [0, 1]]));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = 2 * Math.PI, mtof = (n) => 440 * 2 ** ((n - 69) / 12);
const safe = (x) => (x !== x || x === Infinity || x === -Infinity ? 0 : Math.abs(x) < 1e-20 ? 0 : x);
// drive 0..1 -> r 0.6..7 (log). iter 0..1 -> n 1..8. fold is how far the second channel's r differs from the first (stereo pickups at two maps), tone is the filter opening.
export const mapParams = (p) => { const q = { ...DEFAULTS, ...p }; for (const k in DEFAULTS) q[k] = Number.isFinite(+q[k]) ? clamp(+q[k], 0, 1) : DEFAULTS[k];
  return { r: 0.6 * (7 / 0.6) ** q.drive, n: 1 + (NMAX - 1) * q.iter, bias: q.bias, fold: q.fold, tone: q.tone, spread: q.spread, atkS: 0.003 + 0.3 * q.atk ** 2, relS: 0.05 + 1.6 * q.rel ** 2 }; };
// the iterate of the sine map, n iterations (n may be fractional: crossfade floor/ceil).
export function iterate(x, r, n) { const lo = Math.floor(n), fr = n - lo; let y = x, a = x; for (let k = 1; k <= lo; k++) y = Math.sin(r * y); a = y; if (fr > 1e-9) { const b = Math.sin(r * y); return a + (b - a) * fr; } return a; }
// one cycle of the wave. dc is removed and the rms returned, so the caller can level-match.
const HL = 12, CS = Float64Array.from({ length: TAB }, (_, i) => Math.cos(TAU * i / TAB)), SN = Float64Array.from({ length: TAB }, (_, i) => Math.sin(TAU * i / TAB));
// rmsLow is the energy in harmonics 1..12 only: that is what survives the tone filter at a middle pitch, so it is what the level is matched on (matching total rms made wild, bright settings quiet).
export function table(r, n, bias, out = new Float64Array(TAB)) { let mean = 0; for (let i = 0; i < TAB; i++) { const x0 = Math.sin(TAU * i / TAB) + bias * 0.5; out[i] = iterate(x0, r, n); mean += out[i]; } mean /= TAB; let e = 0; for (let i = 0; i < TAB; i++) { out[i] -= mean; e += out[i] * out[i]; } let lowE = 0; for (let h = 1; h <= HL; h++) { let a = 0, b = 0; for (let i = 0; i < TAB; i++) { const j = (h * i) % TAB; a += out[i] * CS[j]; b += out[i] * SN[j]; } lowE += (a * a + b * b) * 2 / (TAB * TAB); } return { tab: out, mean, rms: Math.sqrt(e / TAB), rmsLow: Math.sqrt(lowE / 2) }; }
const lowpass = (fc, fs, Q) => { const w = TAU * fc / fs, c = Math.cos(w), al = Math.sin(w) / (2 * Q), a0 = 1 + al; return [(1 - c) / 2 / a0, (1 - c) / a0, (1 - c) / 2 / a0, -2 * c / a0, (1 - al) / a0]; };
const bq = (c, s, o, x) => { const y = c[0] * x + c[1] * s[o] + c[2] * s[o + 1] - c[3] * s[o + 2] - c[4] * s[o + 3]; s[o + 1] = s[o]; s[o] = x; s[o + 3] = s[o + 2]; s[o + 2] = safe(y); return s[o + 2]; };
class Voice { constructor() { this.active = false; this.age = 0; this.s = new Float64Array(16); this.lp = [0, 0]; this.dcx = [0, 0]; this.dcy = [0, 0]; }
  start(note, vel) { this.note = note; this.f0 = mtof(note); this.vel = vel; this.active = true; this.held = true; this.env = 0; this.ph = 0; this.s.fill(0); this.lp = [0, 0]; this.dcx = [0, 0]; this.dcy = [0, 0]; } }
export class Turbulence {
  constructor(sr = 44100, params = {}, { os = 4 } = {}) { this.sr = sr; this.os = os === 1 ? 1 : 4; this.p = { ...DEFAULTS, ...params }; this.m = mapParams(this.p); this.voices = Array.from({ length: 6 }, () => new Voice()); this.tick = 0; this.level = 0;
    this.sm = { r: this.m.r, n: this.m.n, bias: this.m.bias, tone: this.m.tone, spread: this.m.spread }; this.tabL = new Float64Array(TAB); this.tabR = new Float64Array(TAB); this.rmsL = 1; this.rmsR = 1; this.meanL = 0; this.meanR = 0; this.rebuild(true);
    const fs = sr * this.os, fc = 0.42 * sr; this.bq = [lowpass(fc, fs, 0.5412), lowpass(fc, fs, 1.3066)]; this.dcR = 1 - TAU * 9 / sr; }
  setParams(p) { this.p = { ...this.p, ...p }; this.m = mapParams(this.p); }
  // the right pickup reads a second map, r moved by fold. fold 0 is the same map on both sides.
  rebuild(force = false) { const s = this.sm, L = this.last, cur = [s.r, s.n, s.bias, s.spread, this.m.fold]; if (!force && L && cur.every((v, i) => Math.abs(v - L[i]) < 2e-4)) return; this.last = cur; const rr = s.r * (1 + 0.35 * this.m.fold * s.spread); const a = table(s.r, s.n, s.bias, this.tabL), b = table(rr, s.n, s.bias, this.tabR); this.rmsL = a.rmsLow; this.rmsR = b.rmsLow; this.meanL = a.mean; this.meanR = b.mean; }
  noteOn(note, o = {}) { const v = this.voices.find((x) => !x.active) || this.voices.reduce((a, b) => (a.age < b.age ? a : b)); v.age = ++this.tick; v.start(note, clamp((o.velocity ?? 100) / 127, 0.05, 1)); }
  noteOff(note) { for (const v of this.voices) if (v.active && v.held && v.note === note) v.held = false; }
  allOff() { for (const v of this.voices) if (v.active) v.held = false; }
  read(t, p) { const y = p * TAB, n0 = Math.floor(y) % TAB, f = y - Math.floor(y); return t[n0] + (t[(n0 + 1) % TAB] - t[n0]) * f; }
  process(out, start, len, outR = null) { const sr = this.sr, m = this.m, ov = this.os, k = 1 - Math.exp(-len / (0.04 * sr)), s = this.sm; // 40 ms smoothing, so no zipper
    for (const key of ['r', 'n', 'bias', 'tone', 'spread']) s[key] += (m[key] - s[key]) * k; this.rebuild(); const nL = 0.22 / Math.max(this.rmsL, 1e-3), nR = 0.22 / Math.max(this.rmsR, 1e-3); const [b1, b2] = this.bq; let acc = 0;
    for (const v of this.voices) { if (!v.active) continue; const inc = v.f0 / sr, relDn = Math.exp(-1 / (m.relS * sr)), atkInc = 1 / (m.atkS * sr), fc = clamp(v.f0 * (3 + 30 * s.tone), 80, 0.45 * sr), lc = Math.exp(-TAU * fc / sr), off = 0.25 * s.spread, sv = v.s;
      for (let i = 0; i < len; i++) { v.env = v.held ? Math.min(1, v.env + atkInc) : v.env * relDn; v.ph += inc; if (v.ph >= 1) v.ph -= 1; const g = v.env * (0.3 + 0.7 * v.vel);
        for (let ch = 0; ch < 2; ch++) { const t = ch ? this.tabR : this.tabL, nm = ch ? nR : nL, ph0 = ch ? (v.ph + off) % 1 : v.ph; let y = 0, o = ch * 8;
          if (ov === 1) y = this.read(t, ph0); else for (let j = 0; j < ov; j++) y = bq(b2, sv, o + 4, bq(b1, sv, o, this.read(t, (ph0 + j / ov * inc) % 1)));
          const d = y - v.dcx[ch] + this.dcR * v.dcy[ch]; v.dcx[ch] = y; v.dcy[ch] = safe(d); v.lp[ch] = lc * v.lp[ch] + (1 - lc) * v.dcy[ch]; const z = safe(v.lp[ch]) * nm * g; if (ch === 0) out[start + i] += z; else if (outR) outR[start + i] += z; } }
      if (!v.held && v.env < 1e-4) v.active = false; }
    for (let i = 0; i < len; i++) { out[start + i] = Math.tanh(out[start + i]); acc += out[start + i] ** 2; if (outR) outR[start + i] = Math.tanh(outR[start + i]); } this.level = Math.sqrt(acc / Math.max(1, len)); }
}
// offline: same class, same maths. mono = mean of the two channels. bar-exact, the tail folds onto the bar line.
export function renderNotes(notes, params, { bpm = 120, bars = 1, sr = 44100, beatsPerBar = 4, fold = true, stereo = false, os = 4 } = {}) {
  const spb = 60 / bpm * sr, n = Math.round(bars * beatsPerBar * spb), tailN = fold ? Math.round(sr * 3.0) : 0, total = n + tailN, L = new Float32Array(total), R = new Float32Array(total); const ev = [];
  notes.forEach((x) => { ev.push({ at: Math.round(x.startBeat * spb), on: true, x }); ev.push({ at: Math.round((x.startBeat + x.beats) * spb), on: false, x }); }); ev.sort((a, b) => a.at - b.at || (a.on ? 1 : 0) - (b.on ? 1 : 0));
  const t = new Turbulence(sr, params, { os }); let pos = 0; const run = (a, b) => { for (let s = a; s < b; s += 128) { const l = Math.min(128, b - s); t.process(L, s, l, R); } };
  for (const e of ev) { const at = Math.min(total, e.at); if (at > pos) { run(pos, at); pos = at; } if (e.on) t.noteOn(e.x.note, { velocity: e.x.velocity }); else t.noteOff(e.x.note); } if (pos < total) run(pos, total);
  const fin = (a) => { if (!fold) return a; const r = a.slice(0, n); for (let i = 0; i < tailN; i++) r[i % n] += a[n + i]; return r; }; if (stereo) return [fin(L), fin(R)]; const mono = new Float32Array(total); for (let i = 0; i < total; i++) mono[i] = 0.5 * (L[i] + R[i]); return fin(mono);
}
