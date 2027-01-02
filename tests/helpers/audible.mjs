// audibility: does a render make sound a phone can actually play? rms overall, and rms above ~160 hz (a phone speaker rolls off below that).
export function hp(x, sr, fc = 160) { const a = Math.exp(-2 * Math.PI * fc / sr); const y = new Float32Array(x.length); let p = 0, q = 0; const o = new Float32Array(x.length); // two one-pole high-passes in series (12 db/oct)
  for (let i = 0; i < x.length; i++) { y[i] = a * (p + x[i] - (i ? x[i - 1] : 0)); p = y[i]; } let p2 = 0; for (let i = 0; i < x.length; i++) { o[i] = a * (p2 + y[i] - (i ? y[i - 1] : 0)); p2 = o[i]; } return o; }
const rms = (x, a, b) => { let e = 0; for (let i = a; i < b; i++) e += x[i] * x[i]; return Math.sqrt(e / Math.max(1, b - a)); };
export function audible(x, sr, { from = 0, len = Math.floor(sr * 0.4) } = {}) { const b = Math.min(x.length, from + len), total = rms(x, from, b), hi = rms(hp(x, sr), from, b); return { total, hi, totalDb: 20 * Math.log10(total + 1e-9), hiDb: 20 * Math.log10(hi + 1e-9) }; }
