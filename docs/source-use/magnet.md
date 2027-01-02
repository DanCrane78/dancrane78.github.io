# magnet. source-use log (working name, staging only)

Utility panel in the shared rack (`shared/inkseam/magnet.mjs`).

- Preisach model of hysteresis: F. Preisach, "uber die magnetische nachwirkung", Z. Physik 94 (1935). I. D. Mayergoyz, "mathematical models of hysteresis" (1986): the relay-hysteron picture (up threshold, down threshold, hold in between, weighted sum). Published maths only.
- Hysteron layout (golden-ratio sequence), gaussian weights, drive, dc guard, 4x oversampling with a 4th order butterworth (rbj biquad cookbook) and the static loudness match are original, written for this project.
- No samples, datasets, gpl or proprietary code, tape machine schematics or panel art. The drawing is the model's own loop, drawn by hand-jittered line.

Known limits: the oversampling filter is causal but not linear phase, so a partial mix has a slight phase difference from the dry path (no delay is added); loudness match is static, measured at a 0.2 peak sine, so it is level dependent by design (saturation is the point); the wav and midi export is the dry render (wet + dry stem export is not built in the shared export layer, carried from shift, diffuse, space, chaos, tiles).
