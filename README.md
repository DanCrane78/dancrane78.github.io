# Dan Crane: fan site

The fan-facing website at **https://dancrane78.github.io/**. Plain HTML, CSS and a little JS, hosted free on GitHub Pages. No build step.

## Where the content comes from

Most of the page reads the press kit's `content.js` (repo `dancrane78/epk`, live at `/epk/`): the album, bio, players, videos, records, shows, photos, links and the free-song text and Kit form. **Edit it there once, and both sites update.** Images and the Jost font are also loaded from the press kit.

The few things only this site needs are in **`fan.js`**:

| Setting | What it does |
|---|---|
| `tagline` | Line under the album title at the top |
| `release` | When the album is out, in your words (now "coming spring 2027"). While it has text it replaces the press kit's date and hides the countdown; set it to `""` to use the press kit's date and countdown again |
| `freeSong` | `true` shows the free-song sign-up; set `false` once the 250 are gone |
| `shop` | The shop cards (leave a `url` empty to hide one) |
| `pressLine` | The line in "about" that links to the press kit |

The link preview (what shows when the address is shared) is at the top of `index.html`.

## Preview locally

The site loads files from `/epk/`, so preview it with the press kit next to it:

```bash
mkdir -p /tmp/site && cp -r . /tmp/site/ && ln -s /path/to/epk /tmp/site/epk
cd /tmp/site && python3 -m http.server 8000   # open http://localhost:8000
```

## Useful links

- Free song sign-up: https://dancrane78.github.io/#free-song (for Instagram, Linktree and stories)
- Press kit: https://dancrane78.github.io/epk/

## The music tools

