# shared modules, agreed 1 jan 2027 (step 0)

one implementation, imported by every instrument. source of truth: `shared/inkseam/registry.mjs`. a fork of any of these inside an instrument is a defect and `tests/e2e/parity.spec.js` (PAR-01) scans instrument routes for the obvious ones.

| module | path | status | owns |
|---|---|---|---|
| suite shell | shared/inkseam/shell.mjs | built | header, wordmark, switcher, sections, dock, breakpoints, sticky record |
| beat strip | shared/inkseam/beat-strip.mjs + beat-analysis.mjs (pure tempo/key detection) | built | import, waveform, loop, trim, count-in, swing, tempo/key detect + correction |
| no wrong notes | shared/inkseam/scale.mjs | built | scales, pad mapping, snapping, free mode |
| recording | shared/inkseam/recording.mjs | built | record 1/2/4 bars, takes, overdub, quantise, undo, limiter, autosave |
| presets | shared/inkseam/presets.mjs | built | search, tags, favourites, a/b, surprise, file format |
| session | shared/inkseam/session.mjs | built | canonical session model, also the DAW export source (DAW-01) |
| export | shared/inkseam/export.mjs | built | export sheet, bar-exact wav + midi + session, manifest, loss report |
| daw writers | shared/inkseam/daw/ | built | wav, midi, rpp, dawproject, als, aaf and the bundle builder, in a worker. no daw has opened the files yet |
| export sheet | shared/inkseam/export-sheet.mjs | built | the one export sheet. mount with `mountExportSheet(shell.sections.export, { shell, beat, rec, instrument, dsp, params, sound, key })`. see docs/source-use/export-sheet.md |
| takes | shared/inkseam/takes.mjs | built | record, take list, undo, redo, hear |
| hotkeys / help | shared/inkseam/hotkeys.mjs | built | mac hotkeys, dropdown, hover/focus/press-hold help |
| panel slots | shared/inkseam/panels.mjs | built | effects, utility, bus slot order, macros, defaults, true bypass |
| platform | shared/inkseam/platform.mjs | built | pwa, favicon, credits, error/empty states, aria |

allowed differences only: generative drawing, voice/engine, engine sound controls, tear ink-ground inverse, choir lazy-loading, stone pattern library.

## shell + beat strip (built 1 jan 2027, stacked on step 0)

how an instrument uses them (the only allowed way, see `shared/inkseam/harness/index.html`):

```js
import { mountShell } from '/shared/inkseam/shell.mjs';
import { mountBeatStrip } from '/shared/inkseam/beat-strip.mjs';
const shell = mountShell(root, { instrument: 'tear', inverse: true });   // inverse only for tear
const beat = mountBeatStrip(shell.sections.beat, { shell });             // fill shell.sections.play / record / presets / export
shell.on('record', ({ armed, bars }) => {});                              // instrument drives shell.setRecordState('idle'|'armed'|'recording')
```

shell: wordmark, instrument switcher (staging labels only, unbuilt ones shown struck out), five numbered ruled sections (beat, play, record, presets, export), sticky dock on every breakpoint (record, 1/2/4 bars, undo, redo), help line (hover, focus, press-and-hold), keys dropdown, hotkeys from `hotkeys.mjs`, `data-layout` phone/tablet/laptop from one breakpoint table, ink-ground flag for tear.

beat strip: file import (picker, which is also the phone share sheet path, plus drop), waveform, play/loop, trim start/end, count-in 0/1/2 bars, swing 0..100 (`swingPosition`), tempo readout with confidence word, half, double, tap, manual; key readout with alternatives and correction; drum-only says "no key heard."; silence says "no tempo heard."; corrupt file gives an error state. `model.toSession()` is what the session and export read.

not built yet (stated plainly):
- swing is a shared value and grid position function (count-in / click / quantise). it is not applied to the imported audio itself (a file cannot be swung without time-stretching).
- no web-share-target in a manifest (needs the pwa manifest chunk). import is the file picker and drop only.
- midi clock out, audio input, drag stem to daw: not in this slice.
- detection is tested on the synthetic fixtures only (one tempo, one key). real music accuracy is unproven; the key detector can confuse relative major/minor, which is why alternatives + correction exist.
- cross-instrument identity (PAR-02/03/04/13) is proven on the harness route; it becomes a true two-instrument comparison when tear is the second mount.

