# shared modules, agreed 1 jan 2027 (step 0)

one implementation, imported by every instrument. source of truth: `shared/inkseam/registry.mjs`. a fork of any of these inside an instrument is a defect and `tests/e2e/parity.spec.js` (PAR-01) scans instrument routes for the obvious ones.

| module | path | status | owns |
|---|---|---|---|
| suite shell | shared/inkseam/shell.mjs | STUB (missing) | header, wordmark, switcher, sections, dock, breakpoints, sticky record |
| beat strip | shared/inkseam/beat-strip.mjs | STUB (missing) | import, waveform, loop, trim, count-in, swing, tempo/key detect + correction |
| no wrong notes | shared/inkseam/scale.mjs | built | scales, pad mapping, snapping, free mode |
| recording | shared/inkseam/recording.mjs | built | record 1/2/4 bars, takes, overdub, quantise, undo, limiter, autosave |
| presets | shared/inkseam/presets.mjs | built | search, tags, favourites, a/b, surprise, file format |
| session | shared/inkseam/session.mjs | built | canonical session model, also the DAW export source (DAW-01) |
| export | shared/inkseam/export.mjs | built | export sheet, bar-exact wav + midi + session, manifest, loss report |
| daw writers | shared/inkseam/daw/ | named | rpp, dawproject, als, aaf from the canonical session (later slice) |
| hotkeys / help | shared/inkseam/hotkeys.mjs | built | mac hotkeys, dropdown, hover/focus/press-hold help |
| panel slots | shared/inkseam/panels.mjs | built | effects, utility, bus slot order, macros, defaults, true bypass |
| platform | shared/inkseam/platform.mjs | built | pwa, favicon, credits, error/empty states, aria |

allowed differences only: generative drawing, voice/engine, engine sound controls, tear ink-ground inverse, choir lazy-loading, stone pattern library.
