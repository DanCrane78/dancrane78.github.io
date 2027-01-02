// audio worklet: the same Hollow class the export renders. {t:'pads',pads,levels} {t:'on',pad,velocity,point} {t:'alloff'}
import { Hollow, setLevel } from './dsp.mjs';
registerProcessor('hollow-voice', class extends AudioWorkletProcessor {
  constructor() { super(); this.h = new Hollow(sampleRate); this.n = 0; this.hits = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'on') { this.hits++; this.h.strike(m.pad, m.velocity, m.point); } else if (m.t === 'pads') { m.levels.forEach((g, i) => setLevel(m.pads[i], sampleRate, g)); this.h.setPads(m.pads); } else if (m.t === 'alloff') this.h.allOff(); }; }
  process(_i, outs) { const l = outs[0][0], r = outs[0][1] || new Float32Array(l.length); this.h.process(l, r, 0, l.length); if ((this.n++ & 7) === 0) this.port.postMessage({ level: this.h.level, hits: this.hits }); return true; }
});
