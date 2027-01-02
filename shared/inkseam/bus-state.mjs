// bus panels, shared state: one implementation for bloom. pocket. peel. unmix. each panel file holds its own maths, ranges and presets and calls busState() for everything else.
// same contract as the utility panels: starts bypassed, true bypass (no node in the path), levels clamped, snapshot and preset files round-trip.
import { defaultPanelState, setSlot, routeFor } from './panels.mjs';
const state = defaultPanelState(); const num = (v, d) => (v === '' || v == null || !Number.isFinite(+v) ? d : +v);
export const clampTo = (v, [lo, hi], d = lo) => Math.min(hi, Math.max(lo, num(v, d)));
// range: { key: [lo, hi] }, whole: keys that are whole numbers, amount(s): 0 when the settings do nothing, wake: what to set if it is switched on while doing nothing.
export function busState({ name, range, defaults, whole = [], amount, wake }) { const subs = new Set(), keys = Object.keys(range), slot = () => state.bus.find((s) => s.name === name);
  const clean = (p) => { const o = {}; for (const k of keys) if (p[k] != null) { o[k] = clampTo(p[k], range[k], defaults[k]); if (whole.includes(k)) o[k] = Math.round(o[k]); } return o; };
  const params = () => Object.fromEntries(keys.map((k) => [k, slot()[k]])); Object.assign(slot(), { ...defaults, bypass: true }); slot().amount = amount(slot());
  const set = (patch) => { const n = clean(patch); if (patch.bypass != null) n.bypass = !!patch.bypass; setSlot(state, 'bus', name, n); slot().amount = amount(slot()); subs.forEach((f) => f({ ...slot() })); return { ...slot() }; };
  return { name, range, defaults, keys, slot: () => ({ ...slot() }), set, params, route: () => routeFor(slot()),
    toggle: (on = slot().bypass) => { if (on && !slot().amount) set(wake || defaults); return set({ bypass: !on }); },
    onChange: (f) => { subs.add(f); return () => subs.delete(f); }, snapshot: () => ({ on: !slot().bypass, ...params() }), apply: (s) => (s ? set({ ...clean(s), bypass: !s.on }) : { ...slot() }),
    parse(text) { const p = JSON.parse(text); if (!p || typeof p !== 'object' || Array.isArray(p) || !keys.some((k) => Number.isFinite(p[k])) || (p.panel && p.panel !== name)) throw new Error(`not a ${name}. preset`); return { name: String(p.name || 'untitled').slice(0, 60), tags: Array.isArray(p.tags) ? p.tags.map(String) : [], ...defaults, ...clean(p) }; } }; }
// a transparent ceiling: nothing below 0.95 is touched, nothing ever passes 1, and a broken sample becomes silence.
export const safe = (y) => { if (!Number.isFinite(y)) return 0; const a = Math.abs(y); return a < 1e-20 ? 0 : a <= 0.95 ? y : Math.sign(y) * (0.95 + 0.05 * Math.tanh((a - 0.95) / 0.05)); };
export const finite = (x) => (Number.isFinite(x) ? x : 0);
// render a mono or stereo signal through a stage. returns [left, right].
export function renderThrough(stage, x, tail = 0) { const [l, r] = Array.isArray(x) ? [x[0], x[1] || x[0]] : [x, x], n = l.length + tail, a = new Float32Array(n), b = new Float32Array(n), o1 = new Float32Array(n), o2 = new Float32Array(n); a.set(l); b.set(r);
  for (let p = 0; p < n; p += 128) { const m = Math.min(128, n - p); stage.process(a.subarray(p, p + m), b.subarray(p, p + m), o1.subarray(p, p + m), o2.subarray(p, p + m), m); } return [o1, o2]; }
// seeded pen wobble for the drawings, so a drawing is the same hand every time and never uses Math.random.
export const pen = (seed = 1) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
