// pocket. (bus panel 2): groove from coupled clocks. working name.
// maths, clean-room from published sources (no code copied): y. kuramoto, "chemical oscillations, waves, and turbulence" (1984): d(phase)/dt = own speed + coupling * average of sin(the others - me). s. strogatz, "from kuramoto to crawford" (2000), the order parameter r.
//   three clocks (low, middle, top) each run a little early or late and pull on one another. a fourth, steady grid pulls on all three harder than any of them can wander, so the lag is bounded and can never drift off the beat.
//   the settled lag of each clock at each sixteenth of the bar becomes a delay for that band of the sound. late only, never early: the low band on beat one is always exactly on the grid, so files still start on bar one.
//   the same table moves the notes in the midi export, so the files and the sound agree. bands are split with one pole each and by subtraction: with no delay they add back to the input exactly, and with one they stay level.
import { busState, safe, finite, clampTo, renderThrough, pen } from './bus-state.mjs';
export const POCKET_RANGE = { pocket: [0, 1], pull: [0, 1], elastic: [0, 1], swing: [0, 1], lean: [-1, 1] };
export const POCKET_DEFAULTS = { pocket: 0.5, pull: 0.5, elastic: 0.5, swing: 0, lean: 0.4 };
export const MAX_MS = 30, CAP_MS = 60, LANES = ['low', 'middle', 'top'], STEPS = 16; const GRID = 1.4, TAU = 2 * Math.PI;
const wander = [(b) => 0.5 * Math.sin(TAU * b) + 0.3 * Math.sin(TAU * 2 * b + 1), (b) => 0.6 * Math.sin(TAU * b + 2.1) + 0.4 * Math.sin(TAU * 4 * b), (b) => 0.5 * Math.sin(TAU * 2 * b + 4) + 0.5 * Math.sin(TAU * 4 * b + 1.3)];
// run the clocks. returns the lag of each at every sixteenth, in radians, and r, how together they are (1 = one clock).
export function kuramoto({ pull, elastic, lean }, bars = 8) { const own = [-0.25 * Math.abs(lean), 0.35 - 0.55 * lean, 0.35 + 0.75 * lean], K = 6 * pull, e = 0.2 + 0.75 * elastic, lag = [0, 0, 0], out = [], d = [0, 0, 0], sub = 24, dt = 0.25 / sub * 2.2;
  for (let s = 0; s < bars * STEPS; s++) { const c = lag.reduce((a, v) => a + Math.cos(v), 0) / 3, n = lag.reduce((a, v) => a + Math.sin(v), 0) / 3; out.push({ lag: [...lag], r: Math.hypot(c, n) });
    for (let k = 0; k < sub; k++) { const b = (s + k / sub) / STEPS; for (let i = 0; i < 3; i++) { let m = 0; for (let j = 0; j < 3; j++) m += Math.sin(lag[j] - lag[i]); d[i] = 0.5 * own[i] + 0.75 * e * wander[i](b) + K / 3 * m - GRID * Math.sin(lag[i]); } for (let i = 0; i < 3; i++) lag[i] += dt * d[i]; } } return out; }
const memo = new Map();
// 3 lanes of 16 delays in milliseconds, one bar, repeating. lane 0 step 0 is always 0.
export function pocketTable(p) { const o = Object.fromEntries(Object.keys(POCKET_RANGE).map((k) => [k, clampTo(p[k], POCKET_RANGE[k], POCKET_DEFAULTS[k])])), key = JSON.stringify(o); if (memo.has(key)) return memo.get(key);
  const run = kuramoto(o, 9).slice(-STEPS), zero = run[0].lag[0], most = Math.max(0.15, ...run.flatMap((x) => x.lag.map((v) => v - zero))), t = LANES.map((_, i) => run.map(({ lag }, k) => { const human = o.pocket * MAX_MS * Math.max(0, lag[i] - zero) / most, sw = o.swing * 34 * (k % 4 === 2 ? 1 : k % 2 ? 0.55 : 0); return i === 0 && k === 0 ? 0 : Math.min(CAP_MS, human + sw); }));
  t.together = run.reduce((a, x) => a + x.r, 0) / STEPS; if (memo.size > 300) memo.clear(); memo.set(key, t); return t; }
