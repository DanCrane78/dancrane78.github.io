// stage engine. an audio worklet that plays backing tracks from memory for a live show.
// songs are held as 16-bit numbers (half the memory of floats). one song is current; the next one can be
// loaded alongside it, and plays under it during a crossfade. every performance move lands on a bar line
// of the current song: cut comes back on the next bar, a jump to a part lands on the next bar, a loop
// repeats whole bars. after the mix: mono (if asked), the master level and a look-ahead limiter at -1 dB.
// the page sends the songs, their tempo and the moves; this sends back where the song is, every few blocks.

const soft = v => { const a = Math.abs(v); return a < .9 ? v : Math.sign(v) * (.9 + .1 * Math.tanh((a - .9) / .1)) };
// a state-variable filter (cytomic's trapezoidal form)
function svf(s, v, g, k) {
  const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
  const v3 = v - s[1], v1 = a1 * s[0] + a2 * v3, v2 = s[1] + a2 * s[0] + a3 * v3;
  s[0] = 2 * v1 - s[0]; s[1] = 2 * v2 - s[1];
  return v - k * v1 - v2; // high
}
const XF = 96; // samples of crossfade when a loop jumps back, so it never clicks

const Base = typeof AudioWorkletProcessor === 'function' ? AudioWorkletProcessor : class { constructor() { this.port = { postMessage() {} } } };

