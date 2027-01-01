// floor from pack testing/specs/daw-export.spec.js, ported to node:test, assertions unchanged. synthetic fixtures until the writers ship (DAW-02..25, later slice).
import test from 'node:test'; import assert from 'node:assert/strict'; import zlib from 'node:zlib'; import { createRequire } from 'node:module';
const { unsafeEntries, parseRpp, validateDawProjectEntries, parseAls, validateAafHeader } = createRequire(import.meta.url)('../helpers/daw.cjs');
test('reaper rpp parses with relative media only', () => { const rpp = ['<REAPER_PROJECT 0.1 "7.0" 0', '  TEMPO 120 4 4', '  MARKER 1 0 "verse" 0', '  <TRACK', '    NAME part', '    <ITEM', '      POSITION 0', '      <SOURCE WAVE', '        FILE "audio/part-120bpm-aminor.wav"', '      >', '    >', '  >', '>'].join('\n');
  const p = parseRpp(rpp); assert.equal(p.tempo, 120); assert.equal(p.tracks, 1); assert.equal(p.items, 1); assert.equal(p.markers, 1); assert.deepEqual(p.absoluteMediaRefs, []); });
test('dawproject entries are complete and safe', () => { const r = validateDawProjectEntries({ 'project.xml': '<?xml version="1.0"?><Project></Project>', 'metadata.xml': '<?xml version="1.0"?><MetaData></MetaData>', 'audio/part.wav': Buffer.alloc(44) });
  assert.ok(r.hasProjectXml && r.hasMetadataXml); assert.deepEqual(r.audioEntries, ['audio/part.wav']); assert.deepEqual(r.unsafe, []); });
test('ableton als is gzip xml with track counts and no absolute paths', () => { const xml = '<Ableton><LiveSet><Tempo><Manual Value="120"/></Tempo><AudioTrack></AudioTrack><MidiTrack></MidiTrack></LiveSet></Ableton>';
  const p = parseAls(zlib.gzipSync(Buffer.from(xml))); assert.equal(p.tempo, 120); assert.equal(p.audioTracks, 1); assert.equal(p.midiTracks, 1); assert.deepEqual(p.absolutePaths, []); });
test('aaf header is ole structured storage', () => assert.ok(validateAafHeader(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0])).isOleStructuredStorage));
test('unsafe bundle entries are rejected', () => assert.deepEqual(unsafeEntries(['audio/part.wav', '../escape.wav', '/abs.wav', 'run.exe']), ['../escape.wav', '/abs.wav', 'run.exe']));
