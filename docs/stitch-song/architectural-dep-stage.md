# the architectural skin: dep. on stage, a pilot

The stage only. Nothing else in the family has changed. Production waits for Dan.

## what it is

One stylesheet, `/stitch/arch.css`, and one link to it in `stage/index.html`. No script in dep. was touched: not the sound, the saving, the song pack or the timing. Every rule is behind `html.onstage`, so the set list, song, learn, gig bag and check are as they were, to the pixel. Take the link out and the stage goes back.

- paper `#e8e2d8`, ink `#231a15`, brick `#8a5240`. a stage colour someone picked for themselves still wins. night keeps its own dimmer colours.
- brick only while something is live: the bar beside the line being sung, the part you're in, how far through, stop. nothing is brick until you press play.
- one thing to remember: the room turns inside out, and one brick wall moves down the words.
- voice one is a filled number. voice two is an outlined number, set in. it was salmon and blue.
- square, jost, lowercase, flat. the words used to fade at the top and bottom. now they stop at a rule.

## parity, before against after

`stage/tests/parity.e2e.js` opens the page without the skin and with it, side by side.

- `controls phone`, `controls laptop`: every control on all six tabs, and on stage waiting, playing, stopped, night, countdown, pads, level, and pick a song with requests. same ones, same names, same state.
- `keys`: a laptop with no touch. space, part numbers, cut, loop, sweep, pads, escape, tab.
- `sets`: songs, words, timings, count-in and sound saved before the skin are the same bytes after it. a backup file made before opens after, and one made after opens before.
- guide vocal off on stage. backup is the file only. the free tier, 15 songs and 2 sets, is still switched off.

## not proved

All of this ran in desktop Chromium. No iPhone, no Safari, no PA.

- [ ] the stage on a real phone on a mic stand, in a dark room: the brick bar, and voice two without the blue
- [ ] a whole set through a PA, by cable, words in step to the end
- [ ] aeroplane mode, from the home screen
- [ ] lock, and a call, mid song
- [ ] an old set on Dan's own phone
