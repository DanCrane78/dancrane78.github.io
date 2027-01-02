// stone. the hide: a 2d membrane on a grid, clean-room from the textbook wave equation and its five point finite difference stencil. no code, patch data or samples from anyone. see docs/source-use/stone-hide.md.
//  equation:  u_tt = c^2 (u_xx + u_yy) - 2 s u_t + f(x,y,t).   scheme (leapfrog, h = 1 cell):
//   (1 + s dt) u[n+1] = 2 u[n] - (1 - s dt) u[n-1] + L2 w (sum of four neighbours - 4 u[n]) + force,   L2 = (c dt / h)^2, stable for L2 w <= 1/2 (w <= 1).
//  mask: the hide is a circle. cells outside radius rc are never stepped and hold zero (a clamped rim, staircase edge). not a square.
//  pitch calibration (exact, not fitted): mu1 is the lowest eigenvalue of the masked grid laplacian (4u - neighbours), found by power iteration once per radius.
//   the scheme rings at theta with 2 - 2 cos(theta) = L2 mu1, so for a target fundamental f0 at simulation rate fs = sr * sub: theta = 2 pi f0 / fs, L2 = (2 - 2 cos theta) / mu1.
//   sub (substeps per audio sample) is the smallest whole number that keeps L2 <= 0.45. the simulation rate is therefore in hz (sr * sub), so 44.1k, 48k and 96k land on the same pitch.
//  strike: a force impulse, a raised cosine of contact time tc seconds over a gaussian footprint at (radius, angle). the impulse is held constant, so a harder strike is shorter and brighter, not louder.
//  brush: gel adds local loss, paste adds local mass (c^2 falls, w = 1/(1 + paste g)), both with a flat core and a raised cosine falloff. brushes live on the Stone, not in the params, so sliders never wipe them.
//  pickups: two points read the hide's velocity (mean over the substeps, which keeps the decimation clean). left and right.
//  shell + cavity: two band-pass resonators fed by the pickups. snare wires: noise through a high-pass, gated by a follower of the hide's own motion, so they buzz only while it moves.
//  drive: tanh, and at 0 a true bypass. everything in the wet path only: at blend 0 the kit plays alone, bit for bit the baseline in kit.mjs.
import { PADS, kitBuffer, kitGain, padOfNote, clip } from './kit.mjs';
export const DEFAULTS = { blend: 0, tune: 0.5, decay: 0.5, hard: 0.5, pos: 0.4, gel: 0, paste: 0, brushR: 0.4, brushF: 0.5, shell: 0.3, wires: 0.4, drive: 0, pick: 0.5 };
export const RANGES = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, [0, 1]]));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = 2 * Math.PI, safe = (x) => (x !== x || x === Infinity || x === -Infinity ? 0 : Math.abs(x) < 1e-20 ? 0 : x);
export const mapParams = (p) => { const q = { ...DEFAULTS, ...p }; for (const k in DEFAULTS) q[k] = Number.isFinite(+q[k]) ? clamp(+q[k], 0, 1) : DEFAULTS[k];
  return { blend: q.blend, tuneMul: 2 ** ((q.tune - 0.5) * 2), decayMul: 0.25 * 16 ** q.decay, tc: (pad) => pad.tc * 4 ** (1 - 2 * q.hard), posR: 0.05 + 0.8 * q.pos, gel: q.gel, paste: q.paste, brushR: q.brushR, brushF: q.brushF, shell: q.shell, wires: q.wires, drive: q.drive, pick: q.pick }; };
