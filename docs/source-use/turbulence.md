# turbulence. source use

working name, unchecked, staging only.

- **maths:** the sine map x -> sin(r x) and its iterates, textbook functional iteration. original implementation: the wave is f^n(sin(2 pi phase) + bias/2), tabulated per block, read at 4x oversample through a 4th order butterworth. crossfade between floor(n) and ceil(n) iterates.
- **dc:** one-pole blocker (about 9 hz) per voice, plus the table mean is removed before level matching.
- **code, patch data, samples, panel art:** none from anyone. 8 presets written by hand.
- **licence:** own.
