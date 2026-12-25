/* stitch song pack contract tests. Run: node --test test-stitch-song-pack.js
   (plain `node test-stitch-song-pack.js` also works.)
   Includes adversarial regressions for BUG-01 (diff misses changes),
   BUG-02 (normalise drops fields) and BUG-03 (validator accepts
   invalid/dangerous packs) from 10-bug-check-2026-12-24.md. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../pack.js');

const example = JSON.parse(fs.readFileSync(path.join(__dirname, '../example.song.json'), 'utf8'));
const schema = JSON.parse(fs.readFileSync(path.join(__dirname, '../pack.schema.json'), 'utf8'));
const clone = v => JSON.parse(JSON.stringify(v));
const fields = d => d.changes.map(c => c.field);

function embeddedAsset(bytes, overrides) {
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  return Object.assign({
    id: 'audio-1', kind: 'instrumental', name: 'take.wav', mime: 'audio/wav',
    bytes: buf.length,
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    embedded: true,
    dataUrl: 'data:audio/wav;base64,' + buf.toString('base64'),
    durationSec: null, missing: false
  }, overrides || {});
}
function packWith(mutator) {
  const p = clone(example);
  mutator(p);
  return p;
}
function expectInvalid(pack, pattern, label) {
  const v = P.validate(pack);
  assert.strictEqual(v.ok, false, label + ' should be invalid');
  assert.ok(v.errors.some(e => pattern.test(e)),
    label + ': expected error matching ' + pattern + ', got: ' + v.errors.join('; '));
}

test('example and schema are valid and carry the new fields', () => {
  assert.strictEqual(P.validate(example).ok, true, P.validate(example).errors.join('; '));
  assert.strictEqual(P.parse('{bad').ok, false);
  assert.strictEqual(P.validate({ format: 'x', version: 99, song: {} }).ok, false);
  assert.ok(schema.$defs.song.properties.sections, 'schema has sections');
  assert.ok(schema.$defs.song.properties.versions, 'schema has versions');
  assert.ok(schema.$defs.song.properties.gig, 'schema has gig');
  assert.ok(schema.$defs.version && schema.$defs.section && schema.$defs.gig);
  const d = P.diff(example, clone(example));
  assert.deepStrictEqual(d.changes, []);
  assert.strictEqual(d.requiresConfirm, false);
  assert.strictEqual(d.missingAssets.length, 1);
});

test('makePack/serialise/parse round trip, including options', () => {
  const made = P.makePack(
    { id: 's1', title: 't', sections: [{ id: 'sec-1', name: 'verse', start: 0, end: 8 }],
      versions: [{ id: 'v1', label: 'backing', role: 'backing', assetId: 'a1' }],
      gig: { venue: 'the hall', promoter: { name: 'sam', email: 'sam@example.com' } } },
    [{ id: 'a1', kind: 'backing', name: 'backing.wav', mime: 'audio/wav', missing: true }],
    'dep',
    { status: { dep: 'ready' }, extensions: { dep: { setId: 'set-1' } } });
  const back = P.parse(P.serialise(made));
  assert.strictEqual(back.ok, true, back.errors.join('; '));
  assert.deepStrictEqual(back.pack, made);
  assert.throws(() => P.serialise({ format: 'stitch-song-pack', version: 1, song: {} }));
});

/* ---------- BUG-01: diff must see every change ---------- */

test('BUG-01 diff sees credits, ISRC, status and extensions changes', () => {
  const changed = packWith(p => {
    p.song.credits.writer = 'someone else';
    p.song.release.isrc = 'GBABC2600002';
    p.status.dep = 'ready';
    p.extensions['example-tool'].note = 'changed';
  });
  const d = P.diff(example, changed);
  assert.strictEqual(d.requiresConfirm, true);
  for (const f of ['song.credits.writer', 'song.release.isrc', 'status.dep',
                   'extensions.example-tool.note']) {
    assert.ok(fields(d).includes(f), 'diff misses ' + f + ': ' + fields(d).join(', '));
  }
});

