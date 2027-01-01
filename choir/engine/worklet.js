// audio worklet: the same ChoirVoice the export renders, plus an optional sampled voice (factory chunk or own vocal) over or instead of it.
// messages: {t:'on',note} {t:'off',note} {t:'params',p} {t:'sample',buf,srcSr,root,over} {t:'sample',buf:null} (back to the formant pad)
import { ChoirVoice } from './dsp.mjs'; import { OwnChoir } from './own.mjs';
registerProcessor('choir-voice', class extends AudioWorkletProcessor {
  constructor() { super(); this.v = new ChoirVoice(sampleRate); this.s = null; this.over = false; this.p = {}; this.n = 0; this.port.onmessage = ({ data: m }) => {
    if (m.t === 'on') { const c = (this.s && !this.over ? this.s : this.v).noteOn(m.note); if (this.s && this.over) this.s.noteOn(m.note); this.port.postMessage({ clamped: c.clamped ? c.note : null, note: m.note }); }
    else if (m.t === 'off') { this.v.noteOff(m.note); this.s?.noteOff(m.note); }
    else if (m.t === 'params') { this.p = m.p; this.v.setParams(m.p); this.s?.setParams(m.p); }
    else if (m.t === 'sample') { this.over = !!m.over; this.s = m.buf ? new OwnChoir(sampleRate, m.buf, m.srcSr, m.root, this.p) : null; this.port.postMessage({ sample: !!this.s }); } }; }
  process(_i, outs) { const o = outs[0][0]; o.fill(0); if (!this.s || this.over) this.v.process(o, 0, o.length); this.s?.process(o, 0, o.length); for (let c = 1; c < outs[0].length; c++) outs[0][c].set(o);
    if ((this.n++ & 7) === 0) this.port.postMessage({ level: Math.max(this.v.level, this.s?.level || 0) * 8, held: (this.s && !this.over ? this.s : this.v).active }); return true; }
});