export const laneOf = (note, drums) => (drums ? (note <= 36 || (note >= 41 && note <= 47 && note % 2) ? 0 : note === 42 || note === 44 || note === 46 || note >= 49 ? 2 : 1) : note < 48 ? 0 : note < 72 ? 1 : 2);
const stepAt = (beat) => ((Math.floor(beat * 4 + 0.35) % STEPS) + STEPS) % STEPS; // a step starts a touch early, so a note played on the grid is inside its own step
// move notes by the same table. nothing starts before the take does, nothing runs past its end.
export function pocketNotes(notes, p, { bpm = 120, totalBeats = Infinity, drums = false } = {}) { const t = pocketTable(p); return notes.map((n) => { const d = t[laneOf(n.note, drums)][stepAt(n.startBeat)] / 1000 * bpm / 60, s = Math.min(n.startBeat + d, Math.max(n.startBeat, totalBeats - 0.01)); return { ...n, startBeat: s, beats: Math.max(0.01, Math.min(n.beats, totalBeats - s)) }; }); }
// where the beat is, told by the beat strip. without a beat the clock simply runs, the same way the record button counts.
let source = null; export const setBusClock = (f) => { source = f; }; export const busClock = () => source?.() || { bpm: 120, beat: null };
export class StereoPocket { constructor(sr = 48000, params = {}) { this.sr = sr; this.p = { ...POCKET_DEFAULTS }; this.bpm = 120; this.origin = 0; this.frame = 0; this.size = 1 << Math.ceil(Math.log2(sr * 0.1)); this.mask = this.size - 1; this.buf = Array.from({ length: 6 }, () => new Float32Array(this.size)); this.w = 0; this.lo = [0, 0]; this.mi = [0, 0]; this.kl = 1 - Math.exp(-TAU * 180 / sr); this.kh = 1 - Math.exp(-TAU * 2400 / sr); this.from = [0, 0, 0]; this.to = [0, 0, 0]; this.x = [1, 1, 1]; this.step = -1; this.env = [0, 0, 0]; this.fade = 1 / (0.01 * sr); this.setParams(params); this.step = -1; }
  setParams(o = {}) { for (const k of Object.keys(POCKET_RANGE)) if (o[k] != null) this.p[k] = clampTo(o[k], POCKET_RANGE[k], this.p[k]); if (o.bpm > 0) this.bpm = +o.bpm; if (Number.isFinite(o.origin)) this.origin = o.origin; this.table = pocketTable(this.p); this.step = -2; }
  process(l, r, a, b, n) { const per = this.bpm / 60 / this.sr, B = this.buf, M = this.mask; for (let i = 0; i < n; i++) { const pos = (this.frame + i) * per - this.origin * this.bpm / 60, k = stepAt(pos);
      if (k !== this.step) { const jump = this.step === -1; this.step = k; for (let j = 0; j < 3; j++) { const d = Math.round(this.table[j][k] * this.sr / 1000); if (d !== this.to[j]) { if (this.x[j] >= 1 && !jump) { this.from[j] = this.to[j]; this.x[j] = 0; } else if (jump) this.from[j] = d; this.to[j] = d; } } }
      let yl = 0, yr = 0; this.w = (this.w + 1) & M; const w = this.w; for (let c = 0; c < 2; c++) { const x = finite(c ? r[i] : l[i]), lo = (this.lo[c] += this.kl * (x - this.lo[c])), mi = (this.mi[c] += this.kh * (x - lo - this.mi[c])); if (Math.abs(lo) < 1e-25) this.lo[c] = 0; if (Math.abs(mi) < 1e-25) this.mi[c] = 0; B[c][w] = lo; B[2 + c][w] = mi; B[4 + c][w] = x - lo - mi; }
      for (let j = 0; j < 3; j++) { const t = this.x[j]; let p = B[2 * j][(w - this.to[j]) & M], q = B[2 * j + 1][(w - this.to[j]) & M]; if (t < 1) { const g = 0.5 - 0.5 * Math.cos(Math.PI * t); p = p * g + B[2 * j][(w - this.from[j]) & M] * (1 - g); q = q * g + B[2 * j + 1][(w - this.from[j]) & M] * (1 - g); this.x[j] = Math.min(1, t + this.fade); } const e = Math.abs(p); this.env[j] += (e > this.env[j] ? 0.02 : 0.0002) * (e - this.env[j]); yl += p; yr += q; }
      a[i] = safe(yl); b[i] = safe(yr); } this.frame += n; }
  meter() { return { step: this.step, env: [...this.env] }; } }
