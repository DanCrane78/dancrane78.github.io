// steps. walsh synthesis, clean-room from textbook walsh-function maths (walsh 1923, gray code ordering). no code, patch data or samples from anyone.
// see docs/source-use/steps.md.
//  a walsh function wal(k, x) is a product of rademacher squares r_j(x) = sign(sin(2^j pi x)). in sequency order, wal(k) uses the rademachers named by the bits of gray(k) = k ^ (k >> 1).
//  sequency k = k sign changes inside one cycle. sequency 0 is the constant 1, which is dc. it is excluded: the engine uses sequencies 1..32 only, so no dc can reach the output.
//  one cycle is 64 cells. wave(x) = sum_k w_k wal(k, x). edges fall only on cell borders, so each edge is band-limited with a 2-point polyblep, and the whole thing runs at 4x oversample
//  through a 4th order butterworth (two biquads) before decimating. the sine morph swaps each wal(k) for its sine/cosine twin (sal -> sin, cal -> cos, same sequency = k/2 cycles).
//  weights are never set per sequency by hand: tilt, count, parity and a moving focus peak make them, and they are smoothed (one pole, 40 ms) so nothing zippers.
//  rms compensation: the blended one-cycle table is measured each block and the output gain set from it, so every setting lands at the same level.
export const K = 32, CELLS = 64, TAB = 256;
export const DEFAULTS = { tilt: 0.5, count: 0.6, parity: 0.2, focus: 0.3, peak: 0.3, morph: 0.2, drift: 0.2, rate: 0.3, tone: 0.8, spread: 0.5, atk: 0.15, rel: 0.4 };
export const RANGES = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, [0, 1]]));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = 2 * Math.PI, mtof = (n) => 440 * 2 ** ((n - 69) / 12);
const safe = (x) => (x !== x || x === Infinity || x === -Infinity ? 0 : Math.abs(x) < 1e-20 ? 0 : x);
// ---- tables, built once. WAL[k-1][cell], SINT[k-1][i]
const rad = (j, x) => (Math.sin(2 ** j * Math.PI * x) >= 0 ? 1 : -1);
export const wal = (k, cell) => { const g = k ^ (k >> 1), x = (cell + 0.5) / CELLS; let v = 1; for (let j = 0; j < 6; j++) if ((g >> j) & 1) v *= rad(j + 1, x); return v; };
export const WAL = Array.from({ length: K }, (_, i) => Float64Array.from({ length: CELLS }, (_, c) => wal(i + 1, c)));
export const SINT = Array.from({ length: K }, (_, i) => { const k = i + 1, odd = k & 1, h = odd ? (k + 1) >> 1 : k >> 1; return Float64Array.from({ length: TAB }, (_, n) => (odd ? Math.sin(TAU * h * n / TAB) : Math.cos(TAU * h * n / TAB))); });
export const mapParams = (p) => { const q = { ...DEFAULTS, ...p }; for (const k in DEFAULTS) q[k] = Number.isFinite(+q[k]) ? clamp(+q[k], 0, 1) : DEFAULTS[k];
  return { a: 0.2 + 2.3 * (1 - q.tilt), Kc: 1 + 31 * q.count, parity: q.parity, focus: q.focus, peakG: 8 * q.peak, morph: q.morph, drift: q.drift, lfoHz: 0.05 * 80 ** q.rate, tone: q.tone, spread: q.spread, atkS: 0.003 + 0.3 * q.atk ** 2, relS: 0.05 + 1.6 * q.rel ** 2 }; };
// target weights for sequencies 1..32. focusEff already includes the slow drift.
export function weights(m, focusEff, out = new Float64Array(K)) { const f = 1 + 31 * focusEff; for (let i = 0; i < K; i++) { const k = i + 1, roll = clamp(m.Kc + 1 - k, 0, 1); out[i] = k ** -m.a * roll * (k & 1 ? 1 : 1 - m.parity) * (1 + m.peakG * Math.exp(-0.5 * ((k - f) / 2.5) ** 2)); } return out; }
export function tables(w, morph, cells = new Float64Array(CELLS), sine = new Float64Array(TAB)) { cells.fill(0); sine.fill(0); for (let i = 0; i < K; i++) { const wi = w[i], W = WAL[i], S = SINT[i]; for (let c = 0; c < CELLS; c++) cells[c] += wi * W[c]; for (let n = 0; n < TAB; n++) sine[n] += wi * S[n]; }
  let e = 0; for (let n = 0; n < TAB; n++) { const v = (1 - morph) * cells[n >> 2] + morph * sine[n]; e += v * v; } return { cells, sine, rms: Math.sqrt(e / TAB) }; }