test('BUG-01 diff sees embedded audio content change, redacted', () => {
  const a = packWith(p => { p.assets = [embeddedAsset(Buffer.alloc(4096, 1))]; });
  const b = packWith(p => { p.assets = [embeddedAsset(Buffer.alloc(4096, 2))]; });
  const d = P.diff(a, b);
  assert.strictEqual(d.requiresConfirm, true);
  assert.ok(fields(d).includes('assets[audio-1].dataUrl'), fields(d).join(', '));
  assert.ok(fields(d).includes('assets[audio-1].sha256'));
  assert.ok(!JSON.stringify(d).includes(b.assets[0].dataUrl.slice(30, 90)),
    'diff must not dump base64 payloads');
});

test('BUG-01 diff sees same-count edits, adds, removes and reorders', () => {
  const edited = packWith(p => { p.song.lines[0].text = 'rewritten line'; });
  assert.ok(fields(P.diff(example, edited)).includes('song.lines[line-1].text'));

  const added = packWith(p => {
    p.assets.push({ id: 'cover-1', kind: 'cover', name: 'cover.png', mime: 'image/png', missing: true });
    p.song.versions.push({ id: 'v2', label: 'guest', role: 'guest-verse', assetId: 'audio-1' });
    p.song.sections.push({ id: 'sec-chorus', name: 'chorus', start: 4, end: 8 });
    p.song.gig.venue = 'the hall';
    p.song.deadlines[0].dueAt = '2027-02-03';
  });
  const dAdd = P.diff(example, added);
  for (const f of ['assets[cover-1]', 'song.versions[v2]', 'song.sections[sec-chorus]',
                   'song.gig.venue', 'song.deadlines[deadline-release].dueAt']) {
    assert.ok(fields(dAdd).includes(f), 'diff misses ' + f + ': ' + fields(dAdd).join(', '));
  }

  const removed = packWith(p => { p.song.lines = p.song.lines.slice(0, 1); delete p.status.dep; });
  const dRem = P.diff(example, removed);
  assert.ok(fields(dRem).includes('song.lines[line-2]'));
  assert.ok(fields(dRem).includes('status.dep'));

  const reordered = packWith(p => { p.song.lines.reverse(); });
  /* reversed lines are also out of time order, so diff refuses the pack;
     use untimed lines to isolate the order change */
  assert.strictEqual(P.diff(example, reordered).ok, false);
  const untimed = packWith(p => p.song.lines.forEach(l => { l.start = null; l.end = null; }));
  const untimedReversed = clone(untimed);
  untimedReversed.song.lines.reverse();
  const dOrder = P.diff(untimed, untimedReversed);
  assert.ok(dOrder.changes.some(c => c.field === 'song.lines.order' && c.kind === 'order'),
    fields(dOrder).join(', '));
  assert.strictEqual(dOrder.requiresConfirm, true);
});

test('BUG-01 volatile-only changes are listed but need no confirm', () => {
  const reexported = packWith(p => {
    p.packId = 'pack-other';
    p.updatedAt = '2026-12-25T09:00:00Z';
    p.exportedBy = 'dep';
  });
  const d = P.diff(example, reexported);
  assert.strictEqual(d.requiresConfirm, false);
  assert.ok(d.changes.length >= 3 && d.changes.every(c => c.volatile));
});

test('diff against nothing and against an invalid current pack', () => {
  const d = P.diff(null, example);
  assert.strictEqual(d.ok, true);
  assert.strictEqual(d.requiresConfirm, true);
  assert.ok(fields(d).includes('song.title'));
  const dBad = P.diff({ format: 'nope' }, example);
  assert.strictEqual(dBad.ok, true);
  assert.ok(dBad.warnings.some(w => /current pack is invalid/.test(w)));
  const dInvalidIncoming = P.diff(example, packWith(p => { p.song.tempoBpm = -999; }));
  assert.strictEqual(dInvalidIncoming.ok, false);
  assert.strictEqual(dInvalidIncoming.requiresConfirm, false);
});

/* ---------- BUG-02: normalise must not drop fields ---------- */

