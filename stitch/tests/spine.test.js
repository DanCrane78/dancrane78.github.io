'use strict';
// node --test stitch/tests/spine.test.js
const { test } = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const P = require('../pack.js'), S = require('../spine.js');
const example = () => JSON.parse(fs.readFileSync(path.join(__dirname, '../example.song.json'), 'utf8'));
const ok = p => { const v = P.validate(p); assert.deepStrictEqual(v.errors, []); return v.pack };
const wav = n => { const b = Buffer.alloc(n || 400); b.write('RIFF', 0); b.write('WAVE', 8); return new Uint8Array(b).buffer };
const song = () => ({ id: 's1', name: 'low tide', dur: 60, bpm: 92.5, off: .312, trim: -2, sections: [{ t: 1, n: 'verse' }, { t: 9, n: 'chorus' }], fileName: 'low tide.wav', fileType: 'audio/x-wav',
  lines: [{ t: 1.25, x: 'first line here', w: 'a', wt: [1.25, 1.5, 1.75] }, { t: 4, x: '', w: '', wt: null }, { t: 9.5, x: 'second line', w: 'ab', wt: null }, { t: null, x: 'not timed yet', w: '', wt: null }],
  layers: [{ id: 'l1', name: 'drums', beat: true, on: true }], versions: [{ id: 'v1', name: 'chill mix', role: 'custom', ofs: .5, trim: -1, dur: 60, file: 'chill.wav', type: 'audio/wav' }] });
const files = () => ({ s1: wav(), l1: wav(300), v1: wav(500) });

