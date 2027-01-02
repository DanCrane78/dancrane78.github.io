// choir formant pad: the instant fallback voice. sounds with no samples, offline, before anything downloads.
// original maths written for inkseam (docs/source-use/choir.md). pure, dependency free: same code runs in the worklet, offline export and node tests.
//
// one singer  = polyBLEP saw -> one-pole tilt lowpass (+ aspirated noise) -> three parallel trapezoidal band-passes at the vowel's formants
// one note    = `size` singers, each detuned by `spread` cents, with its own vibrato rate and onset delay (that is what makes a section, not a unison)
// one part    = bass | tenor | alto | soprano: a midi range and a formant set. notes outside the range fold by octaves and are reported, not hidden.
const TAU = Math.PI * 2;
export const VOWELS = ['ah', 'eh', 'ee', 'oh', 'oo']; // vowel axis 0..4, morphing linearly between neighbours
export const PARTS = ['bass', 'tenor', 'alto', 'soprano'];
export const PART_RANGE = { bass: [40, 64], tenor: [48, 72], alto: [53, 77], soprano: [60, 84] }; // midi, e2-e4 / c3-c5 / f3-f5 / c4-c6
// first three formant centres in hz per part and vowel (common phonetic averages: facts, not code). bandwidths are per formant, shared.
const F = {
  bass: [[600, 1040, 2250], [400, 1620, 2400], [250, 1750, 2600], [400, 750, 2400], [350, 600, 2400]],
  tenor: [[650, 1080, 2650], [400, 1700, 2600], [290, 1870, 2800], [400, 800, 2600], [350, 600, 2700]],
  alto: [[800, 1150, 2800], [400, 1600, 2700], [350, 1700, 2700], [450, 800, 2830], [325, 700, 2530]],
  soprano: [[800, 1150, 2900], [350, 2000, 2800], [270, 2140, 2950], [450, 800, 2830], [325, 700, 2700]],
};
const BW = [80, 95, 130], FG = [1, 0.5, 0.25]; // bandwidth hz and relative gain of f1..f3
export const DEFAULTS = { part: 'auto', vowel: 0, size: 4, spread: 14, vib: 0.3, vibRate: 5.5, breath: 0.08, bright: 0.5, attack: 140, release: 450, gain: 1, tune: 0 };
export const RANGES = { vowel: [0, 4], size: [1, 8], spread: [0, 50], vib: [0, 1], vibRate: [3, 8], breath: [0, 0.5], bright: [0, 1], attack: [5, 1500], release: [30, 3000], gain: [0, 1.5], tune: [-100, 100] };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function cleanParams(p) { const o = { ...DEFAULTS, ...p }; for (const [k, [lo, hi]] of Object.entries(RANGES)) { const v = Number(o[k]); o[k] = Number.isFinite(v) ? clamp(v, lo, hi) : DEFAULTS[k]; } o.size = Math.round(o.size); if (o.part !== 'auto' && !PARTS.includes(o.part)) o.part = 'auto'; return o; }
export const partFor = (note) => (note < 48 ? 'bass' : note < 60 ? 'tenor' : note < 72 ? 'alto' : 'soprano');
// fold a note into its part's range by octaves. honest: says whether it moved.
export function clampNote(note, part) { const [lo, hi] = PART_RANGE[part]; let n = Math.round(note); if (!Number.isFinite(n)) return { note: lo, clamped: true, part }; const was = n; while (n < lo) n += 12; while (n > hi) n -= 12; n = clamp(n, lo, hi); return { note: n, clamped: n !== was, part }; }
export const formants = (part, vowel) => { const v = clamp(vowel, 0, 4), i = Math.min(3, Math.floor(v)), t = v - i, a = F[part][i], b = F[part][i + 1]; return a.map((x, k) => x + (b[k] - x) * t); };
const mul = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const blep = (t, dt) => (t < dt ? (t /= dt, t + t - t * t - 1) : t > 1 - dt ? (t = (t - 1) / dt, t * t + t + t + 1) : 0); // polyBLEP residual

