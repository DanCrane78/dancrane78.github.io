# throat. source-use log (working name, staging only)
- a. m. noll, "cepstrum pitch determination", jasa 1967: the real cepstrum as a pitch and body separator. equations only.
- oppenheim and schafer, "discrete-time signal processing": homomorphic analysis, the lifter (cepstral window), overlap-add. equations only.
- fft: standard iterative radix-2 decimation in time, written here from the textbook butterfly.
- original here: the smooth half-cosine lifter edge, the frequency-axis warp of the envelope with low-end body weight, applying `exp(E' - E)` as a gain so the fine harmonic structure is untouched, the per-frame loudness match and smoothing, the macro mapping (vowel = 7 semitones each way), the drawing.
- no proprietary schematic, code or panel art. no gpl code copied. no datasets or samples.
- known limits: one frame (about 21 ms) of latency; independent per-channel envelopes; envelope resolution follows the frame size; wet + dry stem export not built.
