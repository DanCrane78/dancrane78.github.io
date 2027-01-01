// tear dsp core. original maths, written for inkseam; no third-party code, schematics or panel art (see docs/source-use/tear.md).
// pure and dependency free so the same code runs in the audio worklet, offline export and node tests.
//
// signal path (mono):  saw/pulse osc -> drive -> filter (ladder | formant | comb) -> amp env --+--> out
//                      sine sub, one octave down, NEVER driven or filtered ------------------- +
// legato: a slid note ties to the previous one. pitch glides, the envelopes are not retriggered, so there is nothing to click.
const TAU = Math.PI * 2;
export const FILTERS = ['ladder', 'formant', 'comb'];
export const DEFAULTS = { filter: 'ladder', wave: 0.15, pw: 0.5, osc: 1, sub: 0.6, cutoff: 420, res: 0.55, env: 0.6, decay: 180, drive: 0.35,
  slide: 70, accent: 0.7, release: 60, tune: 0, vowel: 0.3 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// polyBLEP residual: band-limits the saw and pulse discontinuities (standard 2-sample polynomial correction, derived here from the piecewise-parabolic step integral).
const blep = (t, dt) => (t < dt ? (t /= dt, t + t - t * t - 1) : t > 1 - dt ? (t = (t - 1) / dt, t * t + t + t + 1) : 0);
// fast tanh-like soft clip (rational). odd, bounded, smooth. only used on the osc path, never on the sub.
const soft = (x) => { const a = x * x; return x * (27 + a) / (27 + 9 * a) > 1 ? 1 : x * (27 + a) / (27 + 9 * a) < -1 ? -1 : x * (27 + a) / (27 + 9 * a); };
const VOWELS = [[800, 1150], [400, 1600], [350, 2300], [450, 800], [325, 700]]; // a e i o u, first two formants (common phonetic averages)

export class TearVoice {
  constructor(sr = 44100, params = {}) {
    this.sr = sr; this.p = { ...DEFAULTS, ...params }; this.phase = 0; this.subPhase = 0; this.freq = 110; this.target = 110;
    this.gate = false; this.amp = 0; this.fenv = 0; this.accent = false; this.accAmt = 0; this.age = 0;
    this.z = [0, 0, 0, 0]; this.bp = [[0, 0], [0, 0]]; this.delay = new Float32Array(Math.ceil(sr / 20) + 4); this.dw = 0; this.damp = 0; this.level = 0;
  }
  setParams(p) { Object.assign(this.p, p); }
  // note: midi number. opts.slide = legato glide from the held note. opts.accent = louder, brighter, snappier.
  noteOn(note, { accent = false, slide = false } = {}) {
    const f = 440 * 2 ** ((note - 69 + this.p.tune / 100) / 12); this.target = f;
    const legato = slide && this.gate; if (!legato) { this.fenv = 1; this.age = 0; }
    if (!slide || !(this.gate || this.amp > 0.001)) this.freq = f; // unslid notes jump pitch; the amp env restarts from its current level so the level never steps.
    this.accent = accent; this.gate = true;
  }
  noteOff() { this.gate = false; }
  // render n samples into out[off..off+n]
  process(out, off, n) {
    const { sr, p } = this; const invSr = 1 / sr;
    const decayK = Math.exp(-invSr * 1000 / Math.max(5, p.decay * (this.accent ? 0.6 : 1)));
    const relK = Math.exp(-invSr * 1000 / Math.max(5, p.release)); const atkK = 1 - Math.exp(-invSr * 1000 / 2); // 2 ms attack, exponential approach, continuous from the current level
    const glideK = p.slide > 0 ? 1 - Math.exp(-invSr * 1000 / p.slide) : 1; const accTarget = this.accent ? 1 : 0;
    const k = clamp(p.res, 0, 1) * 3.9; const driveG = 1 + p.drive * 5;
    for (let i = 0; i < n; i++) {
      this.freq += (this.target - this.freq) * glideK * (this.freq === this.target ? 0 : 1);
      this.accAmt += (accTarget - this.accAmt) * 0.01; // smoothed so an accent never steps
      const f = this.freq, dt = clamp(f * invSr, 1e-5, 0.45);
      // --- oscillator: morph saw -> pulse by wave, pulse width pw
      this.phase += dt; if (this.phase >= 1) this.phase -= 1; const t = this.phase;
      let saw = 2 * t - 1 - blep(t, dt);
      const pw = clamp(p.pw, 0.05, 0.95); let pulse = (t < pw ? 1 : -1) + blep(t, dt); const t2 = (t - pw + 1) % 1; pulse -= blep(t2, dt);
      const osc = (saw * (1 - p.wave) + pulse * p.wave) * p.osc;
      // --- envelopes
      if (this.gate) { this.amp += (1 - this.amp) * atkK; this.age++; } else this.amp *= relK;
      this.fenv *= decayK;
      // --- cutoff: exponential in octaves. accent adds extra sweep and a lift, measurable as brightness.
      const oct = p.env * this.fenv * (4 + this.accAmt * 2 * p.accent) + this.accAmt * 1.2 * p.accent;
      const fc = clamp(p.cutoff * 2 ** oct, 20, sr * 0.45);
      const x = soft(osc * driveG) / Math.sqrt(driveG) * 1.2; let y;
      if (p.filter === 'formant') y = this.formant(x, fc, clamp(p.res, 0, 1));
      else if (p.filter === 'comb') y = this.comb(x, fc, clamp(p.res, 0, 0.97));
      else y = this.ladder(x, fc, k);
      // --- sub: pure sine one octave down, summed after the filter. no drive, no filter, nothing to add harmonics.
      this.subPhase += dt * 0.5; if (this.subPhase >= 1) this.subPhase -= 1;
      const sub = Math.sin(TAU * this.subPhase) * p.sub;
      const g = this.amp * (1 + this.accAmt * 0.6 * p.accent);
      const o = (y * g + sub * this.amp) * 0.7; out[off + i] = o; this.level = Math.max(Math.abs(o), this.level * 0.9995);
    }
  }
  // 4-pole ladder, zero-delay-feedback. each pole is the trapezoidal one-pole y = G x + (1-G) z. with G = g/(1+g), g = tan(pi fc/sr), the loop
  // u = x - k y4 has the closed form u = (x - k S) / (1 + k G^4), S = G^3 S1 + G^2 S2 + G S3 + S4, S_i = (1-G) z_i. no unit delay, so no detune at high cutoff.
  ladder(x, fc, k) {
    const g = Math.tan(Math.PI * fc / this.sr), G = g / (1 + g), z = this.z, a = 1 - G;
    const S = G * G * G * a * z[0] + G * G * a * z[1] + G * a * z[2] + a * z[3];
    let u = (x - k * S) / (1 + k * G ** 4); u = soft(u); let v;
    for (let i = 0; i < 4; i++) { v = (u - z[i]) * G; const y = v + z[i]; z[i] = y + v; u = y; }
    return u * (1 + k * 0.25); // partial make-up for the bass lost to resonance, so a squelch does not thin the low end
  }
  // two parallel trapezoidal state-variable band-pass filters tuned to vowel formants. cutoff sweeps the vowel row, res narrows the bands.
  formant(x, fc, res) {
    const pos = clamp(Math.log2(fc / 100) / 5, 0, 1) * (VOWELS.length - 1) * 0.999; const i = Math.floor(pos), fr = pos - i;
    const A = VOWELS[i], B = VOWELS[Math.min(i + 1, VOWELS.length - 1)]; let out = 0;
    for (let b = 0; b < 2; b++) { const f = A[b] + (B[b] - A[b]) * fr, g = Math.tan(Math.PI * clamp(f, 40, this.sr * 0.4) / this.sr), q = 2 - 1.9 * res, s = this.bp[b];
      const h = (x - (g + q) * s[0] - s[1]) / (1 + g * (g + q)), bpv = g * h + s[0]; s[0] = g * h + bpv; const lp = g * bpv + s[1]; s[1] = g * bpv + lp; out += bpv * (b ? 0.6 : 1) * q; }
    return out * 0.9;
  }
  // feedback comb: delay = one period of fc, fed back through a one-pole damper. res = feedback. pitched resonator on the source.
  comb(x, fc, fb) {
    const d = clamp(this.sr / fc, 2, this.delay.length - 3), len = this.delay.length; let r = this.dw - d; if (r < 0) r += len; const i = Math.floor(r), fr = r - i;
    const y = this.delay[i % len] * (1 - fr) + this.delay[(i + 1) % len] * fr; this.damp += (y - this.damp) * 0.6;
    this.delay[this.dw] = x + this.damp * fb * 0.8; this.dw = (this.dw + 1) % len; return (x + y) * 0.4;
  }
}

// notes: [{note, startBeat, beats, velocity, accent, slide}]. a note with slide:true that starts where the previous ends (or overlaps it) is a tie:
// the previous note is held until the new one starts and the pitch glides. returns Float32Array of exactly `bars` bars, tail folded back on the start so the loop is seamless.
export function renderNotes(notes, params, { bpm = 120, bars = 1, sr = 44100, beatsPerBar = 4, fold = true } = {}) {
  const spb = 60 / bpm * sr, n = Math.round(bars * beatsPerBar * spb), tailN = fold ? Math.round(sr * 1.0) : 0, total = n + tailN, out = new Float32Array(total);
  const ns = [...notes].sort((a, b) => a.startBeat - b.startBeat); const ev = [];
  ns.forEach((x, i) => { const nx = ns[i + 1]; const tie = nx && nx.slide && nx.startBeat <= x.startBeat + x.beats + 1e-6;
    ev.push({ at: Math.round(x.startBeat * spb), on: true, x }); if (!tie) ev.push({ at: Math.round((x.startBeat + Math.min(x.beats, Infinity)) * spb), on: false, id: i }); });
  ev.sort((a, b) => a.at - b.at || (a.on ? 1 : 0) - (b.on ? 1 : 0)); const v = new TearVoice(sr, params); let pos = 0;
  for (const e of ev) { const at = Math.min(total, e.at); if (at > pos) { v.process(out, pos, at - pos); pos = at; }
    if (e.on) v.noteOn(e.x.note, { accent: !!e.x.accent, slide: !!e.x.slide }); else v.noteOff(); }
  if (pos < total) v.process(out, pos, total - pos);
  if (!fold) return out; const res = out.slice(0, n); for (let i = 0; i < tailN; i++) res[i % n] += out[n + i]; return res;
}
