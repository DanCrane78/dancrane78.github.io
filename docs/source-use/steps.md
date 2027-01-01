# steps. source-use log (working, unchecked)

- voice: walsh synthesis. a sum of walsh functions (sequency 1 to 32, 64 cells a cycle) that can melt into their sine and cosine twins. clean-room from textbook walsh-function maths (walsh 1923, gray-code sequency ordering, rademacher products). no code, no patch data, no samples, nothing copied from any rare-engine source.
- equations are in the header of `steps/engine/dsp.mjs`. sequency 0 is the constant one, i.e. dc, so it is excluded: no dc can reach the output. weights come from tilt, count, parity and a moving focus peak, smoothed at 40 ms.
- band-limiting: each cell edge gets a 2-point polyblep, and the whole thing runs 4x oversampled through a 4th order butterworth (two biquads) before decimating. the unit test measures energy between the harmonics against naive 1x.
- rms compensation: the blended one-cycle table is measured each block. level lands within 6 dB across the weight controls; very bright settings lose a little to the anti-alias filter by design.
- drawing: seeded staircase rows written for inkseam, one per step speed. no third-party art. 128 presets: eight characters x sixteen recipes, no random.
- known limits: wav and midi are mono (mean of left and right), midi carries notes only. the drift wanders the focus with a slow sine, deterministic from note-on of the engine, not from each note. the turbulence oversampling criterion (-04) is covered only for steps. sound by ear and on a real iPhone are unproven.
- name: steps. is a working label, staging only. no announce, logo or domain.
