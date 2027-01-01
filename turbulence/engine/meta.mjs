// help words for turbulence's own controls. lowercase, plain, one sentence, full stop. the shared help line shows them.
export const HELP = {
  drive: 'drive. how hard each pass of the map is pushed. low is a soft sine, high folds the wave over and over.',
  iter: 'iterate. how many times the wave is fed back through the map. it crossfades between whole counts, so it never jumps.',
  bias: 'bias. pushes the wave off centre, which brings in even harmonics. the dc it makes is blocked.',
  fold: 'fold. how far the right side uses a different map from the left.',
  tone: 'tone. how far the pitch-following filter lets the top through.',
  spread: 'spread. how far apart left and right sit, in map and in phase.',
  atk: 'attack. how slowly a note fades in.',
  rel: 'release. how long a note lasts after you let go.',
  pad: 'hold to sound this note. only notes in the key are here.',
};
