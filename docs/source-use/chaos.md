# chaos. source-use log (working name, staging only)

Modulation source for the shared rack (`shared/inkseam/chaos.mjs`). Makes no sound itself.

- Lorenz system: E. N. Lorenz, "deterministic nonperiodic flow", J. Atmos. Sci. 20 (1963). Published equations, sigma 10, rho 28, beta 8/3.
- Rossler system: O. E. Rossler, "an equation for continuous chaos", Phys. Lett. A 57 (1976). a = b = 0.2, c = 5.7.
- Chua circuit, dimensionless form: L. O. Chua et al., IEEE Trans. Circuits Syst. (1986); parameters alpha 15.6, beta 28, m0 -8/7, m1 -5/7. Equations only; no schematic or panel art used or redrawn.
- Integration: classical 4th-order Runge-Kutta, fixed step 0.005 model-time, original code. Output scaled per axis and passed through tanh, so it is soft-bounded, never hard clamped.
- No samples, datasets, proprietary code or schematics. The drawing is the attractor's own trace.

Known limits: control rate only (25 hz, main thread); the worklets smooth the incoming params. Instrument macros: `registerMacro()` exists and is tested, but no instrument registers one yet. Offsets are not in the wav/midi export (wav is the dry render, as for the other effects).
