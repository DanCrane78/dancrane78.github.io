# bloom. pocket. peel. unmix. source-use log (working names)

Four bus panels at the end of the shared rack: `shared/inkseam/{bloom,pocket,peel,unmix}.mjs`, one panel builder `bus-panel.mjs`. Everything was written for this project from the published equations. No samples, no datasets, no third-party code.

- bloom. Volterra (1930) series, Wiener (1958) laguerre basis, Schetzen (1980). Low-rank second and third order kernels.
- pocket. Kuramoto (1984) coupled phase oscillators, Strogatz (2000) for the order parameter.
- peel. Huang et al, proc. r. soc. a 454 (1998), empirical mode decomposition. The Quinn `emd` package (GPL3) was not opened or used.
- unmix. Hyvarinen and Oja, neural networks 13 (2000), FastICA fixed point with tanh. The FastICA MATLAB package (GPL) was not opened or used.

Known limits
- peel. plays 1024 samples late (23 ms at 44.1 khz, 21 ms at 48 khz). Exports take the delay back out. Layers are found frame by frame, so a hard peel can flutter.
- pocket. only ever delays (0 to 60 ms), on a sixteen step bar. In 3/4 the table restarts with the loop. In the midi export notes are moved by the same table, and the session keeps the straight notes with the move beside each one (`pocketBeats`).
- unmix. finds a middle and a side by statistics. It is not stem separation. On a mono sound only tilt, spread and level can be heard.
- nobody has checked these by ear on a phone yet.
