# choir. source-use log

| item | what it is | source | licence | what was used | deliberately not copied |
|---|---|---|---|---|---|
| formant voice | saw source (polyBLEP edge) through a one-pole tilt and three parallel trapezoidal (zero-delay) band-pass resonators at the vowel formants | original, written for inkseam. polyBLEP and the trapezoidal state-variable form are published textbook techniques, derived in `choir/engine/dsp.mjs` | own | equations | no third-party code, no patch data |
| vowel and part tables | first three formant centre frequencies for ah, eh, ee, oh, oo in bass, tenor, alto, soprano, with shared bandwidths | general phonetic averages (facts, not a creative work), the same class of figures found in any acoustic phonetics text | facts | numbers | no table copied from any software, paper figure or library |
| ensemble | N singers per note, each detuned across `spread` cents, own vibrato rate, delayed onset | original | own | behaviour | none |
| part ranges | bass e2-e4, tenor c3-c5, alto f3-f5, soprano c4-c6, notes fold by octave and are reported | conventional choral ranges (facts) | facts | numbers | none |
| 32 presets | eight hand-set families widened by a seeded generator (mulberry32) | original | own | generated | none |
| cathedral arches drawing | two-arc pointed arch `R = (w^2 + h^2) / 2w` with centres on the springing line; hand wobble, ink-drop starts. every mark is mapped to a sound parameter in `MARK_MAP` | original geometry (the pointed arch construction is classical geometry) | own | equations | no panel art, no traced architecture photographs |
| epic-choir samples | choir recordings trimmed and transcoded by part and vowel | epic-choir by thepok, derived from VocalSet (Wilkins, Seetharaman, Wahl, Pardo 2018) | CC BY 4.0 | **not in this slice.** credit and licence notice are in place (`choir/engine/credit.mjs`, `choir/samples/LICENCE.txt`, `choir/about/`); the samples, manifest and fetch script land in choir 2 of 2 | rejected sources stay rejected (see LICENCES.md in the pack): Spitfire LABS / Muse Choir redistribution is not used |

credit string (verbatim, asserted by `tests/unit/choir.test.mjs`):

> Choir samples derived from VocalSet (Wilkins, Seetharaman, Wahl, Pardo 2018), CC BY 4.0, https://doi.org/10.5281/zenodo.1442513 — epic-choir by thepok

modified: trimmed, transcoded, split by part and vowel. no endorsement by the authors or thepok. not exclusive.

No proprietary schematics, code, patch data or panel art were used. inkseam is a working name: staging labels only.

## choir 2 of 2 additions

- **own-vocal pitch** (`choir/engine/own.mjs`): normalised autocorrelation, textbook signal-processing maths, written for inkseam. equation only, nothing copied. playback is linear-interpolated resampling; the ratio is clamped to 0.5..2 and reported.
- **factory samples** (`choir/samples/manifest.json`, `tools/choir-samples/fetch.mjs`): epic-choir by thepok, derived from VocalSet, CC BY 4.0, credit string verbatim above. modified: trimmed, transcoded, split by part and vowel. no endorsement, not exclusive.
- **committed vs fetched**: committed = manifest, fetch script, licence. fetched by hand = the source pack (~740 MB, never committed) and the 20 trimmed chunks (bytes/sha256 in the manifest are null until fetched; `committedBytesMax` is 0 at this stage). with no chunk present the formant pad sings.
