# timber. source-use log (clean-room)

| item | what it is | source | licence |
|---|---|---|---|
| modal voice | bank of 12 two-pole damped resonators, `r = exp(-6.9078 / (t60 sr))`, pole angle from mode frequency | original, written for inkseam. standard digital resonator maths | own |
| mode ratios | free bar `((2k+1)/3)^2`, stiff string `k sqrt(1 + B k^2)`, closed tube odd partials, plate and stone power laws | textbook beam and string theory (facts, not code) | own |
| material morph | per-mode log-ratio, log-decay and amplitude interpolated between neighbouring materials, material slewed over 80 ms, coefficients refreshed every 32 samples | original | own |
| pluck, bow, breath | filtered noise burst with pluck-point comb, band-limited saw with slow attack, filtered noise with slow attack | original | own |
| 24 presets | hand set | original | own |
| ring drawing | seeded blobby closed curves, eccentric rings with gaps, grain and checks, all from material, damp, exciter and sounding notes | original; wood graphic v2 spec (option b, the ring) | own |

No samples, no recordings, no proprietary schematics, code, patch data or panel art were used. `rare_dsp_engines.hpp` was not copied, opened or referenced.
