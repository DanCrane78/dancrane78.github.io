// own-vocal choir: one recorded/imported voice becomes a playable section. pure, shared by worklet, offline export and node tests.
// pitch by normalised autocorrelation (original maths: docs/source-use/choir.md). playback is resampling; the ratio is clamped and reported, never silent.
import { PART_RANGE, partFor, clampNote, cleanParams } from './dsp.mjs';
export const RATIO_RANGE = [0.5, 2]; // one octave either way: past that a voice stops sounding like a voice
export function detectPitch(x, sr, lo = 70, hi = 1000) {
  const n = Math.min(x.length, 8192), s = Math.max(0, (x.length >> 1) - (n >> 1)); let best = 0, bestLag = 0; const mn = Math.floor(sr / hi), mx = Math.min(Math.floor(sr / lo), n >> 1);
  let e0 = 0; for (let i = 0; i < n; i++) e0 += x[s + i] ** 2; if (!(e0 > 1e-8)) return null;
  for (let lag = mn; lag <= mx; lag++) { let c = 0, e1 = 0; for (let i = 0; i + lag < n; i++) { c += x[s + i] * x[s + i + lag]; e1 += x[s + i + lag] ** 2; } const r = c / Math.sqrt(e0 * e1 + 1e-12); if (r > best) { best = r; bestLag = lag; } }
  return best > 0.5 ? { hz: sr / bestLag, midi: 69 + 12 * Math.log2(sr / bestLag / 440), confidence: best } : null;
}
export class OwnChoir {
  constructor(sr, buf, srcSr, rootMidi, params = {}) { this.sr = sr; this.buf = Float32Array.from(buf, (v) => (Number.isFinite(v) ? v : 0)); this.srcSr = srcSr || sr; this.root = Number.isFinite(rootMidi) ? rootMidi : 60; this.p = cleanParams(params); this.notes = []; this.clamped = 0; this.level = 0; }
  setParams(p) { this.p = cleanParams({ ...this.p, ...p }); }
  // returns {note, ratio, clamped}. clamped = the note had to move (part range) or the resample ratio hit its limit.
  noteOn(midi) { const part = this.p.part === 'auto' ? partFor(midi) : this.p.part, c = clampNote(midi, part); let ratio = 2 ** ((c.note - this.root) / 12), clamped = c.clamped; const r = Math.min(RATIO_RANGE[1], Math.max(RATIO_RANGE[0], ratio)); if (r !== ratio) { ratio = r; clamped = true; } if (clamped) this.clamped++;
    if (this.notes.length >= 12) this.notes.shift(); const n = this.p.size, voices = Array.from({ length: n }, (_, i) => ({ pos: i * 0.011 * this.srcSr, det: n === 1 ? 0 : (i / (n - 1) - 0.5) * 2 * this.p.spread })); this.notes.push({ midi: c.note, ratio, voices, gate: true, amp: 0 }); return { note: c.note, ratio, clamped }; }
  noteOff(midi) { const part = this.p.part === 'auto' ? partFor(midi) : this.p.part, m = clampNote(midi, part).note; for (const n of this.notes) if (n.midi === m) n.gate = false; }
  get active() { return this.notes.filter((n) => n.gate).map((n) => n.midi); }
  process(out, start, len) { const L = this.buf.length; if (!L) return; const aC = 1 - Math.exp(-1 / (this.p.attack / 1000 * this.sr)), rC = Math.exp(-1 / (this.p.release / 1000 * this.sr)), norm = this.p.gain * 0.85 / Math.sqrt(this.p.size), k = this.srcSr / this.sr;
    for (let i = 0; i < len; i++) { let mix = 0; for (const n of this.notes) { n.amp = n.gate ? n.amp + (1 - n.amp) * aC : n.amp * rC; let s = 0;
        for (const v of n.voices) { const step = n.ratio * 2 ** (v.det / 1200) * k; v.pos += step; const loopLen = L - 1; if (v.pos >= loopLen) v.pos -= loopLen * Math.floor(v.pos / loopLen); const a = Math.floor(v.pos), f = v.pos - a; s += this.buf[a] * (1 - f) + this.buf[a + 1 > L - 1 ? 0 : a + 1] * f; }
        mix += s * n.amp; } mix *= norm; if (!Number.isFinite(mix)) { mix = 0; this.notes.length = 0; } out[start + i] += mix; this.level = this.level * 0.9995 + Math.abs(mix) * 0.0005; }
    this.notes = this.notes.filter((n) => n.gate || n.amp > 1e-4); }
}
export function renderOwn(buf, srcSr, rootMidi, notes, params, { bpm = 120, bars = 1, sr = 44100 } = {}) {
  const spb = 60 / bpm * sr, total = Math.round(bars * 4 * spb), out = new Float32Array(total), v = new OwnChoir(sr, buf, srcSr, rootMidi, params), ev = [];
  for (const x of notes) { ev.push({ at: Math.round(x.startBeat * spb), on: 1, note: x.note }, { at: Math.min(total, Math.round((x.startBeat + x.beats) * spb)), on: 0, note: x.note }); } ev.sort((a, b) => a.at - b.at || a.on - b.on); let pos = 0;
  for (const e of ev) { if (e.at > pos) { v.process(out, pos, e.at - pos); pos = e.at; } e.on ? v.noteOn(e.note) : v.noteOff(e.note); } if (pos < total) v.process(out, pos, total - pos); return out;
}
export { PART_RANGE };