## forest (order 3, part 3 of 3) — pilot, working, unchecked
`/forest/` mounts the same `shell.mjs`, `beat-strip.mjs`, `scale.mjs`, `recording.mjs`, `presets.mjs`, `controls.mjs`, `export.mjs`, `session.mjs`, `platform.mjs` as tear, choir, paper and timber. Forest owns only `forest/engine/` (six-tree voice + weather, canopy drawing, 12 presets, help words) and its page glue. Live tree./forest parity is not built (source not in repo).

## thread. (order 4, part 1 of 4) — pilot, working, unchecked
`/thread/` mounts the same `shell.mjs`, `beat-strip.mjs`, `scale.mjs`, `recording.mjs`, `presets.mjs`, `controls.mjs`, `export.mjs`, `session.mjs`, `hotkeys.mjs`, `platform.mjs` as forest. Nothing forked. Its own files: `thread/thread.mjs` (glue) and `thread/engine/{dsp,graphic,presets,meta,audio,worklet}`. Source use: `docs/source-use/thread.md`. Not in the shell's instrument switcher (name awaiting Dan).

## steps. (order 4, part 2 of 4) — pilot, working, unchecked
`/steps/` mounts the same `shell.mjs`, `beat-strip.mjs`, `scale.mjs`, `recording.mjs`, `presets.mjs`, `controls.mjs`, `export.mjs`, `session.mjs`, `hotkeys.mjs`, `platform.mjs` as thread. Nothing forked. Its own files: `steps/steps.mjs` (glue, same shape as thread's) and `steps/engine/{dsp,graphic,presets,meta,audio,worklet}`. Source use: `docs/source-use/steps.md`. Criteria: `thread-steps-turbulence-23..43`.

## turbulence (order 4, part 3)

`/turbulence/` mounts the same `shell.mjs`, `beat-strip.mjs`, `scale.mjs`, `recording.mjs`, `presets.mjs`, `controls.mjs`, `export.mjs`, `session.mjs`, `hotkeys.mjs`, `platform.mjs` as thread and steps. Nothing forked. Its own files: `turbulence/turbulence.mjs` (glue, same shape as steps') and `turbulence/engine/{dsp,graphic,presets,meta,audio,worklet}`. 8 presets. Source use: `docs/source-use/turbulence.md`. Criteria: `thread-steps-turbulence-44..55`. Working label only.

## shift. (order 5, part 1 of 4) — working, unchecked
`shared/inkseam/effects.mjs` is pure dsp and rack state (shift. built; diffuse, space, chaos are named slots from `panels.mjs`, not built). `rack.mjs` does the web audio routing and the panel; `effects-worklet.js` is the worklet. `shell.mjs` mounts the panel once, so every instrument gets it identically. Instruments only replace `out.connect(ctx.destination)` with `out.connect(rackInput(ctx))` in their engine audio file. Hotkey `x`. The effects state is added to every serialised session (`sessionExtras`) and the manifest notes that the wav is dry while shift. is on (`lossHooks`). Carried: wet + dry stem export, takes auditioned with "hear." play dry. Source-use: `docs/source-use/shift.md`.

### diffuse. (order 5 part 2)

`shared/inkseam/effects.mjs` now also holds diffuse.: four modulated allpass sections (6.1, 8.9, 13.1, 19.7 ms, g 0.6) in series with a damped tanh feedback loop, one macro for rate and depth (0 to 0.8 musical, about 20 cents at most; 0.8 to 1 extreme, about 250 cents), mix, feedback (0 to 0.85). It is a second slot in the same rack: `rack.mjs` chains input, shift. stage, diffuse. stage, destination, each stage a bare bypass gain or its own worklet (`ik-diffuse` in `effects-worklet.js`), so true bypass is per effect. The shell mounts the diffuse section under shift. in the same panel; hotkey `d`. Session carries `effects.diffuse`; the manifest says the wav is dry while diffuse. is on. Carried: wet + dry stem export. Source-use: `docs/source-use/diffuse.md`.

### space. (order 5 part 3)

`shared/inkseam/effects.mjs` also holds space.: velvet-noise reverb (16-group sparse +/-1 tables, size up to 0.3 s, 60 to 3000 pulses a second, rt60 decay, loudness-normalised) plus a tuned tanh feedback resonator. Third stage in `rack.mjs` (shift > diffuse > space), worklet `ik-space`, hotkey `v`, same panel pattern, presets (8), save/open, session snapshot and dry-render loss note. Tests: `tests/unit/space.test.mjs`, `tests/e2e/space.spec.js`, criteria effects-38..45. Wet+dry stem export is still carried. chaos is the only slot left.

## chaos. (effects part 4)
`shared/inkseam/chaos.mjs` (attractors, routes, presets, snapshot) is mounted in the same rack panel by `rack.mjs`, hotkey `b`. It is a modulation source: the rack asks `modulate(stage, params)` for shift., diffuse. and space. params; off means the same object comes back (true bypass) and no timer runs. `registerMacro()` lets an instrument expose a macro; none registered yet. Session: `fullRackSnapshot()` / `applyFullRackSnapshot()`.

## tiles. (utility part 1)
`shared/inkseam/tiles.mjs` (stationary wavelet-packet dsp, `utility/tiles` slot, presets, snapshot, drawing) is mounted in the same rack panel by `rack.mjs`, hotkey `t`, worklet `ik-tiles`. It is the first stage in the chain: tiles > shift > diffuse > space. Macros (punch, weight) and mix are on the panel; tile gains, threshold and freeze are folded under `depth.`. Off, mix 0 or nothing changed leaves no node in the path. The snapshot goes in `fullRackSnapshot()` as `tiles`. Not built: wet + dry stem export (carried from the effects), magnet, throat, place. Source log: `docs/source-use/tiles.md`.

## magnet. (utility part 2)
`shared/inkseam/magnet.mjs` (preisach hysteresis dsp, `utility/magnet` slot, presets, snapshot, drawing) is mounted in the same rack panel by `rack.mjs`, hotkey `m`, worklet `ik-magnet`. Chain: tiles > magnet > shift > diffuse > space. Macros (warmth, memory) and mix are on the panel; hysteron count, spread and bias are folded under `depth.`. Off, mix 0 or nothing set leaves no node in the path. The snapshot goes in `fullRackSnapshot()` as `magnet`. Not built: wet + dry stem export (carried), throat, place. Source log: `docs/source-use/magnet.md`.

## throat. (utility part 3)
`shared/inkseam/throat.mjs` (cepstral formant dsp, `utility/throat` slot, presets, snapshot, drawing) is mounted in the same rack panel by `rack.mjs`, hotkey `y`, worklet `ik-throat`. Chain: tiles > magnet > throat > shift > diffuse > space. Macros (vowel, body) and mix are on the panel; the shape window (lifter, ms) and an extra formant shift are folded under `depth.`. Log magnitude spectrum, real cepstrum, smooth half-cosine lifter, envelope warp, gain `exp(E' - E)` so harmonics stay on their pitch; loudness matched per frame; one frame of latency (1024 samples, 2048 at 96k), the dry path is delayed to match. Not built: wet + dry stem export (carried), per-channel envelopes are independent (no linked stereo envelope), the latency is not compensated against the beat strip when throat. is on.

## place. (utility part 4, the last utility panel)
`shared/inkseam/place.mjs` (binaural itd + head shadow + pinna notch panner dsp, `utility/place` slot, presets, snapshot, drawing) is mounted in the same rack panel by `rack.mjs`, hotkey `p`, worklet `ik-place`. Chain: tiles > magnet > throat > place > shift > diffuse > space. Macros: position and distance (or drag the dot on the drawing); front/back, height, notch hz and depth, head size and the headphones/speakers switch are folded under `depth.`. Off, mix 0 or nothing set leaves no node in the path. Snapshot goes in `fullRackSnapshot()` as `place`. Not built: wet + dry stem export (carried). Source log: `docs/source-use/place.md`.
