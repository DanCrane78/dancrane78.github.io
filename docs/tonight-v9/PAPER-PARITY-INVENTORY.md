# paper. parity inventory (chunk 1 of 7)

verified 2 jan 2027. beta, working names.

## what paper is in the repo
- `paper/paper.mjs`, `paper/engine/{voice,worklet,presets,graphic}.mjs`. pilot voice, 12 presets, version `0.34.0-pilot`. shared shell, beat strip, controls imported from `shared/inkseam/`.
- no real paper source anywhere in the repo. searched: working tree, git history (shallow checkout, 1 commit), `docs/`, `beta/`, `tests/`. only references to paper 0.33.0 are comments and tests.

## what the real paper is
- live: https://paper-synth.dan-85a.workers.dev/ (html 10184 bytes, `assets/index-CK3Wdisp.js` 630495 bytes, vite build, minified, one file).
- source map: `assets/index-CK3Wdisp.js.map` returns 404; no `sourceMappingURL` in the bundle. no unminified source found.
- recoverable as plain data from the bundle: 129 preset ids `paper.*` (4 packs x 32 = 128, plus blank), 53 parameters per preset.
- not recoverable as readable source: the engine, modes (field, chords, arp, pattern strings exist), 12 materials, vocoder, 82 slider layout. the bundle is a whole app that builds its own page, not a module with an engine api.

## exact blocker
the real paper 0.33.0 source (the unminified repo or a source map for `index-CK3Wdisp.js`) is not in this repo or reachable from the worker. only the minified bundle is. joining it by wrapping the bundle would replace the suite shell (beat strip, bypass, floating bar, export) with the bundle's own page; rebuilding the engine from minified code would be a substitute, not parity. dan or muse must supply the paper synth source repo (or the unminified build with source map). until then paper stays a pilot and its hub label stays honest.

## parity table
| 0.33.0 feature | in suite | where |
|---|---|---|
| engine (osc, filter, grain, fx) | no | bundle only |
| field/chords/arp/pattern modes | no | bundle only |
| 128 presets + blank | data recoverable, not wired | bundle `paper.*` |
| 12 materials | pilot has 12 materials of its own, not the real ones | `paper/engine/presets.mjs` |
| 82 sliders / quick start | no | bundle only |
| synth / vocoder switch | switch yes, vocoder no | `paper/paper.mjs` |
| key, pitch bend, arrows, dropdown, crush | yes | `shared/inkseam/controls.mjs`, dropdown.mjs |

nothing merged. no engine code changed. sound and iphone unproven.
