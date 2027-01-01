// thread. scanned synthesis, clean-room from the published idea (Verplank, Mathews, Shaw: "scanned synthesis", ICMC 2000) and textbook mass-spring maths.
// no code, patch data or samples from anyone. equations written for inkseam, see docs/source-use/thread.md.
//  a closed ring of N masses joined by springs. slow: the ring is simulated at simHz (default 400 Hz, in Hz not per sample), so the shape moves like a thread, not like a tone.
//  fast: a scan head walks round the ring f0 times a second and reads the shape. that read-out is the audio. the ring's slow wobble becomes the timbre.
//    semi-implicit euler at dt = 1/simHz:   v[i] += (c*(u[i-1] - 2u[i] + u[i+1]) - cc*u[i] - damp*v[i] + bow[i]) ;  u[i] += v[i]
//    c = tension (dimensionless, k*dt^2, kept under 0.45 so the scheme cannot blow up), cc = centring pull, damp = loss per step.
//  soft energy ceiling: E = sum(u^2 + (v/w)^2). target = E0*tanh(E/E0). u AND v are both scaled by sqrt(target/E), so shape and motion stay in step (no hard clamp).
//  bow/rub: friction force -mu*tanh((v[i]-vb)/vs) spread over a window at the bow position. excitation: position, width, hardness (soft = pluck displacement, hard = strike velocity).
//  stereo: two pick-ups on the ring, left at the scan phase, right offset round the ring by `spread`. pitch-tracking filter: one-pole lowpass at f0 * (2 + 14*tone).
export const N = 48, DEFAULTS = { tension: 0.5, damp: 0.5, position: 0.3, width: 0.35, hardness: 0.4, bow: 0, simhz: 0.5, tone: 0.6, spread: 0.5, ceiling: 0.6, rel: 0.4 };
export const RANGES = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, [0, 1]]));
export const SIM_HZ = [100, 1600]; // simHz = 100 * 16^simhz
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = 2 * Math.PI, mtof = (n) => 440 * 2 ** ((n - 69) / 12);
export const mapParams = (p) => { const q = { ...DEFAULTS, ...p }; for (const k in DEFAULTS) q[k] = Number.isFinite(+q[k]) ? clamp(+q[k], 0, 1) : DEFAULTS[k];
  return { c: 0.02 + 0.42 * q.tension ** 1.5, cc: 0.0004 + 0.02 * (1 - q.tension), damp: (0.0015 + 0.09 * q.damp ** 2) * 400 / (100 * 16 ** q.simhz), /* damping is in seconds: the ring settles in the same time at any sim rate */ simHz: SIM_HZ[0] * (SIM_HZ[1] / SIM_HZ[0]) ** q.simhz, pos: q.position, wid: 2 + 14 * q.width ** 1.3, hard: q.hardness,
    bow: q.bow, tone: q.tone, spread: q.spread, E0: 0.3 + 5 * q.ceiling, rel: 0.05 + 1.6 * q.rel ** 2 }; };