test('dep. to a pack and back keeps words, times, voices, parts, versions and layers', async () => {
  const { pack, notes } = await S.fromDep(song(), files()); ok(pack); assert.deepStrictEqual(notes, []);
  const back = S.toDep(pack, null), s = song();
  assert.deepStrictEqual(back.set.lines, s.lines); assert.deepStrictEqual(back.set.sections, s.sections); assert.strictEqual(back.set.bpm, 92.5); assert.strictEqual(back.set.off, .312); assert.strictEqual(back.set.trim, -2);
  assert.strictEqual(back.set.versions[0].ofs, .5); assert.strictEqual(back.set.layers[0].beat, true); assert.deepStrictEqual(back.missing, []);
  assert.deepStrictEqual(Buffer.from(back.files.main), Buffer.from(files().s1)); assert.deepStrictEqual(Buffer.from(back.files['v:v1']), Buffer.from(files().v1)); assert.deepStrictEqual(Buffer.from(back.files['l:l1']), Buffer.from(files().l1));
});
test('dep. to draft. to dep.: tapped times, word times and an odd tempo survive', async () => {
  const { pack } = await S.fromDep(song(), files()), d = S.toDraft(pack);
  assert.strictEqual(d.kind, 'stitch-song-pack'); assert.match(d.body, /^\[verse\]\n1: first line here/); assert.strictEqual(d.timings.find(t => t.text === '1: first line here').seconds, 1.25); assert.ok(d.audio.embedded.dataBase64);
  // draft. opens it, rounds the tempo, adds a line, and sends no times of its own
  const { pack: two } = await S.fromDraft(Object.assign(d, { tempo: 93, body: d.body + '\na new last line', timings: [], exportedFrom: 'draft.' }), { base: pack, lineTimings: [] }); ok(two);
  const b = S.toDep(two, song()); assert.strictEqual(b.set.bpm, 92.5); assert.deepStrictEqual(b.set.lines[0], song().lines[0]); assert.strictEqual(b.set.lines.at(-1).x, 'a new last line'); assert.deepStrictEqual(b.set.sections, song().sections); assert.strictEqual(b.set.versions.length, 1); assert.strictEqual(two.song.id, pack.song.id);
});
test('fields no tool here knows go through every tool untouched', async () => {
  const p = example(); p.somethingNew = { a: [1, 2] }; p.song.mood = 'late'; p.extensions = Object.assign({}, p.extensions, { other: { keep: true } });
  const inn = S.toDep(p, null), sg = Object.assign({ id: 'x', name: '', dur: 60, bpm: 90, off: 0, layers: [], versions: [] }, inn.set, { pack: inn.base });
  const dep = (await S.fromDep(sg, {})).pack, dr = (await S.fromDraft(S.toDraft(dep), { base: dep })).pack, tk = S.fromTake(S.toTake(dr), dr).pack;
  for (const q of [dep, dr, tk]) { ok(q); assert.deepStrictEqual(q.somethingNew, { a: [1, 2] }); assert.strictEqual(q.song.mood, 'late'); assert.deepStrictEqual(q.extensions.other, { keep: true }); assert.strictEqual(q.song.id, p.song.id); assert.deepStrictEqual(q.song.credits, P.normalise(p).song.credits); assert.deepStrictEqual(q.song.release, P.normalise(p).song.release) }
});
test('draft.: times it only worked out are never passed on as tapped', async () => {
  const f = { kind: 'stitch-song-pack', version: 1, exportedFrom: 'draft.', title: 't', body: 'one\ntwo', tempo: 90, timings: [{ line: 1, seconds: 0 }, { line: 2, seconds: 2.6 }] };
  const r = await S.read(JSON.stringify(f)); assert.ok(r.ok, r.errors.join()); assert.ok(r.pack.song.lines.every(l => l.start == null)); assert.strictEqual(r.pack.extensions.draft.estimated.length, 2); assert.match(r.warnings.join(), /worked out/);
  const d = await S.read(JSON.stringify(Object.assign(f, { exportedFrom: 'dep.' }))); assert.strictEqual(d.pack.song.lines[1].start, 2.6);
});
test('take. keeps its own taps and leaves dep.\'s times alone', async () => {
  const { pack } = await S.fromDep(song(), files()), t = S.toTake(pack); assert.strictEqual(t.kind, 'kept-set-song-pack'); assert.strictEqual(t.words[0].time, 1.25);
  t.words[0].stamp = 3.3; t.caption = 'out now'; t.credits.writer = 'd c'; const p2 = ok(S.fromTake(t, pack).pack);
  assert.strictEqual(p2.song.caption, 'out now'); assert.strictEqual(p2.song.credits.writer, 'd c'); assert.strictEqual(p2.song.lines[0].start, 1.25); assert.strictEqual(S.toTake(p2).words[0].stamp, 3.3); assert.strictEqual(p2.assets.length, pack.assets.length);
  const alone = await S.read(JSON.stringify(t)); assert.ok(alone.ok); assert.strictEqual(alone.pack.song.lines[0].start, 1.25); assert.strictEqual(alone.pack.song.tempoBpm, 92.5);
});
test('audio that is not on this device is named, never knocks out what the pack carries', async () => {
  const { pack } = await S.fromDep(song(), files()), sg = Object.assign(song(), { pack }); const r = await S.fromDep(sg, {}); ok(r.pack);
  assert.ok(r.pack.assets.find(a => a.id === 'instrumental').embedded); const none = await S.fromDep(song(), {}); ok(none.pack); assert.ok(none.pack.assets.every(a => a.missing)); assert.strictEqual(none.notes.length, 3);
});
test('over 20 mb is named with the reason, and the pack still opens', async () => {
  const f = files(); f.s1 = wav(21e6); const r = await S.fromDep(song(), f); ok(r.pack); const a = r.pack.assets.find(x => x.id === 'instrumental'); assert.strictEqual(a.embedded, false); assert.match(a.missingReason, /20 mb/); assert.ok(r.pack.assets.find(x => x.id === 'ver-v1').embedded);
});
test('the promoter only goes in when it is asked for', async () => { // a space, so a random id can't spell it
  const gig = { venue: 'the hall', promoter: { name: 'sam reed', phone: '1' } }; const a = (await S.fromDep(song(), {}, { gig })).pack, b = (await S.fromDep(song(), {}, { gig, contacts: true })).pack;
  assert.ok(!JSON.stringify(a).includes('sam reed')); assert.ok(JSON.stringify(b).includes('sam reed')); const c = (await S.fromDep(Object.assign(song(), { pack: b }), {}, { gig })).pack; assert.ok(!JSON.stringify(c.song).includes('sam reed'));
});
test('damaged, wrong and future files are refused in plain words', async () => {
  for (const t of ['', '{', '[]', '{}', '{"kind":"stitch-song-pack","version":9}', '{"format":"stitch-song-pack","version":99,"song":{"id":"a"}}', 'x'.repeat(50)]) { const r = await S.read(t); assert.strictEqual(r.ok, false); assert.ok(r.errors[0]); assert.strictEqual(r.pack, null) }
});
test('a line timed backwards goes in untimed and is said', async () => {
  const s = song(); s.lines[2].t = 1; const r = await S.fromDep(s, files()); ok(r.pack); assert.match(r.notes.join(), /backwards/);
});
test('the diff reads as words, not field names', async () => {
  const { pack } = await S.fromDep(song(), files()), q = JSON.parse(JSON.stringify(pack)); q.song.title = 'high tide'; q.song.lines[0].text = 'changed'; q.song.credits = { writer: 'd' };
  const t = S.plain(P.diff(pack, q)).join('\n'); assert.match(t, /title: low tide → high tide/); assert.match(t, /1 line reworded/); assert.match(t, /credits: d/); assert.ok(!/song\./.test(t));
});
