// audio worklet: the same Stone class the export renders. messages: {t:'on',note,velocity} {t:'off',note} {t:'alloff'} {t:'params',p} {t:'brush',b} {t:'clearBrushes'}
import { Stone } from './dsp.mjs';
registerProcessor('stone-voice', class extends AudioWorkletProcessor {
  constructor() { super(); this.v = new Stone(sampleRate); this.n = 0; this.hits = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'on') { this.hits++; this.v.noteOn(m.note, m); } else if (m.t === 'off') this.v.noteOff(m.note); else if (m.t === 'alloff') this.v.allOff(); else if (m.t === 'params') this.v.setParams(m.p); else if (m.t === 'brush') this.v.addBrush(m.b); else if (m.t === 'clearBrushes') this.v.clearBrushes(); }; }
  process(_i, outs) { const o = outs[0][0], r = outs[0][1] || null; o.fill(0); if (r) r.fill(0); this.v.process(o, 0, o.length, r); if ((this.n++ & 7) === 0) this.port.postMessage({ level: this.v.level, hits: this.hits }); return true; }
});
