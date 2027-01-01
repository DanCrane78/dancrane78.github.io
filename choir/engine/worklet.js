// audio worklet: the same ChoirVoice the export renders. messages: {t:'on',note} {t:'off',note} {t:'params',p}
import { ChoirVoice } from './dsp.mjs';
registerProcessor('choir-voice', class extends AudioWorkletProcessor {
  constructor() { super(); this.v = new ChoirVoice(sampleRate); this.n = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'on') { const c = this.v.noteOn(m.note); this.port.postMessage({ clamped: c.clamped ? c.note : null, note: m.note }); } else if (m.t === 'off') this.v.noteOff(m.note); else if (m.t === 'params') this.v.setParams(m.p); }; }
  process(_i, outs) { const o = outs[0][0]; o.fill(0); this.v.process(o, 0, o.length); for (let c = 1; c < outs[0].length; c++) outs[0][c].set(o); if ((this.n++ & 7) === 0) this.port.postMessage({ level: this.v.level * 8, held: this.v.active }); return true; }
});