test('BUG-02 unknown fields survive normalise and serialise round trip', () => {
  const future = packWith(p => {
    p.futureTopLevel = { nested: [1, 'two', { three: true }] };
    p.song.futureSongField = 'keep me';
    p.song.credits.arranger = 'a. person';
    p.song.release.futureCode = 'xyz';
    p.song.lines[0].chord = 'Am';
    p.song.sections[0].bars = 8;
    p.song.versions[0].switchAtBar = 16;
    p.song.gig.dressingRoom = 'upstairs';
    p.song.gig.promoter.mobile = '07000000000';
    p.assets[0].waveformPeaks = [0.1, 0.9];
    p.status['future-tool'] = 'done';
    p.extensions['future-tool'] = { anything: ['goes'] };
  });
  const n = P.normalise(future);
  assert.deepStrictEqual(n.futureTopLevel, future.futureTopLevel);
  assert.strictEqual(n.song.futureSongField, 'keep me');
  assert.strictEqual(n.song.credits.arranger, 'a. person');
  assert.strictEqual(n.song.lines[0].chord, 'Am');
  assert.strictEqual(n.song.sections[0].bars, 8);
  assert.strictEqual(n.song.versions[0].switchAtBar, 16);
  assert.strictEqual(n.song.gig.dressingRoom, 'upstairs');
  assert.strictEqual(n.song.gig.promoter.mobile, '07000000000');
  assert.deepStrictEqual(n.assets[0].waveformPeaks, [0.1, 0.9]);
  assert.strictEqual(n.status['future-tool'], 'done');
  const back = P.parse(P.serialise(future));
  assert.strictEqual(back.ok, true, back.errors.join('; '));
  assert.deepStrictEqual(back.pack, n);
  /* and a change to an unknown field is diffed, not ignored */
  const tweaked = clone(future);
  tweaked.song.futureSongField = 'changed';
  assert.ok(fields(P.diff(future, tweaked)).includes('song.futureSongField'));
});

test('BUG-02 versions, sections and gig are first-class, not dropped', () => {
  const n = P.normalise(example);
  assert.strictEqual(n.song.versions.length, 1);
  assert.strictEqual(n.song.versions[0].assetId, 'audio-1');
  assert.strictEqual(n.song.sections[0].name, 'verse');
  assert.ok(n.song.gig && n.song.gig.promoter);
  const bare = P.normalise({ song: { id: 'x' } });
  assert.deepStrictEqual(bare.song.sections, []);
  assert.deepStrictEqual(bare.song.versions, []);
  assert.strictEqual(bare.song.gig.venue, '');
});

/* ---------- BUG-03: validator must refuse invalid/dangerous packs ---------- */

test('BUG-03 duplicate ids are refused everywhere', () => {
  expectInvalid(packWith(p => p.song.lines.push(clone(p.song.lines[0]))),
    /song\.lines has duplicate id/, 'duplicate line id');
  expectInvalid(packWith(p => p.assets.push(clone(p.assets[0]))),
    /assets has duplicate id/, 'duplicate asset id');
  expectInvalid(packWith(p => p.song.versions.push(clone(p.song.versions[0]))),
    /song\.versions has duplicate id/, 'duplicate version id');
  expectInvalid(packWith(p => p.song.sections.push(clone(p.song.sections[0]))),
    /song\.sections has duplicate id/, 'duplicate section id');
  expectInvalid(packWith(p => p.song.deadlines.push(clone(p.song.deadlines[0]))),
    /song\.deadlines has duplicate id/, 'duplicate deadline id');
  expectInvalid(packWith(p => { p.assets[0].id = ''; }),
    /assets\[0\]\.id is required/, 'empty asset id');
});

