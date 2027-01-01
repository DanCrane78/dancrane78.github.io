// STUB (step 0): beat strip contract only. tempo/key detection, waveform and count-in are not built yet.
// fixtures for its tests already exist: tests/fixtures/generate.mjs (120 bpm a minor beat, drums-only = no key, silence, corrupt).
export const BEAT_STRIP_CONTRACT = { tempoRange: [70, 180], halfDouble: true, drumsOnlyKey: null, corruptFile: 'error state, never crash' };
export function mountBeatStrip() { throw new Error('beat-strip.mjs is a stub: not built yet (see docs/tonight-v9/SHARED-MODULES.md)'); }
