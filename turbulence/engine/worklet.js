// audio worklet: the same Turbulence class the export renders. messages: {t:'on',note,velocity} {t:'off',note} {t:'alloff'} {t:'params',p}
import { Turbulence } from './dsp.mjs';
registerProcessor('turbulence-voice', class extends AudioWorkletProcessor {
  constructor() { super(); this.v = new Turbulence(sampleRate); this.n = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'on') this.v.noteOn(m.note, m); else if (m.t === 'off') this.v.noteOff(m.note); else if (m.t === 'alloff') this.v.allOff(); else if (m.t === 'params') this.v.setParams(m.p); }; }
  process(_i, outs) { const o = outs[0][0], r = outs[0][1] || null; o.fill(0); if (r) r.fill(0); this.v.process(o, 0, o.length, r); if (!r) for (let i = 0; i < o.length; i++) o[i] *= 1; if ((this.n++ & 7) === 0) this.port.postMessage({ level: this.v.level }); return true; }
});