class Singer {
  constructor(sr, seed, spreadSign, i) { this.sr = sr; this.r = mul(seed); this.phase = this.r(); this.detune = spreadSign; this.vibPh = this.r(); this.vibK = 0.9 + 0.2 * this.r(); this.delay = Math.floor((i * 0.013 + this.r() * 0.02) * sr); this.lp = 0; this.dt = 0; this.s = [0, 0, 0, 0, 0, 0]; }
}
class Note {
  constructor(sr, id, midi, part, p, seed) { this.sr = sr; this.id = id; this.midi = midi; this.part = part; this.gate = true; this.amp = 0; this.age = 0; this.level = 0;
    const n = p.size; this.singers = Array.from({ length: n }, (_, i) => new Singer(sr, seed * 31 + i * 977 + 1, n === 1 ? 0 : (i / (n - 1) - 0.5) * 2, i)); this.k = [0, 0, 0]; this.a = [0, 0, 0]; this.g = [0, 0, 0]; this.block = 0; this.tick = 0; }
}
export class ChoirVoice {
  constructor(sr = 44100, params = {}) { this.sr = sr; this.p = cleanParams(params); this.notes = []; this.seq = 0; this.level = 0; this.clamped = 0; this.maxNotes = 10; }
  setParams(p) { this.p = cleanParams({ ...this.p, ...p }); }
  // note: midi. returns {note, clamped, part}. the same midi number retriggers its own slot rather than stacking.
  noteOn(midi) { const part = this.p.part === 'auto' ? partFor(midi) : this.p.part; const c = clampNote(midi, part); if (c.clamped) this.clamped++;
    let n = this.notes.find((x) => x.midi === c.note && x.gate); if (n) return c; if (this.notes.length >= this.maxNotes) { let k = -1; for (let j = 0; j < this.notes.length; j++) if (!this.notes[j].gate && (k < 0 || this.notes[j].amp < this.notes[k].amp)) k = j; this.notes.splice(k < 0 ? 0 : k, 1); } // steal the quietest released note first: a held note must never be cut
    this.notes.push(new Note(this.sr, ++this.seq, c.note, part, this.p, this.seq)); return c; }
  noteOff(midi) { if (midi == null) { for (const n of this.notes) n.gate = false; return; } const part = this.p.part === 'auto' ? partFor(midi) : this.p.part; const m = clampNote(midi, part).note; for (const n of this.notes) if (n.midi === m) n.gate = false; }
  get active() { return this.notes.filter((n) => n.gate).map((n) => n.midi); }
  process(out, start, len) {
    const p = this.p, sr = this.sr, dt1 = 1 / sr; const aC = 1 - Math.exp(-1 / (p.attack / 1000 * sr)), rC = Math.exp(-1 / (p.release / 1000 * sr)); const vibDepth = p.vib * 0.6; // semitones
    const tilt = 0.05 + 0.9 * (1 - p.bright) ** 1.5; const norm = p.gain * 0.85 / Math.sqrt(p.size);
    for (let i = 0; i < len; i++) { let mix = 0;
      for (const n of this.notes) { if ((n.block++ & 31) === 0) { const f = formants(n.part, p.vowel); for (let k = 0; k < 3; k++) { const g = Math.tan(Math.PI * Math.min(f[k], sr * 0.45) / sr), kk = BW[k] / f[k]; n.k[k] = kk; n.a[k] = 1 / (1 + g * (g + kk)); n.g[k] = g; } }
        n.amp = n.gate ? n.amp + (1 - n.amp) * aC : n.amp * rC; n.age++; let sum = 0;
        const upd = (n.tick++ & 15) === 0; // pitch + vibrato are control-rate (every 16 samples): a pow() and sin() per singer per sample was the cpu cliff that made held chords stutter on phones
        for (const s of n.singers) { if (n.age < s.delay) continue; if (upd) { s.vibPh += p.vibRate * s.vibK * 16 * dt1; if (s.vibPh > 1) s.vibPh -= 1; const onset = Math.min(1, (n.age - s.delay) / (0.4 * sr)); // vibrato fades in
            const semis = (n.midi - 69) + p.tune / 100 + s.detune * p.spread / 100 + Math.sin(TAU * s.vibPh) * vibDepth * onset; s.dt = 440 * 2 ** (semis / 12) * dt1; } const dt = s.dt;
          s.phase += dt; if (s.phase >= 1) s.phase -= 1; let x = 2 * s.phase - 1 - blep(s.phase, dt) * 1; // saw with band-limited edge
          x += (s.r() * 2 - 1) * p.breath * 1.6; s.lp += (x - s.lp) * (1 - tilt); x = s.lp; // tilt
          let y = 0; for (let k = 0; k < 3; k++) { const o = k * 2, g = n.g[k], kk = n.k[k], a1 = n.a[k], a2 = g * a1, a3 = g * a2, v3 = x - s.s[o + 1], v1 = a1 * s.s[o] + a2 * v3, v2 = s.s[o + 1] + a2 * s.s[o] + a3 * v3; s.s[o] = 2 * v1 - s.s[o]; s.s[o + 1] = 2 * v2 - s.s[o + 1]; y += kk * v1 * FG[k]; }
          sum += y; }
        const v = sum * n.amp; n.level = n.level * 0.999 + Math.abs(v) * 0.001; mix += v; }
      mix *= norm; if (!Number.isFinite(mix)) { mix = 0; this.notes.length = 0; } out[start + i] += mix; this.level = this.level * 0.9995 + Math.abs(mix) * 0.0005; }
    this.notes = this.notes.filter((n) => n.gate || n.amp > 1e-4);
  }
}
// notes: [{note, startBeat, beats, velocity}]. returns exactly `bars` bars, the release tail folded back on the start so the loop is seamless.
export function renderNotes(notes, params, { bpm = 120, bars = 1, sr = 44100, beatsPerBar = 4, fold = true } = {}) {
  const spb = 60 / bpm * sr, n = Math.round(bars * beatsPerBar * spb), tailN = fold ? Math.round(sr * Math.min(3, cleanParams(params).release / 1000 * 3)) : 0, total = n + tailN, out = new Float32Array(total); const ev = [];
  for (const x of notes) { ev.push({ at: Math.round(x.startBeat * spb), on: true, note: x.note }); ev.push({ at: Math.round((x.startBeat + x.beats) * spb), on: false, note: x.note }); }
  ev.sort((a, b) => a.at - b.at || (a.on ? 1 : 0) - (b.on ? 1 : 0)); const v = new ChoirVoice(sr, params); let pos = 0;
  for (const e of ev) { const at = Math.min(total, e.at); if (at > pos) { v.process(out, pos, at - pos); pos = at; } if (e.on) v.noteOn(e.note); else v.noteOff(e.note); }
  if (pos < total) v.process(out, pos, total - pos);
  if (!fold) return out; const res = out.slice(0, n); for (let i = 0; i < tailN; i++) res[i % n] += out[n + i]; return res;
}
