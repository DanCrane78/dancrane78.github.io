// audio worklet for the shared rack. runs the same StereoShifter the offline renderer and the tests run. messages: {t:'params', p}
import { StereoTiles } from './tiles.mjs';
import { StereoMagnet } from './magnet.mjs';
import { StereoThroat } from './throat.mjs';
import { StereoPlace } from './place.mjs';
import { BUS, BUS_NAMES } from './bus.mjs';
import { StereoShifter, StereoDiffuser, StereoSpace } from './effects.mjs';
registerProcessor('ik-shift', class extends AudioWorkletProcessor {
  constructor() { super(); this.s = new StereoShifter(sampleRate); this.frames = 0; this.n = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'params') this.s.setParams(m.p); }; }
  process(ins, outs) { const i = ins[0], o = outs[0]; if (!i || !i[0]) { for (const c of o) c.fill(0); return true; } const n = i[0].length, l = i[0], r = i[1] || i[0]; this.s.process(l, r, o[0], o[1] || o[0], n); this.frames += n; if ((this.n++ & 15) === 0) this.port.postMessage({ frames: this.frames }); return true; }
});
registerProcessor('ik-diffuse', class extends AudioWorkletProcessor {
  constructor() { super(); this.s = new StereoDiffuser(sampleRate); this.frames = 0; this.n = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'params') this.s.setParams(m.p); }; }
  process(ins, outs) { const i = ins[0], o = outs[0]; if (!i || !i[0]) { for (const c of o) c.fill(0); return true; } const n = i[0].length, l = i[0], r = i[1] || i[0]; this.s.process(l, r, o[0], o[1] || o[0], n); this.frames += n; if ((this.n++ & 15) === 0) this.port.postMessage({ frames: this.frames }); return true; }
});
registerProcessor('ik-space', class extends AudioWorkletProcessor {
  constructor() { super(); this.s = new StereoSpace(sampleRate); this.frames = 0; this.n = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'params') this.s.setParams(m.p); }; }
  process(ins, outs) { const i = ins[0], o = outs[0]; if (!i || !i[0]) { for (const c of o) c.fill(0); return true; } const n = i[0].length, l = i[0], r = i[1] || i[0]; this.s.process(l, r, o[0], o[1] || o[0], n); this.frames += n; if ((this.n++ & 15) === 0) this.port.postMessage({ frames: this.frames }); return true; }
});
registerProcessor('ik-tiles', class extends AudioWorkletProcessor {
  constructor() { super(); this.s = new StereoTiles(sampleRate); this.frames = 0; this.n = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'params') this.s.setParams(m.p); }; }
  process(ins, outs) { const i = ins[0], o = outs[0]; if (!i || !i[0]) { for (const c of o) c.fill(0); return true; } const n = i[0].length, l = i[0], r = i[1] || i[0]; this.s.process(l, r, o[0], o[1] || o[0], n); this.frames += n; if ((this.n++ & 15) === 0) this.port.postMessage({ frames: this.frames }); return true; }
});
registerProcessor('ik-magnet', class extends AudioWorkletProcessor {
  constructor() { super(); this.s = new StereoMagnet(sampleRate); this.frames = 0; this.n = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'params') this.s.setParams(m.p); }; }
  process(ins, outs) { const i = ins[0], o = outs[0]; if (!i || !i[0]) { for (const c of o) c.fill(0); return true; } const n = i[0].length, l = i[0], r = i[1] || i[0]; this.s.process(l, r, o[0], o[1] || o[0], n); this.frames += n; if ((this.n++ & 15) === 0) this.port.postMessage({ frames: this.frames }); return true; }
});
registerProcessor('ik-throat', class extends AudioWorkletProcessor {
  constructor() { super(); this.s = new StereoThroat(sampleRate); this.frames = 0; this.n = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'params') this.s.setParams(m.p); }; }
  process(ins, outs) { const i = ins[0], o = outs[0]; if (!i || !i[0]) { for (const c of o) c.fill(0); return true; } const n = i[0].length, l = i[0], r = i[1] || i[0]; this.s.process(l, r, o[0], o[1] || o[0], n); this.frames += n; if ((this.n++ & 15) === 0) this.port.postMessage({ frames: this.frames }); return true; }
});
registerProcessor('ik-place', class extends AudioWorkletProcessor {
  constructor() { super(); this.s = new StereoPlace(sampleRate); this.frames = 0; this.n = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'params') this.s.setParams(m.p); }; }
  process(ins, outs) { const i = ins[0], o = outs[0]; if (!i || !i[0]) { for (const c of o) c.fill(0); return true; } const n = i[0].length, l = i[0], r = i[1] || i[0]; this.s.process(l, r, o[0], o[1] || o[0], n); this.frames += n; if ((this.n++ & 15) === 0) this.port.postMessage({ frames: this.frames }); return true; }
});
// the bus panels share one processor body. they also send back what the drawing needs, about 20 times a second.
for (const name of BUS_NAMES) registerProcessor(`ik-${name}`, class extends AudioWorkletProcessor {
  constructor() { super(); this.s = new BUS[name].Stage(sampleRate); this.frames = 0; this.n = 0; this.port.onmessage = ({ data: m }) => { if (m.t === 'params') this.s.setParams(m.p); }; }
  process(ins, outs) { const i = ins[0], o = outs[0]; if (!i || !i[0]) { for (const c of o) c.fill(0); return true; } const n = i[0].length, l = i[0], r = i[1] || i[0]; if (name === 'pocket') this.s.frame = currentFrame; this.s.process(l, r, o[0], o[1] || o[0], n); this.frames += n; if ((this.n++ & 15) === 0) this.port.postMessage({ frames: this.frames, m: this.s.meter() }); return true; }
});