const lowpass = (fc, fs, Q) => { const w = TAU * fc / fs, c = Math.cos(w), al = Math.sin(w) / (2 * Q), a0 = 1 + al; return [(1 - c) / 2 / a0, (1 - c) / a0, (1 - c) / 2 / a0, -2 * c / a0, (1 - al) / a0]; };
const bq = (c, s, o, x) => { const y = c[0] * x + c[1] * s[o] + c[2] * s[o + 1] - c[3] * s[o + 2] - c[4] * s[o + 3]; s[o + 1] = s[o]; s[o] = x; s[o + 3] = s[o + 2]; s[o + 2] = safe(y); return s[o + 2]; };
class Voice {
  constructor() { this.active = false; this.age = 0; this.s = new Float64Array(16); this.lp = [0, 0]; this.dc = [0, 0, 0, 0]; }
  start(note, vel) { this.note = note; this.f0 = mtof(note); this.vel = vel; this.active = true; this.held = true; this.env = 0; this.ph = 0; this.s.fill(0); this.lp = [0, 0]; this.dc = [0, 0, 0, 0]; }
}
export class Steps {
  constructor(sr = 44100, params = {}, { os = 4 } = {}) { this.sr = sr; this.os = os === 1 ? 1 : 4; this.p = { ...DEFAULTS, ...params }; this.m = mapParams(this.p); this.voices = Array.from({ length: 6 }, () => new Voice()); this.tick = 0; this.level = 0; this.lfo = 0;
    this.wS = weights(this.m, this.m.focus); this.tab = tables(this.wS, this.m.morph); this.mo = this.m.morph; this.sm = { tone: this.m.tone, spread: this.m.spread };
    const fs = sr * this.os, fc = 0.42 * sr; this.bq = [lowpass(fc, fs, 0.5412), lowpass(fc, fs, 1.3066)]; }
  setParams(p) { this.p = { ...this.p, ...p }; this.m = mapParams(this.p); }
  noteOn(note, o = {}) { const v = this.voices.find((x) => !x.active) || this.voices.reduce((a, b) => (a.age < b.age ? a : b)); v.age = ++this.tick; v.start(note, clamp((o.velocity ?? 100) / 127, 0.05, 1)); }
  noteOff(note) { for (const v of this.voices) if (v.active && v.held && v.note === note) v.held = false; }
  allOff() { for (const v of this.voices) if (v.active) v.held = false; }
  // one band-limited read of the blended wave at phase p (cycles). dtc = phase step per oversampled sample, in cells.
  read(p, dtc) { const c = this.tab.cells, mo = this.mo; const x = p * CELLS, cell = Math.min(CELLS - 1, Math.floor(x)), fr = x - cell; let v = c[cell];
    if (this.os > 1) { const dt = Math.min(0.5, dtc); if (fr < dt) { const t = fr / dt; v += (c[cell] - c[(cell + CELLS - 1) % CELLS]) * 0.5 * (t + t - t * t - 1); } else if (fr > 1 - dt) { const t = (fr - 1) / dt; v += (c[(cell + 1) % CELLS] - c[cell]) * 0.5 * (t * t + t + t + 1); } }
    const y = p * TAB, n0 = Math.floor(y) % TAB, f2 = y - Math.floor(y), s = this.tab.sine, sv = s[n0] + (s[(n0 + 1) % TAB] - s[n0]) * f2; return (1 - mo) * v + mo * sv; }
  process(out, start, len, outR = null) { const sr = this.sr, m = this.m, ov = this.os, k = 1 - Math.exp(-len / (0.04 * sr)), ks = 1 - Math.exp(-len / (0.05 * sr));
    this.lfo = (this.lfo + len / sr * m.lfoHz) % 1; const fe = clamp(m.focus + m.drift * 0.5 * Math.sin(TAU * this.lfo), 0, 1), tw = weights(m, fe); for (let i = 0; i < K; i++) this.wS[i] += (tw[i] - this.wS[i]) * k;
    this.mo += (m.morph - this.mo) * k; this.tab = tables(this.wS, this.mo, this.tab.cells, this.tab.sine); const norm = 0.22 / Math.max(this.tab.rms, 1e-6); this.sm.tone += (m.tone - this.sm.tone) * ks; this.sm.spread += (m.spread - this.sm.spread) * ks;
    const [b1, b2] = this.bq; let acc = 0;
    for (const v of this.voices) { if (!v.active) continue; const inc = v.f0 / sr, dtc = inc / ov * CELLS, relDn = Math.exp(-1 / (m.relS * sr)), atkInc = 1 / (m.atkS * sr), fc = clamp(v.f0 * (3 + 30 * this.sm.tone), 80, 0.45 * sr), lc = Math.exp(-TAU * fc / sr), off = 0.5 * this.sm.spread * 0.5, s = v.s;
      for (let i = 0; i < len; i++) { v.env = v.held ? Math.min(1, v.env + atkInc) : v.env * relDn; v.ph += inc; if (v.ph >= 1) v.ph -= 1; const g = v.env * norm * (0.3 + 0.7 * v.vel);
        for (let ch = 0; ch < 2; ch++) { let y = 0; const o = ch * 8, ph0 = ch ? (v.ph + off) % 1 : v.ph;
          if (ov === 1) y = this.read(ph0, 0); else for (let j = 0; j < ov; j++) y = bq(b2, s, o + 4, bq(b1, s, o, this.read((ph0 + j / ov * inc) % 1, dtc))); // 4x oversample, then the 4th order lowpass; the last of the four is kept
          v.lp[ch] = lc * v.lp[ch] + (1 - lc) * y; const z = safe(v.lp[ch]); if (ch === 0) out[start + i] += z * g; else if (outR) outR[start + i] += z * g; } }
      if (!v.held && v.env < 1e-4) v.active = false; }
    for (let i = 0; i < len; i++) { out[start + i] = Math.tanh(out[start + i]); acc += out[start + i] ** 2; if (outR) outR[start + i] = Math.tanh(outR[start + i]); } this.level = Math.sqrt(acc / Math.max(1, len)); }
}
// offline: same class, same maths. mono = mean of the two channels. bar-exact, the tail folds onto the bar line.
export function renderNotes(notes, params, { bpm = 120, bars = 1, sr = 44100, beatsPerBar = 4, fold = true, stereo = false, os = 4 } = {}) {
  const spb = 60 / bpm * sr, n = Math.round(bars * beatsPerBar * spb), tailN = fold ? Math.round(sr * 3.0) : 0, total = n + tailN, L = new Float32Array(total), R = new Float32Array(total); const ev = [];
  notes.forEach((x) => { ev.push({ at: Math.round(x.startBeat * spb), on: true, x }); ev.push({ at: Math.round((x.startBeat + x.beats) * spb), on: false, x }); }); ev.sort((a, b) => a.at - b.at || (a.on ? 1 : 0) - (b.on ? 1 : 0));
  const t = new Steps(sr, params, { os }); let pos = 0; const run = (a, b) => { for (let s = a; s < b; s += 128) { const l = Math.min(128, b - s); t.process(L, s, l, R); } };
  for (const e of ev) { const at = Math.min(total, e.at); if (at > pos) { run(pos, at); pos = at; } if (e.on) t.noteOn(e.x.note, { velocity: e.x.velocity }); else t.noteOff(e.x.note); } if (pos < total) run(pos, total);
  const fin = (a) => { if (!fold) return a; const r = a.slice(0, n); for (let i = 0; i < tailN; i++) r[i % n] += a[n + i]; return r; }; if (stereo) return [fin(L), fin(R)]; const mono = new Float32Array(total); for (let i = 0; i < total; i++) mono[i] = 0.5 * (L[i] + R[i]); return fin(mono);
}
