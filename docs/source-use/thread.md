# thread. source-use log (working, unchecked)

- voice: scanned synthesis. a closed ring of 48 masses and springs simulated slowly (sim rate in Hz, 100 to 1600), read by a scan head at audio pitch. clean-room from the published idea (Verplank, Mathews and Shaw, "scanned synthesis", ICMC 2000) and textbook mass-spring maths. no code, no patch data, no samples, nothing copied from any rare-engine source.
- equations are in the header of `thread/engine/dsp.mjs`: semi-implicit euler ring, tension kept under 0.45 (stability), soft energy ceiling `E0*tanh(E/E0)` applied to u and v together, friction bow `-tanh((v - vb)/vs)`, pitch-tracking one-pole lowpass at f0 * (2 + 14*tone), two pick-ups offset round the ring.
- loudness matching is a 0.3 s sim pre-run on a copy of the ring, so width, position, hardness and tension land within a few dB. bow is louder by design (it sustains).
- drawing: seeded ring geometry written for inkseam. no third-party art.
- 128 presets: eight ring characters x sixteen recipes, no random.
- known limits: the wav and midi are mono (mean of the two pick-ups), midi carries notes only. notes above about midi 69 have their harmonic comb smeared by ring sidebands, as scanned synthesis does; the pitch test covers 48 to 69. sound by ear and on a real iPhone are unproven.
- name: thread. is a working label, staging only. no announce, logo or domain.
