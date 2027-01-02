// shared no-wrong-notes mapping. one implementation for every instrument (PAR-05).
export const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  'minor pentatonic': [0, 3, 5, 7, 10],
  'major pentatonic': [0, 2, 4, 7, 9],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], // free mode: every pad is a semitone (no wrong notes switched off)
};
export const NOTE_NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
export function pitchClasses(rootPc, scale) { return SCALES[scale].map((i) => (i + rootPc) % 12); }
// pad index -> midi note, walking up the scale from the root at the given octave (c4 = 60).
export function padToMidi(pad, { rootPc, scale, octave = 2 }) {
  const steps = SCALES[scale]; const len = steps.length;
  const oct = Math.floor(pad / len); const idx = ((pad % len) + len) % len;
  return 12 * (octave + 1) + rootPc + steps[idx] + 12 * oct;
}
// snap any midi note to the nearest scale pitch (ties go down). free mode returns the note unchanged.
export function snapToScale(note, { rootPc, scale, free = false }) {
  if (free) return note;
  const pcs = new Set(pitchClasses(rootPc, scale));
  for (let d = 0; d < 7; d++) { if (pcs.has(((note - d) % 12 + 12) % 12)) return note - d; if (pcs.has((note + d) % 12)) return note + d; }
  return note;
}
export const midiToHz = (n, a4 = 440) => a4 * 2 ** ((n - 69) / 12);
