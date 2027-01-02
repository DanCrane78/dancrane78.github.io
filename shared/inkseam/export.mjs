// shared export: bar-exact wav + midi from the canonical session (PAR-09). one writer for every instrument.
import { NOTE_NAMES } from './scale.mjs';
export const barSeconds = (bpm, beatsPerBar = 4) => beatsPerBar * 60 / bpm;
export const barSamples = (bpm, bars, sr = 44100, beatsPerBar = 4) => Math.round(bars * barSeconds(bpm, beatsPerBar) * sr);
// trim or zero-pad mono float samples to exactly `bars` bars, so the loop point is the bar line. peak capped at -1 dbfs.
export function fitToBars(samples, { bpm, bars, sr = 44100, beatsPerBar = 4 }) {
  const n = barSamples(bpm, bars, sr, beatsPerBar), out = new Float32Array(n); out.set(samples.subarray(0, n));
  let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(out[i])); const lim = 0.891; if (pk > lim) for (let i = 0; i < n; i++) out[i] *= lim / pk; return out;
}
export function wavBytes(samples, sr = 44100) {
  const n = samples.length, b = new Uint8Array(44 + n * 2), v = new DataView(b.buffer), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true); return b;
}
const vlq = (n) => { const o = [n & 127]; while ((n >>= 7)) o.unshift((n & 127) | 128); return o; };
// notes: [{note, startBeat, beats, velocity}] -> format 0 midi, 480 ppq, tempo + time signature, length padded to exactly `bars`.
export function midiBytes(notes, { bpm, bars, beatsPerBar = 4, ppq = 480, timeSig = null }) { // timeSig [num, den] writes the written metre (7/8, 13/16); length stays bars * beatsPerBar quarter notes exactly.
  const ev = []; for (const n of notes) { ev.push([Math.round(n.startBeat * ppq), 1, n.note, n.velocity ?? 100]); ev.push([Math.round((n.startBeat + n.beats) * ppq), 0, n.note, 0]); }
  ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const t = [0, 0xff, 0x51, 3, ...(() => { const u = Math.round(60e6 / bpm); return [u >> 16 & 255, u >> 8 & 255, u & 255]; })(), 0, 0xff, 0x58, 4, ...(timeSig ? [timeSig[0], Math.round(Math.log2(timeSig[1])), 24, 8] : [beatsPerBar, 2, 24, 8])];
  let last = 0; for (const [tick, on, note, vel] of ev) { t.push(...vlq(tick - last), on ? 0x90 : 0x80, note, vel); last = tick; }
  t.push(...vlq(Math.max(0, bars * beatsPerBar * ppq - last)), 0xff, 0x2f, 0);
  const h = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, ppq >> 8, ppq & 255], len = t.length;
  return Uint8Array.from([...h, 0x4d, 0x54, 0x72, 0x6b, len >>> 24, len >> 16 & 255, len >> 8 & 255, len & 255, ...t]);
}
export function parseMidi(b) { // minimal reader used by tests (parse-back)
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); const ppq = v.getUint16(12); let p = 22, tick = 0, bpm = null, notes = [], open = {}, end = 0;
  const stop = p + v.getUint32(18); const rd = () => { let n = 0, c; do { c = v.getUint8(p++); n = n << 7 | c & 127; } while (c & 128); return n; };
  while (p < stop) { tick += rd(); const s = v.getUint8(p++);
    if (s === 0xff) { const ty = v.getUint8(p++), l = rd(); if (ty === 0x51) bpm = 60e6 / (v.getUint8(p) << 16 | v.getUint8(p + 1) << 8 | v.getUint8(p + 2)); if (ty === 0x2f) end = tick; p += l; }
    else { const n = v.getUint8(p++), vel = v.getUint8(p++); if ((s & 0xf0) === 0x90 && vel) open[n] = [tick, vel]; else if (open[n]) { notes.push({ note: n, startBeat: open[n][0] / ppq, beats: (tick - open[n][0]) / ppq, velocity: open[n][1] }); delete open[n]; } } }
  return { ppq, bpm, notes, endBeat: end / ppq };
}
// filename carries bpm + key: tear_120bpm_a-minor_4bars.wav
export function exportName({ instrument, bpm, root, scale, bars, ext }) { return `${instrument}_${Math.round(bpm)}bpm_${root}-${scale.replace(/ /g, '-')}_${bars}bars.${ext}`; }
// manifest + loss report: anything the target cannot carry is listed, never silently dropped.
// modules register a function returning extra loss notes (the effects rack says the wav is dry when shift. is on).
export const lossHooks = [];
export function manifest(session, files, lost = []) { return { inkseamExport: 1, tempo: session.tempo, key: session.key, files, loss: [...lost, ...lossHooks.flatMap((f) => f(session) || [])].map((l) => ({ what: l, note: 'not carried by this format' })) }; }
export { NOTE_NAMES };
