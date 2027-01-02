// the live clock. everything it knows is in player.mjs.
import { Player } from './player.mjs';
class Patchwork extends AudioWorkletProcessor { constructor() { super(); this.p = new Player(sampleRate); this.n = 0; this.port.onmessage = ({ data: m }) => { const p = this.p; if (m.t === 'loop') p.setLoop(m.id, m.loop); else if (m.t === 'plan') { const swap = m.mode !== this.mode; this.mode = m.mode; if (swap) { p.i = 0; p.s = 0; p.next = null; } p.setPlan(m.plan); } else if (m.t === 'play') p.play(m.i, m.beat || 0, m.solo); else if (m.t === 'stop') p.stop(); else if (m.t === 'voice') Object.assign(p.voice(m.id), m.set); else if (m.t === 'next') p.next = m.i; else if (m.t === 'hold') p.hold = m.on; this.tell(); }; }
  tell() { const p = this.p; if (!p.plan) return; const pk = {}; for (const [id, v] of p.v) { pk[id] = v.peak; v.peak = 0; } this.port.postMessage({ on: p.on, i: p.i, beat: p.beat, total: p.total, at: currentTime, next: p.next, wait: !!p.wait, pk }); this.n = 0; }
  process(_, [o]) { const l = o[0], r = o[1] || o[0]; this.p.process(l, r, l.length); if (++this.n >= 8) this.tell(); return true; } }
registerProcessor('patchwork', Patchwork);
