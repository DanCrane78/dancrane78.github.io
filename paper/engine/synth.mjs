// the full paper synth's engine, for the page's audio thread and for printing. the sound is made in paper.wasm (plain c++, no outside code). this only hands it notes and settings.
// no top-level waiting in here: an audio worklet imports it.
import { PARAMS } from './params.gen.mjs'; import { crush, sanitiseCrush } from '../../shared/inkseam/controls.mjs';
const AT = Object.fromEntries(PARAMS.map(([k], i) => [k, i])), within = (i, v) => Math.min(PARAMS[i][2], Math.max(PARAMS[i][1], v)), BLOCK = 128;
export const DEFAULTS = { ...Object.fromEntries(PARAMS.map(([k, , , d]) => [k, d])), crush: 0 };
// before 3 january 2027 paper. was a small stand-in with four settings of its own. quilts and links saved then still open: the same notes, on the nearest thing the real engine can do.
export const isOld = (p) => !!p && ('attack' in p || 'detune' in p) && !('ampA' in p);
export function fromOld(p) { const n = (v, d) => (Number.isFinite(+v) ? +v : d); return { osc1Shape: 2, osc2Shape: 2, osc1Level: 0.6, osc2Level: 0.6, osc2Cent: Math.min(50, 1200 * Math.log2(1 + 2 * n(p.detune, 0.004))), cutoff: Math.max(200, n(p.cutoff, 1800)), filtType: 1, filtEnv: 0, reso: 0, drive: 0.05, drift: 0.1, ampA: Math.max(0.005, n(p.attack, 0.02)), ampS: 1, ampR: Math.max(0.03, n(p.release, 0.25)), chorus: 0, space: 0, gain: 0.8, crush: sanitiseCrush(p.crush) }; }
export const settings = (p = {}) => { const q = isOld(p) ? fromOld(p) : p || {}; return { v: PARAMS.map(([k, , , d], i) => (Number.isFinite(q[k]) ? within(i, q[k]) : d)), crush: sanitiseCrush(q.crush) }; };
export class PaperSynth {
  constructor(module, sr = 44100, p = {}) { const e = this.e = new WebAssembly.Instance(module).exports; e.__wasm_call_ctors?.(); this.start(sr, p); }
  // a clean start: the same notes always print the same sound.
  start(sr, p) { const e = this.e; e.init(sr); this.L = new Float32Array(e.memory.buffer, e.left(), BLOCK); this.R = new Float32Array(e.memory.buffer, e.right(), BLOCK); this.cs = [{ n: 0, last: 0 }, { n: 0, last: 0 }]; this.level = 0; this.sound(p); for (let i = 0; i < sr * 0.02; i += BLOCK) e.process(BLOCK); return this; }
  // a whole new sound. what is ringing fades for a moment, so there is no click.
  sound(p) { const s = settings(p); s.v.forEach((v, i) => this.e.stage(i, v)); this.e.commit(); this.crush = s.crush; }
  // a hand on a control: smoothed by the engine.
  set(p) { for (const [k, v] of Object.entries(p)) { if (k === 'crush') this.crush = sanitiseCrush(v); else if (AT[k] != null && Number.isFinite(v)) this.e.setParam(AT[k], within(AT[k], v)); } }
  noteOn(note, vel = 0.8) { this.e.noteOn(note, Math.min(1, Math.max(0.01, vel))); } noteOff(note) { this.e.noteOff(note); } allOff() { this.e.allOff(); } set bend(semis) { this.e.bend(semis); } get active() { return this.e.active(); }
  // plainer on a phone that struggles: 0 all of it, 1 plainer, 2 plainer and four notes at once.
  ease(to) { this.e.quality(to ? 0 : 1); this.e.voices(to > 1 ? 4 : 8); }
  process(l, r, from = 0, to = l.length) { let peak = 0; for (let at = from; at < to; at += BLOCK) { const n = Math.min(BLOCK, to - at); this.e.process(n); let a = n === BLOCK ? this.L : this.L.subarray(0, n), b = n === BLOCK ? this.R : this.R.subarray(0, n); if (this.crush > 0) { a = crush(a, this.crush, this.cs[0]); b = crush(b, this.crush, this.cs[1]); } l.set(a, at); r.set(b, at); for (let i = 0; i < n; i++) { const v = Math.max(Math.abs(a[i]), Math.abs(b[i])); if (v > peak) peak = v; } } this.level = peak; }
}
