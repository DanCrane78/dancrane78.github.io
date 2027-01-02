// the master, live. everything it knows is in master.mjs.
import { Master } from './master.mjs';
class M extends AudioWorkletProcessor { constructor(o) { super(); this.m = new Master(sampleRate, o.processorOptions || {}); this.n = 0; this.a = new Float32Array(128); this.b = new Float32Array(128); this.z = new Float32Array(128); this.port.onmessage = ({ data }) => this.m.set(data); }
  process([i], [o]) { const n = o[0].length, l = i[0] || this.z, r = i[1] || l; this.m.process(l, r, this.a, this.b, n); o[0].set(this.a); if (o[1]) o[1].set(this.b); if ((this.n += n) >= sampleRate / 8) { this.n = 0; this.port.postMessage(this.m.read()); } return true; } }
registerProcessor('inkseam-master', M);