test('BUG-03 numeric ranges and types are enforced', () => {
  expectInvalid(packWith(p => { p.song.tempoBpm = -999; }), /tempoBpm must be at least/, 'tempo -999');
  expectInvalid(packWith(p => { p.song.tempoBpm = 0; }), /tempoBpm/, 'tempo 0');
  expectInvalid(packWith(p => { p.song.tempoBpm = 1000; }), /tempoBpm must be at most/, 'tempo 1000');
  expectInvalid(packWith(p => { p.song.tempoBpm = '92'; }), /tempoBpm must be a number/, 'tempo string');
  expectInvalid(packWith(p => { p.assets[0].bytes = -5; }), /bytes must be at least/, 'negative bytes');
  expectInvalid(packWith(p => { p.assets[0].bytes = 1.5; }), /bytes must be a whole number/, 'fractional bytes');
  expectInvalid(packWith(p => { p.song.versions[0].offsetSec = 9999; }), /offsetSec/, 'offset range');
  expectInvalid(packWith(p => { p.song.versions[0].trimDb = 100; }), /trimDb/, 'trim range');
  expectInvalid(packWith(p => { p.song.versions[0].tempoBpm = -1; }), /versions\[0\]\.tempoBpm/, 'version tempo');
  expectInvalid(packWith(p => { p.song.gig.fee = -50; }), /gig\.fee/, 'negative fee');
  expectInvalid(packWith(p => { p.song.title = 42; }), /song\.title must be a string/, 'title type');
  expectInvalid(packWith(p => { p.song.lines = 'verse'; }), /song\.lines must be an array/, 'lines type');
  expectInvalid(packWith(p => { p.assets[0].embedded = 'yes'; }), /embedded must be true or false/, 'embedded type');
  const nan = clone(example); nan.song.tempoBpm = NaN;
  expectInvalid(nan, /not a finite number|must be a number/, 'NaN tempo');
});

test('BUG-03 line/section timing and order are enforced', () => {
  expectInvalid(packWith(p => { p.song.lines[0].start = -1; }), /start must be at least/, 'negative start');
  expectInvalid(packWith(p => { p.song.lines[0].end = -0.5; }), /end must be at least/, 'negative end');
  expectInvalid(packWith(p => { p.song.lines[0].start = 3; p.song.lines[0].end = 1; }),
    /ends before it starts/, 'end before start');
  expectInvalid(packWith(p => { p.song.lines.reverse(); }),
    /out of time order/, 'lines out of order');
  expectInvalid(packWith(p => {
    p.song.sections.push({ id: 'sec-0', name: 'intro', start: -4, end: 0 });
  }), /sections\[1\]\.start must be at least/, 'section negative start');
  expectInvalid(packWith(p => { p.song.versions[0].assetId = 'no-such-asset'; }),
    /does not match any asset/, 'dangling version assetId');
});

test('BUG-03 dates, codes and links are checked', () => {
  expectInvalid(packWith(p => { p.createdAt = 'not a date'; }), /createdAt is not a valid/, 'createdAt junk');
  expectInvalid(packWith(p => { p.createdAt = '2026-02-30T08:00:00Z'; }), /createdAt is not a valid/, 'rollover date');
  expectInvalid(packWith(p => { p.updatedAt = '2026-12-23T08:43:00Z'; }), /updatedAt is before createdAt/, 'updated before created');
  expectInvalid(packWith(p => { p.song.release.date = '02/02/2027'; }), /release\.date/, 'release date format');
  expectInvalid(packWith(p => { p.song.release.isrc = 'not-an-isrc'; }), /not a valid ISRC/, 'bad ISRC');
  expectInvalid(packWith(p => { p.song.release.upc = '12345'; }), /not a valid UPC/, 'bad UPC');
  expectInvalid(packWith(p => { p.song.release.link = 'javascript:alert(1)'; }), /must be an https link/, 'javascript link');
  expectInvalid(packWith(p => { p.song.release.link = 'http://example.com'; }), /must be an https link/, 'http link');
  expectInvalid(packWith(p => { p.song.cover.url = 'data:text/html,<script>1</script>'; }),
    /must be an https link/, 'data html cover url');
  expectInvalid(packWith(p => { p.song.gig.promoter.email = 'not-an-email'; }), /not a valid email/, 'bad email');
  expectInvalid(packWith(p => { p.song.gig.loadInAt = 'next friday'; }), /gig\.loadInAt/, 'bad load-in');
  expectInvalid(packWith(p => { p.song.deadlines[0].dueAt = 'soon'; }), /dueAt/, 'bad deadline');
  assert.strictEqual(P.validate(packWith(p => {
    p.song.release.isrc = 'GB-ABC-26-00001'; /* hyphenated ISRC is fine */
    p.song.release.link = 'https://example.com/song';
  })).ok, true);
});