// ---- the masked grid
const grids = new Map();
export function grid(rc) { if (grids.has(rc)) return grids.get(rc); const N = 2 * rc + 3, c = rc + 1, inside = new Uint8Array(N * N); let count = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if ((i - c) ** 2 + (j - c) ** 2 <= rc * rc) { inside[j * N + i] = 1; count++; }
  const cells = Int32Array.from({ length: count }, (_, k) => 0); let k = 0; for (let q = 0; q < N * N; q++) if (inside[q]) cells[k++] = q;
  // power iteration on M = 8 I - L: its top eigenvector is L's lowest mode.
  let v = new Float64Array(N * N), w = new Float64Array(N * N); for (const q of cells) v[q] = 1 - Math.hypot(q % N - c, Math.floor(q / N) - c) / (rc + 2); let mu = 0.05;
  for (let it = 0; it < 900; it++) { let num = 0, den = 0; for (const q of cells) { const L = 4 * v[q] - v[q - 1] - v[q + 1] - v[q - N] - v[q + N]; w[q] = 8 * v[q] - L; num += v[q] * L; den += v[q] * v[q]; } mu = num / den; let nn = 0; for (const q of cells) nn += w[q] * w[q]; nn = Math.sqrt(nn); for (const q of cells) v[q] = w[q] / nn; }
  const g = { rc, N, c, inside, cells, count, mu1: mu }; grids.set(rc, g); return g; }
