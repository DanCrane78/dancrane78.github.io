// torn-sheet graphic, matched to the sound. pure geometry here (testable); drawing is in tear.mjs.
// mapping, one to one with the audio params: cutoff = where the tear runs (height), res = how ragged (midpoint-displacement roughness),
// drive = paper fibre fuzz along the edge, sub = how far the under-sheet shows below the tear, env = how deep the bite goes.
const hash = (p) => { let h = 2166136261; for (const k of Object.keys(p).sort()) { const s = k + p[k]; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } } return h >>> 0; };
const mul = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// edgeProfile -> n heights in 0..1 (0 = top). midpoint displacement, roughness exponent from res, centre line from cutoff.
export function edgeProfile(p, n = 64) {
  const r = mul(hash(p)), pts = new Float32Array(n + 1), rough = 0.35 + 0.5 * Math.min(1, p.res ?? 0.5), centre = 0.75 - 0.5 * Math.min(1, Math.log2((p.cutoff ?? 300) / 60) / 6.1);
  pts[0] = centre + (r() - 0.5) * 0.1; pts[n] = centre + (r() - 0.5) * 0.1; let amp = 0.22 * (0.4 + (p.env ?? 0.5));
  for (let step = n; step > 1; step >>= 1, amp *= rough + 0.15) for (let i = step >> 1; i < n; i += step) pts[i] = (pts[i - (step >> 1)] + pts[i + (step >> 1)]) / 2 + (r() - 0.5) * 2 * amp;
  return Array.from(pts, (v) => Math.min(0.95, Math.max(0.05, Math.round(v * 1e4) / 1e4)));
}
