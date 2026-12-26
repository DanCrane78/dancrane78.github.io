// stage engine. an audio worklet that plays backing tracks from memory for a live show.
// a song is one or more tracks (the main mix plus any layers, such as hook vocals or the drums) held as
// 16-bit numbers, half the memory of floats. one song is current; the next can be loaded alongside it and
// plays under it during a crossfade or a mix. every move lands on a bar line of the current song: cut and
// the sweep come back on the next bar, a jump to a part lands on the next bar, a loop repeats whole bars
// (or a whole part), a mix starts the next song on a bar line at the same tempo.
// tempo and key: a song can play faster or slower without changing key, and in another key without
// changing speed (overlap-add with a waveform-similarity search, so beats stay tight at small changes).
// drop pads (tags, horns, sirens) play on top, on the next beat if asked. after the mix: mono (if asked),
// the master level and a look-ahead limiter at -1 dB.
// the little desk: a track fader (every song), a pads-and-moves fader (pads and the echo), the click level and the master.
// versions: a song can also hold other versions of itself (a backing without the hook, one with a guest verse), lined up on the same
// timeline. one sounds at a time. a switch lands on the next bar, or at once, and the two cross over. a version that isn't here changes nothing.
// each song can have its own low and high trim (gentle shelves at 120 hz and 7 khz), its own mono or stereo, and an echo send
// for the drop pads. none of it touches where the song is.
// count-in and click: before a song starts it can count in a bar or two of clicks on its own beat grid, and a click can
// follow the beat while it plays. the click goes to both sides, or to one side only: then the music is summed to mono on
// the other side (split track), so the click can feed in-ears and stay out of the pa.
// the page sends the songs and the moves; this sends back where the song is, every few blocks.

