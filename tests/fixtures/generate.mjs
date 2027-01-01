// generates the test fixtures with exact ground truth. no copyrighted audio, never real beats or voice.
// output: tests/out/fixtures/*.wav + ground-truth.json. deterministic (seeded noise).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../out/fixtures'); fs.mkdirSync(out, { recursive: true });
const SR = 44100, BPM = 120, BEAT = 60 / BPM, BARS = 4, N = Math.round(SR * BEAT * 4 * BARS);
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;
const buf = (n = N) => new Float32Array(n);
function kick(b, t0) { const s = Math.round(t0 * SR); for (let i = 0; i < 0.3 * SR && s + i < b.length; i++) { const t = i / SR; b[s + i] += Math.sin(2 * Math.PI * (50 * t + 70 * (1 - Math.exp(-30 * t)) / 30)) * Math.exp(-9 * t) * 0.9; } }
function hat(b, t0) { const s = Math.round(t0 * SR); let p = 0; for (let i = 0; i < 0.05 * SR && s + i < b.length; i++) { const x = rnd(); b[s + i] += (x - p) * Math.exp(-80 * i / SR) * 0.25; p = x; } }
function snare(b, t0) { const s = Math.round(t0 * SR); for (let i = 0; i < 0.18 * SR && s + i < b.length; i++) { const t = i / SR; b[s + i] += (rnd() * 0.5 + Math.sin(2 * Math.PI * 190 * t) * 0.4) * Math.exp(-20 * t) * 0.6; } }
function bass(b, t0, len, hz) { const s = Math.round(t0 * SR), n = Math.round(len * SR); for (let i = 0; i < n && s + i < b.length; i++) { const t = i / SR, e = Math.min(1, i / 200) * Math.min(1, (n - i) / 400); b[s + i] += Math.sin(2 * Math.PI * hz * t) * 0.45 * e + Math.sin(2 * Math.PI * hz * 2 * t) * 0.08 * e; } }
function drums() { const b = buf(); for (let bar = 0; bar < BARS; bar++) for (let k = 0; k < 4; k++) { const t = (bar * 4 + k) * BEAT; if (k % 2 === 0) kick(b, t); else snare(b, t); hat(b, t); hat(b, t + BEAT / 2); } return b; }
function full() { const b = drums(); const hz = (m) => 440 * 2 ** ((m - 69) / 12); const line = [33, 33, 36, 40, 33, 33, 31, 36]; // a1 a1 c2 e2 | a1 a1 g1 c2 (a minor, 8th notes)
  for (let bar = 0; bar < BARS; bar++) for (let k = 0; k < 8; k++) bass(b, (bar * 8 + k) * BEAT / 2, BEAT / 2 * 0.9, hz(line[k])); return b; }
function vocal() { const b = buf(SR * 3); for (let i = 0; i < b.length; i++) { const t = i / SR, ph = t + 0.004 / (2 * Math.PI * 5.5) * (1 - Math.cos(2 * Math.PI * 5.5 * t)); let v = 0; for (let h = 1; h <= 12; h++) v += Math.sin(2 * Math.PI * 220 * h * ph) / h * (h === 3 || h === 4 ? 2 : 1); b[i] = v * 0.12 * Math.min(1, t * 10) * Math.min(1, (3 - t) * 10); } return b; }
function sweep() { const n = SR * 4, b = buf(n), f0 = 20, f1 = 20000, L = Math.log(f1 / f0); for (let i = 0; i < n; i++) { const t = i / SR, T = 4; b[i] = Math.sin(2 * Math.PI * f0 * T / L * (Math.exp(t / T * L) - 1)) * 0.5; } return b; }
function wav(b, sr = SR) { const d = Buffer.alloc(44 + b.length * 2); d.write('RIFF', 0); d.writeUInt32LE(36 + b.length * 2, 4); d.write('WAVEfmt ', 8); d.writeUInt32LE(16, 16); d.writeUInt16LE(1, 20); d.writeUInt16LE(1, 22);
  d.writeUInt32LE(sr, 24); d.writeUInt32LE(sr * 2, 28); d.writeUInt16LE(2, 32); d.writeUInt16LE(16, 34); d.write('data', 36); d.writeUInt32LE(b.length * 2, 40);
  for (let i = 0; i < b.length; i++) d.writeInt16LE(Math.round(Math.max(-1, Math.min(1, b[i])) * 32767), 44 + i * 2); return d; }
const w = (n, b) => fs.writeFileSync(path.join(out, n), wav(b));
const norm = (b, pk = 0.8) => { let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); for (let i = 0; i < b.length; i++) b[i] *= pk / m; return b; };
w('beat-120bpm-aminor.wav', norm(full())); w('drums-only.wav', norm(drums())); w('vocal-sustained-a3.wav', vocal()); w('silence.wav', buf(SR * 2)); w('sweep.wav', sweep());
fs.writeFileSync(path.join(out, 'corrupt.wav'), Buffer.concat([Buffer.from('RIFF\xff\xff\xff\xffWAVEfmt ', 'latin1'), Buffer.from(Array.from({ length: 200 }, (_, i) => (i * 37) & 255))]));
const tracks = Array.from({ length: 200 }, (_, i) => ({ id: `part-${i}`, instrument: 'tear', kind: 'midi', bars: 4, clips: [{ startBar: 0, bars: 4, notes: Array.from({ length: 64 }, (_, k) => ({ note: 33 + (k % 12), startBeat: k / 4, beats: 0.25, velocity: 100 })) }] }));
fs.writeFileSync(path.join(out, 'huge-session.json'), JSON.stringify({ inkseamSession: 1, name: 'huge', tempo: 120, timeSignature: [4, 4], key: { root: 'a', scale: 'minor', confidence: 1 }, beat: null, tracks, markers: [] }));
fs.writeFileSync(path.join(out, 'ground-truth.json'), JSON.stringify({ sampleRate: SR, bpm: BPM, bars: BARS, durationSec: N / SR, key: { root: 'a', scale: 'minor' }, 'drums-only': { key: null }, vocal: { hz: 220 }, sweep: { from: 20, to: 20000, sec: 4 }, silence: { sec: 2 }, hugeSessionTracks: 200 }, null, 1));
console.log('fixtures written to', out);
