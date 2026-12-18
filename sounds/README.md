# the recorded sounds in crumbs.

everything in this folder is public domain (cc0 1.0), from libraries whose own licence says so, checked file by file.
nothing here needs a credit, but every one is credited on [/crumbs/about/](/crumbs/about/) all the same.
**every file, its source, author, url, licence and download date is in [MANIFEST.csv](MANIFEST.csv).**

## what's here

| folder | what | where it plays | from | licence file |
|---|---|---|---|---|
| `ebass/` | electric bass, 3 velocity layers, every minor third | bass maker, tiny song (and wherever your bass maker sound goes: the band, melody doodle) | Karoryfer Samples, *Black And Blue Basses* | `ebass/LICENSE.txt` |
| `hollow/` | hollowbody guitar, 3 layers, every minor third | bass maker (an octave up), tiny song | Karoryfer Samples, *Black And Green Guitars* | `hollow/LICENSE.txt` |
| `upright/` | upright piano, 2 layers | soft chords, tiny song, make a song's tune | Versilian Community Sample Library (sampled by Simon Dalzell, Ivy Audio) | `upright/LICENSE.txt` |
| `vibes/` | vibraphone, 3 layers | soft chords, make a song's tune | VCSL | `vibes/LICENSE.txt` |
| `marimba/` | marimba, 3 layers | soft chords, make a song's tune ("real marimba") | VCSL | `marimba/LICENSE.txt` |
| `harp/` | folk harp, 2 layers | soft chords, make a song's tune | VCSL | `harp/LICENSE.txt` |
| `strings/` | string section (cellos, violas, violins), looped | soft chords, tiny song | VSCO 2 Community Edition | `strings/LICENSE.txt` |
| `horns/` | french horns, 3 layers, looped | soft chords, tiny song | VSCO 2 Community Edition | `horns/LICENSE.txt` |
| `vdrums/` | a jazz drum kit: kick, snare, cross-stick, closed and open hi-hat, two toms, crash, ride. 3 layers, 2 takes of each | drum machine ("recorded jazz kit", beside the synth kits) | Virtuosity Drums, Versilian Studios and Karoryfer Samples (drummer Austin McMahon) | `vdrums/LICENSE.txt` |
| `grey/kitchen/` `grey/street/` `grey/office/` | grey sunday's recorded kits, 8 sounds each, up to 3 takes of each | grey sunday, the band | BigSoundBank.com (Joseph Sardin and contributors) | `grey/LICENSE-bigsoundbank.txt` |
| `grey/dan/` | the slot for dan's own recordings | | dan crane | see `grey/dan/README.md` |

the synth sounds are all still there, by the same names. the recordings sit beside them, named plainly
("electric bass", "upright piano (recorded)", "real marimba", "the kitchen"), and old saves and links open exactly as before.

## how the players use them

- `/crumbs-samples.js` (`window.crSamples`) plays the instruments. it reads `lib.js`, fetches an instrument's files the first
  time it's chosen, picks the recording nearest the note (pitched up or down at most a tone and a half) and the loudness
  layer nearest the touch, and loops the sustained ones so chords can be held. until the files are in, the nearest synth plays.
- the drum machine plays `vdrums/` from `vdrums/kit.js`: the loudness layer nearest the hit, taking turns between the takes. the mid tom is the low tom
  played higher, and the clap and cowbell, which the library doesn't have, stay synth. until the files are in, the synth jazz kit plays.
- `/greysunday/kit.js` plays the kits from `grey/kits.js`, taking turns between the takes of each sound.
- the offline cache (`/studio-sw.js`) keeps every file after its first play, so they work with no signal.
- nothing here needs an account, and nothing is uploaded.

## rebuilding

the originals are not in the repo (they're large). to rebuild:

```
# instruments: sparse checkouts of the four libraries, at the commits named in MANIFEST.csv
git clone --filter=blob:none --sparse https://github.com/sfzinstruments/karoryfer.black-and-blue-basses LIB/bbb
git clone --filter=blob:none --sparse https://github.com/sfzinstruments/karoryfer.black-and-green-guitars LIB/bgg
git clone --filter=blob:none --sparse https://github.com/sgossner/VCSL LIB/vcsl
git clone --filter=blob:none --sparse https://github.com/sgossner/VSCO-2-CE LIB/vsco
python3 sounds/make_sounds.py LIB

# the drum kit: a blob-less sparse clone is enough; only the files used are fetched
git clone --filter=blob:none --sparse https://github.com/sfzinstruments/virtuosity_drums LIB/vd
python3 sounds/make_drums.py LIB

# kits: the BigSoundBank originals listed in MANIFEST.csv, with the meta.json written when they were fetched
python3 sounds/make_kits.py RAW
```

note: the black and green guitars repo stores its files with `eol=crlf`, which corrupts the wavs on checkout. take them with
`git cat-file blob` instead (or turn off the attribute) before building.

if you rebuild after the site has gone live, bump `V` in `/crumbs-samples.js`, `?v=` in `/greysunday/kit.js` and `?v=` for `vdrums/kit.js` in `/drums/index.html`: phones keep
the old files in their offline cache otherwise.

## the rules these follow

only public domain (cc0) recordings, each library's licence file kept beside its sounds, every file listed in the manifest.
nothing non-commercial, share-alike, no-derivatives or "royalty-free" without the right to redistribute.
the one cc-by library allowed by the brief, the salamander grand piano, is **not** used: the piano here is VCSL's.