const soft = v => { const a = Math.abs(v); return a < .9 ? v : Math.sign(v) * (.9 + .1 * Math.tanh((a - .9) / .1)) };
// a state-variable filter (cytomic's trapezoidal form): returns [low, high]
function svf(s, v, g, k) {
  const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
  const v3 = v - s[1], v1 = a1 * s[0] + a2 * v3, v2 = s[1] + a2 * s[0] + a3 * v3;
  s[0] = 2 * v1 - s[0]; s[1] = 2 * v2 - s[1];
  SV[0] = v2; SV[1] = v - k * v1 - v2; return SV;
}
const SV = [0, 0];
// a shelf (rbj cookbook, slope 1): returns [b0,b1,b2,a1,a2] for a gain in db at frequency f
function shelf(hi, db, f, sr) {
  const A = Math.pow(10, db / 40), w = 2 * Math.PI * f / sr, c = Math.cos(w), s = Math.sin(w), al = s / 2 * Math.SQRT2, q = 2 * Math.sqrt(A) * al;
  let b0, b1, b2, a0, a1, a2;
  if (!hi) { b0 = A * ((A + 1) - (A - 1) * c + q); b1 = 2 * A * ((A - 1) - (A + 1) * c); b2 = A * ((A + 1) - (A - 1) * c - q); a0 = (A + 1) + (A - 1) * c + q; a1 = -2 * ((A - 1) + (A + 1) * c); a2 = (A + 1) + (A - 1) * c - q }
  else { b0 = A * ((A + 1) + (A - 1) * c + q); b1 = -2 * A * ((A - 1) + (A + 1) * c); b2 = A * ((A + 1) + (A - 1) * c - q); a0 = (A + 1) - (A - 1) * c + q; a1 = 2 * ((A - 1) - (A + 1) * c); a2 = (A + 1) - (A - 1) * c - q }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
const EQ = [0, 0];
const bq = (k, z, x) => { const y = k[0] * x + z[0]; z[0] = k[1] * x - k[3] * y + z[1]; z[1] = k[2] * x - k[4] * y; return y };
const XF = 96; // samples of crossfade when a loop jumps back, so it never clicks
const Base = typeof AudioWorkletProcessor === 'function' ? AudioWorkletProcessor : class { constructor() { this.port = { postMessage() {} } } };
const SR = () => typeof sampleRate === 'number' ? sampleRate : 48000;
const NOW = () => typeof currentTime === 'number' ? currentTime : 0;

class StageEngine extends Base {
  constructor() {
    super();
    const sr = this.sr = SR();
    this.V = new Map(); this.cur = null; this.old = null;
    this.rate = 1; this.mono = false; this.master = 1; this.trk = 1; this.fx = 1; this.ceil = Math.pow(10, -1 / 20);
    this.cut = { on: false, back: false, mode: 'silence', c: 0, s: [[0, 0], [0, 0]] };
    this.sw = { on: false, back: false, mode: 'low', amt: 0, rate: 0, s: [[0, 0], [0, 0]] };
    this.loop = null; this.xf = null; this.jump = null; this.spin = null; this.echo = null; this.seg = null; this.fol = null; this.lastBar = null; this.lastBeat = null;
    // tempo and key: grains of ~43 ms, half overlapping
    this.G = sr > 60000 ? 4096 : 2048; this.H = this.G / 2; this.win = new Float32Array(this.G);
    for (let i = 0; i < this.G; i++) this.win[i] = .5 - .5 * Math.cos(2 * Math.PI * i / this.G);
    this.kg = 1 - Math.exp(-1 / (1.5 * sr)); // a mixed-in song glides to its own tempo
    this.kt = 1 - Math.exp(-1 / (.012 * sr)); // a layer switching on or off
    // echo out: a ping-pong delay, up to 3 s
    this.dN = Math.ceil(sr * 3.2); this.dL = new Float32Array(this.dN); this.dR = new Float32Array(this.dN); this.dw = 0; this.dt = sr * .5; this.dlp = [0, 0];
    // limiter: 1.5 ms look-ahead
    this.D = Math.max(1, Math.round(.0015 * sr)); this.lL = new Float32Array(this.D); this.lR = new Float32Array(this.D); this.li = 0;
    this.env = 1; this.ka = 1 - Math.exp(-1 / (this.D / 4)); this.kr = 1 - Math.exp(-1 / (.12 * sr));
    this.kc = 1 - Math.exp(-1 / (.004 * sr));
    // drop pads
    this.P = []; this.pi = []; this.padQ = []; this.kp = 1 - Math.exp(-1 / (.015 * sr));
    this.gr = 1; this.pk = 0; this.tick = 0; this.ev = []; this.ml = 0; this.mr = 0;
    // click and count-in. pre: samples of count-in left before the song starts (its own position stays put meanwhile)
    this.clk = { on: false, side: 'both', vol: .5 }; this.pre = 0; this.preBeat = null; this.bl = null;
    this.port.onmessage = e => this.msg(e.data);
  }
  reset() { const c = this.cut; c.on = c.back = false; c.c = 0; const s = this.sw; s.on = s.back = false; s.amt = 0; this.loop = this.xf = this.jump = this.spin = this.seg = this.fol = null; this.echo = null; this.lastBar = this.lastBeat = null; this.padQ.length = 0; this.pre = 0; this.preBeat = null }
  fadeTo(v, to, secs, stop) { v.gt = to; v.step = Math.abs(to - v.g) / Math.max(1, secs * this.sr); v.stop = !!stop; if (v.step === 0) v.step = 1 }
  setVer(w, vid, tau) { const from = w.vi; w.vi = vid; w.vw = null; w.vk = 1 - Math.exp(-1 / (tau * this.sr)); if (!w.on) for (const t of w.T) if (t.vid) t.g = t.vid === vid ? 1 : 0; this.ev.push({ t: 'versed', id: w.id, vid, from }) }
  spb(v) { return 60 / v.bpm * this.sr }
  needSt(v) { return Math.abs(v.tempo - 1) > .001 || Math.abs(v.pr - 1) > .001 || v.tempoT != null }
  mkSt() { return { aL: new Float32Array(this.G), aR: new Float32Array(this.G), k: 0, prev: -1 } }
  voice(m) {
    const T = m.tracks.map(t => ({ L: t.L, R: t.R, beat: !!t.beat, on: t.on !== false, g: t.on !== false ? 1 : 0, vid: null, d: 0, vg: 1 }));
    T[0].vid = 'main'; T[0].on = true; T[0].g = 1;
    return { id: m.id, T, N: Math.max(...T.map(t => t.L.length)), h: 0, g: 0, gt: 0, step: 0, on: false, stop: false, gain: m.gain || 1, bpm: m.bpm || 120, off: m.off || 0,
      tempo: m.tempo || 1, tempoT: null, pr: Math.pow(2, (m.pitch || 0) / 12), bed: !!m.bed, st: null, mono: null, fxs: 0, eq: null, vi: 'main', vw: null, vk: this.kt };
  }
  // a song's own trims: shelves only when it has some, so a flat song costs nothing
  setEq(w, lo, hi) { w.lo = lo || 0; w.hi = hi || 0; w.eq = (w.lo || w.hi) ? { kl: shelf(false, w.lo, 120, this.sr), kh: shelf(true, w.hi, 7000, this.sr), z: [[0, 0], [0, 0], [0, 0], [0, 0]] } : null }
  eqLR(w, l, r) { const e = w.eq; if (!e) { EQ[0] = l; EQ[1] = r; return EQ } EQ[0] = bq(e.kh, e.z[2], bq(e.kl, e.z[0], l)); EQ[1] = bq(e.kh, e.z[3], bq(e.kl, e.z[1], r)); return EQ }
  msg(m) {
    if (m.n) this.n = m.n; // the last order heard, sent back with every report, so the page can tell an old report from a new one
    const sr = this.sr, v = this.cur;
    switch (m.t) {
      case 'load': this.V.set(m.id, this.voice(m)); break;
      case 'free': { const w = this.V.get(m.id); if (w === this.cur) this.cur = null; if (w === this.old) this.old = null; this.V.delete(m.id); break }
      case 'meta': {
        const w = this.V.get(m.id); if (!w) break;
        for (const k of ['gain', 'bpm', 'off', 'bed', 'fxs']) if (m[k] != null) w[k] = m[k];
        if (m.mono !== undefined) w.mono = m.mono;
        if (m.lo != null || m.hi != null) { const lo = m.lo != null ? m.lo : w.lo, hi = m.hi != null ? m.hi : w.hi; if (lo !== w.lo || hi !== w.hi || !w.eq !== !(lo || hi)) this.setEq(w, lo, hi) }
        if (m.tempo != null && w.tempoT == null) w.tempo = m.tempo;
        if (m.pitch != null) w.pr = Math.pow(2, m.pitch / 12);
        break;
      }
      case 'track': { const w = this.V.get(m.id); if (w && w.T[m.k]) { w.T[m.k].on = !!m.on; if (m.c) this.lc = m.c; w.T[m.k].lv = m.lv == null ? 1 : Math.max(0, Math.min(1, +m.lv || 0)) } break }
      // another version of the song: d is how far along the song it starts, vg its own level. the song's length stays the main one's
      case 'addver': { const w = this.V.get(m.id); if (!w || !m.L || m.vid === 'main') break; const t = { L: m.L, R: m.R || m.L, beat: false, on: true, g: 0, vid: m.vid, d: Math.round((m.ofs || 0) * sr), vg: m.vg == null ? 1 : m.vg }, i = w.T.findIndex(x => x.vid === m.vid); if (i > 0) { t.g = w.T[i].g; w.T[i] = t } else w.T.push(t); break }
      case 'vermeta': { const w = this.V.get(m.id), t = w && w.T.find(x => x.vid === m.vid); if (t) { if (m.ofs != null) t.d = Math.round(m.ofs * sr); if (m.vg != null) t.vg = m.vg } break }
      case 'delver': { const w = this.V.get(m.id); if (!w || m.vid === 'main') break; if (w.vi === m.vid) w.vi = 'main'; if (w.vw === m.vid) w.vw = null; w.T = w.T.filter(x => x.vid !== m.vid); break }
      case 'ver': {
        const w = this.V.get(m.id); if (!w) break;
        if (!w.T.some(x => x.vid === m.vid)) { this.ev.push({ t: 'vermiss', id: w.id, vid: m.vid }); break }
        if (m.vid === w.vi) { w.vw = null; break }
        if (m.now || w !== v || !w.on || this.pre > 0) this.setVer(w, m.vid, m.now ? .03 : .012); else w.vw = m.vid; break
      }
      case 'cue': {
        const w = this.V.get(m.id); if (!w) break;
        if (v && v !== w && v.on) { this.fadeTo(v, 0, .02, true); this.old = v }
        if (!this.echo) this.dt = .75 * this.spb(w) / (w.tempo || 1); // the echo send's delay: three quarters of a beat of this song
        this.cur = w; w.h = Math.max(0, Math.min(w.N - 1, (m.s || 0) * sr)); w.on = false; w.g = 0; w.gt = 0; w.st = null; w.tempoT = null; this.reset(); break
      }
      case 'play': if (v) {
        if (v.h >= v.N - 1) v.h = 0;
        // count in: whole bars of clicks that end on the bar line where the song's first full bar starts (a pickup plays under the last clicks)
        const bars = Math.max(0, Math.min(4, m.count | 0));
        if (bars) { const bar = 4 * this.spb(v), step = this.rate * v.tempo, d0 = (((v.off * sr - v.h) % bar) + bar) % bar, d = d0 > bar / 2 ? d0 - bar : d0; this.pre = Math.max(1, Math.round((bars * bar - d) / step)); this.preBeat = null; v.on = true; v.g = 0; v.gt = 0; this.preFade = m.fade || .006 }
        else { v.on = true; this.fadeTo(v, 1, m.fade || .006, false) }
      } break;
      // stop always wins: a skip, jump or rewind still waiting for its bar line is dropped, so nothing starts again after it.
      // stopped during a count-in, or already silent (a fade that hadn't begun): stopped at once, not left waiting for a fade that can't move
      case 'stop': if (v) v.vw = null; if (v && v.on) {
        this.seg = this.jump = this.spin = this.fol = null; this.loop = null;
        if (this.old && this.old !== v && this.old.on) this.fadeTo(this.old, 0, Math.min(m.fade || .01, .05), true);
        if (this.pre > 0 || v.g === 0) { this.pre = 0; v.on = false; v.stop = false; v.g = v.gt = 0; this.ev.push({ t: 'stopped', id: v.id }) }
        else this.fadeTo(v, 0, m.fade || .01, true)
      } else if (v) { this.pre = 0; this.seg = this.jump = this.spin = null } break;
      case 'click': for (const k of ['on', 'side', 'vol']) if (m[k] != null) this.clk[k] = m[k]; break;
      case 'seek': if (v) { v.h = Math.max(0, Math.min(v.N - 1, m.s * sr)); v.st = null; this.loop = this.jump = this.xf = this.spin = null; this.lastBar = this.lastBeat = null } break;
      case 'xfade': {
        const w = this.V.get(m.to); if (!w) break;
        if (v && v.on && v !== w) { this.fadeTo(v, 0, m.len, true); this.old = v }
        w.h = (m.s || 0) * sr; w.g = 0; w.on = true; w.st = null; w.tempoT = null; this.cur = w; this.reset(); this.fadeTo(w, 1, m.len, false); break
      }
      // mix: the next song starts on the next bar line, at the same tempo, and glides to its own once the old one has gone
      // own: a skip to another song on the bar line, at its own tempo, with a short crossfade (len s), from s or back to where it was
      case 'segue': if (v && v.on && this.V.get(m.to)) this.seg = { to: m.to, bars: m.bars || 4, own: !!m.own, len: m.len, s: m.s, back: m.back, tag: m.tag }; else if (m.cancel) this.seg = null; break;
      // follow: this song hands over to another at a set place, to the sample. asked for ahead, so a slow page can't make a hole
      // under: the other song comes in quiet and goes round its opening bars, for talking over. up: it carries on out of the loop at full level
      case 'follow': if (v && v.on && this.V.get(m.to)) this.fol = { to: m.to, at: m.at == null ? null : m.at * sr, s: m.s || 0, len: m.len || .008, late: !!m.late, under: m.under || 0, tag: m.tag }; else if (m.cancel) this.fol = null; break;
      case 'up': if (v && v.on) { this.loop = null; this.fadeTo(v, 1, m.len || .4, false) } break;
      case 'cut':
        if (m.on) { this.cut.on = true; this.cut.back = false; if (m.mode) this.cut.mode = m.mode }
        else if (this.cut.on) { if (m.now || !(v && v.on)) { this.cut.on = false; this.cut.back = false } else this.cut.back = true }
        break;
      case 'sweep':
        if (m.on && v) { const s = this.sw; s.on = true; s.back = false; s.mode = m.mode || 'low'; s.rate = 1 / Math.max(1, (m.bars || 2) * 4 * this.spb(v) / v.tempo) }
        else if (this.sw.on) { if (m.now || !(v && v.on)) this.sw.on = false; else this.sw.back = true }
        break;
      case 'loop':
        if (m.on && v) {
          let a, b;
          if (m.a != null) { a = Math.max(0, m.a * sr); b = Math.min(v.N, m.b * sr) }
          else { const bar = 4 * this.spb(v), b0 = v.off * sr, k = Math.floor((v.h - b0) / bar); a = Math.max(0, b0 + k * bar); b = Math.min(v.N, a + (m.bars || 2) * bar) }
          if (b - a > XF * 4) this.loop = { a, b };
        } else this.loop = null;
        break;
      // a jump: to a place (s), or back to where a jump came from (back: the same bars on from where it left). on the next bar line,
      // or at once (now) with a short crossfade (xf seconds) for a song with no steady beat. cancel takes back one still waiting
      case 'jump': if (v) {
        if (m.cancel) { this.jump = null; break }
        const j = m.back ? { from: m.back.from * sr, to: m.back.to * sr } : { s: m.s * sr };
        if (m.now || !v.on) { const to = this.clampH(v, j.s != null ? j.s : j.from + (v.h - j.to)), fr = v.h; if (v.on) this.xf = { p: v.h, k: 0, n: Math.max(XF, Math.round((m.xf || 0) * sr)) }; v.h = to; this.jump = null; this.loop = null; this.lastBar = this.lastBeat = null; if (m.tag != null) this.ev.push({ t: 'jumped', id: v.id, from: fr / sr, to: to / sr, tag: m.tag }) }
        else { j.tag = m.tag; this.jump = j }
      } break;
      case 'spin': if (v && v.on) { this.spin = { p: v.h, t: 0, to: Math.max(0, m.s * sr) }; this.loop = this.jump = this.xf = this.seg = null; this.cut.on = this.cut.back = false; this.sw.on = this.sw.back = false } break;
      case 'echo': if (v && v.on && !this.echo) { this.echo = { dry: 1, step: 1 / (this.spb(v) / v.tempo * 2) }; this.dt = .75 * this.spb(v) / v.tempo; this.loop = null } break;
      case 'rate': this.rate = Math.max(.25, Math.min(2, m.r || 1)); break;
      case 'mix': if (m.mono != null) this.mono = !!m.mono; if (m.master != null) this.master = m.master; if (m.trk != null) this.trk = m.trk; if (m.fx != null) this.fx = m.fx; break;
      case 'padload': this.P[m.i] = m.L ? { L: m.L, R: m.R || m.L, N: m.L.length } : null; break;
      case 'pad': {
        const p = this.P[m.i]; if (!p) break;
        const fire = { i: m.i, vol: m.vol == null ? 1 : m.vol };
        if (m.q && v && v.on) this.padQ.push(fire); else this.startPad(fire);
        break;
      }
      case 'padoff': for (const p of this.pi) if (p.i === m.i) p.rel = true; this.padQ = this.padQ.filter(q => q.i !== m.i); break;
    }
  }
  // a click: a short sine blip, higher and louder on the one
  blip(one) { this.bl = { p: 0, n: 0, f: one ? 1600 : 1050, g: one ? 1 : .62, N: Math.round(.045 * this.sr) } }
  clickS() { const b = this.bl; if (!b) return 0; const t = b.n / this.sr, v = Math.sin(b.p) * b.g * Math.min(1, b.n / 24) * Math.exp(-t / .012); b.p += 2 * Math.PI * b.f / this.sr; if (++b.n >= b.N) this.bl = null; return v }
  startPad(f) { for (const p of this.pi) if (p.i === f.i) p.rel = true; this.pi.push({ i: f.i, h: 0, g: f.vol, rel: false }) }
  rd(b, p) { const N = b.length; if (p < 0) p = 0; const i = p | 0; if (i >= N - 1) return i < N ? b[i] / 32768 : 0; const f = p - i; return (b[i] + (b[i + 1] - b[i]) * f) / 32768 }
  // every track of a song at one place; a bed song wraps round, crossfading its end into its start
  raw(v, p, bc) {
    let l = 0, r = 0;
    for (const t of v.T) { const g = t.g * (t.beat ? bc : 1) * t.vg; if (g <= 0) continue; if (t.d) { const q = p - t.d; if (q >= 0) { l += this.rd(t.L, q) * g; r += this.rd(t.R, q) * g } continue } l += this.rd(t.L, p) * g; r += this.rd(t.R, p) * g }
    this.ml = l; this.mr = r;
  }
  mix(v, p, bc) {
    const N = v.N;
    if (v.bed && N > this.sr * 2) {
      const X = Math.min(this.sr * 2, N / 4);
      while (p >= N) p -= N - X;
      if (p >= N - X) { const k = (p - (N - X)) / X; this.raw(v, p, bc); const l = this.ml, r = this.mr; this.raw(v, p - (N - X), bc); this.ml = l * (1 - k) + this.ml * k; this.mr = r * (1 - k) + this.mr * k; return }
    }
    this.raw(v, p, bc);
  }
  // tempo and key: one output sample from the overlap-add, making a new grain every H samples
  stretch(v, bc) {
    const st = v.st, G = this.G, H = this.H;
    if (st.k === 0) {
      st.aL.copyWithin(0, H); st.aR.copyWithin(0, H); st.aL.fill(0, H); st.aR.fill(0, H);
      let start = v.h; const nat = st.prev + H * v.pr, x = v.T.find(t => t.vid === v.vi) || v.T[0], W = 256, R = H >> 1;
      // find where the song is most like the natural continuation of the last grain, near where it should be
      if (st.prev >= 0 && Math.abs(nat - start) < G * 2) {
        const n0 = Math.floor(nat) - x.d, s0 = Math.floor(start) - x.d, fr = start - Math.floor(start);
        if (n0 >= 0 && n0 + W < x.L.length) {
          let best = -Infinity, bs = start;
          for (let d = -R; d <= R; d += 2) {
            const s = s0 + d; if (s < 0 || s + W >= x.L.length) continue;
            let c = 0, e = 1;
            for (let k = 0; k < W; k += 2) { const y = x.L[s + k] + x.R[s + k]; c += (x.L[n0 + k] + x.R[n0 + k]) * y; e += y * y }
            c /= Math.sqrt(e); if (c > best) { best = c; bs = s + x.d + fr }
          }
          start = bs;
        }
      }
      for (let k = 0; k < G; k++) { this.mix(v, start + k * v.pr, bc); const w = this.win[k]; st.aL[k] += this.ml * w; st.aR[k] += this.mr * w }
      st.prev = start;
    }
    this.ml = st.aL[st.k]; this.mr = st.aR[st.k]; if (++st.k >= H) st.k = 0;
  }
  // one sample of a song, moving it on
  readV(v, cur) {
    const sr = this.sr, bc = cur && this.cut.mode === 'beat' ? 1 - this.cut.c : 1, adv = (cur ? this.rate : 1) * v.tempo;
    if (cur && this.spin) {
      // rewind: the record is pulled back, then the song starts again from the target
      const s = this.spin, t = s.t / sr, rate = t < .12 ? 1 - 3.5 * t / .12 : -2.5, g = t > .35 ? Math.max(0, 1 - (t - .35) / .2) : 1;
      this.mix(v, s.p, bc); this.ml *= g; this.mr *= g; s.p = Math.max(0, s.p + rate); s.t++;
      if (t >= .55) { v.h = Math.min(v.N - 1, s.to); v.st = null; this.spin = null; this.lastBar = this.lastBeat = null; v.g = 0; this.fadeTo(v, 1, .008, false) }
      return;
    }
    if (v.st || this.needSt(v)) { if (!v.st) v.st = this.mkSt(); this.stretch(v, bc) }
    else {
      this.mix(v, v.h, bc);
      if (cur && this.xf) { const k = this.xf.k / (this.xf.n || XF), a = this.ml, b = this.mr; this.mix(v, this.xf.p, bc); this.ml = a * k + this.ml * (1 - k); this.mr = b * k + this.mr * (1 - k); this.xf.p += adv; if (++this.xf.k >= (this.xf.n || XF)) this.xf = null }
    }
    v.h += adv;
    if (v.h >= v.N) {
      if (v.bed && v.N > sr * 2) v.h -= v.N - Math.min(sr * 2, v.N / 4);
      else { v.h = v.N; v.on = false; if (cur) { this.loop = null; if (this.fol && this.V.get(this.fol.to)) this.startFol(v); else this.ev.push({ t: 'ended', id: v.id }) } }
    }
  }
  tracks(v) { for (const t of v.T) { const to = t.vid ? +(t.vid === v.vi) : t.on ? (t.lv == null ? 1 : t.lv) : 0; if (t.g !== to) { t.g += (to - t.g) * (t.vid ? v.vk : this.kt); if (Math.abs(t.g - to) < 1e-4) t.g = to } } }
  gainStep(v) {
    if (v.g === v.gt) return;
    v.g = v.g < v.gt ? Math.min(v.gt, v.g + v.step) : Math.max(v.gt, v.g - v.step);
    if (v.g === 0 && v.stop) { v.on = false; v.stop = false; if (v === this.cur) this.ev.push({ t: 'stopped', id: v.id }) }
  }
  clampH(v, h) { return Math.max(0, Math.min(v.N - 1, h)) }
  startFol(v) {
    const f = this.fol, w = this.V.get(f.to); this.fol = null; if (!w) return;
    const from = v.h / this.sr; if (v !== w && v.on) { this.fadeTo(v, 0, f.len, true); this.old = v }
    const b0 = w.off * this.sr % (4 * this.spb(w));
    w.h = this.clampH(w, f.under ? b0 : f.s * this.sr); w.g = 0; w.on = true; w.st = null; w.tempoT = null; this.cur = w; this.reset();
    this.fadeTo(w, f.under ? .3 : 1, f.under ? .4 : f.len, false);
    if (f.under) { const b = Math.min(w.N - XF, b0 + f.under * 4 * this.spb(w)); if (b - b0 > XF * 4) this.loop = { a: b0, b } }
    if (!this.echo) this.dt = .75 * this.spb(w) / (w.tempo || 1);
    this.ev.push({ t: 'followed', id: w.id, from: v.id, fromS: from, tag: f.tag })
  }
  startSeg(v, L) {
    const sg = this.seg, w = this.V.get(sg.to), bars = sg.bars; this.seg = null; if (!w) return;
    if (sg.own) {
      // a skip: the other song comes in on this bar line at its own tempo. back: the bars played since are added on, so it is where it would have been
      const bw = 4 * this.spb(w), bv = 4 * this.spb(v), fl = ((w.off % (4 * 60 / w.bpm)) || 0) * this.sr;
      let h = sg.back ? sg.back.from * this.sr + Math.round((L - sg.back.to * this.sr) / bv) * bw : sg.s != null ? sg.s * this.sr : fl;
      h = this.clampH(w, h + (v.h - L) * bw / bv); const len = Math.max(.01, sg.len || .05);
      w.tempoT = null; w.h = h; w.g = 0; w.on = true; w.st = null;
      this.fadeTo(v, 0, len, true); this.old = v; this.cur = w; this.reset(); this.fadeTo(w, 1, len, false);
      if (!this.echo) this.dt = .75 * this.spb(w) / (w.tempo || 1);
      this.ev.push({ t: 'segued', id: w.id, from: v.id, own: true, fromS: L / this.sr, toS: h / this.sr, tag: sg.tag });
      return;
    }
    const len = bars * 4 * this.spb(v) / v.tempo / this.sr; // seconds, as the old song plays
    const own = w.tempo; w.tempo = Math.max(.75, Math.min(1.33, v.bpm * v.tempo / w.bpm)); w.tempoT = Math.abs(w.tempo - own) > 1e-4 ? own : null;
    w.h = ((w.off % (4 * 60 / w.bpm)) || 0) * this.sr; w.g = 0; w.on = true; w.st = null;
    this.fadeTo(v, 0, len, true); this.old = v; this.cur = w; this.reset(); this.fadeTo(w, 1, len, false);
    this.ev.push({ t: 'segued', id: w.id, from: v.id });
  }
  process(_, outs) {
    const o = outs[0], oL = o[0], oR = o[1] || o[0], n = oL.length, sr = this.sr, cut = this.cut, sw = this.sw;
    // a busy phone can miss a block: the song waits, the clock doesn't. counted, so it is never taken for the song being out of place
    const t0 = NOW(); /* both ways: a clock that ran a block ahead and came back missed nothing */ if (this.due != null && Math.abs(t0 - this.due) > .5 / sr) this.lost = (this.lost || 0) + Math.round((t0 - this.due) * sr); this.due = t0 + n / sr;
    for (let i = 0; i < n; i++) {
      let l = 0, r = 0, send = 0;
      let v = this.cur;
      cut.c += ((cut.on ? 1 : 0) - cut.c) * this.kc;
      if (v && v.on && this.pre > 0 && v === this.cur) {
        // counting in: clicks on the song's own grid, running up to where it starts. nothing else moves
        const spb = this.spb(v), step = (this.cur === v ? this.rate : 1) * v.tempo, vp = v.h - this.pre * step, bt = Math.floor((vp - v.off * sr) / spb);
        if (this.preBeat === null || bt !== this.preBeat) { if (this.preBeat !== null || Math.abs((vp - v.off * sr) - bt * spb) < step * 2) this.blip(((bt % 4) + 4) % 4 === 0); this.preBeat = bt }
        this.pre -= 1; if (this.pre <= 0) { this.pre = 0; this.lastBeat = bt; v.g = 0; this.fadeTo(v, 1, this.preFade || .006, false) }
      } else if (v && v.on) {
        const spb = this.spb(v), bar = 4 * spb, b0 = v.off * sr;
        // a new bar: moves that wait for the bar line happen now
        let bi = Math.floor((v.h - b0) / bar);
        if (this.lastBar !== null && bi > this.lastBar) {
          if (cut.back) { cut.on = false; cut.back = false }
          if (sw.back) { sw.on = false; sw.back = false }
          if (v.vw) this.setVer(v, v.vw, .012);
          if (this.jump !== null) {
            const L = b0 + bi * bar, j = this.jump, base = j.s != null ? j.s : j.from + (L - j.to), fr = v.h;
            v.h = this.clampH(v, base + (v.h - L)); this.xf = { p: fr, k: 0, n: XF }; this.jump = null; this.loop = null; bi = Math.floor((v.h - b0) / bar)
            if (j.tag != null) this.ev.push({ t: 'jumped', id: v.id, from: L / this.sr, to: base / this.sr, tag: j.tag })
          }
          if (this.seg) { this.startSeg(v, b0 + bi * bar); v = this.cur; bi = null }
        }
        this.lastBar = bi;
        if (v === this.cur) {
          // a new beat: pads waiting for the beat play now
          const bt = Math.floor((v.h - b0) / spb);
          if (this.lastBeat !== null && bt !== this.lastBeat && this.padQ.length) { for (const f of this.padQ) this.startPad(f); this.padQ.length = 0 }
          if (this.clk.on && this.lastBeat !== null && bt !== this.lastBeat && !this.echo && !this.spin) this.blip(((bt % 4) + 4) % 4 === 0);
          this.lastBeat = bt;
        }
        // handing over at a set place. jumped past it: no longer wanted there, so it happens at the end of the song (a crossfade still starts late)
        if (this.fol && this.fol.at !== null && v.h >= this.fol.at) { if (this.fol.late || v.h - this.fol.at < 1000) { this.startFol(v); v = this.cur } else this.fol.at = null }
        if (this.loop && v.h >= this.loop.b) { this.xf = { p: v.h, k: 0 }; v.h = this.loop.a + (v.h - this.loop.b); this.lastBar = Math.floor((v.h - b0) / bar); this.lastBeat = null }
        this.readV(v, true);
        let a = this.ml, b = this.mr;
        this.tracks(v); this.gainStep(v);
        if (v.tempoT != null && !(this.old && this.old.on)) { v.tempo += (v.tempoT - v.tempo) * this.kg; if (Math.abs(v.tempoT - v.tempo) < 1e-4) { v.tempo = v.tempoT; v.tempoT = null } }
        let g = v.g * v.gain;
        // cut: the beat drops out (or goes thin, or just the beat layers go) and comes back on the next bar
        if (cut.c > 1e-4 && cut.mode !== 'beat') {
          if (cut.mode === 'thin') {
            const fg = Math.tan(Math.PI * 1100 / sr); const ha = svf(cut.s[0], a, fg, 1.3)[1], hb = svf(cut.s[1], b, fg, 1.3)[1];
            a += (ha * .9 - a) * cut.c; b += (hb * .9 - b) * cut.c;
          } else { a *= 1 - cut.c; b *= 1 - cut.c }
        } else if (cut.c < 1e-6 && cut.s[0][0] !== 0) cut.s = [[0, 0], [0, 0]];
        if (this.echo) {
          const e = this.echo; send = g; g *= e.dry; e.dry = Math.max(0, e.dry - e.step);
          if (e.dry === 0) { this.echo = null; v.on = false; this.loop = null; this.ev.push({ t: 'ended', id: v.id }) }
        }
        if (v.mono === true) a = b = (a + b) * .5;
        { const e = this.eqLR(v, a, b); a = e[0]; b = e[1] }
        g *= this.trk; l = a * g; r = b * g;
        if (send) send = (a + b) * .5 * send * this.trk;
      } else if (cut.c > 0) cut.c = 0;
      const w = this.old;
      if (w && w !== this.cur) {
        if (w.on) { this.readV(w, false); this.tracks(w); const g = w.g * w.gain * this.trk; let a = this.ml, b = this.mr; if (w.mono === true) a = b = (a + b) * .5; const e = this.eqLR(w, a, b); l += e[0] * g; r += e[1] * g; this.gainStep(w) }
        else this.old = null;
      }
      // the sweep: the music closes down (or thins out) over a bar or two
      if (sw.on && v && v.on) sw.amt = Math.min(1, sw.amt + sw.rate); else if (sw.amt > 0) sw.amt = Math.max(0, sw.amt - 1 / (.03 * sr));
      if (sw.amt > 1e-4) {
        const lowp = sw.mode !== 'high', fc = lowp ? 18000 * Math.pow(220 / 18000, sw.amt) : 20 * Math.pow(1800 / 20, sw.amt);
        const fg = Math.tan(Math.PI * Math.min(fc, sr * .45) / sr), k = 1.1;
        const fl = svf(sw.s[0], l, fg, k)[lowp ? 0 : 1], fr = svf(sw.s[1], r, fg, k)[lowp ? 0 : 1]; l = fl; r = fr;
      } else if (sw.s[0][0] !== 0) sw.s = [[0, 0], [0, 0]];
      // drop pads on top
      if (this.pi.length) {
        for (let k = this.pi.length - 1; k >= 0; k--) {
          const p = this.pi[k], s = this.P[p.i];
          if (!s || p.h >= s.N) { this.pi.splice(k, 1); continue }
          if (p.rel) { p.g -= p.g * this.kp; if (p.g < 1e-4) { this.pi.splice(k, 1); continue } }
          const pl = s.L[p.h] * p.g * this.fx, pr = s.R[p.h] * p.g * this.fx; l += pl; r += pr; p.h++;
          if (v && v.fxs) send += (pl + pr) * .5 * v.fxs;
        }
      }
      // the echo keeps ringing after the song has gone
      {
        let rp = this.dw - this.dt; if (rp < 0) rp += this.dN; const ri = rp | 0, rf = rp - ri, rj = ri + 1 >= this.dN ? 0 : ri + 1;
        const el = this.dL[ri] + (this.dL[rj] - this.dL[ri]) * rf, er = this.dR[ri] + (this.dR[rj] - this.dR[ri]) * rf;
        this.dlp[0] += (er - this.dlp[0]) * .3; this.dlp[1] += (el - this.dlp[1]) * .3;
        this.dL[this.dw] = send + this.dlp[0] * .58; this.dR[this.dw] = this.dlp[1] * .58;
        if (++this.dw >= this.dN) this.dw = 0;
        l += el * .85 * this.fx; r += er * .85 * this.fx;
      }
      const ck = this.bl ? this.clickS() * this.clk.vol : 0;
      if (this.clk.side === 'l' || this.clk.side === 'r') {
        // split track: the music in mono on one side, the click alone on the other
        const m = (l + r) * .5 * this.master;
        if (this.clk.side === 'l') { l = ck; r = m } else { l = m; r = ck }
      } else {
        const vm = this.cur && this.cur.mono != null ? this.cur.mono : this.mono;
        if (vm) l = r = (l + r) * .5;
        l = l * this.master + ck; r = r * this.master + ck;
      }
      // look-ahead limiter: never over -1 dB
      const pk = Math.max(Math.abs(l), Math.abs(r)), need = pk > this.ceil ? this.ceil / pk : 1;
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
      // with tempo or key changed the overlap-add sounds where the read position is (each grain starts at it), so no offset:
      // measured against clicks in the track, taking half a grain off put the words 23 ms late
      this.port.postMessage({ t: 'pos', n: this.n || 0, lc: this.lc || 0, id: v ? v.id : null, s: v ? Math.max(0, (this.spin ? this.spin.p : v.h)) / this.sr : 0, at: NOW() + n / this.sr, lost: (this.lost || 0) / this.sr,
        play: !!(v && v.on && !v.stop), fading: !!(v && v.on && v.stop), cut: this.cut.on, back: this.cut.back, sweep: this.sw.on, swBack: this.sw.back, loop: this.loop ? [this.loop.a / this.sr, this.loop.b / this.sr] : null,
        jump: this.jump !== null, seg: !!this.seg, fol: this.fol ? this.fol.tag : null, spin: !!this.spin, echo: !!this.echo, rate: this.rate * (v ? v.tempo : 1), tempo: v ? v.tempo : 1,
        layers: v ? v.T.map(t => t.on) : [], ver: v ? v.vi : null, verNext: v ? v.vw : null, pads: this.pi.filter(p => !p.rel).map(p => p.i), gr: this.gr, pk: this.pk,
        pre: this.pre > 0 && v ? this.pre / sr : 0, preBeat: this.pre > 0 ? this.preBeat : null });
      this.gr = 1; this.pk = 0;
    }
    return true;
  }
}

// the mic, for measuring the sound delay: passes what it hears back to the page with the time it was heard
class StageRec extends Base {
  constructor() { super(); this.on = false; this.port.onmessage = e => { this.on = !!e.data.on } }
  process(ins) { const x = ins[0] && ins[0][0]; if (this.on && x) this.port.postMessage({ t: NOW(), x: Float32Array.from(x) }); return true }
}

if (typeof registerProcessor === 'function') { registerProcessor('stage', StageEngine); registerProcessor('stage-rec', StageRec) }
if (typeof module !== 'undefined') module.exports = { StageEngine, StageRec };
