# space. source-use log

- **velvet noise reverb**: sparse +1/-1 pulses, one per grid cell of sr/density samples at a random place in the cell. Idea and density figures (about 1500-3000 pulses a second smooth, grain when thin) from V. Valimaki, J. Parker, J. Abel, J. O. Smith, "Fifty years of artificial reverberation" and "Reverberation modeling using velvet noise" (published papers; CC BY credit to the authors). Only the idea was used; the code is original.
- **decay**: per-group gain g = 10^(-3 t / rt60), 16 groups, so multiplies are per group not per pulse. Original arrangement.
- **resonator**: damped feedback comb with tanh in the loop. Textbook comb filter.
- No proprietary schematic, code, panel art or data was used. No samples.
- Known limits: size capped at 0.3 s (cpu); size/density change crossfades two tables over 60 ms, so very fast slider drags can still step; wav export is the dry render (stem wet+dry carried); mono resonator per channel.
