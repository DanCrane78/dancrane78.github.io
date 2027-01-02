// offline render of one take, dry or through the same effect classes the live rack runs. everything is exactly the project length and starts on bar one.
import { StereoTiles, tilesLatency } from '../tiles.mjs'; import { StereoMagnet } from '../magnet.mjs'; import { StereoThroat, throatLatency } from '../throat.mjs'; import { StereoPlace, placeLatency } from '../place.mjs'; import { StereoShifter, StereoDiffuser, StereoSpace, latencySamples } from '../effects.mjs';
import { BUS, BUS_NAMES } from '../bus.mjs';
// order matches rack.mjs. latency in samples is taken back out, so an effect never moves a part off the beat.
export const CHAIN = { tiles: [StereoTiles, tilesLatency], magnet: [StereoMagnet, () => 0], throat: [StereoThroat, throatLatency], place: [StereoPlace, placeLatency], shift: [StereoShifter, latencySamples], diffuse: [StereoDiffuser, () => 0], space: [StereoSpace, () => 0], ...Object.fromEntries(BUS_NAMES.map((n) => [n, [BUS[n].Stage, BUS[n].latency]])) };
const pair = (x) => (Array.isArray(x) ? [x[0], x[1] || x[0]] : [x, x]);
// two turns round the loop: the first fills the delays and tails, the second is kept, so the end rings into the start and a loop has no gap.
export function throughRack([l, r], rack, sr) { for (const { name, params } of rack) { const [C, latency] = CHAIN[name], n = l.length, lat = latency(sr), total = 2 * n + lat, fx = new C(sr); fx.setParams(params); const ol = new Float32Array(n), or = new Float32Array(n), a = new Float32Array(128), b = new Float32Array(128), x = new Float32Array(128), y = new Float32Array(128);
    for (let p = 0; p < total; p += 128) { if (name === 'pocket') fx.frame = p % n; // pocket. counts from bar one on every turn
      for (let i = 0; i < 128; i++) { const k = (p + i) % n; a[i] = l[k]; b[i] = r[k]; } fx.process(a, b, x, y, 128); for (let i = 0; i < 128; i++) { const k = p + i - n - lat; if (k >= 0 && k < n) { ol[k] = x[i]; or[k] = y[i]; } } } l = ol; r = or; } return [l, r]; }
export function renderTake(take, { bpm, sr, frames, totalBeats, rack }, renderNotes) { let ch;
  if (take.channels) { const fit = (c) => { if (c.length === frames) return c; const o = new Float32Array(frames); o.set(c.subarray(0, frames)); return o; }, [a, b] = pair(take.channels), x = fit(a); ch = [x, a === b ? x : fit(b)]; }
  else if (!take.notes.length) ch = [new Float32Array(frames), new Float32Array(frames)];
  else ch = pair(renderNotes(take.notes, take.params, { bpm, bars: 1, beatsPerBar: totalBeats, sr, stereo: true, ...take.renderOptions })).map((c) => { if (c.length === frames) return c; const o = new Float32Array(frames); o.set(c.subarray(0, frames)); return o; });
  return rack?.length && take.effects !== false ? throughRack(ch, rack, sr) : ch; }
export const peakOf = (chs) => { let p = 0; for (const c of chs) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > p) p = a; } return p; };
export const isMono = ([l, r]) => { if (l === r) return true; for (let i = 0; i < l.length; i++) if (l[i] !== r[i]) return false; return true; };
