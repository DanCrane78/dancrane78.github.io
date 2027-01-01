// audio worklet: the same Forest class the export renders. messages: {t:'on',note,velocity} {t:'off',note} {t:'alloff'} {t:'params',p}
import { Forest } from './dsp.mjs';
registerProcessor('forest-voice', class extends AudioWorkletProcessor {
  constructor() { super(); this.v = new Forest(sampleRate); this.n = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'on') this.v.noteOn(m.note, m); else if (m.t === 'off') this.v.noteOff(m.note); else if (m.t === 'alloff') this.v.allOff(); else if (m.t === 'params') this.v.setParams(m.p); }; }
  process(_i, outs) { const o = outs[0][0]; o.fill(0); this.v.process(o, 0, o.length); for (let c = 1; c < outs[0].length; c++) outs[0][c].set(o); if ((this.n++ & 7) === 0) this.port.postMessage({ level: this.v.level }); return true; }
});
