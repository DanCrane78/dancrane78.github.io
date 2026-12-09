/* tape machine: the sound engine. puts audio through models of old formats.
   runs as a web worker from /tape/, and loads in node for tests (module.exports).
   every stage is plain signal processing on Float32Arrays, seeded so a re-render sounds the same. */
(function (G) {
'use strict';
const TAU = 2 * Math.PI;
const dB = d => Math.pow(10, d / 20);
function rng(seed) { let a = seed >>> 0; return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * r()); }

/* ---------- filters (rbj cookbook biquads) ---------- */
function coef(type, f, q, g, sr) {
  const w = TAU * Math.min(f, sr * .49) / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, g / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'pk') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else if (type === 'ls') { const k = 2 * Math.sqrt(A) * al; b0 = A * ((A + 1) - (A - 1) * c + k); b1 = 2 * A * ((A - 1) - (A + 1) * c); b2 = A * ((A + 1) - (A - 1) * c - k); a0 = (A + 1) + (A - 1) * c + k; a1 = -2 * ((A - 1) + (A + 1) * c); a2 = (A + 1) + (A - 1) * c - k; }
  else { const k = 2 * Math.sqrt(A) * al; b0 = A * ((A + 1) + (A - 1) * c + k); b1 = -2 * A * ((A - 1) + (A + 1) * c); b2 = A * ((A + 1) + (A - 1) * c - k); a0 = (A + 1) - (A - 1) * c + k; a1 = 2 * ((A - 1) - (A + 1) * c); a2 = (A + 1) - (A - 1) * c - k; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
function bq(x, type, f, q, g, sr) {
  if (type === 'lp' && f >= sr * .46) return x;
  if (type === 'hp' && f <= 5) return x;
  const [b0, b1, b2, a1, a2] = coef(type, f, q || Math.SQRT1_2, g || 0, sr);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  return x;
}
/* steep butterworth low and high pass: order 2, 4 or 6 */
const BW = { 2: [.7071], 4: [.5412, 1.3066], 6: [.5176, .7071, 1.9319] };
function lpN(x, f, n, sr) { for (const q of BW[n || 2]) bq(x, 'lp', f, q, 0, sr); return x; }
function hpN(x, f, n, sr) { for (const q of BW[n || 2]) bq(x, 'hp', f, q, 0, sr); return x; }
function eachCh(chs, fn) { chs.forEach(fn); }

/* ---------- helpers ---------- */
function rms(chs) { let s = 0, n = 0; for (const c of chs) { for (let i = 0; i < c.length; i++) s += c[i] * c[i]; n += c.length; } return Math.sqrt(s / Math.max(1, n)); }
function peak(chs) { let p = 0; for (const c of chs) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > p) p = a; } return p; }
function toMono(chs) { if (chs.length < 2) return [chs[0]]; const m = new Float32Array(chs[0].length); for (let i = 0; i < m.length; i++) m[i] = (chs[0][i] + chs[1][i]) * .5; return [m]; }
/* band-limited random wobble with unit spread: white noise through a one-pole low pass */
function slowNoise(n, sr, fc, r) {
  const out = new Float32Array(n), a = 1 - Math.exp(-TAU * fc / sr), norm = 1 / Math.sqrt(a / (2 - a)); let y = 0;
  for (let i = 0; i < n; i++) { y += a * (gauss(r) - y); out[i] = y * norm; }
  return out;
}
function noiseBuf(n, r, lvl) { const b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = gauss(r) * lvl; return b; }
function addTo(chs, buf, gains) { chs.forEach((c, k) => { const g = gains ? gains[k] : 1; for (let i = 0; i < c.length; i++) c[i] += buf[i] * g; }); }

/* ---------- tape: record head saturation ---------- */
/* pre-emphasis lifts the highs before the tape, de-emphasis puts them back after:
   so loud highs saturate first, the way real tape squashes cymbals and esses */
