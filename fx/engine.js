// next door’s party engine. an audio worklet that plays the song and puts it through one effect at a time,
// with every effect locked to the song's beat. the page sends the song, the tempo, the program and where the finger is.
// x and y are 0..1 (y = 1 at the top of the pad). on = the finger is down (or hold is on).
const STEPS = {
  echo: [.25, .5, .75, 1, 1.5, 2],        // beats: 1/16, 1/8, 3/16, 1/4, 3/8, 1/2
  repeat: [2, 1, .5, .25, .125],          // 1/2 note down to 1/32
  gate: [1, .5, .25, .125],               // 1/4 down to 1/32
  reverse: [4, 2, 1, .5],                 // a bar down to 1/8
  jet: [4, 2, 1, .5, .25],                // one sweep a bar down to one every 1/16
};
const pick = (a, x) => a[Math.min(a.length - 1, Math.floor(x * a.length))];
const TAU = Math.PI * 2, WET = 1.4;

function verb(sr, spread) {
  const s = sr / 44100, C = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], A = [556, 441, 341, 225];
  return {
    c: C.map(n => ({ b: new Float32Array(Math.round((n + spread) * s)), i: 0, f: 0 })),
    a: A.map(n => ({ b: new Float32Array(Math.round((n + spread) * s)), i: 0 })),
  };
}
function runVerb(v, x, fb, damp) {
  let o = 0;
  for (const c of v.c) { const y = c.b[c.i]; c.f = y * (1 - damp) + c.f * damp; c.b[c.i] = x + c.f * fb; if (++c.i >= c.b.length) c.i = 0; o += y }
  for (const a of v.a) { const y = a.b[a.i]; a.b[a.i] = o + y * .5; if (++a.i >= a.b.length) a.i = 0; o = y - o }
  return o;
}
// a state-variable filter (cytomic's trapezoidal form), stable while the cutoff moves
function svf(s, v, g, k) {
  const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
  const v3 = v - s[1], v1 = a1 * s[0] + a2 * v3, v2 = s[1] + a2 * s[0] + a3 * v3;
  s[0] = 2 * v1 - s[0]; s[1] = 2 * v2 - s[1];
  return [v2, v - k * v1 - v2]; // low, high
}
const soft = v => { const a = Math.abs(v); return a < .8 ? v : Math.sign(v) * (.8 + .16 * Math.tanh((a - .8) / .16)) };

