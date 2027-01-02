// shared recording logic (PAR-06): bar-quantised take recording, takes, overdub, undo. no audio or dom here, instruments feed it events.
export const LENGTHS = [1, 2, 4];
export function nextBarStart(nowBeat, beatsPerBar = 4) { return Math.ceil(nowBeat / beatsPerBar - 1e-9) * beatsPerBar; }
export function quantise(beat, grid = 0.25) { return Math.round(beat / grid) * grid; }
export class Recorder {
  constructor({ beatsPerBar = 4 } = {}) { this.bpb = beatsPerBar; this.takes = []; this.state = null; this.undone = []; }
  arm(nowBeat, bars = 1) { if (!LENGTHS.includes(bars)) throw new Error('bars must be 1, 2 or 4'); const start = nextBarStart(nowBeat, this.bpb); this.state = { start, end: start + bars * this.bpb, bars, notes: [] }; return this.state; }
  note(beat, n) { const s = this.state; if (!s || beat < s.start || beat >= s.end) return false; s.notes.push({ ...n, startBeat: beat - s.start }); return true; }
  // finish: notes are clipped to the take length, so the take is exactly `bars` bars long.
  stop({ grid = 0 } = {}) { const s = this.state; if (!s) return null; const len = s.bars * this.bpb;
    const notes = s.notes.map((n) => ({ ...n, startBeat: grid ? quantise(n.startBeat, grid) % len : n.startBeat, beats: Math.min(n.beats, len - n.startBeat) }));
    const take = { bars: s.bars, notes }; this.state = null; return this.add(take); }
  // every finished take comes through here. stamp(take), when set, notes the sound it was played with (the export sheet uses it).
  add(take) { this.stamp?.(take); this.takes.push(take); this.undone = []; return take; }
  overdub(i, notes) { const t = this.takes[i]; t.notes = [...t.notes, ...notes]; return t; }
  undo() { const t = this.takes.pop(); if (t) this.undone.push(t); return t || null; }
  redo() { const t = this.undone.pop(); if (t) this.takes.push(t); return t || null; }
}
// master limiter: soft-knee peak limiter constants shared so every instrument has the same ceiling.
export const LIMITER = { ceilingDb: -1, thresholdDb: -6, ratio: 20, attack: 0.003, release: 0.1 };