export function calibrate(rc, f0, sr) { const g = grid(rc); let sub = 1, L2 = 0; for (; sub <= 16; sub++) { const th = TAU * f0 / (sr * sub); L2 = (2 - 2 * Math.cos(th)) / g.mu1; if (L2 <= 0.45) break; } return { sub: Math.min(sub, 16), L2: Math.min(L2, 0.45), theta: TAU * f0 / (sr * Math.min(sub, 16)) }; }
// brush weight 0..1 at a distance d (cells): flat core, raised cosine fall to zero at the radius.
export const brushWeight = (d, radius, falloff) => { const core = radius * (1 - falloff); if (d <= core) return 1; if (d >= radius) return 0; return 0.5 * (1 + Math.cos(Math.PI * (d - core) / (radius - core))); };
export function makeBrush(kind, { x, y, radius, falloff, amount }) { return { kind, x, y, radius, falloff, amount }; }
// the brushes derived from the gel / paste / brushR / brushF sliders. they sit at the strike point and are rebuilt only when those four change.
export const paramBrushes = (m, rc) => { const out = [], R = rc * m.brushR * 1.2 + 1.5; if (m.gel > 0.001) out.push(makeBrush('gel', { x: 0.45 * rc, y: 0, radius: R, falloff: m.brushF, amount: m.gel })); if (m.paste > 0.001) out.push(makeBrush('paste', { x: -0.3 * rc, y: 0.35 * rc, radius: R, falloff: m.brushF, amount: m.paste })); return out; };
// ---- the skin
export class Skin {
  constructor(sr, pad, m, brushes = [], o = {}) { this.sr = sr; this.pad = pad; const g = this.g = grid(o.rc ?? pad.rc), N = g.N; this.f0 = clamp(pad.f0 * m.tuneMul, 30, 4000); const cal = calibrate(g.rc, this.f0, sr); this.sub = cal.sub; this.L2 = cal.L2;
    this.u = new Float32Array(N * N); this.up = new Float32Array(N * N); this.un = new Float32Array(N * N); this.w = new Float32Array(N * N).fill(1); this.b = new Float32Array(N * N);
    const s0 = 6.908 / (pad.t60 * m.decayMul); this.s0 = s0; const dt = 1 / (sr * this.sub); this.b0 = s0 * dt; this.b.fill(this.b0); this.brushes = brushes; this.applyBrushes(dt);
    // strike: footprint, force table
    const R = g.rc, ang = 0.6 + pad.midi * 0.37, sx = g.c + m.posR * R * Math.cos(ang), sy = g.c + m.posR * R * Math.sin(ang); this.fp = new Float32Array(N * N); let sum = 0;
    for (const q of g.cells) { const d2 = (q % N - sx) ** 2 + (Math.floor(q / N) - sy) ** 2, v = Math.exp(-d2 / (2 * 1.2 * 1.2)); this.fp[q] = v; sum += v; } for (const q of g.cells) this.fp[q] /= sum || 1;
    this.tc = m.tc(pad); this.fn = Math.max(2, Math.round(this.tc * sr * this.sub)); this.t = 0; this.vel = 1;
    // pickups: a near the centre, b further out at the other side. pick widens the gap.
    const pa = 0.25 * R, pb = (0.35 + 0.5 * m.pick) * R, cell = (r, a) => Math.round(g.c + r * Math.sin(a)) * N + Math.round(g.c + r * Math.cos(a)); this.pk = [this.nearest(cell(pa, 0.2)), this.nearest(cell(pb, 2.6 + 1.2 * m.pick))]; this.pv = [0, 0]; this.pacc = [0, 0]; this.pprev = [0, 0]; this.peak = 0; }
  nearest(q) { const g = this.g; if (g.inside[q]) return q; let best = g.cells[0], bd = 1e9; for (const c of g.cells) { const d = (c % g.N - q % g.N) ** 2 + (Math.floor(c / g.N) - Math.floor(q / g.N)) ** 2; if (d < bd) { bd = d; best = c; } } return best; }
  // rebuild the mass and loss maps from the brush list. called on creation and whenever the brushes change, never touches the field.
  applyBrushes(dt = 1 / (this.sr * this.sub)) { const g = this.g, N = g.N; this.w.fill(1); this.b.fill(this.b0); for (const br of this.brushes) for (const q of g.cells) { const d = Math.hypot(q % N - (g.c + br.x), Math.floor(q / N) - (g.c + br.y)), k = brushWeight(d, br.radius, br.falloff) * br.amount; if (k <= 0) continue;
      if (br.kind === 'paste') this.w[q] = Math.min(this.w[q], 1 / (1 + 3 * k)); else this.b[q] += 6 * this.s0 * k * dt + 0.02 * k * dt * 1000; } }
  setBrushes(list) { this.brushes = list; this.applyBrushes(); }
  strike(vel) { this.vel = vel; this.t = 0; this.active = true; this.quiet = 0; }
  // one audio sample: `sub` substeps. returns the two pickups' mean velocity.
  step() { const g = this.g, N = g.N, cells = g.cells, L2 = this.L2; let a0 = 0, a1 = 0, u = this.u, up = this.up, un = this.un; const w = this.w, b = this.b, fp = this.fp;
    for (let s = 0; s < this.sub; s++) { const F = this.t < this.fn ? 0.5 * (1 - Math.cos(TAU * (this.t + 0.5) / this.fn)) * this.vel / this.fn : 0; this.t++;
      for (let k = 0; k < cells.length; k++) { const q = cells[k], bb = b[q]; un[q] = (2 * u[q] - (1 - bb) * up[q] + L2 * w[q] * (u[q - 1] + u[q + 1] + u[q - N] + u[q + N] - 4 * u[q]) + F * fp[q]) / (1 + bb); }
      a0 += un[this.pk[0]] - u[this.pk[0]]; a1 += un[this.pk[1]] - u[this.pk[1]]; const t = up; up = u; u = un; un = t; }
    this.u = u; this.up = up; this.un = un; this.pv[0] = a0 / this.sub; this.pv[1] = a1 / this.sub; const e = Math.abs(this.pv[0]) + Math.abs(this.pv[1]); this.quiet = e < 1e-9 && this.t > this.fn ? this.quiet + 1 : 0; if (this.quiet > 400) this.active = false; return this.pv; }
}
// how loud the skin is at unit velocity over its first 80 ms, cached, so the blend keeps the level.
const lvl = new Map();
function skinRms(sr, pad, m) { const key = [sr, pad.id, m.tuneMul.toFixed(3), m.decayMul.toFixed(3), m.posR.toFixed(3), pad.tc.toFixed(5), m.pick.toFixed(2), m.tc(pad).toFixed(6)].join('|'); if (lvl.has(key)) return lvl.get(key); const s = new Skin(sr, pad, m), n = Math.round(0.08 * sr); let e = 0; s.strike(1); for (let i = 0; i < n; i++) { const v = s.step(); e += v[0] * v[0] + v[1] * v[1]; } const r = Math.sqrt(e / (2 * n)) || 1e-9; if (lvl.size > 400) lvl.clear(); lvl.set(key, r); return r; }
const kitRms = (id, sr) => { const b = kitBuffer(id, sr), n = Math.min(b.length, Math.round(0.08 * sr)); let e = 0; for (let i = 0; i < n; i++) e += b[i] * b[i]; return Math.sqrt(e / n); };
const bandpass = (fc, fs, Q) => { const w = TAU * fc / fs, al = Math.sin(w) / (2 * Q), a0 = 1 + al; return { b0: al / a0, b2: -al / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - al) / a0, z1: 0, z2: 0 }; };
const runBp = (f, x) => { const y = f.b0 * x + f.z1; f.z1 = f.z2 - f.a1 * y; f.z2 = f.b2 * x - f.a2 * y; f.z1 = safe(f.z1); f.z2 = safe(f.z2); return y; };
class Voice { constructor() { this.active = false; this.age = 0; } }
export class Stone {
  constructor(sr = 44100, params = {}, { seed = 1 } = {}) { this.sr = sr; this.p = { ...DEFAULTS, ...params }; this.m = mapParams(this.p); this.voices = Array.from({ length: 10 }, () => new Voice()); this.tick = 0; this.level = 0; this.seed = seed; this.brushes = paramBrushes(this.m, 8); this.extra = []; this.lastHit = null; this.nz = seed * 2654435761 >>> 0; }
  // params never touch the brush list unless a brush slider moved. manual brushes (addBrush) always survive.
  setParams(p) { const o = this.p; this.p = { ...this.p, ...p }; this.m = mapParams(this.p); if (['gel', 'paste', 'brushR', 'brushF'].some((k) => this.p[k] !== o[k])) { this.brushes = paramBrushes(this.m, 8); this.refreshBrushes(); } }
  addBrush(b) { this.extra.push(b); this.refreshBrushes(); } clearBrushes() { this.extra = []; this.brushes = []; this.refreshBrushes(); }
  allBrushes() { return [...this.brushes, ...this.extra]; } refreshBrushes() { for (const v of this.voices) if (v.active && v.skin) v.skin.setBrushes(this.allBrushes()); }
  noteOn(note, o = {}) { const pi = padOfNote(note); if (pi < 0) return; const pad = PADS[pi], vel = clamp((o.velocity ?? 100) / 127, 0.05, 1), v = this.voices.find((x) => !x.active) || this.voices.reduce((a, b) => (a.age < b.age ? a : b));
    v.age = ++this.tick; v.active = true; v.pad = pad; v.kit = kitBuffer(pad.id, this.sr); v.kpos = 0; v.kg = kitGain(o.velocity ?? 100); v.skin = null; v.guest = this.guests?.[pi] || null; this.lastHit = { pad: pi, vel }; if (v.guest) { v.kit = v.guest[0]; return; }
    if (this.m.blend > 0) { const m = this.m, s = new Skin(this.sr, pad, m, this.allBrushes()); s.strike(vel); v.skin = s; v.sg = kitRms(pad.id, this.sr) / skinRms(this.sr, pad, m) * kitGain(o.velocity ?? 100) / vel; // level-matched to the kit at this velocity
      const fs = this.sr; v.sh = [bandpass(clamp(s.f0 * 2.3, 60, fs * 0.4), fs, 12), bandpass(clamp(s.f0 * 0.62, 40, fs * 0.4), fs, 4)]; v.env = 0; v.hp = 0; } }
  // a guest is a whole stereo hit made elsewhere (hollow). it takes the pad's place: no skin, no kit, only its own velocity.
  setGuests(list) { this.guests = list || null; }
  noteOff() {} allOff() { for (const v of this.voices) v.active = false; }
  process(out, start, len, outR = null) { const m = this.m, bl = m.blend, dr = m.drive, gd = 1 + 9 * dr, a = 1 - Math.exp(-1 / (0.0005 * this.sr)), r = 1 - Math.exp(-1 / (0.06 * this.sr)); let acc = 0;
    for (const v of this.voices) { if (!v.active) continue; const s = v.skin; if (v.guest) { const [gl, gr] = v.guest, g = v.kg, n = Math.min(len, gl.length - v.kpos); for (let i = 0; i < n; i++) { const x = gl[v.kpos + i] * g, y = gr[v.kpos + i] * g; if (outR) { out[start + i] += x; outR[start + i] += y; } else out[start + i] += (x + y) / 2; acc += x * x; } v.kpos += n; if (v.kpos >= gl.length) v.active = false; continue; }
      for (let i = 0; i < len; i++) { let kit = 0; if (v.kpos < v.kit.length) kit = v.kit[v.kpos++] * v.kg; let l = kit * (1 - bl), rr = l;
        if (s && bl > 0) { let pl = 0, pr = 0; if (s.active) { const pv = s.step(); pl = pv[0] * v.sg; pr = pv[1] * v.sg; }
          const mid = 0.5 * (pl + pr); let sh = 0; if (m.shell > 0.001) sh = m.shell * 1.6 * (runBp(v.sh[0], mid) + 0.8 * runBp(v.sh[1], mid));
          let wire = 0; if (v.pad.wires && m.wires > 0.001) { const mag = Math.abs(mid); v.env += (mag > v.env ? a : r) * (mag - v.env); this.nz = (Math.imul(this.nz, 1664525) + 1013904223) >>> 0; const n = this.nz / 2147483648 - 1, h = n - v.hp; v.hp = n; wire = m.wires * Math.min(0.5, v.env * 6) * h; }
          let xl = pl + sh + wire, xr = pr + sh + wire; if (dr > 0) { xl = Math.tanh(gd * xl) / Math.sqrt(gd); xr = Math.tanh(gd * xr) / Math.sqrt(gd); }
          l += bl * safe(xl); rr += bl * safe(xr); }
        out[start + i] += l; if (outR) outR[start + i] += rr; acc += l * l; }
      if (v.kpos >= v.kit.length && (!s || !s.active) && (!s || v.env < 1e-4 || !v.pad.wires)) v.active = false; }
    for (let i = 0; i < len; i++) { out[start + i] = clip(out[start + i]); if (outR) outR[start + i] = clip(outR[start + i]); } this.level = Math.sqrt(acc / Math.max(1, len)); }
}
// offline: same class, same maths. mono = mean of the two pickups. bar-exact for any metre: beatsPerBar may be fractional (13/16 is 3.25). the tail folds onto the bar line.
export function renderNotes(notes, params, { bpm = 120, bars = 1, sr = 44100, beatsPerBar = 4, fold = true, stereo = false, brushes = [], guests = null } = {}) {
  const spb = 60 / bpm * sr, n = Math.round(bars * beatsPerBar * spb), tailN = fold ? Math.round(sr * 3.0) : 0, total = n + tailN, L = new Float32Array(total), R = new Float32Array(total);
  const ev = notes.map((x) => ({ at: Math.round(x.startBeat * spb), x })).sort((a, b) => a.at - b.at); const t = new Stone(sr, params); t.setGuests(guests); for (const b of brushes) t.addBrush(b); let pos = 0;
  const run = (a, b) => { for (let s = a; s < b; s += 128) { const l = Math.min(128, b - s); t.process(L, s, l, R); } };
  for (const e of ev) { const at = Math.min(total, e.at); if (at > pos) { run(pos, at); pos = at; } t.noteOn(e.x.note, { velocity: e.x.velocity }); } if (pos < total) run(pos, total);
  const fin = (a) => { if (!fold) return a; const r = a.slice(0, n); for (let i = 0; i < tailN; i++) r[i % n] += a[n + i]; return r; }; if (stereo) return [fin(L), fin(R)]; const mono = new Float32Array(total); for (let i = 0; i < total; i++) mono[i] = 0.5 * (L[i] + R[i]); return fin(mono);
}
export { PADS };