class FxPad extends AudioWorkletProcessor {
  constructor() {
    super();
    const sr = sampleRate; this.sr = sr;
    this.L = null; this.R = null; this.N = 0; this.head = 0; this.playing = false;
    this.bpm = 120; this.off = 0;
    this.prog = 'filter'; this.tx = .5; this.ty = .5; this.x = .5; this.y = .5; this.on = false;
    this.env = 0; this.kxy = 1 - Math.exp(-1 / (.02 * sr)); this.kenv = 1 - Math.exp(-1 / (.004 * sr));
    this.ks = 1 - Math.exp(-1 / (.06 * sr));
    // the song fades in and out over a few milliseconds on play and stop, so neither clicks
    this.pg = 0; this.stopping = false; this.kpg = 1 - Math.exp(-1 / (.005 * sr));
    // echo: a ping-pong delay up to 4 seconds
    this.dN = Math.ceil(sr * 4.2); this.dL = new Float32Array(this.dN); this.dR = new Float32Array(this.dN); this.dw = 0;
    this.dt = sr * .5; this.dfb = .5; this.dlp = [0, 0]; this.dhp = [0, 0];
    // space
    this.vL = verb(sr, 0); this.vR = verb(sr, 23); this.vfb = .84;
    // filter
    this.fl = [[0, 0], [0, 0]]; this.fh = [[0, 0], [0, 0]];
    // repeat, tape stop, chop, crush, jet
    this.rep = null; this.lastQ = null; this.tp = null; this.gs = 1;
    this.ch = [0, 0]; this.cc = 0;
    this.jN = 2048; this.jL = new Float32Array(this.jN); this.jR = new Float32Array(this.jN); this.jw = 0;
    this.rec = null; this.tick = 0;
    this.port.onmessage = e => this.msg(e.data);
  }
  msg(m) {
    if (m.t === 'load') { this.L = m.L; this.R = m.R; this.N = m.L.length; this.head = 0; this.rep = this.tp = null }
    else if (m.t === 'play') { if (!this.playing) this.pg = 0; this.playing = !!this.N; this.stopping = false }
    else if (m.t === 'stop') { if (this.playing) this.stopping = true }
    else if (m.t === 'seek') { this.head = Math.max(0, Math.min(this.N - 1, Math.round(m.s * this.sr))); this.rep = null; if (this.tp) this.tp.pos = this.head }
    else if (m.t === 'tempo') { this.bpm = m.bpm; this.off = m.off }
    else if (m.t === 'prog') { this.prog = m.p; this.rep = this.tp = null; this.env = 0 }
    else if (m.t === 'xy') {
      if (m.on && !this.on) { this.x = m.x; this.y = m.y; if (this.prog === 'stop') this.tp = { pos: this.head, t: 0 } }
      this.tx = m.x; this.ty = m.y; this.on = m.on;
    }
    else if (m.t === 'rec') {
      if (m.on) this.rec = [];
      else if (this.rec) {
        const n = this.rec.reduce((a, b) => a + b[0].length, 0), L = new Float32Array(n), R = new Float32Array(n); let o = 0;
        for (const [a, b] of this.rec) { L.set(a, o); R.set(b, o); o += a.length }
        this.rec = null; this.port.postMessage({ t: 'rec', L, R }, [L.buffer, R.buffer]);
      }
    }
  }
  rd(b, p) { const N = this.N; p %= N; if (p < 0) p += N; const i = p | 0, f = p - i, j = i + 1 >= N ? 0 : i + 1; return b[i] + (b[j] - b[i]) * f }
  process(_, outs) {
    const o = outs[0], oL = o[0], oR = o[1] || o[0], n = oL.length, sr = this.sr;
    const spb = 60 / this.bpm * sr, b0 = this.off * sr, P = this.prog;
    const play = this.playing && this.N > 0, want = this.on && play;
    for (let i = 0; i < n; i++) {
      this.x += (this.tx - this.x) * this.kxy; this.y += (this.ty - this.y) * this.kxy;
      const x = this.x, y = this.y, h = this.head, beat = (h - b0) / spb;
      let l = 0, r = 0;
      if (play) { l = this.L[h]; r = this.R[h] }
      let eng = want, fl = l, fr = r;
      // ---- effects that move where the sound is read from ----
      if (P === 'repeat') {
        const q = Math.floor(beat / .25);
        if (want && !this.rep && this.lastQ !== null && q !== this.lastQ) this.rep = { src: h, start: h, len: pick(STEPS.repeat, x) * spb };
        this.lastQ = q;
        if (this.rep) {
          let ph = h - this.rep.start;
          if (ph >= this.rep.len) { this.rep.start += this.rep.len; this.rep.len = pick(STEPS.repeat, x) * spb; ph = h - this.rep.start }
          const dy = y - .5, semis = Math.abs(dy) < .06 ? 0 : (dy - Math.sign(dy) * .06) / .44 * 12, rate = Math.pow(2, semis / 12);
          const F = .002 * sr, w = Math.min(1, ph / F, (this.rep.len - ph) / F), p = this.rep.src + ph * rate;
          fl = this.rd(this.L, p) * w; fr = this.rd(this.R, p) * w;
        }
        eng = want && !!this.rep;
        if (!want && this.env < 1e-3) this.rep = null;
      } else if (P === 'reverse') {
        const seg = pick(STEPS.reverse, x) * spb, rel = h - b0, k = Math.floor(rel / seg), ph = rel - k * seg, p = b0 + k * seg + seg - ph;
        const F = .003 * sr, w = Math.min(1, ph / F, (seg - ph) / F);
        if (play) { fl = this.rd(this.L, p) * w; fr = this.rd(this.R, p) * w }
      } else if (P === 'stop') {
        if (this.tp) {
          const T = .25 * Math.pow(2, x * 4) * spb, t = this.tp.t; let rate;
          if (y < .5) rate = Math.max(0, 1 - t / T);
          else { const a = T * .3; rate = t < a ? 1 - 4 * t / a : Math.min(0, -3 + 3 * (t - a) / (T - a)) }
          this.tp.pos += rate; this.tp.t++;
          const g = Math.min(1, Math.abs(rate) * 4);
          fl = this.rd(this.L, this.tp.pos) * g; fr = this.rd(this.R, this.tp.pos) * g;
          if (!want && this.env < 1e-3) this.tp = null;
        }
        eng = want && !!this.tp;
      }
      this.env += ((eng ? 1 : 0) - this.env) * this.kenv;
      const e = this.env;
      l = l + (fl - l) * e; r = r + (fr - r) * e;
      if (play) { this.pg += ((this.stopping ? 0 : 1) - this.pg) * this.kpg; l *= this.pg; r *= this.pg }
      // ---- effects that colour the sound ----
      if (P === 'filter') {
        const lo = x < .5, fc = lo ? 70 * Math.pow(20000 / 70, Math.min(1, x / .46)) : 20 * Math.pow(9000 / 20, Math.max(0, (x - .54) / .46));
        const g = Math.tan(Math.PI * Math.min(fc, sr * .45) / sr), k = 2 - 1.9 * y; // y: resonance
        const a = svf(this.fl[0], l, g, k), b = svf(this.fl[1], r, g, k);
        const vl = lo ? a[0] : a[1], vr = lo ? b[0] : b[1];
        l += (vl - l) * e; r += (vr - r) * e;
      } else if (P === 'gate') {
        const len = pick(STEPS.gate, x), ph = ((beat % len) + len) % len / len, tgt = ph < .5 ? 1 : 0;
        this.gs += (tgt - this.gs) * (1 - Math.exp(-1 / (.0015 * sr)));
        const g = 1 - y * (1 - this.gs) * e; l *= g; r *= g;
      } else if (P === 'crush') {
        const f = 1 + Math.round(x * x * 40), lv = Math.pow(2, 15 - y * 13);
        if (++this.cc >= f) { this.cc = 0; this.ch[0] = Math.round(l * lv) / lv; this.ch[1] = Math.round(r * lv) / lv }
        l += (this.ch[0] - l) * e; r += (this.ch[1] - r) * e;
      } else if (P === 'jet') {
        const cyc = pick(STEPS.jet, x), ph = beat / cyc;
        const dl = (.0004 + .005 * (.5 - .5 * Math.cos(TAU * ph))) * sr, dr = (.0004 + .005 * (.5 - .5 * Math.cos(TAU * (ph + .25)))) * sr;
        const rl = this.jbuf(this.jL, dl), rr = this.jbuf(this.jR, dr), fb = .2 + .7 * y;
        this.jL[this.jw] = l + rl * fb * e; this.jR[this.jw] = r + rr * fb * e; if (++this.jw >= this.jN) this.jw = 0;
        l = l * (1 - .3 * e) + rl * .7 * e; r = r * (1 - .3 * e) + rr * .7 * e;
      }
      // ---- echo and space keep ringing after you let go ----
      let es = 0, vs = 0;
      if (P === 'echo') { es = e; this.dt += (pick(STEPS.echo, x) * spb - this.dt) * this.ks; if (want) this.dfb = .3 + .6 * y }
      {
        let rp = this.dw - this.dt; if (rp < 0) rp += this.dN; const ri = rp | 0, rf = rp - ri, rj = ri + 1 >= this.dN ? 0 : ri + 1;
        const el = this.dL[ri] + (this.dL[rj] - this.dL[ri]) * rf, er = this.dR[ri] + (this.dR[rj] - this.dR[ri]) * rf;
        // darker and thinner each time round
        this.dlp[0] += (er - this.dlp[0]) * .35; this.dlp[1] += (el - this.dlp[1]) * .35;
        this.dhp[0] += (this.dlp[0] - this.dhp[0]) * .02; this.dhp[1] += (this.dlp[1] - this.dhp[1]) * .02;
        const m = (l + r) * .5 * es;
        this.dL[this.dw] = m + (this.dlp[0] - this.dhp[0]) * this.dfb; this.dR[this.dw] = (this.dlp[1] - this.dhp[1]) * this.dfb;
        if (++this.dw >= this.dN) this.dw = 0;
        l += el * .8; r += er * .8;
      }
      let freeze = false;
      if (P === 'space') {
        freeze = want && x > .92; vs = e * (.35 + .65 * y) * (freeze ? .3 : 1);
        if (want) this.vfb = freeze ? .996 : .7 + .25 * Math.min(1, x / .92); else if (this.vfb > .97) this.vfb = .9;
      }
      else if (P === 'reverse') vs = e * y * .8;
      if (P !== 'space' && this.vfb > .97) this.vfb = .9; // a frozen room fades once you let go or move on
      {
        const inp = (l + r) * .5 * vs * .028, damp = freeze ? .05 : .3;
        const wl = runVerb(this.vL, inp, this.vfb, damp), wr = runVerb(this.vR, inp, this.vfb, damp);
        const duck = P === 'space' ? 1 - .45 * e * y : 1;
        l = l * duck + wl * WET; r = r * duck + wr * WET;
      }
      oL[i] = soft(l); oR[i] = soft(r);
      if (play && ++this.head >= this.N) this.head = 0;
      if (this.stopping && this.pg < 1e-4) { this.playing = false; this.stopping = false; this.rep = this.tp = null }
    }
    if (this.rec) this.rec.push([Float32Array.from(oL), Float32Array.from(oR)]);
    if (++this.tick >= 3) { this.tick = 0; this.port.postMessage({ t: 'pos', h: this.head, at: currentTime + n / sr, eng: this.env > .5 }) }
    return true;
  }
  jbuf(b, d) { let p = this.jw - d; if (p < 0) p += this.jN; const i = p | 0, f = p - i, j = i + 1 >= this.jN ? 0 : i + 1; return b[i] + (b[j] - b[i]) * f }
}
if (typeof registerProcessor === 'function') registerProcessor('fxpad', FxPad);
if (typeof module !== 'undefined') module.exports = { FxPad, STEPS };
