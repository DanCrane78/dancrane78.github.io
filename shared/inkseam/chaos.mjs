// chaos. the fourth shared rack effect, and the only one that makes no sound of its own: a chaotic attractor (lorenz, rossler or chua) that slowly moves other controls.
// one shared implementation. the rack (rack.mjs) asks modulate() for the params it sends to shift., diffuse. and space., and any instrument can register a macro.
// maths: the published ode systems, integrated here with fixed-step runge-kutta 4. original code, no samples, no proprietary source.
//   lorenz 1963:  x' = s(y-x), y' = x(r-z)-y, z' = xy-bz          (s=10, r=28, b=8/3)
//   rossler 1976: x' = -y-z,  y' = x+ay,      z' = b+z(x-c)       (a=b=0.2, c=5.7)
//   chua 1983, dimensionless: x' = k(y-x-f(x)), y' = x-y+z, z' = -by, f(x) = m1 x + (m0-m1)(|x+1|-|x-1|)/2   (k=15.6, b=28, m0=-8/7, m1=-5/7)
import { busSnapshot, applyBusSnapshot } from './bus.mjs';
import { tilesSnapshot, applyTilesSnapshot } from './tiles.mjs';
import { magnetSnapshot, applyMagnetSnapshot } from './magnet.mjs';
import { throatSnapshot, applyThroatSnapshot } from './throat.mjs';
import { placeSnapshot, applyPlaceSnapshot } from './place.mjs';
import { SHIFT_RANGE, DIFFUSE_RANGE, SPACE_RANGE, rackSnapshot, applySnapshot } from './effects.mjs';
const clampN = (v, lo, hi, d) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : d));
export const CHAOS_RANGE = { rate: [0.05, 4], depth: [0, 1], smooth: [0.05, 2] };
export const CHAOS_DEFAULTS = { system: 'lorenz', rate: 0.5, depth: 0.5, smooth: 0.3 };
export const H = 0.005; // model-time step, fixed, so the shape is the same at any sample rate or frame rate
export const SYSTEMS = {
  lorenz: { label: 'lorenz', x0: [1, 1, 1], scale: [18, 24, 14], mid: [0, 0, 23], f: ([x, y, z]) => [10 * (y - x), x * (28 - z) - y, x * y - (8 / 3) * z], speed: 1 },
  rossler: { label: 'rossler', x0: [1, 1, 0.5], scale: [11, 11, 8], mid: [1, -1, 4], f: ([x, y, z]) => [-y - z, x + 0.2 * y, 0.2 + z * (x - 5.7)], speed: 5 },
  chua: { label: 'chua', x0: [0.7, 0, 0], scale: [2.6, 0.5, 3.6], mid: [0, 0, 0], f: ([x, y, z]) => { const g = -5 / 7 * x + (-8 / 7 + 5 / 7) * 0.5 * (Math.abs(x + 1) - Math.abs(x - 1)); return [15.6 * (y - x - g), x - y + z, -28 * y]; }, speed: 1 },
};
export class Attractor {
  constructor(system = 'lorenz', seed = 1) { this.sys = SYSTEMS[system] || SYSTEMS.lorenz; this.name = SYSTEMS[system] ? system : 'lorenz'; this.seed = seed; this.reset(); }
  reset() { const k = 1e-3 * ((this.seed * 2654435761 >>> 0) % 1000) / 1000; this.s = this.sys.x0.map((v, i) => v + k * (i + 1)); this.carry = 0; }
  rk4() { const f = this.sys.f, s = this.s, add = (a, b, m) => a.map((v, i) => v + b[i] * m), k1 = f(s), k2 = f(add(s, k1, H / 2)), k3 = f(add(s, k2, H / 2)), k4 = f(add(s, k3, H));
    this.s = s.map((v, i) => v + (H / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])); if (!this.s.every((v) => Number.isFinite(v) && Math.abs(v) < 1e3)) this.reset(); }
  advance(dt, rate) { this.carry += dt * rate * this.sys.speed / H; let n = Math.min(2000, Math.floor(this.carry)); this.carry -= n; this.carry = Math.min(this.carry, 1); while (n-- > 0) this.rk4(); return this.out(); }
  out() { return this.s.map((v, i) => Math.tanh((v - this.sys.mid[i]) / this.sys.scale[i])); } // three axes, each in (-1, 1), never hard clamped
}
// ---- targets: what chaos can move. span is the most one unit of route amount moves it.
export const TARGETS = {
  'shift.hz': { label: 'shift hz', stage: 'shift', key: 'hz', range: SHIFT_RANGE.hz, span: 200 },
  'diffuse.macro': { label: 'diffuse movement', stage: 'diffuse', key: 'macro', range: DIFFUSE_RANGE.macro, span: 0.4 },
  'space.tune': { label: 'space tune', stage: 'space', key: 'tune', range: SPACE_RANGE.tune, octaves: 1.5 },
  'space.ring': { label: 'space ring', stage: 'space', key: 'ring', range: SPACE_RANGE.ring, span: 0.4 },
};
const macros = new Map(); // instruments register their own: { label, range:[lo,hi], get(), set(v) }
export const registerMacro = (id, m) => { macros.set(`macro.${id}`, { ...m, macro: true, span: (m.range[1] - m.range[0]) * 0.25 }); notify(); return () => { macros.delete(`macro.${id}`); notify(); }; };
export const targetList = () => [...Object.entries(TARGETS), ...macros.entries()];
const slot = { bypass: true, ...CHAOS_DEFAULTS, routes: { 'shift.hz': 0, 'diffuse.macro': 0, 'space.tune': 0, 'space.ring': 0 } };
const subs = new Set(); const notify = () => subs.forEach((f) => f(chaosSlot()));
export const onChaosChange = (f) => { subs.add(f); return () => subs.delete(f); };
export const chaosSlot = () => ({ ...slot, routes: { ...slot.routes } });
export function setChaos(patch = {}) { for (const k of ['rate', 'depth', 'smooth']) if (patch[k] != null) slot[k] = clampN(patch[k], ...CHAOS_RANGE[k], CHAOS_DEFAULTS[k]);
  if (patch.system != null && SYSTEMS[patch.system] && patch.system !== slot.system) { slot.system = patch.system; att = new Attractor(slot.system); }
  if (patch.bypass != null) slot.bypass = !!patch.bypass; if (patch.routes) for (const [k, v] of Object.entries(patch.routes)) if (k in TARGETS || k.startsWith('macro.')) slot.routes[k] = clampN(v, -1, 1, 0);
  notify(); return chaosSlot(); }