test('BUG-03 dataUrl allowlist, size, mime and hash agreement', () => {
  const withAsset = asset => packWith(p => { p.assets = [asset]; });

  assert.strictEqual(P.validate(withAsset(embeddedAsset('hello audio'))).ok, true);
  /* mime aliases agree: x-wav file labelled wav */
  const alias = embeddedAsset('hello', { mime: 'audio/x-wav' });
  assert.strictEqual(P.validate(withAsset(alias)).ok, true);

  expectInvalid(withAsset(embeddedAsset('x', { dataUrl: 'javascript:alert(1)' })),
    /dataUrl is not an allowed/, 'javascript dataUrl');
  expectInvalid(withAsset(embeddedAsset('x', {
    mime: 'text/html', dataUrl: 'data:text/html;base64,' + Buffer.from('<script>1</script>').toString('base64')
  })), /not an allowed|not an allowed media type/, 'html dataUrl');
  expectInvalid(withAsset(embeddedAsset('x', {
    mime: 'image/svg+xml', dataUrl: 'data:image/svg+xml;base64,' + Buffer.from('<svg onload=1>').toString('base64')
  })), /not an allowed/, 'svg dataUrl');
  expectInvalid(withAsset(embeddedAsset('x', { mime: 'image/png' })),
    /mime does not match/, 'mime/dataUrl mismatch');
  expectInvalid(withAsset(embeddedAsset('hello', { bytes: 999 })),
    /bytes does not match/, 'bytes mismatch');
  expectInvalid(withAsset(embeddedAsset('hello', { sha256: 'xyz' })),
    /not a SHA-256 hash/, 'hash format');
  expectInvalid(withAsset(embeddedAsset('hello', {
    sha256: crypto.createHash('sha256').update('different').digest('hex')
  })), /sha256 does not match/, 'hash mismatch');
  expectInvalid(withAsset(embeddedAsset('hello', { embedded: false })),
    /embedded is not true/, 'dataUrl without embedded flag');
  expectInvalid(withAsset(embeddedAsset('hello', { dataUrl: '' })),
    /embedded asset has no dataUrl/, 'embedded without data');
  expectInvalid(withAsset(embeddedAsset('hello', { missing: true })),
    /both embedded and missing/, 'embedded and missing');
  expectInvalid(withAsset(embeddedAsset('hello', {
    dataUrl: 'data:audio/wav;base64,!!!not-base64!!!'
  })), /dataUrl is not an allowed/, 'malformed base64');
  expectInvalid(withAsset(embeddedAsset('hello', {
    dataUrl: 'data:audio/wav,hello' /* not base64 */
  })), /dataUrl is not an allowed/, 'non-base64 dataUrl');
  expectInvalid(packWith(p => { p.assets[0].mime = 'application/x-msdownload'; }),
    /not an allowed media type/, 'reference mime allowlist');

  /* no sha256 on an embedded asset warns but does not refuse the pack */
  const noHash = P.validate(withAsset(embeddedAsset('hello', { sha256: '' })));
  assert.strictEqual(noHash.ok, true);
  assert.ok(noHash.warnings.some(w => /no sha256/.test(w)));
});

test('BUG-03 embedded size cap refuses oversized audio', () => {
  const big = Buffer.alloc(P.LIMITS.maxEmbeddedBytesPerAsset + 1);
  const asset = embeddedAsset(big, { sha256: '' });
  expectInvalid(packWith(p => { p.assets = [asset]; }), /over the 20MB limit/, 'oversized embedded');
});

