# the architectural skin

What changed, what was checked, and what still needs a real phone. Production waits for Dan.

## what it is

One stylesheet, `/stitch/arch.css`, loaded last on every page in the family. Each page says who it is with `data-a` on `<html>`. Take that one line out of a page and, bar the few things listed below, it looks as it did before.

- paper `#e8e2d8`, ink `#231a15`, brick `#8a5240`. nothing else, except colours a person picks for their own page, stage, cover or video.
- brick is only for what is live: the line being sung, the part you're in, recording, stop, a sound playing. on stage nothing is brick until you press play. a cover or video keeps its own colours.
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
- dep.'s gig bag keeps its styles inside `stage/gig.js`, so its new ones are there too. styles only.
- draft. and take.: five buttons carry a `data-live` mark while recording or playing, so only then are they brick. what they do is the same.
- wording that named the old blue. the demo line "my lines in blue" is now "my lines set in", same number of words, same timings. two lines of help in dep. to match. a demo already saved on someone's phone keeps its old words.
- the offline list has the new stylesheet in it.
- one navigation test looked for "one brick button". it now looks for the solid one.

Nothing about how songs, sets, words, timings, packs, backups or sounds are saved was touched.

## what was checked, in desktop chromium

- `stitch/tests/arch.e2e.js` (phone, laptop, dark): every page, with the skin on and off. the same controls, names and state, none hidden, none too small to hit, nothing off the side. then the colour, shape, type and brick rules.
- `stage/tests/parity.e2e.js`: dep. before and after, side by side. every control on all six tabs, the laptop keys, sets saved before the skin the same byte for byte, and backup files opening both ways.
- guide vocal off on stage. backup is the file only. the free tier, 15 songs and 2 sets, is still switched off.
- the whole gate.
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

It is on the branch and the private preview only. To go live, Dan says yes, and the branch is merged to main.