function tapeSat(x, sr, drive, emph, emphF, bias) {
  bq(x, 'hs', emphF, .7, emph, sr);
  const g = drive, tb = Math.tanh(bias), n = 1 / (g * (1 - tb * tb));
  for (let i = 0; i < x.length; i++) x[i] = (Math.tanh(g * x[i] + bias) - tb) * n;
  bq(x, 'hs', emphF, .7, -emph, sr);
  return x;
}

/* ---------- transport: wow, flutter and drift as a varispeed read ---------- */
function transport(chs, sr, o, r) {
  const n = chs[0].length; if (!(o.wow || o.flut || o.drift)) return chs;
  const fl = slowNoise(n, sr, 14, r), dr = slowNoise(n, sr, .08, r), wj = slowNoise(n, sr, .3, r);
  let pw = r() * TAU, pf1 = r() * TAU, pf2 = r() * TAU;
  const wf = o.wowF || .8, ff = o.flutF || 8;
  const pos = new Float64Array(n); let p = 0;
  for (let i = 0; i < n; i++) {
    pw += TAU * wf * (1 + .08 * wj[i]) / sr; pf1 += TAU * ff / sr; pf2 += TAU * ff * 1.73 / sr;
    const dev = (o.wow || 0) * Math.sin(pw) + (o.flut || 0) * (.45 * Math.sin(pf1) + .25 * Math.sin(pf2) + .55 * fl[i]) + (o.drift || 0) * dr[i];
    pos[i] = p; p += 1 + dev;
  }
  return chs.map((c, k) => {
    const off = k === 1 ? (o.az || 0) * sr : 0, out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let t = pos[i] - off; if (t < 1) t = 1; if (t > n - 3) t = n - 3;
      const j = t | 0, f = t - j, y0 = c[j - 1], y1 = c[j], y2 = c[j + 1], y3 = c[j + 2];
      const c1 = .5 * (y2 - y0), c2 = y0 - 2.5 * y1 + 2 * y2 - .5 * y3, c3 = .5 * (y3 - y0) + 1.5 * (y1 - y2);
      out[i] = ((c3 * f + c2) * f + c1) * f + y1;
    }
    return out;
  });
}

/* ---------- dropouts: the oxide thins for a moment, the sound dulls and dips ---------- */
function dropouts(chs, sr, rate, r) {
  if (rate <= 0) return; const n = chs[0].length, d = new Float32Array(n);
  let t = -Math.log(1 - r()) / rate;
  while (t * sr < n) {
    const dur = .008 + Math.pow(r(), 2) * .12, depth = .35 + r() * .6, s = (t * sr) | 0, L = Math.max(8, (dur * sr) | 0);
    for (let k = 0; k < L && s + k < n; k++) { const e = depth * Math.sin(Math.PI * k / L); if (e > d[s + k]) d[s + k] = e; }
    t += -Math.log(1 - r()) / rate;
  }
  const a = 1 - Math.exp(-TAU * 1200 / sr);
  for (const c of chs) { let y = 0; for (let i = 0; i < n; i++) { y += a * (c[i] - y); const e = d[i]; c[i] = c[i] * (1 - e) + y * e * .45; } }
}

