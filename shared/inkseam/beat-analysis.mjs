// beat strip analysis (PAR-03/04). pure functions, no dom: the same numbers in every instrument and in node tests.
// clean-room: onset envelope + autocorrelation for tempo; fft chroma + published krumhansl-kessler tonal profiles (facts) for key.
export const TEMPO_RANGE = [70, 180];
const NOTE = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
// published key profiles (krumhansl and kessler 1982), used as facts. index 0 = tonic.
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
export const KEY_THRESHOLDS = { minCorrelation: 0.6, minPeakiness: 0.3 }; // below either = "no key heard"

export function mono(channels) { if (channels.length === 1) return channels[0]; const n = channels[0].length, o = new Float32Array(n); for (const c of channels) for (let i = 0; i < n; i++) o[i] += c[i] / channels.length; return o; }
const rms = (x) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / (x.length || 1)); };
export const isSilent = (x) => rms(x) < 1e-4;

// tempo. returns { bpm, confidence 0..1, alternatives:[half,double], beatOffsetSec } or { bpm:null } when nothing rhythmic is heard.
export function detectTempo(x, sr) {
  if (isSilent(x) || x.length < sr * 2) return { bpm: null, confidence: 0, alternatives: [], reason: isSilent(x) ? 'silence' : 'too short' };
  const hop = Math.round(sr / 200), fps = sr / hop, n = Math.floor(x.length / hop), env = new Float32Array(n);
  let prev = 0; for (let f = 0; f < n; f++) { let e = 0; for (let i = 0; i < hop; i++) { const v = x[f * hop + i]; e += v * v; } e = Math.log1p(1000 * Math.sqrt(e / hop)); env[f] = Math.max(0, e - prev); prev = e; }
  let mean = 0; for (const v of env) mean += v; mean /= n; for (let i = 0; i < n; i++) env[i] = Math.max(0, env[i] - mean);
  const lagMin = Math.floor(fps * 60 / TEMPO_RANGE[1]), lagMax = Math.ceil(fps * 60 / TEMPO_RANGE[0]), acf = new Float32Array(lagMax * 2 + 3);
  for (let l = 1; l < acf.length && l < n / 2; l++) { let s = 0; for (let i = 0; i + l < n; i++) s += env[i] * env[i + l]; acf[l] = s / (n - l); }
  if (!(acf[0] = env.reduce((a, v) => a + v * v, 0) / n)) return { bpm: null, confidence: 0, alternatives: [], reason: 'no onsets' };
  const score = (l) => acf[l] + 0.5 * (acf[l * 2] || 0) + 0.25 * (acf[l * 4] || 0); let best = lagMin, bs = -1; const all = [];
  for (let l = lagMin; l <= lagMax; l++) { const s = score(l); all.push(s); if (s > bs) { bs = s; best = l; } }
  const a = score(best - 1), b = bs, c = score(best + 1), d = a - 2 * b + c, off = d ? 0.5 * (a - c) / d : 0; // parabolic refine
  const bpm = 60 * fps / (best + Math.max(-0.5, Math.min(0.5, off))); const sorted = [...all].sort((p, q) => p - q), med = sorted[sorted.length >> 1];
  const confidence = Math.max(0, Math.min(1, (bs - med) / (bs + 1e-9)));
  const round = (v) => Math.round(v * 10) / 10; const alts = [bpm / 2, bpm * 2].filter((v) => v >= 20 && v <= 400).map(round);
  return { bpm: round(bpm), confidence: Math.round(confidence * 100) / 100, alternatives: alts };
}

function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) {
    const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
    re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } }

export function chroma(x, sr, size = 32768) {
  const c = new Float64Array(12), re = new Float64Array(size), im = new Float64Array(size), win = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / size));
  const lo = Math.ceil(45 * size / sr), hi = Math.floor(1500 * size / sr);
  for (let s = 0; s + size <= x.length; s += size) { for (let i = 0; i < size; i++) { re[i] = x[s + i] * win[i]; im[i] = 0; } fft(re, im);
    for (let k = lo; k <= hi; k++) { const hz = k * sr / size, m = Math.hypot(re[k], im[k]), midi = 69 + 12 * Math.log2(hz / 440), pc = ((Math.round(midi) % 12) + 12) % 12, dev = Math.abs(midi - Math.round(midi)); if (dev < 0.35) c[pc] += m * m * (1 - dev / 0.35) / Math.sqrt(hz); } }
  return c;
}
const corr = (a, b) => { const ma = a.reduce((s, v) => s + v, 0) / a.length, mb = b.reduce((s, v) => s + v, 0) / b.length; let n = 0, da = 0, db = 0; for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return n / Math.sqrt(da * db || 1); };
// key. returns { key:{root,scale}|null, confidence, alternatives:[{root,scale,score}], reason }.
export function detectKey(x, sr) {
  if (isSilent(x)) return { key: null, confidence: 0, alternatives: [], reason: 'silence' };
  const c = chroma(x, sr), tot = c.reduce((s, v) => s + v, 0); if (!tot) return { key: null, confidence: 0, alternatives: [], reason: 'no pitched content' };
  const p = Array.from(c, (v) => v / tot), top3 = [...p].sort((a, b) => b - a).slice(0, 3).reduce((s, v) => s + v, 0), peaky = (top3 - 0.25) / 0.75; // 0 flat .. 1 single pitch
  const cands = []; for (let r = 0; r < 12; r++) for (const [scale, prof] of [['major', MAJOR], ['minor', MINOR]]) cands.push({ root: NOTE[r], scale, score: corr(p, prof.map((_, i) => prof[(i - r + 12) % 12])) });
  cands.sort((a, b) => b.score - a.score); const top = cands[0], conf = Math.max(0, Math.min(1, (top.score - 0.3) / 0.6)); const alternatives = cands.slice(1, 4).map((k) => ({ ...k, score: Math.round(k.score * 100) / 100 }));
  const heard = top.score >= KEY_THRESHOLDS.minCorrelation && peaky >= KEY_THRESHOLDS.minPeakiness;
  return { key: heard ? { root: top.root, scale: top.scale } : null, confidence: heard ? Math.round(conf * 100) / 100 : 0, alternatives: heard ? alternatives : [], reason: heard ? 'ok' : 'no key heard', debug: { score: top.score, peaky } };
}
export function analyse(channels, sr) { const x = mono(channels); return { tempo: detectTempo(x, sr), key: detectKey(x, sr), seconds: x.length / sr, peaks: peaks(x, 600) }; }
export function peaks(x, n) { const o = new Float32Array(n), step = x.length / n; for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.floor(i * step), e = Math.floor((i + 1) * step); j < e; j++) m = Math.max(m, Math.abs(x[j])); o[i] = m; } return o; }
