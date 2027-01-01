import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
export const { parseWav } = require('./audio.cjs');
import fs from 'node:fs';
export function readSamples(p) { const b = fs.readFileSync(p); const n = (b.length - 44) / 2; const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = b.readInt16LE(44 + i * 2) / 32768; return a; }
export function goertzel(x, sr, hz) { const w = 2 * Math.PI * hz / sr, c = 2 * Math.cos(w); let s1 = 0, s2 = 0; for (let i = 0; i < x.length; i++) { const s = x[i] + c * s1 - s2; s2 = s1; s1 = s; } return Math.sqrt(s1 * s1 + s2 * s2 - c * s1 * s2) / x.length * 2; }
// minimal onset-envelope autocorrelation tempo estimate, folded into 70..180 bpm. harness sanity only, not the shipped detector.
export function estimateBpm(x, sr) { const hop = 256, n = Math.floor(x.length / hop), env = new Float32Array(n); let prev = 0;
  for (let i = 0; i < n; i++) { let e = 0; for (let j = 0; j < hop; j++) e += x[i * hop + j] ** 2; e = Math.sqrt(e / hop); env[i] = Math.max(0, e - prev); prev = e; }
  let best = 0, bl = 0; for (let bpm = 70; bpm <= 180; bpm += 0.25) { const lag = 60 / bpm * sr / hop; let s = 0; for (let k = 1; k <= 8; k++) { const l = lag * k | 0; if (l >= n) break; for (let i = 0; i + l < n; i++) s += env[i] * env[i + l]; } if (s > best) { best = s; bl = bpm; } } return bl; }
export function expectBarExact(p, { bpm, bars, beatsPerBar = 4 }) { const w = parseWav(p), want = bars * beatsPerBar * 60 / bpm;
  if (Math.abs(w.duration - want) > 0.005) throw new Error(`duration ${w.duration} != ${want}`); if (w.peak > 0.891) throw new Error('peak above -1dbfs');
  if (w.firstTransientSec !== null && w.firstTransientSec > 0.01) throw new Error('first transient off bar line'); return w; }
