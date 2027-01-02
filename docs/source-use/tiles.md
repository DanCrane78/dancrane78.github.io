# tiles. source-use log (working name, staging only)

Utility panel in the shared rack (`shared/inkseam/tiles.mjs`).

- Stationary (undecimated, "a trous") wavelet transform: G. P. Nason and B. W. Silverman, "the stationary wavelet transform and some statistical applications" (1995). Published maths only.
- Wavelet-packet / multiresolution ideas: S. Mallat (1989) "a theory for multiresolution signal decomposition".
- Filters: I. Daubechies (1988) 4-tap orthonormal coefficients (closed form) and the haar pair. Quadrature mirror relation g[k] = (-1)^k h[K-1-k].
- Dynamics (fast/slow envelope ratio, downward expander, slow loudness match) are original, written for this project.
- No samples, datasets, gpl or proprietary code, schematics or panel art. The drawing is a plain ruled grid of the tiles.

Known limits: 7 octave tiles (a fixed tree, not an adaptive best-basis); tile edges scale with the sample rate; latency 77 samples; control rate param messages are smoothed in the worklet; the wav and midi export is the dry render (wet + dry stem export is not built in the shared export layer, carried from shift/diffuse/space/chaos); not listened to, not tried on a phone.
