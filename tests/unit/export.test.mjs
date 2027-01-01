import test from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path';
import { expectBarExact } from '../helpers/dsp.mjs';
const f = (n) => path.resolve(import.meta.dirname, '../out/fixtures', n);
test('bar-exact helper accepts 4 bars at 120 (8 s) within 5 ms', () => assert.doesNotThrow(() => expectBarExact(f('beat-120bpm-aminor.wav'), { bpm: 120, bars: 4 })));
test('bar-exact helper rejects the wrong bar count (proves it asserts)', () => { assert.throws(() => expectBarExact(f('beat-120bpm-aminor.wav'), { bpm: 120, bars: 2 })); assert.throws(() => expectBarExact(f('beat-120bpm-aminor.wav'), { bpm: 121, bars: 4 })); });
