// forest. six trees under weather, no samples. original additive maths written for inkseam, see docs/source-use/forest.md.
//  a note is a small stack of partials, each one a pair of slightly detuned sines (two leaves that never quite agree).
//  tree: partial slope, odd/even bias, stretch (inharmonic), attack and release seconds.  sun: spectral tilt + a one-pole lowpass.
//  wind: slow sine sums (no random) lean the partial levels and the pitch. rain: short decaying sine drops while a note sounds. mist: slower edges, darker top.
//  energy: quicker growth, deeper wind. one class serves the realtime worklet and the bar-exact offline render.
export const TREES = ['oak', 'birch', 'pine', 'willow', 'rowan', 'yew'];
export const DEFAULTS = { tree: 0, rain: 0.2, wind: 0.3, sun: 0.6, mist: 0.2, energy: 0.5 };
export const RANGES = { tree: [0, 5], rain: [0, 1], wind: [0, 1], sun: [0, 1], mist: [0, 1], energy: [0, 1] };
const P = 8, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = 2 * Math.PI, mtof = (n) => 440 * 2 ** ((n - 69) / 12);
// slope: how fast partials fall away. odd: level of even partials relative to odd (1 = full, 0.2 = hollow). stretch: inharmonic. att/rel: seconds. leaf: detune of the pair in cents.
export const TREE = [
  { slope: 1.1, odd: 1.0, stretch: 0, att: 0.05, rel: 0.5, leaf: 4 },     // oak. full, even, steady
  { slope: 0.8, odd: 1.0, stretch: 0, att: 0.015, rel: 0.25, leaf: 7 },   // birch. light, quick, bright
  { slope: 1.3, odd: 0.35, stretch: 0, att: 0.09, rel: 0.6, leaf: 3 },    // pine. odd partials, resinous
  { slope: 1.7, odd: 1.0, stretch: 0, att: 0.4, rel: 1.3, leaf: 9 },      // willow. slow, soft, trailing
  { slope: 1.0, odd: 1.0, stretch: 0.0012, att: 0.008, rel: 0.7, leaf: 5 }, // rowan. berries: a little bell in it
  { slope: 1.9, odd: 0.2, stretch: 0, att: 0.2, rel: 0.9, leaf: 2 },      // yew. dark and hollow
];
// deterministic noise (no Math.random anywhere in this file)
const lcg = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const treeName = (t) => TREES[clamp(Math.round(+t || 0), 0, 5)];
// the partial levels for a tree and a sun. exported so the drawing and the tests read the same numbers the sound uses.
export function partialLevels(tree, sun) { const T = TREE[clamp(Math.round(+tree || 0), 0, 5)], out = []; for (let k = 1; k <= P; k++) out.push(k ** -(T.slope * (1.7 - 1.2 * clamp(sun, 0, 1))) * (k % 2 === 0 ? T.odd : 1)); return out; }

