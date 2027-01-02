// help words for steps' own controls. lowercase, plain, one sentence, full stop. the shared help line shows them.
export const HELP = {
  tilt: 'tilt. low keeps mostly the slow steps, high lets the busy ones through as well.',
  count: 'count. how many of the 32 step speeds are in use. few is hollow, many is buzzy.',
  parity: 'parity. high takes out the even step speeds and leaves a hollow, square feel.',
  focus: 'focus. which step speed is pushed up, low is slow and heavy, high is quick and thin.',
  peak: 'peak. how hard the focused step speed is pushed.',
  morph: 'morph. melts the hard steps into smooth sines, all the way over is glassy.',
  drift: 'drift. how far the focus wanders by itself while you hold a note.',
  rate: 'rate. how fast the focus wanders, from once in twenty seconds to four times a second.',
  tone: 'tone. how far the pitch-following filter lets the top through.',
  spread: 'spread. how far apart left and right read the staircase.',
  atk: 'attack. how slowly a note fades in.',
  rel: 'release. how long a note lasts after you let go.',
  pad: 'hold to sound this note. only notes in the key are here.',
};
