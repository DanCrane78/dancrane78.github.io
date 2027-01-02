// stone's step grid: eight drums by n steps. state and timing only, no dom and no audio, so the export and the tests read exactly what is played.
import { PADS } from './kit.mjs';
export const LEVELS = [0, 58, 96, 124]; export const LEVEL_WORDS = ['off', 'soft', 'plain', 'hard']; export const BARS = [1, 2, 4], SLOTS = ['a', 'b', 'c', 'd'], SWING = [24, 36];
// swing, the way the classic sampling drum machines count it: a beat is 96 ticks, so a pair of sixteenths is 48. straight puts the second one on tick 24 (50%).
// each press moves it one tick later, to 32 (67%, a triplet) and 36 (75%) at most. on eighths the same share is taken of the whole beat and the sixteenths between follow it.
export const swingPercent = (ticks) => Math.round(ticks / 48 * 100);
const clampInt = (v, lo, hi, d) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
export const blank = (steps = 16, bars = 1) => ({ steps, bars, metre: [4, 4], swing: 24, swingOn: 16, cells: PADS.map(() => new Array(steps * bars).fill(0)), name: '' });
// one grid of untrusted json -> a whole grid. anything damaged is dropped, never thrown.
export function readSlot(x) { if (!x || typeof x !== 'object') return blank(); const m = Array.isArray(x.metre) && x.metre.length === 2 ? [clampInt(x.metre[0], 1, 32, 4), [2, 4, 8, 16].includes(x.metre[1]) ? x.metre[1] : 4] : [4, 4], steps = m[0] * 16 / m[1]; if (!Number.isInteger(steps) || steps < 2 || steps > 32) return blank();
  const bars = BARS.includes(x.bars) ? x.bars : 1, s = blank(steps, bars); s.metre = m; s.name = String(x.name || '').slice(0, 40); s.swing = clampInt(x.swing ?? 24, SWING[0], SWING[1], 24); s.swingOn = x.swingOn === 8 ? 8 : 16; PADS.forEach((_, r) => { for (let c = 0; c < steps * bars; c++) s.cells[r][c] = clampInt(x.cells?.[r]?.[c], 0, 3, 0); }); return s; }