test('BUG-03 prototype pollution is refused and cannot pollute', () => {
  const hostile = JSON.stringify(example).replace('"extensions":{',
    '"extensions":{"__proto__":{"polluted":"yes"},');
  const parsed = P.parse(hostile);
  assert.strictEqual(parsed.ok, false);
  assert.ok(parsed.errors.some(e => /forbidden key/.test(e)), parsed.errors.join('; '));
  assert.strictEqual({}.polluted, undefined);

  const nested = packWith(p => {
    p.song.credits = JSON.parse('{"writer":"x","constructor":{"prototype":{"polluted":"yes"}}}');
  });
  assert.strictEqual(P.validate(nested).ok, false);
  assert.strictEqual({}.polluted, undefined);

  /* even direct normalise of a hostile object drops the keys safely */
  const cleaned = P.normalise(JSON.parse(
    '{"song":{"id":"x","__proto__":{"polluted":"yes"}},"extensions":{"__proto__":{"polluted":"yes"}}}'));
  assert.strictEqual({}.polluted, undefined);
  assert.strictEqual(Object.prototype.polluted, undefined);
  assert.ok(!JSON.stringify(cleaned).includes('polluted'));
});

test('BUG-03 circular, non-JSON and oversized structures are refused', () => {
  const circular = clone(example);
  circular.extensions.self = circular.extensions;
  expectInvalid(circular, /circular/, 'circular extensions');
  const fn = clone(example);
  fn.extensions.callback = () => 1;
  expectInvalid(fn, /not a JSON value/, 'function in extensions');
  let deep = {};
  let cursor = deep;
  for (let i = 0; i < 40; i++) { cursor.next = {}; cursor = cursor.next; }
  expectInvalid(packWith(p => { p.extensions.deep = deep; }), /nested too deeply/, 'deep nesting');
  expectInvalid(packWith(p => { p.song.words = 'x'.repeat(P.LIMITS.maxWordsChars + 1); }),
    /song\.words is too long/, 'oversized words');
  assert.strictEqual(P.parse('x'.repeat(P.LIMITS.maxPackChars + 1)).ok, false);
  assert.strictEqual(P.parse(42).ok, false);
  assert.strictEqual(P.validate(null).ok, false);
  assert.strictEqual(P.validate([example]).ok, false);
});

test('sha256Hex matches known vectors', () => {
  assert.strictEqual(P.sha256Hex(new Uint8Array(0)),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.strictEqual(P.sha256Hex(Buffer.from('abc')),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const big = crypto.randomBytes(100000);
  assert.strictEqual(P.sha256Hex(big),
    crypto.createHash('sha256').update(big).digest('hex'));
});

test('unknown exporter/role/kind warn instead of breaking additive packs', () => {
  const v = P.validate(packWith(p => {
    p.exportedBy = 'future-tool';
    p.song.versions[0].role = 'stems-mix';
    p.assets[0].kind = 'midi';
  }));
  assert.strictEqual(v.ok, true, v.errors.join('; '));
  assert.ok(v.warnings.some(w => /unknown exportedBy/.test(w)));
  assert.ok(v.warnings.some(w => /unknown version role/.test(w)));
  assert.ok(v.warnings.some(w => /unknown asset kind/.test(w)));
});

test('legacy packs missing ids/metadata import with warnings, ids assigned safely', () => {
  const legacy = packWith(p => {
    delete p.packId; delete p.createdAt; delete p.updatedAt;
    p.song.lines = [
      { text: 'one', start: 0, end: 1 },
      { id: 'line-1', text: 'two', start: 1, end: 2 },
      { text: 'three', start: 2, end: 3 }
    ];
    delete p.song.sections[0].id;
    delete p.song.versions[0].id;
  });
  const v = P.validate(legacy);
  assert.strictEqual(v.ok, true, v.errors.join('; '));
  assert.ok(v.warnings.some(w => /packId is missing/.test(w)));
  const ids = v.pack.song.lines.map(l => l.id);
  assert.strictEqual(new Set(ids).size, 3, 'auto ids must not collide: ' + ids.join(','));
  assert.strictEqual(P.validate(v.pack).ok, true, 'normalised legacy pack revalidates');
});