export const chaosActive = () => !slot.bypass && slot.depth > 0 && Object.values(slot.routes).some((v) => v !== 0);
export const chaosRoute = () => (chaosActive() ? 'process' : 'bypass'); // off, depth 0 or nothing routed: no modulation at all, params pass through untouched
export function toggleChaos(on = slot.bypass) { if (on && !Object.values(slot.routes).some((v) => v !== 0)) setChaos({ routes: { 'shift.hz': 0.5, 'diffuse.macro': 0.5 } }); return setChaos({ bypass: !on }); }
// ---- the running value. main thread, control rate; the rack ticks it. smoothing is a one-pole on the three axes.
let att = new Attractor(slot.system), sm = [0, 0, 0];
export function tick(dt) { if (!chaosActive()) return sm; const raw = att.advance(Math.min(dt, 0.25), slot.rate), a = 1 - Math.exp(-dt / slot.smooth); sm = sm.map((v, i) => v + a * (raw[i] - v)); return sm; }
export const chaosValue = () => sm.slice();
export function resetChaos() { att = new Attractor(slot.system); sm = [0, 0, 0]; }
// modulated params for a rack stage. returns the same object when chaos is off (true bypass); otherwise a copy with offsets, always clamped to the control's own range.
export function modulate(stage, params) { if (!chaosActive()) return params; const out = { ...params }; let i = 0;
  for (const [id, t] of Object.entries(TARGETS)) { const amt = slot.routes[id] || 0, ax = i++ % 3; if (t.stage !== stage || !amt) continue; const base = params[t.key], [lo, hi] = t.range, m = sm[ax] * amt * slot.depth;
    out[t.key] = clampN(t.octaves ? base * 2 ** (m * t.octaves) : base + m * t.span, lo, hi, lo); }
  return out; }
export function modulatedMacros() { let i = 0; const res = []; for (const [id] of Object.entries(TARGETS)) i++; for (const [id, m] of macros) { const amt = slot.routes[id] || 0, ax = i++ % 3; if (!amt || !chaosActive()) continue; res.push([id, m, clampN(m.get() + sm[ax] * amt * slot.depth * m.span, m.range[0], m.range[1], m.get())]); } return res; }
// offline render for tests and the drawing: n control ticks of dt seconds, returns the three smoothed axes.
export function renderChaos(seconds, params = {}, dt = 0.04) { const keep = chaosSlot(), sv = sm; setChaos({ bypass: false, ...params, routes: { 'shift.hz': 1, ...(params.routes || {}) } }); resetChaos(); const out = [];
  for (let t = 0; t < seconds; t += dt) out.push(tick(dt).slice()); setChaos({ ...keep, bypass: keep.bypass }); resetChaos(); sm = sv; return out; }
