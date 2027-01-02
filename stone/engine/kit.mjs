// stone. the kit voices: eight small analytic drums, the "stone as was" baseline. original maths (sine sweeps, decaying sines, seeded noise); no samples, no third-party patches.
// with kit-skin blend at zero the instrument plays exactly these buffers and nothing else, so this file is pinned by a checksum in tests/unit/stone.test.mjs. change it and that test says so.
export const PADS = [
  { id: 'kick', name: 'kick', midi: 36, f0: 58, rc: 9, t60: 0.55, tc: 0.0035, wires: false },
  { id: 'snare', name: 'snare', midi: 38, f0: 185, rc: 8, t60: 0.22, tc: 0.0012, wires: true },
  { id: 'rim', name: 'rim', midi: 37, f0: 520, rc: 5, t60: 0.08, tc: 0.0005, wires: true },
  { id: 'hatc', name: 'hat shut', midi: 42, f0: 1250, rc: 4, t60: 0.07, tc: 0.0004, wires: false },
  { id: 'hato', name: 'hat open', midi: 46, f0: 1050, rc: 4, t60: 0.4, tc: 0.0004, wires: false },
  { id: 'tomlo', name: 'tom low', midi: 45, f0: 98, rc: 8, t60: 0.45, tc: 0.0025, wires: true },
  { id: 'tomhi', name: 'tom high', midi: 50, f0: 150, rc: 7, t60: 0.38, tc: 0.002, wires: true },
  { id: 'clap', name: 'clap', midi: 39, f0: 900, rc: 5, t60: 0.2, tc: 0.0006, wires: false },
];
const TAU = 2 * Math.PI;
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2147483648 - 1; }; }
const LENGTH = { kick: 0.7, snare: 0.4, rim: 0.12, hatc: 0.15, hato: 0.6, tomlo: 0.6, tomhi: 0.5, clap: 0.35 };
const cache = new Map();
// one unit-velocity buffer per pad and sample rate. peak normalised to 0.8.
export function kitBuffer(id, sr = 44100) {
  const key = id + '@' + sr; if (cache.has(key)) return cache.get(key);
  const n = Math.round(LENGTH[id] * sr), b = new Float32Array(n), r = rng(1 + PADS.findIndex((p) => p.id === id) * 7919); let ph = 0, hp = 0, lp = 0, nz = 0;
  for (let i = 0; i < n; i++) { const t = i / sr; let y = 0; nz = r(); const hpn = nz - hp; hp = nz; // hpn: first-difference noise, a gentle high-pass
    if (id === 'kick') { ph += TAU * (46 + 120 * Math.exp(-t / 0.028)) / sr; y = Math.sin(ph) * Math.exp(-t / 0.17) + 0.35 * nz * Math.exp(-t / 0.002); }
    else if (id === 'snare') y = 0.6 * (Math.sin(TAU * 185 * t) * Math.exp(-t / 0.07) + 0.5 * Math.sin(TAU * 330 * t) * Math.exp(-t / 0.05)) + 0.8 * hpn * Math.exp(-t / 0.09);
    else if (id === 'rim') y = Math.sin(TAU * 1700 * t) * Math.exp(-t / 0.006) + 0.6 * Math.sin(TAU * 480 * t) * Math.exp(-t / 0.012) + 0.4 * nz * Math.exp(-t / 0.0015);
    else if (id === 'hatc' || id === 'hato') { let m = 0; for (const k of [1, 1.37, 1.73, 2.11, 2.59, 3.07]) m += Math.sign(Math.sin(TAU * 410 * k * t)); y = (0.22 * m + 0.9 * hpn) * Math.exp(-t / (id === 'hatc' ? 0.028 : 0.16)); }
    else if (id === 'tomlo' || id === 'tomhi') { const f = id === 'tomlo' ? 96 : 148; ph += TAU * (f * (1 + 0.6 * Math.exp(-t / 0.04))) / sr; y = Math.sin(ph) * Math.exp(-t / 0.15) + 0.2 * nz * Math.exp(-t / 0.004); }
    else if (id === 'clap') { const g = Math.exp(-t / 0.004) + (t > 0.011 ? Math.exp(-(t - 0.011) / 0.004) : 0) + (t > 0.022 ? Math.exp(-(t - 0.022) / 0.004) : 0) + 0.5 * Math.exp(-t / 0.08); lp += 0.35 * (nz - lp); y = (lp * 2.4 + 0.3 * hpn) * g; }
    b[i] = y; }
  let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(b[i])); const g = 0.8 / (pk || 1); for (let i = 0; i < n; i++) b[i] *= g; cache.set(key, b); return b;
}
export const kitGain = (vel) => 0.25 + 0.75 * Math.min(1, Math.max(0.05, vel / 127));
export const padOfNote = (note) => { const i = PADS.findIndex((p) => p.midi === note); return i; };
// master clip shared by the baseline and the instrument, so the null test compares like with like.
export const clip = (x) => (x > 1.5 ? 1.5 : x < -1.5 ? -1.5 : x);
// the pure baseline: what stone was before the skin existed. notes [{note,startBeat,beats,velocity}]. same length and tail folding as the instrument's render.
export function renderKitNotes(notes, { bpm = 120, bars = 1, sr = 44100, beatsPerBar = 4, fold = true } = {}) {
  const spb = 60 / bpm * sr, n = Math.round(bars * beatsPerBar * spb), tailN = fold ? Math.round(sr * 3) : 0, out = new Float32Array(n + tailN);
  for (const x of notes) { const pi = padOfNote(x.note); if (pi < 0) continue; const b = kitBuffer(PADS[pi].id, sr), g = kitGain(x.velocity ?? 100), at = Math.round(x.startBeat * spb); for (let i = 0; i < b.length && at + i < out.length; i++) out[at + i] += b[i] * g; }
  for (let i = 0; i < out.length; i++) out[i] = clip(out[i]);
  if (!fold) return out; const r = out.slice(0, n); for (let i = 0; i < tailN; i++) r[i % n] += out[n + i]; return r;
}