/* ---------- vinyl and shellac: clicks, pops, surface noise, rumble ---------- */
function crackle(chs, sr, rate, popRate, lvl, r) {
  const n = chs[0].length;
  const add = (rateHz, big) => {
    if (rateHz <= 0) return; let t = -Math.log(1 - r()) / rateHz;
    while (t * sr < n) {
      const s = (t * sr) | 0, a = lvl * (big ? 2.5 + r() * 4 : .15 + Math.pow(r(), 3) * 2.2) * (r() < .5 ? -1 : 1);
      const tau = (big ? .0006 + r() * .0012 : .00004 + r() * .00022) * sr, L = Math.ceil(tau * 6), pan = r();
      const gl = chs.length > 1 ? 1 - Math.max(0, pan - .5) * 1.4 : 1, gr = 1 - Math.max(0, .5 - pan) * 1.4;
      let ph = 0;
      for (let k = 0; k < L && s + k < n; k++) {
        const e = Math.exp(-k / tau), v = big ? a * e * Math.cos(ph) : a * e * (k === 0 ? 1 : gauss(r) * .6);
        ph += TAU * 180 / sr;
        chs[0][s + k] += v * gl; if (chs[1]) chs[1][s + k] += v * gr;
      }
      t += -Math.log(1 - r()) / rateHz;
    }
  };
  add(rate, false); add(popRate, true);
}
function surface(chs, sr, lvl, rot, r) {
  const n = chs[0].length;
  for (let k = 0; k < chs.length; k++) {
    const b = noiseBuf(n, r, lvl); hpN(b, 400, 2, sr); lpN(b, 9000, 2, sr);
    let ph = r() * TAU;
    for (let i = 0; i < n; i++) { ph += TAU * rot / sr; b[i] *= 1 + .35 * Math.sin(ph); chs[k][i] += b[i]; }
  }
}
function rumble(chs, sr, lvl, r) { const b = slowNoise(chs[0].length, sr, 18, r); lpN(b, 30, 4, sr); for (let i = 0; i < b.length; i++) b[i] *= lvl; addTo(chs, b); }

/* ---------- hiss: tape noise, plus modulation noise that rides on the music ---------- */
function hiss(chs, sr, lvl, tilt, modAmt, r) {
  const n = chs[0].length;
  for (const c of chs) {
    const b = noiseBuf(n, r, lvl); bq(b, 'hs', 3500, .7, tilt, sr);
    const m = noiseBuf(n, r, modAmt); hpN(m, 300, 2, sr);
    for (let i = 0; i < n; i++) c[i] += b[i] + c[i] * m[i];
  }
}

/* ---------- dynamics: radio processing and dictaphone automatic level ---------- */
function compress(chs, sr, thrDb, ratio, attMs, relMs, makeDb) {
  const n = chs[0].length, aa = Math.exp(-1 / (attMs * .001 * sr)), ar = Math.exp(-1 / (relMs * .001 * sr)), mk = dB(makeDb);
  let env = 0;
  for (let i = 0; i < n; i++) {
    let lv = 0; for (const c of chs) { const v = Math.abs(c[i]); if (v > lv) lv = v; }
    env = lv > env ? aa * env + (1 - aa) * lv : ar * env + (1 - ar) * lv;
    const e = 20 * Math.log10(env + 1e-9), over = e - thrDb, gr = over > 0 ? -over * (1 - 1 / ratio) : 0, g = dB(gr) * mk;
    for (const c of chs) c[i] *= g;
  }
}

/* ---------- digital: sample rate and bit depth ---------- */
function crush(x, sr, rate, bits, mu) {
  const step = sr / rate, q = Math.pow(2, bits - 1), MU = 255, lmu = Math.log(1 + MU);
  const quant = v => {
    v = Math.max(-1, Math.min(1, v));
    if (mu) { const s = v < 0 ? -1 : 1, c = Math.log(1 + MU * Math.abs(v)) / lmu, cq = Math.round(c * q) / q; return s * (Math.pow(1 + MU, cq) - 1) / MU; }
    return Math.round(v * q) / q;
  };
  let ph = step, h = 0;
  for (let i = 0; i < x.length; i++) { ph += 1; if (ph >= step) { ph -= step; h = quant(x[i]); } x[i] = h; }
  return x;
}