export const CHAOS_PRESETS = [
  { name: 'slow drift', tags: ['gentle'], system: 'lorenz', rate: 0.15, depth: 0.3, smooth: 1, routes: { 'diffuse.macro': 0.6, 'shift.hz': 0.2 } },
  { name: 'lorenz wander', tags: ['moving'], system: 'lorenz', rate: 0.5, depth: 0.5, smooth: 0.4, routes: { 'shift.hz': 0.5, 'diffuse.macro': 0.5 } },
  { name: 'rossler spiral', tags: ['moving'], system: 'rossler', rate: 0.4, depth: 0.5, smooth: 0.4, routes: { 'space.tune': 0.6, 'space.ring': 0.4 } },
  { name: 'chua jolt', tags: ['edgy'], system: 'chua', rate: 0.8, depth: 0.6, smooth: 0.15, routes: { 'shift.hz': 0.7 } },
  { name: 'tuned wander', tags: ['pitched'], system: 'rossler', rate: 0.25, depth: 0.4, smooth: 0.6, routes: { 'space.tune': 1 } },
  { name: 'everything a little', tags: ['gentle'], system: 'lorenz', rate: 0.3, depth: 0.25, smooth: 0.5, routes: { 'shift.hz': 0.4, 'diffuse.macro': 0.4, 'space.tune': 0.4, 'space.ring': 0.4 } },
  { name: 'fast flutter', tags: ['edgy'], system: 'chua', rate: 2, depth: 0.3, smooth: 0.08, routes: { 'diffuse.macro': 0.5 } },
  { name: 'wide lorenz', tags: ['extreme'], system: 'lorenz', rate: 1.2, depth: 0.9, smooth: 0.2, routes: { 'shift.hz': 1, 'space.ring': 0.5 } },
];
export function parseChaosPreset(text) { const p = JSON.parse(text); if (!p || typeof p !== 'object' || !SYSTEMS[p.system]) throw new Error('not a chaos. preset');
  const routes = {}; for (const [k, v] of Object.entries(p.routes || {})) if (k in TARGETS && Number.isFinite(+v)) routes[k] = clampN(v, -1, 1, 0);
  return { name: String(p.name || 'opened'), tags: Array.isArray(p.tags) ? p.tags.map(String) : [], system: p.system, rate: clampN(p.rate, ...CHAOS_RANGE.rate, CHAOS_DEFAULTS.rate), depth: clampN(p.depth, ...CHAOS_RANGE.depth, CHAOS_DEFAULTS.depth), smooth: clampN(p.smooth, ...CHAOS_RANGE.smooth, CHAOS_DEFAULTS.smooth), routes }; }
export const applyChaosPreset = ({ name, tags, ...p }) => setChaos({ ...p, routes: { 'shift.hz': 0, 'diffuse.macro': 0, 'space.tune': 0, 'space.ring': 0, ...p.routes } });
export const chaosSnapshot = () => ({ on: !slot.bypass, system: slot.system, rate: slot.rate, depth: slot.depth, smooth: slot.smooth, routes: { ...slot.routes } });
export const applyChaosSnapshot = (s) => (s ? setChaos({ system: s.system, rate: s.rate, depth: s.depth, smooth: s.smooth, routes: s.routes, bypass: !s.on }) : chaosSlot());
export const CHAOS_HELP = 'a chaotic attractor, a curve that never repeats, slowly moves the controls you route it to. it makes no sound itself. off means nothing moves';
// the drawing: the attractor's own butterfly (x against z), traced by the same maths, heavier as depth rises. deterministic.
export function chaosDrawing({ system = 'lorenz', rate = 0.5, depth = 0.5, on = false, routes = {} }) { const a = new Attractor(system, 1), pts = []; for (let i = 0; i < 1400; i++) { const v = a.advance(0.02, 1); if (i > 100 && i % 2 === 0) pts.push([v[0], v[2]]); }
  return { system, on, pts, weight: 0.2 + 0.8 * depth, routed: Object.values(routes).filter((v) => v).length, speed: rate }; }
// the whole rack for the session and preset files: shift., diffuse., space. and chaos. together.
export const fullRackSnapshot = () => ({ ...rackSnapshot(), chaos: chaosSnapshot(), tiles: tilesSnapshot(), magnet: magnetSnapshot(), throat: throatSnapshot(), place: placeSnapshot(), ...busSnapshot() });
export function applyFullRackSnapshot(s) { applySnapshot(s); if (s?.chaos) applyChaosSnapshot(s.chaos); if (s?.tiles) applyTilesSnapshot(s.tiles); if (s?.magnet) applyMagnetSnapshot(s.magnet); if (s?.throat) applyThroatSnapshot(s.throat); if (s?.place) applyPlaceSnapshot(s.place); applyBusSnapshot(s); }
