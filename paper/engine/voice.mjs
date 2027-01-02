// paper pilot voice. original, small: two detuned saws through a one-pole lowpass, with the shared bend and shared crush applied.
// NOT the live paper 0.33.0 engine (that source is not in this repo and is untouched). it exists so the shared controls can be heard and measured on the shared shell.
import { crush, bendRatio, sanitiseCrush } from '../../shared/inkseam/controls.mjs';
export const DEFAULTS = { cutoff: 1800, detune: 0.004, attack: 0.02, release: 0.25, gain: 0.25, crush: 0 };
export class PilotSynth { constructor(sr = 44100, p = {}) { this.sr = sr; this.p = { ...DEFAULTS, ...p }; this.voices = new Map(); this.bend = 0; this.cs = { n: 0, last: 0 }; this.lp = 0; this.level = 0; }
  set(p) { Object.assign(this.p, p); this.p.crush = sanitiseCrush(this.p.crush); }
  noteOn(note) { if (!this.voices.has(note)) this.voices.set(note, { f: 440 * 2 ** ((note - 69) / 12), ph: [0, 0.37], env: 0, on: true }); else this.voices.get(note).on = true; }
  noteOff(note) { const v = this.voices.get(note); if (v) v.on = false; }
  allOff() { for (const v of this.voices.values()) v.on = false; }
  process(out, from = 0, to = out.length) { const { sr, p } = this; const br = bendRatio(this.bend), a = 1 / (p.attack * sr), r = 1 / (p.release * sr); const k = 1 - Math.exp(-2 * Math.PI * p.cutoff / sr); let peak = 0;
    const blk = new Float32Array(to - from);
    for (let i = 0; i < blk.length; i++) { let s = 0; for (const [n, v] of this.voices) { v.env = v.on ? Math.min(1, v.env + a) : v.env - r; if (v.env <= 0) { this.voices.delete(n); continue; }
      for (let j = 0; j < 2; j++) { const f = v.f * br * (j ? 1 + p.detune : 1 - p.detune); v.ph[j] = (v.ph[j] + f / sr) % 1; s += (2 * v.ph[j] - 1) * v.env * p.gain * 0.5; } }
      this.lp += k * (s - this.lp); blk[i] = this.lp; }
    const o = crush(blk, p.crush, this.cs); for (let i = 0; i < o.length; i++) { out[from + i] = o[i]; peak = Math.max(peak, Math.abs(o[i])); } this.level = peak; } }
// the same voice, offline: exactly `bars` bars, the tail folded back on the start so a take loops. used by the shared export sheet and hear.
export function renderNotes(notes, params, { bpm = 120, bars = 1, sr = 44100, beatsPerBar = 4, fold = true } = {}) { const spb = 60 / bpm * sr, n = Math.round(bars * beatsPerBar * spb), tail = fold ? Math.round(sr * 1.5) : 0, total = n + tail, out = new Float32Array(total), v = new PilotSynth(sr, params), ev = []; v.p.crush = sanitiseCrush(v.p.crush);
  for (const x of notes) ev.push([Math.round(x.startBeat * spb), 1, x.note], [Math.round((x.startBeat + x.beats) * spb), 0, x.note]); ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let pos = 0; const run = (to) => { while (pos < to) { const e = Math.min(to, pos + 128); v.process(out, pos, e); pos = e; } };
  for (const [at, on, note] of ev) { run(Math.min(total, at)); if (on) v.noteOn(note); else v.noteOff(note); } run(total); for (let i = 0; i < total; i++) out[i] *= 0.9; if (!fold) return out; const r = out.slice(0, n); for (let i = 0; i < tail; i++) r[i % n] += out[n + i]; return r; } // 0.9 is the live output gain
