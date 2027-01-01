// audio worklet: the same TearVoice the export renders. messages: {t:'on',note,accent,slide} {t:'off'} {t:'params',p}
import { TearVoice } from './dsp.mjs';
registerProcessor('tear-voice', class extends AudioWorkletProcessor {
  constructor() { super(); this.v = new TearVoice(sampleRate); this.n = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'on') this.v.noteOn(m.note, m); else if (m.t === 'off') this.v.noteOff(); else if (m.t === 'params') this.v.setParams(m.p); }; }
  process(_i, outs) { const o = outs[0][0]; this.v.process(o, 0, o.length); for (let c = 1; c < outs[0].length; c++) outs[0][c].set(o); if ((this.n++ & 7) === 0) this.port.postMessage({ level: this.v.level }); return true; }
});