`/drums/`, `/sampler/`, `/songmaker/`, `/pads/`, `/bass/`, `/voice/`, `/doodle/`, `/jam/`, `/tape/`, `/fx/` and `/stage/` are single-file apps, linked from the "make music" section of the home page. The card previews are in `img/make/` (800×500 JPEG crops of each tool; retake them if a tool's look changes). `nav.js` highlights the section in view and folds the header links into a menu below 760 px.

- **One app, offline.** `studio.webmanifest` and `studio-sw.js` make the three tools one installable app ("dan crane. studio"). The worker caches only the tool pages, their icons, the Jost font and drum kit sounds; the fan pages and `/epk/` go straight to the network. Tool pages load from the network first (the saved copy is used only offline), so an update shows on the first visit; other files answer from the cache and refresh in the background. Bump `C` in `studio-sw.js` to clear the cache.
- **Drum machine simple view.** The drum machine opens on a simple screen (`#ez`): play, tempo and tap, straight or bouncy, ten grooves (each runs `generate()` with that style's tempo, swing and kit), ten kits, and a grid of kick, snare, clap, hats and open hat, plus any other row that has steps and a read-only bass row. It edits the same state `S` as the full machine, so nothing is lost when switching. "everything" opens the full machine and "simple view" goes back; the choice is kept in `localStorage` `dm-view` (`all` or `easy`) and set as a class on `<html>` before first paint. "save wav" exports the mix alone as one WAV (`S.exp.one`), not a zip. Picking a kit while drum rows play a sample pack switches the samples off (undo brings them back), since samples always win over the kit.
- **Bass from the bass maker.** When a line arrives (`?bass`), the drum machine unmutes its bass channel (new beats start with it muted) and turns off "follow", so a new groove doesn't write over it.
- **No AI.** The live song maker has no auto compose, auto mix or auto master; the version with them is kept on the `with-ai` branch.
- **Between tools.** The drum machine and the sampler both hand off to the song maker through IndexedDB `dc-handoff` (key `beat`), then open `/songmaker/?from=drums` or `?from=sampler`.
- **Sharing.** The drum machine's "Share link" puts the beat after `#b=` in the address: only what differs from a fresh beat, compressed (about 500 characters). Own samples are left out. It relies on `defaults()`, so changing a default changes how older links open. The song maker's "share it" sends a 16-bit WAV of the mix to the device's share sheet, or downloads it.
- **Studio key.** `studio-key.js` keeps one shared key in `localStorage` (`dc-key`): the sampler's and song maker's project key, or the drum machine's bass key and scale, whichever was set or opened last. The pad maker's "match your song" follows it, live across tabs. It's one-way: the pad maker's own key picker doesn't change the other tools. When the pad maker isn't matching and its key won't fit (a minor key and its relative major count as fitting), the other three tools show a dismissible warning with a link to `/pads/?match`, which turns matching on. Dismissing it hides it for that pair of keys until the browser tab closes.
- **MIDI.** `studio-midi.js` is shared by all three. Notes 36–51 play pads 1–16; the drum machine maps general MIDI drum notes to its rows, and synth layers or the synth tab take every note.

- **Pad maker.** `/pads/` is a simple synth pad maker made for kids too: two oscillators drawn as wave pictures, an envelope you drag (fade in, stay, fade out), colour, space, a mood that keeps every key in a pentatonic scale, plus hold and chords. Its settings save in `localStorage` (`dc-pads`). **Record** (or r) captures exactly what you hear, from the first note to the end of the echo, and saves a 24-bit stereo WAV for Pro Tools or any DAW. Takes stop on their own at five minutes. In Chrome and Edge on a computer, **sound out to** sends the pads to any output, such as BlackHole into Pro Tools. It's saved in `dc-pads-out`. MIDI in plays any note, so a DAW MIDI track can play it through the IAC driver. The mod wheel sets the colour, the sustain pedal holds notes, pitch bend is ±2 semitones, and MIDI clock sets the tempo (start/continue re-aligns the arp and pulse). `studio-midi.js` passes CC, bend and clock to any tool that asks for them.
- **Pad maker click track.** "click track" (in tempo and moves) plays a blip on every beat, higher on beat one, from the same 16th-note grid as the arp and pulse. It goes straight to `ctx.destination`, past the recorder (which taps the analyser after the limiter), so a recorded WAV never has it. It is off on every visit and not saved.

  It also has the usual pad-synth extras:
  - a keys octave control (x/c)
  - an optional tempo with tap, an arp (up, down, bounce, random) and a pulse (trance gate) at quarter, eighth or sixteenth notes
  - a switch that locks the echo (dotted eighth) and wiggle to the tempo
  - sub, air (noise), wide (stereo spread), slide (glide) and bloom (a filter envelope per note)

  Some presets set the extras; the arp, pulse and tempo stay put when you change sound. It isn't on the home page yet (no card image).

## Visit counter

The short link https://dancrane78.github.io/make goes to the music section (`make/index.html` redirects to `/#make`).

`stats.js` loads [GoatCounter](https://www.goatcounter.com) on the home page and the three tools. It uses no cookies and stores nothing personal. Besides page opens it counts what people do in the tools, as events: `share-link` (made a beat link), `open-shared-beat` (someone opened one), `share-mix`, `export-wav`, `to-song-maker` and `save-file`, each with the tool's name (for example `export-wav/songmaker`). The button ids are listed in `ACTIONS` in `stats.js`; other code can call `dcCount(name, title)`. In the drum machine `stats.js` loads without `defer` so it sees a shared link before the page tidies it away. The dashboard is at https://dancrane78.goatcounter.com. To use a different account name, change `CODE` in `stats.js`. The counter does not run on localhost.

## Share previews

Each tool has its own preview card for WhatsApp, Instagram and other apps (`og:` tags in its head, images in `img/og/`, 1200×630). The drum machine's card says "someone sent you a beat." because most links to it are shared beats. A beat lives in the `#b=` part of the link, which preview apps never read, so every shared beat shows the same card.

## Mini drum machine

`mini.js` runs the small 4 × 8 grid at the top of the make section (`#mini`). Its 808-style sounds are made in the browser, so nothing downloads. "keep going in the drum machine" opens `/drums/#b=…`, a normal beat link in the drum machine's v2 share format, with each mini step on every other drum machine step, the `808` kit and 90 bpm. It counts `mini-play/home` and `mini-open/home`.

## Site basics

`robots.txt`, `sitemap.xml` and `404.html` (GitHub Pages serves it for any missing page). The homepage carries schema.org `MusicGroup` data for search engines. The tools load Jost from `/epk/assets/fonts/` like the homepage (not Google Fonts), and the offline cache keeps those font files.

- **Bass maker.** `/bass/` is a step-grid bass synth made for kids too. Every row is a note in the key; a tap places a note, and the longer, slide and loud modes stretch it, glide into it or accent it. It uses the drum machine's bass voices (sine sub, 808, analog, reese, pluck and the simple FM bass) and the same line format (`{d, len, sl, ac}` per step, scale degrees, 16 or 32 steps), so a line sounds the same in both.
  - Other features: animal sound presets, grooves, a tempo-synced wobble filter, tempo with tap and swing, live play from laptop keys and MIDI, and MIDI clock (start and stop run the loop).
  - Export: record to WAV, "save loop" (an exact-length 24-bit loop, rendered twice so the tails wrap) and "save midi".
  - Handoffs: "send to drum machine" goes through `localStorage` `dc-bass-to-drums` to `/drums/?bass`, which replaces the bass line, key, scale and sound (undo takes it back; the drums keep their tempo). The drum machine's "open in bass maker" goes back the other way through `dc-bass-from-drums` to `/bass/?from=drums`. "send to song maker" uses the same `dc-handoff` IndexedDB entry as the drum machine (`/songmaker/?from=bass`).
  - It sets the studio key like the sampler and song maker, and can follow it ("match your song"). Settings save in `localStorage` (`dc-bass`). It isn't on the home page yet (no card image).
- **Shared sounds.** `studio-sounds.js` (`window.dcSounds`) holds what the voice maker, melody doodle and jam room share: synth drums, the lead sounds (music box, flute, whistle, marimba, ooh choir, synth, robot), a soft chord pad, the bass maker's bass voice, the pad maker's voice and effects (`padNote`, `padFx`), readers for the other tools' saved parts (`readDrums` from `dm-v1`, `readBass` from `dc-bass`, `readDoodle` from `dc-doodle`, `readPads` from `dc-pads`), the recorder tap, 24-bit WAV and MIDI file writers, the `dc-handoff` writer and a finishing chain (compressor, limiter, then a 0.72 trim for headroom). None of the three is on the home page yet (no card images).
- **Voice maker.** `/voice/` turns one sound into an instrument: record up to 4 s from the mic, load a file, or pick a starter (ooh, whistle, boing, pop, music box). The ends are trimmed and the level evened out, and its pitch is found when it has a clear one, so the keys play in tune. Effects (normal, chipmunk, giant, robot, choir, backwards), ten pentatonic keys in four moods, and eight chops cut at the hits or evenly. Laptop keys a to ; play notes, 1 to 8 play chops; MIDI plays notes. Record a take, save the sound as a WAV, or send the chops to the song maker as drum pads (`?from=voice`). Settings save in `localStorage` `dc-voice`, the sound itself in IndexedDB `dc-voice`.
- **Melody doodle.** `/doodle/` turns a line drawn left to right into a tune: each column is an eighth note, higher is a higher note, and every row is in a pentatonic scale (four moods), so nothing clashes. 2 or 4 bars, undo, clear and "surprise me". Simple drums and bass, or "your beat" and "your bass" from the drum machine and bass maker. Exports: record, "save loop" (exact length), "save midi", and "send to song maker" as a melody (`?from=doodle`). Saved in `localStorage` `dc-doodle`.
- **Jam room.** `/jam/` plays the other tools' parts together as a band, all in the jam's key: drums (three grooves or your drum machine beat), bass (one that follows the chords, or your bass maker line moved into the key by scale step), chords (four patterns each for major and minor, played long, pulse or stab, with a soft pad or "your pad sound": the pad maker's saved sound from `dc-pads`, with its own tone, wiggle, room and echo) and melody (your doodle, also moved into the key). Each part has on/off (keys 1 to 4) and a level. Live moves land on the next bar line: "fill" (x) plays a drum fill and a crash; "breakdown" (b) drops the drums and bass and closes a filter on the chords, then "drop it" fills back in. Eight play-along notes (a to k, or MIDI) always fit. Record, "save loop" (four bars, without the moves) and "send to song maker" (`?from=jam`: drum sounds rendered to pads, plus bass, chords and melody). Saved in `localStorage` `dc-jam`.
- **Tape machine.** `/tape/` puts a song or sample through one of 13 old formats (cassette, reel to reel, 8-track, vhs, dictaphone, vinyl, 78, wax cylinder, am radio, phone line, 12-bit sampler, 8-bit, early mp3), with wear, drive, noise, wobble and copy-of-a-copy controls, an a/b against the original, and a 24-bit wav out at the same length and loudness. The engine is `tape/dsp.js`, a web worker that also loads in node; the sampler's and song maker's "through a machine" button and the song maker's "mix through a machine" export use the same file. The demo is 32 s of massive cranes, girl and clown (`tape/girl-and-clown.mp3`, 12 bars at 90 bpm cut on the downbeat). Settings save in `localStorage` (`dc-tape`; the quick panel in the other tools uses `dc-tape-quick`).
- **Effects pad.** `/fx/` plays a song and puts it through one effect at a time while you drag a finger round a square pad: filter, echo, repeat, chop, backwards, tape stop, space (with freeze), crush and jet. Every timed effect is locked to the song's beat: the engine (`fx/engine.js`, an audio worklet that plays the song itself and also loads in node for tests) counts beats from the tempo and the first downbeat, which the page finds when a song opens (onset envelope, autocorrelation, then a fine comb for tempo and phase) and the person can fix with tap, ± and "this is the one". Repeat starts on the next sixteenth; letting go always drops back into the song where it would have been. Hold, a 24-bit wav recording of the performance, keys 1–9 for the effects. The demo reuses `tape/girl-and-clown.mp3` at 90 bpm. Settings save in `localStorage` (`dc-fx`).
- **Stage.** `/stage/` plays backing tracks live into a PA, with timed words for one or two performers (made for hip hop and spoken word). Four screens: **set list** (as many sets as you like; songs in order; **skip** keeps a song in the set but the stage passes over it tonight; after each song: wait, play the next after a gap you choose (0–60 s, in half seconds), crossfade over 0.5–12 s, or **mix in on the beat** over 1–32 bars; the total counts the gaps, crossfades and mixes; **copy set** duplicates a set to change for another show), **song** (tempo with tap and "this is the one", a level trim, speed (80–120%) and key (±4 semitones) each without the other, layers, spoken-word settings, parts snapped to bars, the words and timing them), **check** (a ready check, sound, timing, the words display, pedals and MIDI) and **on stage**.
  - Engine: `stage/engine.js`, an audio worklet (also loads in node for tests) that holds songs as 16-bit, the current one and the next. Moves land on bar lines: **cut** (to silence or thin) comes back on the next bar, **loop** repeats the 1, 2 or 4 bars you're in, a **part** jump lands on the next bar, **rewind** spins back to the top (or the part's start), **echo out** ends the song in a dotted-eighth echo, **sweep** closes the music down (muffle or thin out) over 1, 2 or 4 bars and opens on the next bar; loop can also repeat the **whole part** you're in. Speed and key use overlap-add with a waveform-similarity search. A **mix** starts the next song on a bar line at the outgoing tempo, crossfades over the bars set, then glides to its own tempo. **Layers** are extra files played in sync (hook vocals, ad-libs, drums), switched on stage; layers marked as the beat drop out with the cut set to "just the beat". **Drop pads**: 8 sounds (built-in air horn, siren, laser, 808, scratch, riser, crowd, claps, made in code; or your own, stored as `pad:0`–`pad:7`), each with a level, one shot or hold, and optionally on the next beat; keys a s d f g h j k or MIDI. After the mix: mono if asked, the output level and a look-ahead limiter at −1 dB.
  - Loudness: each song is measured on import (BS.1770 integrated, k-weighted and gated) and levelled to −16, −14 (default) or −11 LUFS, at most +12 dB, plus the song's own trim.
  - Words: one line per line; `a:`, `b:` or `ab:` says who says it, `[brackets]` are stage notes, a blank line is a gap. Timed by tapping each line or each word as it plays (space, a pedal or MIDI; ¾ and ½ speed help). Opens and saves `.lrc`, including enhanced word times. On stage the current line is big, words light up as they're said, a "coming in" count shows the last four beats before someone starts after a gap, and each screen can fade out the other performer's lines.
  - On stage, the song count ("2 / 8 ▾") opens a list of the set to cue any song while stopped; ⏭ held skips ahead while one plays.
  - On stage, anything that would stop or change a playing song needs a hold (stop fades over 2 s; escape twice cuts dead). **Lock** hides everything but the stage buttons; hold to unlock. The screen is kept awake (Wake Lock). Bluetooth page-turner pedals work as ← and → keys, each mapped to an action; MIDI notes or CCs are learned per action.
  - **Sound delay**: auto uses what the browser reports; tap along to 12 clicks, or **measure it with the mic** (10 clicks at uneven gaps, matched against what the mic hears, minus the reported input latency; nothing is kept), for Bluetooth (about 0.1–0.3 s) or AirPlay (about 2 s). The words and lights follow what the crowd hears.
  - **Words window**: `/stage/?words` shows only the words, following the stage over a `BroadcastChannel` (same browser, same device), for a second screen or performer b. Its size and whose lines are its own (`localStorage` `dc-stage-words`).
  - **Spoken word**, per song: loop it as a bed (2 s blend at the join), fade in, fade out when stopped, and words that **move when you tap** (cue cards: tap the words, enter, or a pedal or MIDI set to next line) instead of on a timer. Words also open from `.srt` and `.vtt` subtitles (a pause of 2 s or more becomes a gap).
  - **Set file**: "save the set as a file" writes one `.stage` file (`DCSTAGE1`, a 32-bit length, JSON with the set and songs, then the audio of every song and layer), shared through the share sheet on phones and downloaded on computers. Opening one adds it as a new set; songs already on the device are kept as they are.
  - **After a crash**: while on stage, where you are is saved every second (`localStorage` `dc-stage-resume`); if the page closed mid-song (within 6 hours), it opens on the stage with that song cued a second before where it stopped.
  - **Headphone and lock-screen buttons** (Media Session): off by default; play and stop, or also next and back (only while stopped). Stop always fades.
  - Storage stays on the device; nothing is uploaded. On each start the page asks for persistent storage (`navigator.storage.persist()`), and the ready check warns when it isn't granted and the page isn't on the home screen, since Safari clears a site's storage after 7 days without a visit.
  - Storage: IndexedDB `dc-stage` (`songs`, `audio` with the original file bytes, `sets`); settings in `localStorage` `dc-stage`, output device in `dc-stage-out` (Chrome and Edge on a computer). The demo is `tape/girl-and-clown.mp3` with made-up words for two voices.
  - Limits of a web page: on iPhone and iPad the sound stops if the app is switched or the screen locks, there's no separate in-ear output, and no second device over wifi (the words window is same-device only). It isn't on the home page yet (no card image).
