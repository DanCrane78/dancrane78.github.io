# the recorded sounds in crumbs.

everything in this folder is public domain (cc0 1.0), from libraries whose own licence says so, checked file by file.
nothing here needs a credit, but every one is credited on [/crumbs/about/](/crumbs/about/) all the same.
**every file, its source, author, url, licence and download date is in [MANIFEST.csv](MANIFEST.csv).**

## what's here

| folder | what | where it plays | from | licence file |
|---|---|---|---|---|
| `ebass/` | electric bass, 3 velocity layers, every minor third | bass maker, tiny song, make a song's bass (and wherever your bass maker sound goes: the band, melody doodle) | Karoryfer Samples, *Black And Blue Basses* | `ebass/LICENSE.txt` |
| `hollow/` | hollowbody guitar, 3 layers, every minor third | bass maker (an octave up), tiny song, make a song's rhythm ("guitar") | Karoryfer Samples, *Black And Green Guitars* | `hollow/LICENSE.txt` |
| `upright/` | upright piano, 2 layers | soft chords, tiny song, make a song's lead and rhythm ("piano"), ensemble's tune and chords ("piano"), the schools activities' tunes | Versilian Community Sample Library (sampled by Simon Dalzell, Ivy Audio) | `upright/LICENSE.txt` |
| `vibes/` | vibraphone, 3 layers | soft chords, make a song's tune | VCSL | `vibes/LICENSE.txt` |
| `marimba/` | marimba, 3 layers | soft chords, make a song's tune ("real marimba") | VCSL | `marimba/LICENSE.txt` |
| `harp/` | folk harp, 2 layers | soft chords, make a song's tune | VCSL | `harp/LICENSE.txt` |
| `strings/` | string section (cellos, violas, violins), looped | soft chords, tiny song, make a song's pads ("strings", "pad and strings"), ensemble's chords ("strings"), the schools activities' chords | VSCO 2 Community Edition | `strings/LICENSE.txt` |
| `horns/` | french horns, 3 layers, looped | soft chords, tiny song | VSCO 2 Community Edition | `horns/LICENSE.txt` |
| `vdrums/` | a jazz drum kit: kick, snare, cross-stick, closed and open hi-hat, two toms, crash, ride. 3 layers, 2 takes of each | drum machine ("recorded jazz kit", beside the synth kits), facekit ("jazz kit", its first choice) | Virtuosity Drums, Versilian Studios and Karoryfer Samples (drummer Austin McMahon) | `vdrums/LICENSE.txt` |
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
- facekit plays its real kits through `/crumbs-kits.js` (`window.crKits`): the jazz kit from `vdrums/` (the loudness layer nearest how hard the face moved), and big room, garage, dry and studio from the packs in `/drums/packs/` (bigrusty, unruly, swirly, spacoustic). the jazz kit's clap and cowbell come from the virtuosity pack. until a kit is in, the synth kit plays.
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

## the drum packs the sampler fetches (not hosted here)

the sampler (and the drum machine's and tiny song's sampler) lists free drum packs. they are **not** in this folder and
not served from this site: a pack's sounds are fetched from its own public repository the first time someone picks it.
they are listed here so this page covers every sound the tools can load.

| pack | licence | credit | source |
|---|---|---|---|
| Long Boom · Michael Fischer (CC0) | CC0 1.0 (public domain) | Michael Fischer, via TidalCycles | https://github.com/tidalcycles/sounds-tr808-fischer |
| Recorded percussion · VCSL (CC0) | CC0 1.0 (public domain) | Versilian Studios (Versilian Community Sample Library) | https://github.com/sgossner/VCSL |
| Virtuosity jazz kit (CC0) | CC0 1.0 (public domain) | Austin McMahon, recorded at Virtuosity Musical Instruments, Boston | https://github.com/sfzinstruments/virtuosity_drums |
| Big Rusty Drums · Karoryfer (CC0) | CC0 1.0 (public domain) | Karoryfer Samples | https://github.com/sfzinstruments/karoryfer.big-rusty-drums |
| Swirly Drums · Karoryfer (CC0) | CC0 1.0 (public domain) | Karoryfer Samples | https://github.com/sfzinstruments/karoryfer.swirly-drums |
| Unruly Drums · Karoryfer (CC0) | CC0 1.0 (public domain) | Karoryfer Samples | https://github.com/sfzinstruments/karoryfer.unruly-drums |
| Uzu drum kit (public domain) | Unlicense (public domain) | Switch Angel and mot4i, via TidalCycles | https://github.com/tidalcycles/uzu-drumkit |
| Synthesizer percussion · FreePats (CC0) | CC0 1.0 (public domain) | FreePats project | https://github.com/freepats/synthesizer-percussion |
| Sonic Pi acoustic drums (CC0) | CC0 1.0 (public domain) | Sonic Pi (menegass, Zajo, Neotone on freesound.org) | https://github.com/sonic-pi-net/sonic-pi/tree/main/etc/samples |
| Sonic Pi electronic (CC0) | CC0 1.0 (public domain) | Sonic Pi (looppool on freesound.org) | https://github.com/sonic-pi-net/sonic-pi/tree/main/etc/samples |
| Sonic Pi club kicks, snares & hats (CC0) | CC0 1.0 (public domain) | Sonic Pi (various freesound.org artists) | https://github.com/sonic-pi-net/sonic-pi/tree/main/etc/samples |
| World percussion · FreePats (CC0) | CC0 1.0 (public domain) | FreePats project (claves and conga from VCSL) | https://github.com/freepats/world-percussion |
| Body percussion · Karoryfer (CC0) | CC0 1.0 (public domain) | Karoryfer Samples | https://github.com/sfzinstruments/body_percussion |
| Sonic Pi tabla (CC0) | CC0 1.0 (public domain) | Sonic Pi (tabla samples on freesound.org) | https://github.com/sonic-pi-net/sonic-pi/tree/main/etc/samples |
| The Hat With The Phat · Karoryfer (CC0) | CC0 1.0 (public domain) | Karoryfer Samples | https://github.com/sfzinstruments/Karoryfer.TheHatWithThePhat |

facekit plays four of them as its real kits, from the same copies: big room (big rusty drums), garage (unruly), dry (swirly) and studio (sonic pi acoustic).

make a song. plays four of these packs as its drum kits, from the copies in `/drums/packs/`: big room (big rusty drums), long boom (the tr808 folder, with its long kick), club (sonic pi club) and punchy (uzu).

every pack listed is public domain (cc0 or the unlicense). the DrumGizmo kits (cc by 4.0), the AVL kits (cc by-sa 3.0)
and Sam's Sonor kit (cc by-sa 4.0) were taken out on 18 december 2026, because they aren't, and their files were deleted from the site on 20 december 2026. sounds already put on
a pad from them stay in that person's own saved kit on their device.

## the rules these follow

only public domain (cc0) recordings, each library's licence file kept beside its sounds, every file listed in the manifest.
nothing non-commercial, share-alike, no-derivatives or "royalty-free" without the right to redistribute.
the one cc-by library allowed by the brief, the salamander grand piano, is **not** used: the piano here is VCSL's.
