// the audio thread. {t:'on',note,vel} {t:'off',note} {t:'alloff'} {t:'bend',semis} {t:'sound',p} {t:'set',p}
import { PaperSynth } from './synth.mjs'; const REST = 12; // seconds of silence, longer than any echo can hide in, before the engine is let sleep
registerProcessor('paper', class extends AudioWorkletProcessor {
  constructor(o) { super(); this.v = new PaperSynth(new WebAssembly.Module(o.processorOptions.wasm), sampleRate); this.n = this.rest = this.busy = this.frames = this.strain = this.light = 0; this.port.onmessage = ({ data: m }) => { this.rest = 0; const v = this.v; if (m.t === 'on') v.noteOn(m.note, m.vel); else if (m.t === 'off') v.noteOff(m.note); else if (m.t === 'alloff') v.allOff(); else if (m.t === 'bend') v.bend = m.semis; else if (m.t === 'sound') v.sound(m.p); else if (m.t === 'set') v.set(m.p); }; }
  process(_i, [o]) { const l = o[0], r = o[1] || o[0], t = Date.now(); if (this.rest > REST * sampleRate) { this.v.level = 0; } else { this.v.process(l, r, 0, l.length); this.rest = this.v.level > 1e-5 || this.v.active ? 0 : this.rest + l.length; }
    // milliseconds are coarse, but over a second they say how hard the phone is working.
    this.busy += Date.now() - t; this.frames += l.length; if (this.frames >= sampleRate) { const load = this.busy / (this.frames / sampleRate * 1000); this.strain = load > 0.6 ? this.strain + 1 : 0; this.busy = this.frames = 0; if (this.strain >= 2 && this.light < 2) { this.v.ease(++this.light); this.strain = 0; } }
    if ((this.n++ & 7) === 0) this.port.postMessage({ level: this.v.level, light: this.light }); return true; }
});
