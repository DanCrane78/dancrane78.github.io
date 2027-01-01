// ink-drop splodge, seeded and deterministic (no Math.random in render). geometry only: the page draws it. v3 look is Dan-approved, kept.
export const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const prng = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// one splodge: irregular rim (seeded radius wobble), tendrils, satellites. crush breaks the rim into steps and adds satellites; crush 0 is the smooth pre-crush drawing.
export function splodge({ seed, x, y, size = 1, crush = 0, tendrils = 5 }) { const r = prng(hash(`${seed}:${x.toFixed(2)}:${y.toFixed(2)}`)); const R = 14 * size, N = 40; const rim = [];
  const step = crush > 0 ? Math.max(1, Math.round(N / (4 + (1 - crush) * 36))) : 1; let held = 1;
  for (let i = 0; i < N; i++) { if (i % step === 0) held = 0.72 + r() * 0.5; const w = crush > 0 ? held : 0.72 + r() * 0.5; const a = (i / N) * 2 * Math.PI; rim.push([x + Math.cos(a) * R * w, y + Math.sin(a) * R * w]); }
  const tends = Array.from({ length: tendrils }, () => { const a = r() * 2 * Math.PI, L = R * (0.8 + r() * 1.4); return { x0: x + Math.cos(a) * R * 0.8, y0: y + Math.sin(a) * R * 0.8, x1: x + Math.cos(a) * (R + L), y1: y + Math.sin(a) * (R + L), bend: (r() - 0.5) * 0.6 }; });
  const sats = Array.from({ length: Math.round(3 + crush * 14) }, () => { const a = r() * 2 * Math.PI, d = R * (1.4 + r() * 2.2); return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, r: 0.45 + r() * 0.35 }; });
  return { rim, tends, sats, heart: { x: x + (r() - 0.5) * R * 0.3, y: y + (r() - 0.5) * R * 0.3, r: R * 0.32 } }; }