class Voice {
  constructor(seed) { this.rnd = lcg(seed); this.ph = new Float64Array(P * 2); this.wph = new Float64Array(P); this.active = false; this.age = 0; this.note = -1; this.held = false; this.env = 0; this.lp = 0; this.t = 0; this.tree = 0; }
  start(note, vel, p) { this.note = note; this.vel = vel; this.f0 = mtof(note); this.active = true; this.held = true; this.env = 0; this.t = 0; this.lp = 0; this.tree = Math.round(clamp(p.tree, 0, 5)); for (let i = 0; i < P * 2; i++) this.ph[i] = this.rnd(); for (let k = 0; k < P; k++) this.wph[k] = this.rnd() * TAU; }
}
export class Forest {
  constructor(sr = 44100, params = {}) { this.sr = sr; this.p = { ...DEFAULTS, ...params }; this.voices = Array.from({ length: 6 }, (_, i) => new Voice(4321 + i * 91)); this.level = 0; this.tick = 0; this.rain = lcg(99); this.drops = Array.from({ length: 6 }, () => ({ a: 0, f: 0, ph: 0 })); this.clock = 0; this.sm = { sun: this.p.sun, mist: this.p.mist, wind: this.p.wind, rain: this.p.rain, energy: this.p.energy }; }
  setParams(p) { this.p = { ...this.p, ...p }; }
  noteOn(note, o = {}) { const v = this.voices.find((x) => !x.active) || this.voices.reduce((a, b) => (a.age < b.age ? a : b)); v.age = ++this.tick; v.start(note, clamp((o.velocity ?? 100) / 127, 0.05, 1), this.p); }
  noteOff(note) { for (const v of this.voices) if (v.active && v.held && v.note === note) v.held = false; }
  allOff() { for (const v of this.voices) if (v.active) v.held = false; }
  process(out, start, len) { const sr = this.sr, B = 32; let acc = 0;
    for (let off = 0; off < len; off += B) { const n = Math.min(B, len - off), sm = this.sm, tg = this.p, k = 1 - Math.exp(-B / (0.06 * sr)); // weather glides, so a slider never zippers
      for (const key of ['sun', 'mist', 'wind', 'rain', 'energy']) sm[key] += (clamp(tg[key], 0, 1) - sm[key]) * k;
      const fc = clamp(500 * 2 ** (sm.sun * 5 - sm.mist * 2.5 + 1), 200, 0.45 * sr), c = Math.exp(-TAU * fc / sr);
      let any = false;
      for (const v of this.voices) { if (!v.active) continue; any = true; const T = TREE[v.tree], lev = partialLevels(v.tree, sm.sun), att = Math.max(0.004, T.att * (1 - 0.6 * sm.energy) * (1 + 1.5 * sm.mist)), rel = T.rel * (1 + sm.mist), up = 1 / (att * sr), dn = Math.exp(-1 / (rel * sr)), depth = 0.02 + 0.7 * sm.wind * (0.4 + 0.6 * sm.energy), windHz = 0.07 + 0.35 * sm.wind;
        const inc = [], amp = [], det = Math.pow(2, T.leaf / 1200);
        for (let kk = 0; kk < P; kk++) { const f = v.f0 * (kk + 1) * (1 + T.stretch * kk * kk) * (1 + 0.003 * sm.wind * Math.sin(TAU * 0.2 * v.t / sr + v.wph[kk])); inc.push(f / sr); amp.push(f < 0.45 * sr ? lev[kk] * (1 + depth * Math.sin(TAU * windHz * v.t / sr + v.wph[kk])) : 0); }
        for (let i = 0; i < n; i++) { v.env = v.held ? Math.min(1, v.env + up) : v.env * dn; let s = 0; for (let kk = 0; kk < P; kk++) { const a = amp[kk]; if (a === 0) continue; const i0 = kk * 2; v.ph[i0] += inc[kk]; v.ph[i0 + 1] += inc[kk] * det; if (v.ph[i0] >= 1) v.ph[i0] -= 1; if (v.ph[i0 + 1] >= 1) v.ph[i0 + 1] -= 1; s += a * (Math.sin(TAU * v.ph[i0]) + Math.sin(TAU * v.ph[i0 + 1])); }
          v.lp = c * v.lp + (1 - c) * s; out[start + off + i] += v.lp * v.env * v.vel * 0.16; v.t++; }
        if (!v.held && v.env < 1e-4) v.active = false; }
      // rain: short sine drops, only while something sounds. deterministic.
      if (any && sm.rain > 0.01) for (let i = 0; i < n; i++) { if (this.rain() < sm.rain * sm.rain * 30 / sr) { const d = this.drops.find((x) => x.a < 1e-3); if (d) { d.a = 0.05 + 0.08 * sm.rain; d.f = 1800 + 3200 * this.rain(); d.ph = 0; } }
        let r = 0; for (const d of this.drops) if (d.a > 1e-4) { d.ph += d.f / sr; r += d.a * Math.sin(TAU * d.ph); d.a *= 0.9985; } out[start + off + i] += r; }
      else for (const d of this.drops) d.a = 0;
      for (let i = 0; i < n; i++) { const x = out[start + off + i]; out[start + off + i] = Math.tanh(x * 1.1) / 1.1; acc += out[start + off + i] ** 2; } }
    this.level = Math.sqrt(acc / Math.max(1, len)); }
}
// offline: same class, same maths, used by the bar-exact export.
export function renderNotes(notes, params, { bpm = 120, bars = 1, sr = 44100, beatsPerBar = 4, fold = true } = {}) {
  const spb = 60 / bpm * sr, n = Math.round(bars * beatsPerBar * spb), tailN = fold ? Math.round(sr * 3.0) : 0, total = n + tailN, out = new Float32Array(total); const ev = [];
  notes.forEach((x) => { ev.push({ at: Math.round(x.startBeat * spb), on: true, x }); ev.push({ at: Math.round((x.startBeat + x.beats) * spb), on: false, x }); }); ev.sort((a, b) => a.at - b.at || (a.on ? 1 : 0) - (b.on ? 1 : 0));
  const t = new Forest(sr, params); t.sm = { sun: t.p.sun, mist: t.p.mist, wind: t.p.wind, rain: t.p.rain, energy: t.p.energy }; let pos = 0;
  for (const e of ev) { const at = Math.min(total, e.at); if (at > pos) { t.process(out, pos, at - pos); pos = at; } if (e.on) t.noteOn(e.x.note, { velocity: e.x.velocity }); else t.noteOff(e.x.note); }
  if (pos < total) t.process(out, pos, total - pos); if (!fold) return out; const res = out.slice(0, n); for (let i = 0; i < tailN; i++) res[i % n] += out[n + i]; return res;
}