/* ---------- lossy codec: a small perceptual coder in the spirit of early mp3 ---------- */
function fft(re, im, inv) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) { const a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
function bark(f) { return 13 * Math.atan(.00076 * f) + 3.5 * Math.atan(Math.pow(f / 7500, 2)); }
function athDb(f) { f = Math.max(f, 20) / 1000; return 3.64 * Math.pow(f, -.8) - 6.5 * Math.exp(-.6 * Math.pow(f - 3.3, 2)) + .001 * Math.pow(f, 4); }
function codec(x, sr, o, r) {
  const N = 1024, H = N / 2, n = x.length, win = new Float64Array(N);
  for (let i = 0; i < N; i++) win[i] = Math.sin(Math.PI * (i + .5) / N);
  const nb = N / 2 + 1, band = new Int16Array(nb), ath = new Float64Array(nb);
  const P0 = Math.pow(N / 4, 2);
  let NB = 0;
  for (let k = 0; k < nb; k++) { const f = k * sr / N; band[k] = Math.floor(bark(f)); if (band[k] + 1 > NB) NB = band[k] + 1; ath[k] = P0 * Math.pow(10, (athDb(f) - 92 + (o.athLift || 0)) / 10); }
  const kc = Math.floor(o.fc * N / sr);
  const out = new Float32Array(n), re = new Float64Array(N), im = new Float64Array(N), E = new Float64Array(NB), C = new Float64Array(NB), T = new Float64Array(NB);
  for (let s = -H; s < n; s += H) {
    for (let i = 0; i < N; i++) { const j = s + i; re[i] = (j >= 0 && j < n ? x[j] : 0) * win[i]; im[i] = 0; }
    fft(re, im, false);
    E.fill(0); C.fill(0);
    for (let k = 0; k < nb; k++) { E[band[k]] += re[k] * re[k] + im[k] * im[k]; C[band[k]]++; }
    for (let b = 0; b < NB; b++) E[b] /= Math.max(1, C[b]);
    // short of bits this frame? the masking margin wanders, which is where the swirl comes from
    const smr = o.smr + (r() - .5) * o.starve;
    for (let b = 0; b < NB; b++) { let m = 0;
      for (let j = 0; j < NB; j++) { const d = b - j, sp = d >= 0 ? -d * o.up : d * 27, v = E[j] * Math.pow(10, (sp - smr) / 10); if (v > m) m = v; }
      T[b] = m; }
    for (let k = 0; k < nb; k++) {
      if (k > kc) { re[k] = im[k] = 0; continue; }
      const t = Math.max(T[band[k]], ath[k]), step = Math.sqrt(6 * t);
      re[k] = step * Math.round(re[k] / step); im[k] = step * Math.round(im[k] / step);
    }
    for (let k = 1; k < N / 2; k++) { re[N - k] = re[k]; im[N - k] = -im[k]; }
    fft(re, im, true);
    for (let i = 0; i < N; i++) { const j = s + i; if (j >= 0 && j < n) out[j] += re[i] * win[i]; }
  }
  x.set(out); return x;
}
function mp3(chs, sr, kbps, r) {
  // bitrate sets bandwidth, masking margin, and how starved frames get, in line with what 90s encoders did
  const k = Math.max(0, Math.min(1, (kbps - 24) / (160 - 24)));
  const fc = kbps <= 32 ? 7000 + (kbps - 24) * 250 : kbps <= 64 ? 9000 + (kbps - 32) * 75 : Math.min(17000, 11400 + (kbps - 64) * 60);
  const smr = 3 + k * 26, starve = 12 * (1 - k), up = 10 + k * 6;
  if (chs.length > 1) {
    const L = chs[0], R = chs[1], M = new Float32Array(L.length), S = new Float32Array(L.length);
    for (let i = 0; i < L.length; i++) { M[i] = (L[i] + R[i]) * .5; S[i] = (L[i] - R[i]) * .5; }
    codec(M, sr, { fc, smr, starve, up }, r);
    codec(S, sr, { fc: fc * (kbps < 48 ? .3 : .6), smr: smr - 9, starve, up, athLift: 6 }, r);
    for (let i = 0; i < L.length; i++) { L[i] = M[i] + S[i]; R[i] = M[i] - S[i]; }
  } else codec(chs[0], sr, { fc, smr, starve, up }, r);
}

/* ---------- the formats ---------- */
/* p: age, drive, noise, wobble (0..1), copies (1..4), seed */
const TAPE = {
  cassette: p => ({ lf: 35, bumpF: 85, bump: 2.5, hf: 14500 - p.age * 7000, hfQ: .6, emph: 9, emphF: 3000, drive: 1.2 + p.drive * 5, bias: .12,
    hiss: dB(-60 + p.noise * 22), tilt: 7, modN: .004 + p.age * .02, wow: .0008 + p.wobble * .005, wowF: .9, flut: .0003 + p.wobble * .0018, flutF: 7.5, drift: p.wobble * .0012,
    az: .00002 + p.age * .00012, drops: p.age * p.age * 1.2 }),
  reel: p => ({ lf: 22, bumpF: 50, bump: 2, hf: 21000 - p.age * 7000, hfQ: .7, emph: 4, emphF: 4000, drive: 1.5 + p.drive * 6, bias: .06,
    hiss: dB(-74 + p.noise * 22), tilt: 4, modN: .002 + p.age * .008, wow: .0002 + p.wobble * .0015, wowF: .5, flut: .0001 + p.wobble * .0006, flutF: 12, drift: p.wobble * .0004,
    az: p.age * .00003, drops: p.age * p.age * .3 }),
  eight: p => ({ lf: 50, bumpF: 110, bump: 3, hf: 10000 - p.age * 4000, hfQ: .6, emph: 8, emphF: 2500, drive: 1.5 + p.drive * 5, bias: .15,
    hiss: dB(-52 + p.noise * 20), tilt: 6, modN: .006 + p.age * .02, wow: .0015 + p.wobble * .007, wowF: 1.4, flut: .0006 + p.wobble * .0025, flutF: 6, drift: p.wobble * .002,
    az: .00008 + p.age * .0002, drops: .1 + p.age * p.age * 1.5, bleed: dB(-38 + p.age * 12) }),
  vhs: p => ({ lf: 80, bumpF: 120, bump: 1.5, hf: 9000 - p.age * 3000, hfQ: .65, emph: 7, emphF: 2500, drive: 1.3 + p.drive * 5, bias: .1, mono: true,
    hiss: dB(-54 + p.noise * 20), tilt: 6, modN: .006 + p.age * .02, wow: .0012 + p.wobble * .005, wowF: .7, flut: .0008 + p.wobble * .003, flutF: 30, drift: p.wobble * .0015,
    drops: .05 + p.age * p.age * 2, buzz: dB(-64 + p.noise * 16) }),
  dicta: p => ({ lf: 380, lfN: 4, bumpF: 900, bump: 3, hf: 4800 - p.age * 1400, hfN: 4, emph: 6, emphF: 2000, drive: 2 + p.drive * 6, bias: .2, mono: true,
    hiss: dB(-46 + p.noise * 18), tilt: 5, modN: .01 + p.age * .03, wow: .003 + p.wobble * .009, wowF: 2.1, flut: .0015 + p.wobble * .004, flutF: 9, drift: p.wobble * .004,
    drops: .1 + p.age * p.age * 2, agc: true, motor: dB(-58 + p.noise * 14) }),
};
const FORMATS = Object.assign({}, ...Object.keys(TAPE).map(k => ({ [k]: 'tape' })), { vinyl: 'disc', shellac: 'disc', cylinder: 'disc', am: 'radio', phone: 'phone', sp12: 'digital', bit8: 'digital', mp3: 'mp3' });

function runTape(chs, sr, id, p, r) {
  const o = TAPE[id](p);
  if (o.mono) chs = toMono(chs);
  if (o.bleed) { // 8-track: the program next door leaks through the head
    const n = chs[0].length, m = toMono(chs)[0], b = new Float32Array(n), off = Math.floor(7.3 * sr) % Math.max(1, n);
    for (let i = 0; i < n; i++) b[i] = m[(i + off) % n] * o.bleed;
    hpN(b, 250, 2, sr); lpN(b, 2800, 2, sr); addTo(chs, b, [1, .7]);
  }
  for (let g = 0; g < p.copies; g++) {
    const first = g === 0;
    chs.forEach(c => tapeSat(c, sr, o.drive, o.emph, o.emphF, o.bias));
    hiss(chs, sr, o.hiss, o.tilt, o.modN, r);
    chs.forEach(c => { hpN(c, o.lf, o.lfN || 2, sr); bq(c, 'pk', o.bumpF, 1, o.bump, sr); lpN(c, o.hf, o.hfN || 2, sr); bq(c, 'pk', o.hf * .8, .9, 1, sr); });
    dropouts(chs, sr, o.drops, r);
    chs = transport(chs, sr, { wow: o.wow, wowF: o.wowF * (1 + (r() - .5) * .3), flut: o.flut, flutF: o.flutF, drift: o.drift, az: first ? o.az : o.az * .5 }, r);
  }
  const n = chs[0].length;
  if (o.buzz) { // linear vhs audio picks up the video field rate
    const b = new Float32Array(n); for (let i = 0; i < n; i++) { let v = 0; for (let h = 1; h <= 9; h += 2) v += Math.sin(TAU * 59.94 * h * i / sr) / h; b[i] = v * o.buzz; }
    hpN(b, 100, 2, sr); addTo(chs, b);
  }
  if (o.motor) { const b = slowNoise(n, sr, 250, r); let ph = 0; for (let i = 0; i < n; i++) { ph += TAU * 31 / sr; b[i] *= o.motor * (1 + .6 * Math.sin(ph)); } hpN(b, 120, 2, sr); addTo(chs, b); }
  if (o.agc) compress(chs, sr, -30, 6, 4, 900, 14);
  return chs;
}

function runDisc(chs, sr, id, p, r) {
  if (id === 'vinyl') {
    if (chs.length > 1) { // cut with mono bass, so the stylus stays in the groove
      const L = chs[0], R = chs[1], S = new Float32Array(L.length);
      for (let i = 0; i < L.length; i++) S[i] = (L[i] - R[i]) * .5;
      const S2 = Float32Array.from(S); hpN(S2, 150, 2, sr);
      for (let i = 0; i < L.length; i++) { const d = S2[i] - S[i]; L[i] += d; R[i] -= d; }
    }
    chs.forEach(c => { // inner groove: highs smear and harden as the stylus tracks less well
      const h = Float32Array.from(c); hpN(h, 6000, 2, sr); const k = 1 + p.drive * 6;
      for (let i = 0; i < c.length; i++) c[i] += (Math.tanh(k * h[i]) / k - h[i]) * (.4 + p.age);
      hpN(c, 18, 2, sr); lpN(c, 19000 - p.age * 8000, 2, sr);
    });
    surface(chs, sr, dB(-66 + p.noise * 18), 33.333 / 60, r);
    crackle(chs, sr, 1 + p.age * 45 + p.noise * 15, p.age * .6, dB(-36 + p.noise * 8), r);
    rumble(chs, sr, dB(-54 + p.noise * 12), r);
    return transport(chs, sr, { wow: .0004 + p.wobble * .004, wowF: 33.333 / 60, flut: .0001 + p.wobble * .0006, flutF: 9, drift: p.wobble * .0006 }, r);
  }
  chs = toMono(chs); const c = chs[0];
  if (id === 'shellac') { // 78 rpm, electrically recorded, played back on a period stylus
    const k = 1.5 + p.drive * 5; for (let i = 0; i < c.length; i++) c[i] = Math.tanh(k * c[i]) / k;
    hpN(c, 110, 4, sr); bq(c, 'pk', 2400, 1.2, 4, sr); lpN(c, 5500 - p.age * 2000, 4, sr);
    surface(chs, sr, dB(-40 + p.noise * 14), 78 / 60, r); lpN(c, 7000, 2, sr);
    crackle(chs, sr, 25 + p.age * 120 + p.noise * 40, .2 + p.age * 1.5, dB(-30 + p.noise * 8), r);
    rumble(chs, sr, dB(-44 + p.noise * 10), r);
    return transport(chs, sr, { wow: .0015 + p.wobble * .008, wowF: 78 / 60, flut: .0005 + p.wobble * .002, flutF: 11, drift: p.wobble * .002 }, r);
  }
  // wax cylinder: acoustic horn recording, no microphone, no electricity
  const k = 2 + p.drive * 6; for (let i = 0; i < c.length; i++) c[i] = Math.tanh(k * c[i]) / k;
  hpN(c, 260, 4, sr); bq(c, 'pk', 750, 2.2, 7, sr); bq(c, 'pk', 1700, 3, 5, sr); bq(c, 'pk', 2900, 4, 6, sr); lpN(c, 3800 - p.age * 1200, 4, sr);
  const roar = noiseBuf(c.length, r, dB(-34 + p.noise * 14)); bq(roar, 'pk', 1200, .8, 6, sr); hpN(roar, 200, 2, sr); lpN(roar, 5000, 2, sr);
  let ph = 0; for (let i = 0; i < c.length; i++) { ph += TAU * 2.67 / sr; c[i] += roar[i] * (1 + .5 * Math.sin(ph)); }
  crackle(chs, sr, 40 + p.age * 150, .5 + p.age * 2, dB(-32 + p.noise * 8), r);
  return transport(chs, sr, { wow: .003 + p.wobble * .012, wowF: 2.67, flut: .001 + p.wobble * .003, flutF: 6, drift: .002 + p.wobble * .008 }, r);
}

function runRadio(chs, sr, p, r) {
  chs = toMono(chs); const c = chs[0], n = c.length;
  hpN(c, 60, 2, sr); bq(c, 'pk', 3000, 1, 3, sr);
  compress(chs, sr, -26, 10, 1.5, 180, 12 + p.drive * 6); // the station's processing
  for (let i = 0; i < n; i++) c[i] = Math.max(-.98, Math.min(.98, c[i] * (1 + p.drive)));
  // the receiver: an envelope detector behind a narrow if filter
  hpN(c, 120, 4, sr); lpN(c, 4800 - p.age * 1800, 6, sr);
  const fade = slowNoise(n, sr, .15, r), st = noiseBuf(n, r, dB(-50 + p.noise * 24)), burst = slowNoise(n, sr, 3, r);
  lpN(st, 4500, 2, sr);
  const whistle = p.age > .2 ? dB(-66 + p.age * 18) : 0; let ph = 0;
  for (let i = 0; i < n; i++) {
    const g = 1 - (.15 + p.age * .5) * (.5 + .5 * Math.tanh(fade[i] * 1.2));
    ph += TAU * 2900 / sr;
    c[i] = c[i] * g + st[i] * (1 + 1.6 * Math.max(0, burst[i])) * (1.4 - g) + whistle * Math.sin(ph);
  }
  crackle(chs, sr, 1 + p.noise * 8, .02 + p.noise * .2, dB(-40 + p.noise * 10), r);
  lpN(c, 5000, 2, sr);
  return chs;
}

function runPhone(chs, sr, p, r) {
  chs = toMono(chs); const c = chs[0];
  const k = 1 + p.drive * 4; for (let i = 0; i < c.length; i++) c[i] = Math.tanh(k * c[i]) / k; // carbon mic and line drive
  hpN(c, 300, 4, sr); bq(c, 'pk', 1500, 1, 3, sr); lpN(c, 3400, 6, sr);
  const line = noiseBuf(c.length, r, dB(-62 + p.noise * 20)); lpN(line, 3400, 2, sr); addTo(chs, line);
  crush(c, sr, 8000, 8 - Math.round(p.age * 3), true); // g.711 mu-law: 8000 samples a second, 8 bits
  lpN(c, 3600, 6, sr); hpN(c, 280, 2, sr);
  return chs;
}

function runDigital(chs, sr, id, p, r) {
  const g = 1 + p.drive * 3;
  if (id === 'sp12') { // 12-bit, 26.04 kHz, no filter on the way in, so the highs fold back down
    const bits = 12 - Math.round(p.age * 4), rate = 26040 - p.age * 13000;
    chs.forEach(c => { for (let i = 0; i < c.length; i++) c[i] = Math.max(-1, Math.min(1, c[i] * g)); crush(c, sr, rate, bits, false); lpN(c, rate * .45 - p.noise * rate * .25, 4, sr); });
    return chs;
  }
  const bits = 8 - Math.round(p.age * 4), rate = 11025 - p.age * 5500; // 8-bit console and early pc sound
  chs.forEach(c => { for (let i = 0; i < c.length; i++) c[i] = Math.max(-1, Math.min(1, c[i] * g)); crush(c, sr, rate, bits, false); if (p.noise > 0) lpN(c, 12000 - p.noise * 8000, 2, sr); });
  return chs;
}

/* ---------- the whole chain ---------- */
function process(input, sr, id, p) {
  const r = rng((p.seed || 1) * 7919 + id.length * 104729);
  p = Object.assign({ age: .4, drive: .4, noise: .4, wobble: .4, copies: 1, mix: 1, kbps: 64 }, p);
  p.copies = Math.max(1, Math.min(4, p.copies | 0));
  const dry = input.map(c => c), inR = rms(dry) || 1e-6;
  // line up at a proper recording level first, so noise and saturation sit where they would on the real thing.
  // a preview of part of a song passes the whole song's level as p.inR, so the part sounds the same as the whole
  const lift = Math.min(40, Math.pow(10, -16 / 20) / (p.inR || inR));
  let chs = input.map(c => { const o = new Float32Array(c.length); for (let i = 0; i < c.length; i++) o[i] = c[i] * lift; return o; });
  const kind = FORMATS[id];
  if (kind === 'tape') chs = runTape(chs, sr, id, p, r);
  else if (kind === 'disc') chs = runDisc(chs, sr, id, p, r);
  else if (kind === 'radio') chs = runRadio(chs, sr, p, r);
  else if (kind === 'phone') chs = runPhone(chs, sr, p, r);
  else if (kind === 'digital') chs = runDigital(chs, sr, id, p, r);
  else if (kind === 'mp3') mp3(chs, sr, p.kbps, r);
  if (chs.length === 1 && dry.length > 1) chs = [chs[0], Float32Array.from(chs[0])];
  // back to the loudness it came in at, so the a/b is fair
  const g = Math.min(8, inR / (rms(chs) || 1e-9));
  const out = chs.map((c, k) => { const d = dry[Math.min(k, dry.length - 1)], o = new Float32Array(c.length); for (let i = 0; i < c.length; i++) o[i] = c[i] * g * p.mix + d[i] * (1 - p.mix); return o; });
  // a soft ceiling: anything above .8 bends smoothly towards 1 instead of clipping
  out.forEach(c => { for (let i = 0; i < c.length; i++) { const v = c[i], a = Math.abs(v); if (a > .8) c[i] = (v < 0 ? -1 : 1) * (.8 + .19 * Math.tanh((a - .8) / .19)); } });
  return out;
}

const API = { process, FORMATS, _: { bq, lpN, hpN, crush, codec, transport, rms, peak, rng } };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else if (typeof G.postMessage === 'function' && typeof G.document === 'undefined') {
  G.onmessage = e => {
    const { chs, sr, id, p } = e.data, back = Object.assign({}, e.data); delete back.chs; delete back.p;
    try { const t0 = Date.now(), out = process(chs, sr, id, p); G.postMessage(Object.assign(back, { out, ms: Date.now() - t0 }), out.map(c => c.buffer)); }
    catch (err) { G.postMessage(Object.assign(back, { error: String(err && err.message || err) })); }
  };
}
})(typeof self !== 'undefined' ? self : this);
