# diffuse. source-use log (working, unchecked)

- effect: four modulated allpass filters in series with a feedback chain. glassy tails that drift in pitch. slow modulation is lush, fast modulation pulls out of tune.
- sources, all free and published: m. schroeder's allpass section (1962), w. g. gardner's feedback/nested allpass diffusers (1992), j. dattorro's modulated-allpass plate tank paper (aes 1997). equations only. no proprietary schematic, code or panel art was read, copied or traced. no datasets. the diagram is not redrawn because none is shown: the drawing on the panel is original generative ink.
- section: v[n] = x[n] + g v[n-D], y[n] = -g v[n] + v[n-D], g = 0.6, unit magnitude at every frequency. D is sine-modulated (four phases a quarter cycle apart) and read with linear interpolation.
- chain: x + fb * damp(tanh(y4)) feeds section 1. tanh keeps loop gain at or below fb (max 0.85); a one-pole damper near 5.5 khz darkens the tail as it dies. wet is scaled by sqrt(1 - fb^2) to cancel the loop's power gain for broadband material.
- macro: 0 to 0.8 is the musical range, rate 0.05 to 1.05 hz, depth 0.2 to 1.8 ms peak, at most about 20 cents of pitch drift. 0.8 to 1 is the far end, rate to 6 hz, depth to 4 ms, about 250 cents: out of tune on purpose.
- smoothing: macro and feedback 40 ms, mix 15 ms, on/off crossfade 30 ms. output soft ceiling (linear to 0.9 then tanh), non-finite input becomes 0, tiny values flush to 0. delays are in ms so the sound matches at 44.1k, 48k and 96k.
- true bypass: off or mix 0 leave no worklet in the path (disconnected after the fade). shift. is a separate stage and is unaffected.
- known limits: linear interpolation in the moving delay takes a little off the top of white noise (about 4 db on pure white noise, under 1.5 db on programme-like material). the wav export is the dry render (no stem export in the shared export layer yet): the manifest says so and the session carries the settings. takes auditioned with "hear." play dry.
- name: diffuse. and inkseam are working labels only. no announce, logo or domain.
