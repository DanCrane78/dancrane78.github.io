// standard midi file, type 1: a tempo track, then one named track per part. every track ends exactly on the last bar line.
import { utf8, concat } from './bytes.mjs';
import { NOTE_NAMES } from '../scale.mjs';
export const PPQ = 960;
const vlq = (n) => { const o = [n & 127]; while ((n = Math.floor(n / 128))) o.unshift((n % 128) | 128); return o; };
const meta = (type, data) => [0xff, type, ...vlq(data.length), ...data];
// sharps (+) or flats (-) of the written key signature. dorian borrows its parent major.
export function keySignature(key) { const pc = NOTE_NAMES.indexOf(key?.root); if (pc < 0) return null; const s = key.scale || 'minor', minor = /minor/.test(s), known = minor || /major|dorian/.test(s); if (!known) return null; const major = minor ? (pc + 3) % 12 : /dorian/.test(s) ? (pc + 10) % 12 : pc; return { sf: [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5][major], minor: minor ? 1 : 0 }; }
// same-pitch notes cannot overlap in a midi file: the earlier one ends where the next begins.
export function cleanNotes(notes, totalBeats) { const by = new Map(), out = []; for (const n of [...notes].sort((a, b) => a.startBeat - b.startBeat || a.note - b.note)) { const s = Math.round(n.startBeat * PPQ), e = Math.min(Math.round(totalBeats * PPQ), Math.round((n.startBeat + n.beats) * PPQ)); if (s < 0 || s >= Math.round(totalBeats * PPQ)) continue; const p = by.get(n.note); if (p && p.end > s) { if (p.start === s) { p.end = Math.max(p.end, e); continue; } p.end = s; } const x = { note: n.note, velocity: Math.max(1, Math.min(127, Math.round(n.velocity ?? 100))), start: s, end: Math.max(s + 1, e) }; by.set(n.note, x); out.push(x); } return out; }
const chunk = (id, body) => { const h = new Uint8Array(8); h.set(utf8(id)); new DataView(h.buffer).setUint32(4, body.length); return concat([h, Uint8Array.from(body)]); };
export function midiFile(tracks, { bpm, timeSig = [4, 4], key, totalBeats, title = '' }) { const end = Math.round(totalBeats * PPQ), us = Math.round(60e6 / bpm), ks = keySignature(key);
  const head = [0, ...meta(3, utf8(title)), 0, ...meta(0x51, [us >> 16 & 255, us >> 8 & 255, us & 255]), 0, ...meta(0x58, [timeSig[0], Math.round(Math.log2(timeSig[1])), 24, 8]), ...(ks ? [0, ...meta(0x59, [ks.sf & 255, ks.minor])] : []), ...vlq(end), ...meta(0x2f, [])];
  const body = tracks.map((t, i) => { const ev = []; for (const n of cleanNotes(t.notes, totalBeats)) ev.push([n.start, 1, n.note, n.velocity], [n.end, 0, n.note, 0]); ev.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]); const ch = t.drums ? 9 : 0; const o = [0, ...meta(3, utf8(t.name))]; let at = 0; for (const [k, on, note, vel] of ev) { for (const x of vlq(k - at)) o.push(x); o.push((on ? 0x90 : 0x80) | ch, note, vel); at = k; } for (const x of vlq(end - at)) o.push(x); o.push(...meta(0x2f, [])); return chunk('MTrk', o); });
  const h = chunk('MThd', [0, 1, 0, tracks.length + 1, PPQ >> 8, PPQ & 255]); return concat([h, chunk('MTrk', head), ...body]); }
