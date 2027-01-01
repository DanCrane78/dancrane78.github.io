# tear. source-use log (clean-room)

| item | what it is | source | licence |
|---|---|---|---|
| mono voice, sub, accent, slide | saw/pulse osc with polyBLEP edges, exponential pitch glide, ramped amp and filter envelopes | original, written for inkseam. polyBLEP is a published textbook technique, the parabola is derived in `dsp.mjs` | own |
| ladder filter | 4 trapezoidal one-poles in a zero-delay feedback loop, loop solved in closed form `u = (x - kS)/(1 + kG^4)` | original derivation from the trapezoidal one-pole `y = Gx + (1-G)z` | own |
| formant filter | two parallel trapezoidal band-passes swept across vowel formant pairs | original; vowel centre frequencies are general phonetic averages (facts, not code) | own |
| comb filter | fractional delay feedback comb with one-pole damping | original | own |
| 128 presets | eight hand-set families widened by a seeded generator (mulberry32) | original | own |
| torn-sheet drawing | midpoint-displacement edge driven by the sound params | original; no proprietary panel art | own |

No proprietary schematics, code, patch data or panel art were used. `rare_dsp_engines.hpp` was not copied, opened or referenced.
