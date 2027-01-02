# shift. source-use log (working, unchecked)

- effect: single-sideband frequency shifter. a fixed offset in hz (not a ratio), -400 to +400. analytic signal z = x + j H{x}, multiplied by e^(j theta), real part out. theta advances at 2 pi hz / sr.
- sources, all free and general: h. bode's ring-shifter idea and r. hartley's 1928 single-sideband phasing method (published equations, no schematic used); windowed-sinc fir design (textbook); rbj audio eq cookbook for the biquads (public). no proprietary schematic, code or panel art was read, copied or traced. no datasets.
- hilbert: blackman-windowed h[n] = 2/(pi n) for odd n, half-length 0.0027 s of samples (capped at 256) so the band edge sits at the same hz at 44.1k, 48k and 96k.
- low-end guard: linkwitz-riley 4th-order split at the guard hz (default 150). only the band above is shifted; the band below is delayed by the same latency and passes unshifted. measured: a 60 hz sub keeps its level (about -0.5 db) and its shifted ghost is about -29 db at guard 120, -46 db at guard 200.
- smoothing: hz 25 ms, mix 15 ms, on/off crossfade 30 ms. output soft ceiling (linear to 0.9 then tanh), non-finite input becomes 0, tiny values flush to 0.
- true bypass: off, amount 0 or mix 0 leave no effect node in the path (after the 30 ms fade the worklet is disconnected).
- known limits: latency is about 2.7 ms on the wet path only when on. a partial close to the guard is shifted partly, by design (soft split). shift is below the guard for content under 150 hz, so a shift of -400 on a 300 hz tone folds. the wav export is the dry render (no stem export in the shared export layer yet): the manifest says so and the session carries the settings. takes auditioned with "hear." play dry.
- name: shift. and inkseam are working labels only. no announce, logo or domain.
