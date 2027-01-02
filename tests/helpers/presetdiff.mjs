// preset distinctness: render one note per preset, describe it (log-band spectrum, 8-step envelope, loudness), measure distance in dB.
const dft = (x, sr, f) => { let re = 0, im = 0; const w = 2 * Math.PI * f / sr; for (let i = 0; i < x.length; i++) { re += x[i] * Math.cos(w * i); im += x[i] * Math.sin(w * i); } return Math.hypot(re, im) / x.length; };
export function describe(x, sr, { from = 0, len = Math.floor(sr * 0.5) } = {}) {
  const seg = x.subarray(from, from + len); let e = 0; for (const v of seg) e += v * v; const rms = Math.sqrt(e / seg.length);
  const mid = seg.subarray(Math.floor(len * 0.1), Math.floor(len * 0.1) + 4096);
  const bands = []; for (let f = 50; f < 9000; f *= 1.32) bands.push(20 * Math.log10(dft(mid, sr, f) + 1e-9));
  const mean = bands.reduce((a, b) => a + b, 0) / bands.length; const shape = bands.map((b) => b - mean); // spectral shape, level removed
  const env = []; const n = 8, step = Math.floor(len / n); for (let k = 0; k < n; k++) { let s = 0; for (let i = k * step; i < (k + 1) * step; i++) s += seg[i] ** 2; env.push(10 * Math.log10(s / step + 1e-12)); }
  const em = env[0]; return { shape, env: env.map((v) => v - em), level: 20 * Math.log10(rms + 1e-9) };
}
export function distance(a, b) { let s = 0; for (let i = 0; i < a.shape.length; i++) s += (a.shape[i] - b.shape[i]) ** 2; const sp = Math.sqrt(s / a.shape.length); let t = 0; for (let i = 0; i < a.env.length; i++) t += (a.env[i] - b.env[i]) ** 2; const ev = Math.sqrt(t / a.env.length); return sp + 0.5 * ev + 0.3 * Math.abs(a.level - b.level); }
export function nearPairs(descs, names, min) { const out = []; for (let i = 0; i < descs.length; i++) for (let j = i + 1; j < descs.length; j++) { const d = distance(descs[i], descs[j]); if (d < min) out.push([names[i], names[j], +d.toFixed(2)]); } return out; }