// flush denormals and kill NaN/inf. called on the ring state every sim step.
const safe = (x) => (x !== x || x === Infinity || x === -Infinity ? 0 : Math.abs(x) < 1e-20 ? 0 : x);
export const shapeAt = (i, pos, wid) => { let d = Math.abs(i - pos * N); d = Math.min(d, N - d); const x = d / wid; return x >= 1 ? 0 : 0.5 * (1 + Math.cos(Math.PI * x)); }; // raised cosine, round the ring
class Voice {
  constructor() { this.u = new Float64Array(N); this.v = new Float64Array(N); this.u0 = new Float64Array(N); this.active = false; this.age = 0; }
  start(note, vel, m) { this.note = note; this.f0 = mtof(note); this.vel = vel; this.active = true; this.held = true; this.env = 0; this.acc = 0; this.ph = 0; this.lp = [0, 0]; this.dc = [0, 0, 0, 0]; this.u.fill(0); this.v.fill(0); this.u0.fill(0); this.t = 0; this.rel = 0;
    let mean = 0; const sh = new Float64Array(N); for (let i = 0; i < N; i++) { sh[i] = shapeAt(i, m.pos, m.wid); mean += sh[i] / N; }
    for (let i = 0; i < N; i++) { const s = sh[i] - mean; this.u[i] = (1 - m.hard) * s * (0.4 + 0.6 * vel); this.v[i] = m.hard * s * (0.25 + 0.5 * vel) * 0.35; } /* loudness matching: pre-run the ring for 0.3 s of sim time on a copy, measure the scan level (dc removed), and set the gain so width, position, hardness, tension all land at the same level */
    const su = Float64Array.from(this.u), sv = Float64Array.from(this.v), n = Math.max(8, Math.round(0.3 * m.simHz)); let e = 0; for (let k = 0; k < n; k++) { this.step(m, 0.05); let mu = 0, q = 0; for (let i = 0; i < N; i++) mu += this.u[i] / N; for (let i = 0; i < N; i++) q += (this.u[i] - mu) ** 2 / N; e += q / n; }
    this.u.set(su); this.v.set(sv); this.norm = clamp(0.05 / Math.sqrt(Math.max(e, 1e-12)), 0.05, 40); this.u0.set(this.u); }
  // one ring step at the sim rate. bow adds friction force at the bow window while held.
  step(m, w) { const u = this.u, v = this.v; let E = 0; const vb = 0.05 * (0.4 + 0.6 * this.vel);
    for (let i = 0; i < N; i++) { const l = u[(i + N - 1) % N], r = u[(i + 1) % N]; let a = m.c * (l - 2 * u[i] + r) - m.cc * u[i] - m.damp * v[i];
      if (m.bow > 0 && this.held) a += m.bow * 0.02 * shapeAt(i, m.pos, m.wid * 1.5) * -Math.tanh((v[i] - vb) / 0.03); v[i] = safe(v[i] + a); }
    for (let i = 0; i < N; i++) { u[i] = safe(u[i] + v[i]); E += u[i] * u[i] + (v[i] / w) ** 2; }
    if (E > 1e-12) { const g = Math.sqrt(m.E0 * Math.tanh(E / m.E0) / E); if (g < 0.99999) for (let i = 0; i < N; i++) { u[i] *= g; v[i] *= g; } } }
}
export class Thread {
  constructor(sr = 44100, params = {}) { this.sr = sr; this.p = { ...DEFAULTS, ...params }; this.voices = Array.from({ length: 6 }, () => new Voice()); this.tick = 0; this.level = 0; this.sm = { tone: this.p.tone, spread: this.p.spread, bow: this.p.bow }; this.m = mapParams(this.p); this.lastE = 0; }
  setParams(p) { this.p = { ...this.p, ...p }; this.m = mapParams(this.p); }
  noteOn(note, o = {}) { const v = this.voices.find((x) => !x.active) || this.voices.reduce((a, b) => (a.age < b.age ? a : b)); v.age = ++this.tick; v.start(note, clamp((o.velocity ?? 100) / 127, 0.05, 1), this.m); }
  noteOff(note) { for (const v of this.voices) if (v.active && v.held && v.note === note) { v.held = false; v.rel = 0; } }
  allOff() { for (const v of this.voices) if (v.active) v.held = false; }
  process(out, start, len, outR = null) { const sr = this.sr, m = this.m, sm = this.sm, k = 1 - Math.exp(-len / (0.05 * sr)); let acc = 0;
    sm.tone += (m.tone - sm.tone) * k; sm.spread += (m.spread - sm.spread) * k; const w = 0.05, stepInc = m.simHz / sr;
    for (const v of this.voices) { if (!v.active) continue; const relDn = Math.exp(-1 / (m.rel * sr)), inc = v.f0 / sr, fc = clamp(v.f0 * (2 + 14 * sm.tone), 80, 0.45 * sr), lc = Math.exp(-TAU * fc / sr), off = 0.5 * sm.spread;
      for (let i = 0; i < len; i++) {
        v.acc += stepInc; while (v.acc >= 1) { v.acc -= 1; v.u0.set(v.u); v.step(m, w); }
        v.env = v.held ? Math.min(1, v.env + 1 / (0.004 * sr)) : v.env * relDn; v.ph += inc; if (v.ph >= 1) v.ph -= 1;
        const rd = (ph) => { const x = ph * N, i0 = Math.floor(x) % N, fr = x - Math.floor(x), i1 = (i0 + 1) % N, a = v.u0[i0] + (v.u[i0] - v.u0[i0]) * v.acc, b = v.u0[i1] + (v.u[i1] - v.u0[i1]) * v.acc; return a + (b - a) * fr; };
        const sL = rd(v.ph), sR = rd((v.ph + off) % 1); // dc blocker (one pole, ~20 Hz) then the pitch-tracking lowpass
        const bl = sL - v.dc[0] + 0.9975 * v.dc[1]; v.dc[0] = sL; v.dc[1] = bl; const br = sR - v.dc[2] + 0.9975 * v.dc[3]; v.dc[2] = sR; v.dc[3] = br;
        v.lp[0] = lc * v.lp[0] + (1 - lc) * bl; v.lp[1] = lc * v.lp[1] + (1 - lc) * br; const g = v.env * 2.2 * v.norm * v.vel; out[start + i] += safe(v.lp[0]) * g; if (outR) outR[start + i] += safe(v.lp[1]) * g; v.t++; }
      v.lp[0] = safe(v.lp[0]); v.lp[1] = safe(v.lp[1]); if (!v.held && v.env < 1e-4) v.active = false; }
    for (let i = 0; i < len; i++) { out[start + i] = Math.tanh(out[start + i]); acc += out[start + i] ** 2; if (outR) outR[start + i] = Math.tanh(outR[start + i]); } this.level = Math.sqrt(acc / Math.max(1, len)); }
}
// offline: same class, same maths. mono = mean of the two pick-ups (the wav and midi are mono; the page says so). bar-exact, tail folds onto the bar line.
export function renderNotes(notes, params, { bpm = 120, bars = 1, sr = 44100, beatsPerBar = 4, fold = true, stereo = false } = {}) {
  const spb = 60 / bpm * sr, n = Math.round(bars * beatsPerBar * spb), tailN = fold ? Math.round(sr * 3.0) : 0, total = n + tailN, L = new Float32Array(total), R = new Float32Array(total); const ev = [];
  notes.forEach((x) => { ev.push({ at: Math.round(x.startBeat * spb), on: true, x }); ev.push({ at: Math.round((x.startBeat + x.beats) * spb), on: false, x }); }); ev.sort((a, b) => a.at - b.at || (a.on ? 1 : 0) - (b.on ? 1 : 0));
  const t = new Thread(sr, params); let pos = 0; const run = (a, b) => { for (let s = a; s < b; s += 128) { const l = Math.min(128, b - s); t.process(L, s, l, R); } };
  for (const e of ev) { const at = Math.min(total, e.at); if (at > pos) { run(pos, at); pos = at; } if (e.on) t.noteOn(e.x.note, { velocity: e.x.velocity }); else t.noteOff(e.x.note); } if (pos < total) run(pos, total);
  const fin = (a) => { if (!fold) return a; const r = a.slice(0, n); for (let i = 0; i < tailN; i++) r[i % n] += a[n + i]; return r; }; if (stereo) return [fin(L), fin(R)]; const mono = new Float32Array(total); for (let i = 0; i < total; i++) mono[i] = 0.5 * (L[i] + R[i]); return fin(mono);
}
