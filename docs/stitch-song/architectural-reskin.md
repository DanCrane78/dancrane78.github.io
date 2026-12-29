# the architectural skin

A draft, saved so it isn't lost. Not approved, not finished, not for merging as it is. The approved order is the dep. stage pilot first.

## before this is used

- it was made before the dep. stage pilot, from the same starting point, so both change `stitch/arch.css`, `stage/index.html` and `studio-sw.js`. for the stage, the pilot is the right one.
- faults found in the pilot and fixed only there: messages on stage are too big and half cover the song name on a small phone, brick shows on the stage before anything plays, and the words fade out at the edges.
- the full checks were never finished on this version.
- it changes some wording, and a few lines in dep.'s gig bag, draft. and take., which goes further than a stylesheet.

## what it is

One stylesheet, `/stitch/arch.css`, loaded last on every page in the family. Each page says who it is with `data-a` on `<html>`. Take that one line out of a page and it looks as it did before.

- paper `#e8e2d8`, ink `#231a15`, brick `#8a5240`. nothing else, except colours a person picks for their own page, stage, cover or video.
- brick is only for what is live: the line being sung, the part you're in, recording, stop, a sound playing.
- what is chosen is turned inside out, ink for paper. going on stage turns the whole room inside out.
- sections open with a heavy rule and a number. buttons side by side share one wall.
- jost, lowercase, square. no gradients, no shadows.
- voice one and voice two are told apart by shape: a filled number, and an outlined number set in from the edge. it was salmon and blue.

| tool | the one thing to remember |
|---|---|
| dep. | the room turns inside out, and one brick wall moves down the words |
| draft. | a blank pad. nothing else until you ask |
| take. | a dark room with the words on a flat band |
| sleeve. | the cover drawn with its size mark, 3000 |
| ident. | the frame first, then ten numbered rooms |
| press. | the days left are the biggest thing on the page |
| next thing. and the front page | a floor plan. dep. is the big room, five round it |

## what changed that isn't a stylesheet

- dep.: the default dark colours use brick where they used salmon. a look someone saved themselves is untouched.
- draft. and take.: five buttons carry a `data-live` mark while recording or playing, so only then are they brick. what they do is the same.
- wording that named the old blue. the demo line "my lines in blue" is now "my lines set in", same number of words, same timings. two lines of help in dep. to match. a demo already saved on someone's phone keeps its old words.
- the offline list has the new stylesheet in it.
- one navigation test looked for "one brick button". it now looks for the solid one.

Nothing about how songs, sets, words, timings, packs, backups or sounds are saved was touched.

## what was checked, in desktop chromium

- `stitch/tests/arch.e2e.js` (phone, laptop, dark): on 33 screens, every button, link, field, slider and canvas is compared with the skin on and off. same ones, same names, same state, none hidden, none too small to hit, nothing off the side. then the colour, shape, type and brick rules.
- the whole gate ran on an earlier version of this draft. three suites failed (busy, nav, live gaps), were fixed, and passed when run again. it was not run to the end after that.
- includes: a full song with the words in step, offline from a cold start, guide vocal off on stage, count-in, versions, medley, talk gap, encore, request, panic, gig bag, rider, backup and restore, song pack in and out between every tool, mp3 and wav, axe accessibility.

## not proved

A desktop browser stands in for the camera, the microphone and the phone. None of this has been through a PA. No Safari was run here.

- [ ] iPhone, Safari: each tool opens, and dep. opens from the home screen in aeroplane mode
- [ ] a whole set through a PA or desk, by cable, words in step to the end
- [ ] the stage read from a mic stand in a dark room: is the brick wall clear, and is voice two clear without the blue
- [ ] night on the stage, in the dark
- [ ] take.: camera and mic, a real take, the words in step
- [ ] draft.: freestyle and a recorded voice with headphones
- [ ] sleeve.: drag the words with a thumb, save the 3000 cover to photos
- [ ] ident.: make a video and post it
- [ ] the open gates in `proof-gates.md`

## going live

It is on its own branch only. Not on main, and not on the preview.
