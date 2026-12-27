/* Loop timing maths, kept pure so it can be tested without a
   browser. The beat itself plays through Web Audio while the
   app is in front of you: a decoded buffer with loop points,
   which the audio clock wraps sample-accurately, with no
   restart and no gap at the boundary. A media element cannot
   promise that (its native loop pauses briefly on iPhone,
   which is exactly what a writer hears), so the element is
   now only the background hand-over: leave the app or lock
   the phone and the sliced loop keeps playing there, come
   back and Web Audio takes over again at the same place. */

// A section can say 128 bars; rendering all of it as one click
// buffer at a slow tempo would allocate hundreds of megabytes
// on the phone. The click pattern repeats, so 32 bars of it
// loops seamlessly enough: only the loop-start accent comes
// round sooner.
export const MAX_CLICK_BARS = 32;

export function clickLoopSeconds(
  tempo: number,
  beatsPerBar: number,
  bars: number,
): number {
  return (Math.min(bars, MAX_CLICK_BARS) * beatsPerBar * 60) / tempo;
}

export function clickSamples(
  tempo: number,
  beatsPerBar: number,
  bars: number,
  sampleRate: number,
): Float32Array {
  const beatSeconds = 60 / tempo;
  const cappedBars = Math.min(bars, MAX_CLICK_BARS);
  const frames = Math.round(cappedBars * beatsPerBar * beatSeconds * sampleRate);
  const data = new Float32Array(frames);
  for (let beat = 0; beat < cappedBars * beatsPerBar; beat++) {
    const at = Math.round(beat * beatSeconds * sampleRate);
    const barStart = beat % beatsPerBar === 0;
    const loopStart = beat === 0;
    const freq = loopStart ? 1568 : barStart ? 1175 : 784;
    const gain = barStart ? 0.5 : 0.3;
    const length = Math.round(0.07 * sampleRate);
    for (let i = 0; i < length && at + i < frames; i++) {
      const t = i / sampleRate;
      data[at + i] = gain * Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 55);
    }
  }
  return data;
}

/* Where a position lands inside a loop region. A position at
   or past the end wraps to the start, one before the start
   wraps in from the end, so restarting, seeking and resuming
   all agree about the boundary instead of each clamping its
   own way. */
export function wrapIntoLoop(
  pos: number,
  loopStart: number,
  loopEnd: number,
): number {
  const length = loopEnd - loopStart;
  if (!(length > 0) || !Number.isFinite(pos)) return loopStart;
  const into = (pos - loopStart) % length;
  return loopStart + (into < 0 ? into + length : into);
}

/* The loop position elapsed seconds after starting at startPos.
   This is the same wrap the audio clock performs on the
   buffer, so the playhead, the section readout and the synced
   click all read the place the ear is hearing. */
export function loopPositionAt(
  startPos: number,
  elapsed: number,
  loopStart: number,
  loopEnd: number,
): number {
  if (elapsed <= 0) return wrapIntoLoop(startPos, loopStart, loopEnd);
  return wrapIntoLoop(startPos + elapsed, loopStart, loopEnd);
}

/* The audio-clock times at which the loop wraps, for testing:
   the first boundary is one loop-length after the start point
   inside the region, and every boundary after that is exactly
   one loop length later. No timer, no restart, no gap. */
export function loopBoundaryTimes(
  startCtxTime: number,
  startPos: number,
  loopStart: number,
  loopEnd: number,
  count: number,
): number[] {
  const length = loopEnd - loopStart;
  if (!(length > 0) || count <= 0) return [];
  const first = startCtxTime + (loopEnd - wrapIntoLoop(startPos, loopStart, loopEnd));
  return Array.from({ length: count }, (_, i) => first + i * length);
}

/* Where "start again." lands.
   - A picked loop region is the section being written over:
     back to its start.
   - The whole track playing: the section's first bar, counted
     from the first beat at the set tempo, the same counting
     that lights the section up as the track plays. A section
     whose start falls past the end of the file goes back to
     the top of the song instead of nowhere.
   - No sections marked, or no track: the top. The click
     restarts at bar one of the section either way. */
export function restartPosition(args: {
  hasTrack: boolean;
  loopWhole: boolean;
  loopStart: number;
  loopEnd: number;
  beatOffset: number;
  barsBeforeSection: number;
  barSeconds: number;
  trackDuration: number;
  hasSections: boolean;
}): number {
  if (!args.hasTrack) return 0;
  if (!args.loopWhole && args.loopEnd > args.loopStart) return args.loopStart;
  if (!args.hasSections || args.barsBeforeSection <= 0) return 0;
  const pos = args.beatOffset + args.barsBeforeSection * args.barSeconds;
  if (args.trackDuration > 0 && pos >= args.trackDuration) return 0;
  return Math.max(0, pos);
}

/* Where a part sits in the beat, to go round on its own.
   from..to is the beat there is, counted from its first beat.
   before is how far into the song the part starts: under a
   song longer than its beat, that comes round too.
   - It fits: exactly its bars.
   - It is longer than the beat: all of the beat, from the
     place the part starts.
   - The end of the beat cuts it short: the whole bars left,
     or the first bars of the beat if there isn't one. */
export function partOfBeat(from: number, to: number, before: number, length: number, bar: number): { start: number; end: number; at: number } {
  const span = to - from, slack = 0.02;
  if (!(span > 0) || !(length > 0)) return { start: from, end: to, at: from };
  let into = before % span;
  if (span - into < slack) into = 0;
  if (length >= span - slack) return { start: from, end: to, at: from + into };
  const at = from + into, end = Math.min(to, at + length);
  if (end - at >= length - slack) return { start: at, end, at };
  const bars = Math.floor((to - at + slack) / bar);
  if (bars >= 1) return { start: at, end: Math.min(to, at + bars * bar), at };
  return { start: from, end: from + length, at: from };
}