export const renderPocket = (x, p = {}, sr = 44100, tail = 0, bpm = 120) => renderThrough(new StereoPocket(sr, { ...p, bpm }), x, tail);
export const pocket = busState({ name: 'pocket', range: POCKET_RANGE, defaults: POCKET_DEFAULTS, amount: (s) => Math.max(s.pocket, s.swing) });
export const POCKET_PRESETS = [
  { name: 'just behind', tags: ['late'], pocket: 0.45, pull: 0.5, elastic: 0.3, swing: 0, lean: 0.7 },
  { name: 'one body', tags: ['tight'], pocket: 0.7, pull: 1, elastic: 0.9, swing: 0.1, lean: 0 },
  { name: 'loose hands', tags: ['loose'], pocket: 1, pull: 0.05, elastic: 1, swing: 0.1, lean: 0.2 },
  { name: 'long short', tags: ['swing'], pocket: 0.3, pull: 0.6, elastic: 0.2, swing: 1, lean: 0.3 },
  { name: 'heavy middle', tags: ['late'], pocket: 1, pull: 0.2, elastic: 0.2, swing: 0, lean: -1 },
  { name: 'top sits back', tags: ['late'], pocket: 1, pull: 0.1, elastic: 0.15, swing: 0.25, lean: 1 },
  { name: 'walking', tags: ['swing'], pocket: 0.6, pull: 0.3, elastic: 0.7, swing: 0.55, lean: -0.4 },
  { name: 'barely there', tags: ['gentle'], pocket: 0.2, pull: 0.7, elastic: 0.6, swing: 0.2, lean: 0.3 } ];
export const POCKET_HELP = { toggle: 'switch pocket. on or off. off means the sound never touches it', draw: 'tap to hear it. drag right to sit further back, drag up to pull the three together', pocket: 'how far behind the beat the parts can sit. beat one never moves', pull: 'how strongly low, middle and top pull on each other. more is tighter', elastic: 'how much the timing breathes inside the bar', swing: 'how long the off beats wait', lean: 'which part sits back. right is the top, left is the middle' };
// three ruled threads, low at the bottom. sixteen faint ticks are the grid, the drops are where the sound lands, the threads between them are the pull.
export function pocketDrawing(p, { seed = 5, w = 900 } = {}) { const t = pocketTable(p), r = pen(seed), gap = w / 17.3, x = (k) => gap * (0.77 + k); return { ticks: Array.from({ length: STEPS }, (_, k) => x(k)), lanes: [2, 1, 0].map((lane, row) => ({ lane, y: 42 + row * 54, drops: t[lane].map((ms, k) => ({ x: x(k) + ms / CAP_MS * gap * 0.92, off: ms, r: (k % 4 === 0 ? 5 : k % 2 ? 2.4 : 3.5) * (0.85 + 0.3 * r()) * Math.min(1, 0.55 + w / 2000) })) })), pull: p.pull, together: t.together }; }