export class StepGrid {
  constructor() { this.slots = SLOTS.map(() => blank()); this.cur = 0; this.mute = PADS.map(() => false); this.listeners = new Set(); }
  get s() { return this.slots[this.cur]; } get length() { return this.s.steps * this.s.bars; } get beats() { return this.length / 4; } get hits() { return this.s.cells.reduce((a, r) => a + r.filter(Boolean).length, 0); }
  on(f) { this.listeners.add(f); return () => this.listeners.delete(f); } changed() { this.listeners.forEach((f) => f(this)); }
  set(r, c, level) { if (!this.s.cells[r] || c < 0 || c >= this.length) return; this.s.cells[r][c] = clampInt(level, 0, 3, 0); this.s.name = ''; this.changed(); }
  pick(i) { this.cur = clampInt(i, 0, 3, 0); this.changed(); } setMute(r, on) { this.mute[r] = !!on; this.changed(); } setSwing(v) { this.s.swing = clampInt(v, SWING[0], SWING[1], 24); this.changed(); } setSwingOn(v) { this.s.swingOn = v === 8 ? 8 : 16; this.changed(); }
  // longer: the bars already there are repeated. shorter: the later bars are kept until you change something, so going back loses nothing.
  setBars(n) { if (!BARS.includes(n) || n === this.s.bars) return; const s = this.s, old = s.steps * s.bars; s.kept ||= s.cells.map((r) => [...r]); const src = s.kept[0].length >= s.steps * n ? s.kept : s.cells; s.cells = src.map((r) => Array.from({ length: s.steps * n }, (_, i) => r[i % Math.max(old, src === s.kept ? r.length : old)])); s.bars = n; if (src !== s.kept) s.kept = null; this.changed(); }
  clear() { const was = JSON.parse(JSON.stringify(this.s)), i = this.cur; this.slots[i] = Object.assign(blank(this.s.steps, this.s.bars), { metre: this.s.metre, swing: this.s.swing, swingOn: this.s.swingOn }); this.changed(); return () => { this.slots[i] = was; this.cur = i; this.changed(); }; }
  load(slot) { this.slots[this.cur] = readSlot(slot); this.changed(); }
  copyTo(i) { this.slots[i] = JSON.parse(JSON.stringify(this.s)); this.changed(); }
  // when a step sounds, in beats from the start. always a whole number of 96ths of a beat.
  at(c) { const { steps, swing, swingOn } = this.s, bar = Math.floor(c / steps) * steps, i = c - bar; if (swingOn === 16) return (bar + i - (i % 2)) / 4 + (i % 2 ? swing / 96 : 0);
    const mid = swing * 2, t = [0, Math.round(mid / 2), mid, mid + Math.round((96 - mid) / 2)]; return (bar + i - (i % 4)) / 4 + t[i % 4] / 96; }
  column(c) { const o = []; this.s.cells.forEach((row, r) => { if (row[c] && !this.mute[r]) o.push({ pad: r, note: PADS[r].midi, velocity: LEVELS[row[c]] }); }); return o; }
  notes() { const o = []; for (let c = 0; c < this.length; c++) for (const h of this.column(c)) o.push({ note: h.note, startBeat: this.at(c), beats: 0.1, velocity: h.velocity }); return o; }
  take() { return { bars: this.s.bars, beatsPerBar: this.s.steps / 4, timeSig: [...this.s.metre], notes: this.notes() }; }
  toJSON() { return { v: 1, cur: this.cur, mute: this.mute, slots: this.slots.map(({ kept, ...s }) => s) }; }
  restore(x) { if (!x || x.v !== 1 || !Array.isArray(x.slots)) return false; this.slots = SLOTS.map((_, i) => readSlot(x.slots[i])); this.cur = clampInt(x.cur, 0, 3, 0); this.mute = PADS.map((_, i) => !!x.mute?.[i]); this.changed(); return true; }
}
// twelve starting grooves, written by hand for this grid. rows are kick, snare, rim, shut hat, open hat, low tom, high tom, clap. x hard, o plain, - soft.
const ROWS = ['k', 's', 'r', 'h', 'H', 'l', 't', 'c']; const order = { kick: 'k', snare: 's', rim: 'r', 'hat shut': 'h', 'hat open': 'H', 'tom low': 'l', 'tom high': 't', clap: 'c' };
const G = (name, rows, swing = 24, swingOn = 16) => ({ name, swing, swingOn, steps: 16, bars: 1, metre: [4, 4], cells: PADS.map((p) => { const t = rows[order[p.name]] || ''; return Array.from({ length: 16 }, (_, i) => ({ x: 3, o: 2, '-': 1 }[t[i]] || 0)); }) });
export const GROOVES = [
  G('first light', { k: 'x.....o.x.......', s: '....x.......x...', h: 'o.-.o.-.o.-.o.--' }),
  G('on the floor', { k: 'x...x...x...x...', c: '....x.......x...', H: '..o...o...o...o.', h: 'o--.o--.o--.o--.' }),
  G('half step', { k: 'x.........o.....', s: '........x.......', h: 'o.-.o.-.o.-.o-o-', r: '......-.......-.' }, 26),
  G('limp', { k: 'x..o......xo....', s: '....x..-.-..x..-', h: 'o.o.o.o.o.o.o.o.' }, 30),
  G('rim talk', { k: 'x.......o.....o.', r: '...x..x...x..o..', h: '-.-.-.-.-.-.-.-.', c: '............x...' }, 29),
  G('low toms', { k: 'x.......x.......', l: '...o..o.....o.o.', t: '.....-......-..x', h: '..o...o...o...o.' }),
  G('hurry', { k: 'x.o...o..ox.....', s: '....x.......x...', h: 'o.o.ooo.o.o.oooo', H: '..............o.' }),
  G('bare', { k: 'x.........x.....', c: '....x...........', r: '.............o..' }),
  G('rolling', { k: 'x..x..x...x..x..', s: '....x.......x..-', h: 'o-o-o-o-o-o-o-o-' }, 28),
  G('clap back', { k: 'x.....x.........', c: '....x..o....x.o.', H: '..o.......o.....', h: '----.---.---.---' }, 27),
  G('tom walk', { l: 'x..o..x..o..x...', t: '..o..o..o..o..oo', k: 'x.......x.......', r: '....o.......o...' }, 32),
  G('last bar', { k: 'x...o...x.......', s: '....x...--ooxxxx', h: 'o.o.o.o.........', H: '........o.......' }),
]; export { ROWS };
