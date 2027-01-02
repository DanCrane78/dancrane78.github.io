// paper pilot worklet. messages: {t:'on',note} {t:'off',note} {t:'alloff'} {t:'bend',semis} {t:'set',p}
import { PilotSynth } from './voice.mjs';
registerProcessor('paper-pilot', class extends AudioWorkletProcessor {
  constructor() { super(); this.v = new PilotSynth(sampleRate); this.n = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'on') this.v.noteOn(m.note); else if (m.t === 'off') this.v.noteOff(m.note); else if (m.t === 'alloff') this.v.allOff(); else if (m.t === 'bend') this.v.bend = m.semis; else if (m.t === 'set') this.v.set(m.p); }; }
  process(_i, outs) { const o = outs[0][0]; this.v.process(o, 0, o.length); for (let c = 1; c < outs[0].length; c++) outs[0][c].set(o); if ((this.n++ & 7) === 0) this.port.postMessage({ level: this.v.level }); return true; }
});
