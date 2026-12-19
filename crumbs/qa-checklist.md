# crumbs. QA checklist (internal, not linked from the site)

Run this after any change to a crumbs tool, `crumbs-share.js` or `crumbs.css`, before merging to main.
The 20 tools: grey sunday, ensemble, facekit, ooh, melody doodle, postcard, 1925, hand theremin, colours, wobble,
beatbox, drum machine, bass maker, soft chords, sampler, tiny song, the band, flip, next door's party, hues.

## Make a song. (/song/)
- [ ] Fresh profile, phone width: tap make a song. on /crumbs/, press that'll do five times, name it, save the wav. Under three minutes, sound at every step.
- [ ] Again with your own sounds: record a loop on the beat, a sound on the bass, chords and tune; one route out (wobble) and back with a take.
- [ ] Again skipping everything but the beat: the song still plays and saves.
- [ ] Deny the microphone: the notice offers a file instead. Leave mid-way and come back: it resumes on the same step.
- [ ] The link opens on another device, on step five, playing.

## Before you ship
- [ ] Bump the cache name in `studio-sw.js` (`dc-studio-vNN`) so phones pick up the new files.
- [ ] Update the version line on `/crumbs/about/` (`crumbs. version YYYY.MM.DD. last changed …`) and `VERSION` in `crumbs-share.js` (shown in every tool's footer) and the footer line on `/crumbs/` to match.
- [ ] Update `lastmod` for `/crumbs/` in `sitemap.xml`.
- [ ] A new tool gets a card on `/crumbs/`, a sitemap entry, and its name in the manifest description and the index's count.

## Every tool, every time
For each of the 20 tools, in a fresh private window at phone width (390 px):

1. **First load**: opens with no errors in the console; header reads "c. crumbs. / name. / everything →";
   footer has the stay home line, "crumbs." and "about crumbs.".
2. **Slow network** (devtools: 400 ms, 500 kbit/s): the header shows within about 2 s; a calm "loading…" shows
   instead of empty pads, blank cards, "open a song first" or a greyed save; nothing jumps when it finishes.
3. **Permission denied** (ooh, sampler, tiny song, drum machine mic; facekit and postcard camera): block it in the
   browser; the notice reads "the microphone/camera isn't allowed." with how to allow it, a way back, "try again" and "not now".
4. **Make something**: change one thing (a step, a preset, a groove).
5. **Keep it row**: link · wav · video · midi in that order on every tool. Greyed ones say why when tapped.
   Each live one downloads a file that opens: wav plays (no click at the start or end, no clipping),
   midi opens in a music app, video is 9:16 with sound and the label says mp4 or webm to match the file.
6. **Share link** (grey sunday, facekit, melody doodle, drum machine, bass maker, soft chords, tiny song, the band, flip):
   open the copied link in a different fresh browser profile; it must play exactly what was made.
7. **Offline**: open the tool once, turn the network off, reload: it opens and plays.
8. **Phone layout**: no sideways scrolling; buttons at least 44 px (step-grid squares are the known exception).

## Sound and leaving
- Play, then stop: no click on stop. Nothing distorts at full volume.
- Leave the page while it plays (go back, open another tool): the sound stops, and the camera or mic light goes off.
- On an iPhone: the first tap starts the sound, also with the ring switch on silent.

## Accessibility
- Tab through: the first stop is "skip to the tool", every stop shows an outline.
- Every control has a visible label or an aria-label; text contrast passes WCAG AA in light and dark.
- With "reduce motion" on, decorative animation stops.

## Can't be automated: check by hand on real devices
- iPhone Safari: first-tap sound, silent switch, camera (facekit, postcard), mic (ooh), video saves to Photos via share.
- Android Chrome: the same, plus "add to home screen" opens the crumbs. app.
- Firefox desktop: one pass of steps 1, 5 and 7.
