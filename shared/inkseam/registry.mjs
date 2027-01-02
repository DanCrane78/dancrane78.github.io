// inkseam shared module registry. agreed tonight v9 step 0 (1 jan 2027).
// rule (SHARED-PARITY.md 3): one implementation, imported by every instrument.
// re-implementing any of these inside an instrument is a defect. parity.spec.js fails on a fork.
// status: "built" = real code in this repo now; "stub" = file exists, contract only, throws if mounted; "named" = path and contract agreed, built in the chunk that first needs it.
export const SHARED_MODULES = [
  { id: 'suite-shell',   path: 'shared/inkseam/shell.mjs',       status: 'built', owns: 'header, wordmark, instrument switcher, suite home, numbered sections, dock/record bar, breakpoints, sticky record', criteria: ['PAR-02', 'PAR-13'] },
  { id: 'beat-strip',    path: 'shared/inkseam/beat-strip.mjs',  status: 'built', owns: 'beat-analysis.mjs (tempo + key detection, pure). import, waveform, play/loop, trim, count-in, swing, tempo detect + confidence + half/double + tap + manual, key detect + alternatives + correction, drum-only = no key heard', criteria: ['PAR-03', 'PAR-04'] },
  { id: 'no-wrong-notes',path: 'shared/inkseam/scale.mjs',       status: 'built', owns: 'scale tables, pitch-class mapping, free mode, octave, midi-in snapping, tuning', criteria: ['PAR-05'] },
  { id: 'recording',     path: 'shared/inkseam/recording.mjs',   status: 'built', owns: 'record next bar, 1/2/4 bars, takes, overdub, quantise, undo, beat/part mixer, master limiter, autosave, crash recovery', criteria: ['PAR-06'] },
  { id: 'presets',       path: 'shared/inkseam/presets.mjs',     status: 'built', owns: 'search/tags, favourites, a/b, surprise, save/open, arrow scroll, one preset file format', criteria: ['PAR-07'] },
  { id: 'session',       path: 'shared/inkseam/session.mjs',     status: 'built', owns: 'canonical session model (also the DAW export source of truth), json round-trip, unknown-field preservation, never silent overwrite', criteria: ['PAR-08', 'DAW-01'] },
  { id: 'export',        path: 'shared/inkseam/export.mjs',      status: 'built', owns: 'one export sheet, bar-exact wav + midi + session, bpm+key filenames, manifest + loss report', criteria: ['PAR-09'] },
  { id: 'daw-writers',   path: 'shared/inkseam/daw/',            status: 'named', owns: 'rpp, dawproject, als, aaf writers driven from the canonical session (later slice, DAW-02..25)', criteria: ['DAW-02', 'DAW-25'] },
  { id: 'hotkeys-help',  path: 'shared/inkseam/hotkeys.mjs',     status: 'built', owns: 'mac hotkeys, dropdown listing, hover/focus/press-hold help text', criteria: ['PAR-10'] },
  { id: 'panel-slots',   path: 'shared/inkseam/panels.mjs',      status: 'built', owns: 'effects shift/diffuse/space/chaos, utility tiles/magnet/throat/place, bus bloom/pocket/peel/unmix slot order, macros, defaults, true bypass', criteria: ['PAR-11'] },
  { id: 'effects',       path: 'shared/inkseam/effects.mjs',      status: 'built', owns: 'shift. (hilbert single-sideband hz shifter, LR4 low-end guard) and diffuse. (four modulated allpass, feedback chain) pure dsp, rack state, presets, session + manifest hooks; rack.mjs = routing + panel mounted by the shell, effects-worklet.js = the worklet. diffuse/space/chaos are named slots, not built', criteria: ['PAR-11', 'effects-06..20'] },
  { id: 'platform',      path: 'shared/inkseam/platform.mjs',    status: 'built', owns: 'pwa install/offline/update, favicon, credits page, error/empty states, aria labels', criteria: ['PAR-12'] },
];
export const ALLOWED_DIFFERENCES = ['generative drawing', 'voice/engine', 'engine sound controls', 'tear ink-ground inverse', 'choir sample lazy-loading', 'stone pattern library'];