class StageEngine extends Base {
  constructor() {
    super();
    const sr = this.sr = typeof sampleRate === 'number' ? sampleRate : 48000;
    this.V = new Map(); this.cur = null; this.old = null;
    this.rate = 1; this.mono = false; this.master = 1; this.ceil = Math.pow(10, -1 / 20);
    this.cut = { on: false, back: false, mode: 'silence', c: 0, s: [[0, 0], [0, 0]] };
    this.loop = null; this.xf = null; this.jump = null; this.spin = null; this.echo = null; this.lastBar = null;
    // echo out: a ping-pong delay, up to 3 s
    this.dN = Math.ceil(sr * 3.2); this.dL = new Float32Array(this.dN); this.dR = new Float32Array(this.dN); this.dw = 0; this.dt = sr * .5; this.dlp = [0, 0];
    // limiter: 1.5 ms look-ahead
    this.D = Math.max(1, Math.round(.0015 * sr)); this.lL = new Float32Array(this.D); this.lR = new Float32Array(this.D); this.li = 0;
    this.env = 1; this.ka = 1 - Math.exp(-1 / (this.D / 4)); this.kr = 1 - Math.exp(-1 / (.12 * sr));
    this.kc = 1 - Math.exp(-1 / (.004 * sr));
    this.gr = 1; this.pk = 0; this.tick = 0; this.ev = [];
    this.port.onmessage = e => this.msg(e.data);
  }
  reset() { const c = this.cut; c.on = c.back = false; c.c = 0; this.loop = this.xf = this.jump = this.spin = null; this.echo = null; this.lastBar = null }
  fadeTo(v, to, secs, stop) { v.gt = to; v.step = Math.abs(to - v.g) / Math.max(1, secs * this.sr); v.stop = !!stop; if (v.step === 0) v.step = 1 }
  bar(v) { return 4 * 60 / v.bpm * this.sr }
  msg(m) {
    const sr = this.sr, v = this.cur;
    switch (m.t) {
      case 'load': this.V.set(m.id, { id: m.id, L: m.L, R: m.R, N: m.L.length, h: 0, g: 0, gt: 0, step: 0, on: false, stop: false, gain: m.gain || 1, bpm: m.bpm || 120, off: m.off || 0 }); break;
      case 'free': { const w = this.V.get(m.id); if (w === this.cur) this.cur = null; if (w === this.old) this.old = null; this.V.delete(m.id); break }
      case 'meta': { const w = this.V.get(m.id); if (w) for (const k of ['gain', 'bpm', 'off']) if (m[k] != null) w[k] = m[k]; break }
      case 'cue': {
        const w = this.V.get(m.id); if (!w) break;
        if (v && v !== w && v.on) { this.fadeTo(v, 0, .02, true); this.old = v }
        this.cur = w; w.h = Math.max(0, Math.min(w.N - 1, (m.s || 0) * sr)); w.on = false; w.g = 0; w.gt = 0; this.reset(); break
      }
      case 'play': if (v) { if (v.h >= v.N - 1) v.h = 0; v.on = true; this.fadeTo(v, 1, m.fade || .006, false) } break;
      case 'stop': if (v && v.on) this.fadeTo(v, 0, m.fade || .01, true); break;
      case 'seek': if (v) { v.h = Math.max(0, Math.min(v.N - 1, m.s * sr)); this.loop = this.jump = this.xf = this.spin = null; this.lastBar = null } break;
      case 'xfade': {
        const w = this.V.get(m.to); if (!w) break;
        if (v && v.on && v !== w) { this.fadeTo(v, 0, m.len, true); this.old = v }
        w.h = (m.s || 0) * sr; w.g = 0; w.on = true; this.cur = w; this.reset(); this.fadeTo(w, 1, m.len, false); break
      }
      case 'cut':
        if (m.on) { this.cut.on = true; this.cut.back = false; if (m.mode) this.cut.mode = m.mode }
        else if (this.cut.on) { if (m.now || !(v && v.on)) { this.cut.on = false; this.cut.back = false } else this.cut.back = true }
        break;
      case 'loop':
        if (m.on && v) {
          const bar = this.bar(v), b0 = v.off * sr, k = Math.floor((v.h - b0) / bar);
          const a = Math.max(0, b0 + k * bar), b = Math.min(v.N, a + (m.bars || 2) * bar);
          if (b - a > XF * 4) this.loop = { a, b };
        } else this.loop = null;
        break;
      case 'jump': if (v) { if (m.now || !v.on) { v.h = Math.max(0, Math.min(v.N - 1, m.s * sr)); this.loop = null; this.lastBar = null } else this.jump = m.s * sr } break;
      case 'spin': if (v && v.on) { this.spin = { p: v.h, t: 0, to: Math.max(0, m.s * sr) }; this.loop = this.jump = this.xf = null; this.cut.on = this.cut.back = false } break;
      case 'echo': if (v && v.on && !this.echo) { this.echo = { dry: 1, step: 1 / (60 / v.bpm * sr * 2) }; this.dt = .75 * 60 / v.bpm * sr; this.loop = null } break;
      case 'rate': this.rate = Math.max(.25, Math.min(2, m.r || 1)); break;
      case 'mix': if (m.mono != null) this.mono = !!m.mono; if (m.master != null) this.master = m.master; break;
    }
  }
  rd(b, p) { const N = b.length; if (p < 0) p = 0; const i = p | 0; if (i >= N - 1) return i < N ? b[i] / 32768 : 0; const f = p - i; return (b[i] + (b[i + 1] - b[i]) * f) / 32768 }
  gainStep(v) {
    if (v.g === v.gt) return;
    v.g = v.g < v.gt ? Math.min(v.gt, v.g + v.step) : Math.max(v.gt, v.g - v.step);
    if (v.g === 0 && v.stop) { v.on = false; v.stop = false; if (v === this.cur) this.ev.push({ t: 'stopped', id: v.id }) }
  }
  process(_, outs) {
    const o = outs[0], oL = o[0], oR = o[1] || o[0], n = oL.length, sr = this.sr, cut = this.cut;
    for (let i = 0; i < n; i++) {
      let l = 0, r = 0, send = 0;
      const v = this.cur;
      if (v && v.on) {
        const bar = this.bar(v), b0 = v.off * sr;
        // a new bar: moves that wait for the bar line happen now
        let bi = Math.floor((v.h - b0) / bar);
        if (this.lastBar !== null && bi > this.lastBar) {
          if (cut.back) { cut.on = false; cut.back = false }
          if (this.jump !== null) { v.h = Math.max(0, Math.min(v.N - 1, this.jump + (v.h - (b0 + bi * bar)))); this.jump = null; this.loop = null; this.xf = null; bi = Math.floor((v.h - b0) / bar) }
        }
        this.lastBar = bi;
        if (this.loop && v.h >= this.loop.b) { this.xf = { p: v.h, k: 0 }; v.h = this.loop.a + (v.h - this.loop.b); this.lastBar = Math.floor((v.h - b0) / bar) }
        let a, b;
        if (this.spin) {
          // rewind: the record is pulled back, then the song starts again from the target
          const s = this.spin, t = s.t / sr, rate = t < .12 ? 1 - 3.5 * t / .12 : -2.5, g = t > .35 ? Math.max(0, 1 - (t - .35) / .2) : 1;
          a = this.rd(v.L, s.p) * g; b = this.rd(v.R, s.p) * g; s.p = Math.max(0, s.p + rate); s.t++;
          if (t >= .55) { v.h = Math.min(v.N - 1, s.to); this.spin = null; this.lastBar = null; v.g = 0; this.fadeTo(v, 1, .008, false) }
        } else {
          a = this.rd(v.L, v.h); b = this.rd(v.R, v.h);
          if (this.xf) { const k = this.xf.k / XF; a = a * k + this.rd(v.L, this.xf.p) * (1 - k); b = b * k + this.rd(v.R, this.xf.p) * (1 - k); this.xf.p += this.rate; if (++this.xf.k >= XF) this.xf = null }
          v.h += this.rate;
          if (v.h >= v.N) { v.h = v.N; v.on = false; this.loop = null; this.ev.push({ t: 'ended', id: v.id }) }
        }
        this.gainStep(v);
        let g = v.g * v.gain;
        // cut: the beat drops out (or goes thin) and comes back on the next bar
        cut.c += ((cut.on ? 1 : 0) - cut.c) * this.kc;
        if (cut.c > 1e-4) {
          if (cut.mode === 'thin') {
            const fg = Math.tan(Math.PI * 1100 / sr), ha = svf(cut.s[0], a, fg, 1.3), hb = svf(cut.s[1], b, fg, 1.3);
            a += (ha * .9 - a) * cut.c; b += (hb * .9 - b) * cut.c;
          } else { a *= 1 - cut.c; b *= 1 - cut.c }
        } else if (cut.c < 1e-6 && cut.s[0][0] !== 0) { cut.s = [[0, 0], [0, 0]] }
        if (this.echo) {
          const e = this.echo; send = g; g *= e.dry; e.dry = Math.max(0, e.dry - e.step);
          if (e.dry === 0) { this.echo = null; v.on = false; this.loop = null; this.ev.push({ t: 'ended', id: v.id }) }
        }
        l = a * g; r = b * g;
        if (send) { send = (a + b) * .5 * send }
      } else if (cut.c > 0) cut.c = 0;
      const w = this.old;
      if (w && w !== v) {
        if (w.on) { const g = w.g * w.gain; l += this.rd(w.L, w.h) * g; r += this.rd(w.R, w.h) * g; w.h += 1; if (w.h >= w.N) w.on = false; this.gainStep(w) }
        else this.old = null;
      }
      // the echo keeps ringing after the song has gone
      {
        let rp = this.dw - this.dt; if (rp < 0) rp += this.dN; const ri = rp | 0, rf = rp - ri, rj = ri + 1 >= this.dN ? 0 : ri + 1;
        const el = this.dL[ri] + (this.dL[rj] - this.dL[ri]) * rf, er = this.dR[ri] + (this.dR[rj] - this.dR[ri]) * rf;
        this.dlp[0] += (er - this.dlp[0]) * .3; this.dlp[1] += (el - this.dlp[1]) * .3;
        this.dL[this.dw] = send + this.dlp[0] * .58; this.dR[this.dw] = this.dlp[1] * .58;
        if (++this.dw >= this.dN) this.dw = 0;
        l += el * .85; r += er * .85;
      }
      if (this.mono) l = r = (l + r) * .5;
      l *= this.master; r *= this.master;
      // look-ahead limiter: never over -1 dB
      const p = Math.max(Math.abs(l), Math.abs(r)), need = p > this.ceil ? this.ceil / p : 1;
      this.env += (need - this.env) * (need < this.env ? this.ka : this.kr);
      const dl = this.lL[this.li], dr = this.lR[this.li]; this.lL[this.li] = l; this.lR[this.li] = r; if (++this.li >= this.D) this.li = 0;
      const ol = soft(dl * this.env), or = soft(dr * this.env);
      oL[i] = ol; oR[i] = or;
      if (this.env < this.gr) this.gr = this.env;
      const ap = Math.max(Math.abs(ol), Math.abs(or)); if (ap > this.pk) this.pk = ap;
    }
    for (const e of this.ev) this.port.postMessage(e); this.ev.length = 0;
    if (++this.tick >= 3) {
      this.tick = 0; const v = this.cur;
      this.port.postMessage({ t: 'pos', id: v ? v.id : null, s: v ? (this.spin ? this.spin.p : v.h) / sr : 0, at: (typeof currentTime === 'number' ? currentTime : 0) + n / sr,
        play: !!(v && v.on && !v.stop), cut: this.cut.on, back: this.cut.back, loop: this.loop ? [this.loop.a / sr, this.loop.b / sr] : null,
        jump: this.jump !== null, spin: !!this.spin, echo: !!this.echo, rate: this.rate, gr: this.gr, pk: this.pk });
      this.gr = 1; this.pk = 0;
    }
    return true;
  }
}
if (typeof registerProcessor === 'function') registerProcessor('stage', StageEngine);
if (typeof module !== 'undefined') module.exports = { StageEngine };
