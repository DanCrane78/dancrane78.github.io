/* stitch song. spine: the shared bits around the song-pack contract (pack.js, kept exactly as it came).
   - readers and writers between the contract and the shapes each tool already speaks (draft., dep., take., next thing.)
   - owners: a tool writes its own fields over the pack it was given and hands every other field on untouched
   - preview and confirm before anything changes, and the version before kept, to put back
   nothing here edits a song by itself, talks to a network or needs an account. browser and node. */
(function (root, factory) {
  const node = typeof module !== 'undefined' && module.exports;
  const api = factory(node ? require('./pack.js') : root.StitchSongPack);
  if (node) module.exports = api;
  root.StitchSpine = api;
})(typeof self !== 'undefined' ? self : globalThis, function (P) {
  'use strict';
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const str = v => typeof v === 'string' ? v : '';
  const num = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
  const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const uid = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const r3 = v => Math.round(v * 1000) / 1000;

  /* ---------- who says it ---------- */
  const WHO = /^\s*(1\s*[+&]\s*2|12|ab|both|1|2|a|b)\s*[:>](?!\d)\s*/i;
  const whoOf = m => { m = m.toLowerCase().replace(/\s/g, ''); return m === '1' || m === 'a' ? '1' : m === '2' || m === 'b' ? '2' : '1+2' };
  const V2W = { '1': 'a', '2': 'b', '1+2': 'ab' }, W2V = { a: '1', b: '2', ab: '1+2' };
  const splitWho = raw => { const t = String(raw).trim(), m = t.match(WHO); return m ? { voice: whoOf(m[1]), text: t.slice(m[0].length) } : { voice: '', text: t } };
  const SECTION = /^\s*\[\s*(intro|verse|chorus|hook|bridge|pre[- ]?chorus|drop|break|instrumental|solo|outro|part|refrain|guest verse|tag|middle 8|interlude)([^\]]*)\]\s*$/i;
  const markerOf = line => { const m = String(line).match(SECTION); if (!m) return null; const b = m[2].match(/(\d+)\s*bars?/i); return { name: (m[1] + m[2].replace(/\d+\s*bars?/i, '')).trim().toLowerCase().replace(/\s+/g, ' '), bars: b ? +b[1] : null } };

  /* ---------- media types: phones name the same file many ways, or not at all ---------- */
  const MIME = { 'audio/mp3': 'audio/mpeg', 'audio/x-mp3': 'audio/mpeg', 'audio/mpeg3': 'audio/mpeg', 'audio/x-mpeg': 'audio/mpeg', 'audio/wave': 'audio/wav', 'audio/x-pn-wav': 'audio/wav', 'audio/x-aac': 'audio/aac', 'audio/aacp': 'audio/aac', 'audio/x-flac': 'audio/flac', 'audio/aif': 'audio/aiff', 'audio/x-aif': 'audio/aiff', 'audio/x-mp4': 'audio/mp4', 'audio/mp4a-latm': 'audio/mp4', 'audio/opus': 'audio/ogg', 'video/ogg': 'audio/ogg', 'application/ogg': 'audio/ogg' };
  const EXT = { mp3: 'audio/mpeg', wav: 'audio/wav', wave: 'audio/wav', m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', aif: 'audio/aiff', aiff: 'audio/aiff', webm: 'audio/webm', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', heic: 'image/heic' };
  function sniff(b) {
    if (!b || b.length < 12) return '';
    const s = (o, n) => String.fromCharCode(...b.subarray(o, o + n));
    if (s(0, 4) === 'RIFF' && s(8, 4) === 'WAVE') return 'audio/wav';
    if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') return 'image/webp';
    if (s(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2)) return 'audio/mpeg';
    if (b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return 'audio/aac';
    if (s(0, 4) === 'fLaC') return 'audio/flac';
    if (s(0, 4) === 'OggS') return 'audio/ogg';
    if (s(0, 4) === 'FORM' && /^AIF/.test(s(8, 4))) return 'audio/aiff';
    if (s(4, 4) === 'ftyp') return 'audio/mp4';
    if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf) return 'audio/webm';
    if (b[0] === 0x89 && s(1, 3) === 'PNG') return 'image/png';
    if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
    return '';
  }
  function mediaType(type, name, bytes) {
    let t = String(type || '').split(';')[0].trim().toLowerCase(); t = MIME[t] || t;
    if (P.EMBEDDED_MIMES.includes(t)) return t;
    const e = (String(name || '').match(/\.([a-z0-9]+)$/i) || [])[1];
    return (e && EXT[e.toLowerCase()]) || sniff(bytes) || '';
  }
  function toB64(u8) { if (typeof Buffer !== 'undefined' && Buffer.from) return Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength).toString('base64'); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s) }
  function fromB64(b) { if (typeof Buffer !== 'undefined' && Buffer.from) return new Uint8Array(Buffer.from(b, 'base64')); const s = atob(b), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o }
  async function sha(u8) { try { if (typeof crypto !== 'undefined' && crypto.subtle) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', u8)); return [...h].map(x => x.toString(16).padStart(2, '0')).join('') } } catch (e) { /* plain http, or no subtle: the slow way below */ } return P.sha256Hex(u8) }
  /* a file as a pack asset: inside if it fits what is left of the 20 mb, named only if not. why is always said */
  async function asset(id, kind, name, type, buf, extra, room) {
    const base = Object.assign({ id, kind, name: name || '', mime: '', embedded: false, dataUrl: '', missing: true }, extra || {});
    if (!buf) return Object.assign(base, { missingReason: 'the file is not on this device.' });
    const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf), mime = mediaType(type, name, u8), cap = room == null ? P.LIMITS.maxEmbeddedBytesTotal : room;
    base.mime = mime; base.bytes = u8.length;
    if (!u8.length) return Object.assign(base, { missingReason: 'the file is empty.' });
    if (!mime) return Object.assign(base, { missingReason: 'the pack can\'t carry this kind of file.' });
    base.sha256 = await sha(u8);
    if (u8.length > cap) return Object.assign(base, { missingReason: 'over the 20 mb a song pack can carry. send the file on its own, or use the whole library file.' });
    return Object.assign(base, { embedded: true, missing: false, dataUrl: 'data:' + mime + ';base64,' + toB64(u8) });
  }
  const assetBytes = a => a && a.dataUrl ? fromB64(a.dataUrl.slice(a.dataUrl.indexOf(',') + 1)) : null;
  const embedded = p => (p.assets || []).reduce((n, a) => n + (a.embedded ? a.bytes || 0 : 0), 0);

  /* ---------- words <-> lines ---------- */
  /* times in a list must only go forward: one that jumps back is left untimed here, and said */
  function forward(lines, notes) { let last = -1, bad = 0; for (const l of lines) { if (l.start == null) continue; if (l.start < last) { l.start = null; l.end = null; delete l.wordTimes; bad++ } else last = l.start; if (l.end != null && l.end < l.start) l.end = null } if (bad && notes) notes.push(bad + (bad > 1 ? ' lines have times that go' : ' line has a time that goes') + ' backwards. ' + (bad > 1 ? 'they are' : 'it is') + ' in the pack without a time.'); return lines }
  /* pad text (one line each, section markers in brackets) plus a time per line, as contract lines */
  function linesFrom(words, times, was, keepTimes) {
    const out = [], raw = String(words || '').split('\n'); let section = '';
    raw.forEach((l, i) => { const m = markerOf(l); if (m) { section = m.name; return } const w = splitWho(l), t = times && num(times[i]); out.push({ id: '', text: w.text, section, start: t == null ? null : r3(t), end: null, voice: w.voice }) });
    while (out.length && !out[out.length - 1].text) out.pop(); while (out.length && !out[0].text) out.shift();
    return keepIds(out, was || [], keepTimes);
  }
  /* a line that is the same words as before keeps its id, its word times and anything another tool put on it */
  function keepIds(lines, was, keepTimes) {
    const used = new Set(); let from = 0;
    for (const l of lines) {
      let k = was.findIndex((o, i) => i >= from && !used.has(i) && o.text === l.text); if (k < 0) k = was.findIndex((o, i) => !used.has(i) && o.text === l.text);
      if (k < 0 || !l.text && k < 0) continue; const o = was[k]; used.add(k); if (k >= from) from = k + 1;
      if (keepTimes && l.start == null && o.start != null) l.start = o.start;
      const d = l.start != null && o.start != null ? l.start - o.start : 0, keep = clone(o); Object.assign(l, Object.assign(keep, { text: l.text, section: l.section, voice: l.voice, start: l.start, end: l.start != null && o.end != null ? r3(o.end + d) : null }));
      if (Array.isArray(keep.wordTimes)) { if (l.start == null) delete l.wordTimes; else if (Math.abs(d) > .0005) l.wordTimes = keep.wordTimes.map(t => t == null ? null : r3(t + d)) }
    }
    const ids = new Set(lines.map(l => l.id).filter(Boolean)); let n = 1; for (const l of lines) if (!l.id) { while (ids.has('line-' + n)) n++; l.id = 'line-' + n; ids.add(l.id) }
    return lines;
  }
  /* contract lines back onto pad text: a time per pad line, null where there is none */
  function timesFor(words, lines) { const raw = String(words || '').split('\n'); let k = 0; return raw.map(l => { if (markerOf(l)) return null; const w = splitWho(l); for (let j = k; j < lines.length; j++) if (lines[j].text === w.text) { k = j + 1; return lines[j].start == null ? null : lines[j].start } return null }) }
  const wordsOf = (lines, sections) => { const out = []; let si = 0; const secs = (sections || []).filter(s => s.start != null), byName = !secs.length; let last = null;
    for (const l of lines) { if (byName) { if (l.section && l.section !== last) { out.push('[' + l.section + ']') } last = l.section } else while (si < secs.length && l.start != null && l.start >= secs[si].start - .25) out.push('[' + (secs[si++].name || 'part') + ']');
      out.push(l.text ? (l.voice ? l.voice + ': ' : '') + l.text : '') } return out.join('\n') };

  /* ---------- draft. ---------- */
  const MAIN = 'main', INSTR = 'instrumental';
  /* extra: {id, base, lineTimings}. draft. sends times for every line; the ones it only worked out from bars are estimates,
     so they stay in draft.'s own corner and never arrive in dep. as if someone had timed them */
  async function fromDraft(d, extra) {
    extra = extra || {}; const base = extra.base ? P.normalise(extra.base) : null, notes = [], body = str(d.body) || str(d.lyrics) || str(d.words) || (Array.isArray(d.lines) ? d.lines.filter(l => typeof l === 'string').join('\n') : '');
    const times = extra.lineTimings || (Array.isArray(d.lineTimings) ? d.lineTimings : null) || [];
    // dep. taps its times; the ones draft. works out from bars are only a guess, unless the pack came from dep.
    let real = times; if (!real.length && Array.isArray(d.timings) && /^dep/i.test(str(d.exportedFrom))) { real = []; for (const t of d.timings) if (isObj(t) && num(t.line) && num(t.seconds) != null) real[t.line - 1] = t.seconds } else if (!real.length && Array.isArray(d.timings) && d.timings.length) notes.push('its line times were worked out from bars, not tapped, so the words come in untimed. the guesses are kept in the pack.');
    const lines = forward(linesFrom(body, real, base ? base.song.lines : [], true), notes), au = isObj(d.audio) ? d.audio : null;
    let sections = (Array.isArray(d.sections) ? d.sections : []).filter(isObj).filter(s => s.name || s.kind).map((s, i) => { const m = markerOf('[' + (s.name || s.kind) + ']'); return { id: 'section-' + (i + 1), name: m ? m.name : str(s.name) || str(s.kind), start: null, end: null, bars: num(s.bars), startLine: num(s.startLine), rhymeScheme: str(s.rhymeScheme) } });
    // the same parts in the same order as dep. marked them: its times still stand
    if (base) { const b = base.song.sections; if (!sections.length && !/\[/.test(body)) sections = b; else if (b.length === sections.length && b.every((s, i) => s.name === sections[i].name)) sections = sections.map((s, i) => Object.assign({}, b[i], s, { id: b[i].id, start: b[i].start, end: b[i].end })) }
    // draft. holds whole beats a minute. 92.5 that it shows as 93 is still 92.5
    const said = num(d.tempo) == null ? num(d.bpm) : d.tempo, tempo = base && base.song.tempoBpm != null && Math.round(base.song.tempoBpm) === said ? base.song.tempoBpm : said, bv = base && mainVersion(base), first = au ? Math.max(0, num(au.beatOffset) || 0) : 0;
    const song = { id: extra.id || (base && base.song.id) || uid('song'), title: str(d.title), tempoBpm: tempo, words: body, lines, sections };
    const own = { song, assets: [], ext: { beatsPerBar: num(d.beatsPerBar), loopBars: num(d.loopBars), beat: d.beat || null, lineTimings: times, estimated: Array.isArray(d.timings) ? d.timings : [], lrc: str(d.lrc) } };
    if (au) {
      const e = isObj(au.embedded) ? au.embedded : null, a = await asset(INSTR, 'instrumental', str(au.name) || (e && e.name) || 'instrumental', e && e.type, e ? fromB64(str(e.dataBase64)) : null, { durationSec: num(au.duration) }, P.LIMITS.maxEmbeddedBytesTotal - (base ? embedded({ assets: base.assets.filter(x => x.id !== INSTR) }) : 0));
      if (!e && str(au.embeddedOmittedReason)) a.missingReason = au.embeddedOmittedReason; own.assets.push(a);
      Object.assign(own.ext, { loopWhole: !!au.loopWhole, loopStart: num(au.loopStart), loopEnd: num(au.loopEnd), beatOffset: num(au.beatOffset) });
      own.main = { id: MAIN, label: 'full instrumental', role: 'full-instrumental', assetId: INSTR, offsetSec: 0, trimDb: 0, muted: false, durationSec: num(au.duration), tempoBpm: song.tempoBpm, firstBeatSec: bv && bv.firstBeatSec != null && Math.abs(bv.firstBeatSec - first) < .002 ? bv.firstBeatSec : first };
    }
    return { pack: write(base, own, 'draft'), notes };
  }
  function toDraft(pack) {
    const p = P.normalise(pack), s = p.song, x = isObj(p.extensions.draft) ? p.extensions.draft : {}, words = s.words || wordsOf(s.lines, s.sections), a = mainAsset(p), v = mainVersion(p), at = timesFor(words, s.lines);
    const d = { kind: 'stitch-song-pack', version: 1, exportedFrom: (p.exportedBy || 'stitch song') + '.', exportedAt: p.updatedAt, title: s.title, body: words, lines: words.split('\n'), sections: markersIn(words), timings: [] };
    if (s.tempoBpm != null) d.tempo = s.tempoBpm; if (num(x.beatsPerBar) != null) d.beatsPerBar = x.beatsPerBar; if (num(x.loopBars) != null) d.loopBars = x.loopBars;
    const bar = (num(x.beatsPerBar) || 4) * 60 / (s.tempoBpm || 92); at.forEach((t, i) => { if (t != null) d.timings.push({ line: i + 1, section: '', bar: Math.round(t / bar * 100) / 100, seconds: t, text: words.split('\n')[i].trim() }) });
    if (a) { d.audio = { name: a.name, duration: a.durationSec || (v && v.durationSec) || 0, loopWhole: x.loopWhole !== false, loopStart: num(x.loopStart) || 0, loopEnd: num(x.loopEnd) || 0, beatOffset: v && v.firstBeatSec != null ? v.firstBeatSec : num(x.beatOffset) || 0, embedded: a.dataUrl ? { name: a.name, type: a.mime, dataBase64: a.dataUrl.slice(a.dataUrl.indexOf(',') + 1) } : null, embeddedOmittedReason: a.dataUrl ? null : a.missingReason || 'the pack names it only.' }; d.beat = { name: a.name, tempo: s.tempoBpm, header: a.name + (s.tempoBpm ? ' · ' + Math.round(s.tempoBpm) + ' bpm.' : '') } }
    return d;
  }
  const markersIn = w => String(w).split('\n').map(markerOf).filter(Boolean).map(m => ({ name: m.name, bars: m.bars }));
  const mainVersion = p => p.song.versions.find(v => v.id === MAIN) || p.song.versions.find(v => /instrumental/.test(v.role)) || p.song.versions[0] || null;
  const mainAsset = p => { const v = mainVersion(p); return (v && p.assets.find(a => a.id === v.assetId)) || p.assets.find(a => a.id === INSTR) || p.assets.find(a => /^(instrumental|backing|audio)$/.test(a.kind)) || null };

  /* ---------- owners: what each tool may write. everything else in the pack it was given goes on as it was ---------- */
  function write(base, own, tool) {
    const now = new Date().toISOString(), out = base ? clone(base) : { packId: uid('pack'), createdAt: now, song: {}, assets: [], status: {}, extensions: {} };
    out.format = P.FORMAT; out.version = P.VERSION; out.exportedBy = tool; out.updatedAt = now; if (!out.createdAt || Date.parse(out.createdAt) > Date.now()) out.createdAt = now; if (!out.packId) out.packId = uid('pack');
    const s = out.song; for (const k of Object.keys(own.song || {})) { const v = own.song[k]; if (v === undefined) continue;
      // an empty box never wipes what another tool filled in
      if ((k === 'artist' || k === 'key' || k === 'caption' || k === 'altText' || k === 'workedHook' || k === 'title') && !v && s[k]) continue;
      if ((k === 'credits' || k === 'release' || k === 'cover' || k === 'look' || k === 'gig') && isObj(v)) { s[k] = Object.assign({}, s[k], Object.fromEntries(Object.entries(v).filter(([, x]) => x !== '' && x != null))); continue } s[k] = v }
    out.assets = (out.assets || []).filter(a => !(own.assets || []).some(b => b.id === a.id)).concat(own.assets || []);
    // a file this device no longer has never knocks out one the pack already carries
    if (base) out.assets = out.assets.map(a => { const b = base.assets.find(x => x.id === a.id); return b && b.embedded && !a.embedded && (!a.sha256 || a.sha256 === b.sha256) && a.name === b.name ? b : a });
    if (own.versions) s.versions = own.versions; else if (own.main) s.versions = [Object.assign({}, (s.versions || []).find(v => v.id === MAIN), own.main), ...(s.versions || []).filter(v => v.id !== MAIN)];
    if (own.ext) out.extensions = Object.assign({}, out.extensions, { [tool]: Object.assign({}, out.extensions && out.extensions[tool], own.ext) });
    out.status = Object.assign({}, out.status, own.status || {});
    return P.normalise(out);
  }

  /* ---------- dep. ---------- */
  /* sg: dep.'s song. files: id -> ArrayBuffer (the song's own id is its backing track). opts.contacts: put the promoter in */
  async function fromDep(sg, files, opts) {
    opts = opts || {}; const base = sg.pack ? P.normalise(sg.pack) : null, notes = [], secs = (sg.sections || []).slice().sort((a, b) => a.t - b.t), was = base ? base.song.lines : [];
    let lines = (sg.lines || []).map(l => { const part = l.t == null ? null : secs.filter(s => s.t <= l.t + .25).pop(), wt = Array.isArray(l.wt) && l.wt.some(x => x != null) ? l.wt.slice() : null; const o = { id: '', text: l.x || '', section: part ? part.n : '', start: l.t == null ? null : r3(l.t), end: null, voice: W2V[l.w] || '' }; return wt ? Object.assign(o, { wordTimes: wt }) : o });
    const wts = lines.map(l => l.wordTimes); lines = keepIds(lines, was); lines.forEach((l, i) => { if (wts[i]) l.wordTimes = wts[i]; else delete l.wordTimes }); forward(lines, notes);
    let room = P.LIMITS.maxEmbeddedBytesTotal - (base ? embedded({ assets: base.assets.filter(a => a.id !== INSTR && !/^(ver|lay)-/.test(a.id)) }) : 0); const assets = [];
    const add = async (id, kind, name, type, buf, extra) => { const a = await asset(id, kind, name, type, opts.audio === false ? null : buf, extra, room); if (opts.audio === false && buf) { a.bytes = buf.byteLength; a.missingReason = 'you left the audio out.' } if (a.embedded) room -= a.bytes; assets.push(a); if (a.missing) notes.push((name || kind) + ' is named, not inside: ' + a.missingReason); return a };
    await add(INSTR, 'instrumental', sg.fileName || sg.name, sg.fileType, files[sg.id], { durationSec: num(sg.dur) });
    const versions = [{ id: MAIN, label: sg.mainLabel || 'full instrumental', role: 'full-instrumental', assetId: INSTR, offsetSec: 0, trimDb: 0, muted: false, durationSec: num(sg.dur), tempoBpm: num(sg.bpm), firstBeatSec: Math.max(0, num(sg.off) || 0) }];
    for (const v of sg.versions || []) { await add('ver-' + v.id, 'audio', v.file || v.name, v.type, files[v.id], { durationSec: num(v.dur) }); versions.push({ id: v.id, label: v.name, role: v.role || 'custom', assetId: 'ver-' + v.id, offsetSec: num(v.ofs) || 0, trimDb: num(v.trim) || 0, muted: !!v.muted, durationSec: num(v.dur), tempoBpm: num(v.bpm), firstBeatSec: v.off == null ? null : Math.max(0, v.off) }) }
    for (const l of sg.layers || []) await add('lay-' + l.id, l.guide ? 'vocal' : 'backing', l.name, '', files[l.id], {});
    const words = (sg.sections || []).length || !base || !base.song.words ? wordsOf(lines, secs.map(s => ({ name: s.n, start: s.t }))) : sameWords(base.song.words, lines) ? base.song.words : wordsOf(lines, []);
    const song = { id: (base && base.song.id) || sg.packSong || sg.id, title: sg.name || '', tempoBpm: num(sg.bpm), key: str(sg.pkey), words, lines, sections: keepSecs(secs, base, num(sg.dur)) };
    if (sg.credits || sg.releaseLink) { if (isObj(sg.credits)) song.credits = sg.credits; if (/^https:\/\//.test(str(sg.releaseLink))) song.release = { link: sg.releaseLink } }
    if (opts.gig) { const g = clone(opts.gig); if (!opts.contacts) delete g.promoter; song.gig = g }
    const own = { song, assets, versions, ext: { trim: sg.trim || 0, tempo: sg.tempo || 1, key: sg.key || 0, countin: sg.countin || 0, chords: sg.chords || '', ts: sg.ts || '', pc: sg.pc == null ? null : sg.pc, bed: !!sg.bed, manual: !!sg.manual, free: !!sg.free, lo: sg.lo || 0, hi: sg.hi || 0, layers: (sg.layers || []).map(l => ({ id: l.id, name: l.name, beat: !!l.beat, on: l.on !== false, guide: !!l.guide })), beat: { name: sg.fileName || sg.name, tempo: num(sg.bpm), header: (sg.fileName || sg.name) + ' · ' + Math.round(sg.bpm || 0) + ' bpm.' } } };
    const b2 = base ? Object.assign(clone(base), { assets: base.assets.filter(a => !/^(ver|lay)-/.test(a.id)) }) : null; if (b2 && opts.gig && !opts.contacts && b2.song.gig) b2.song.gig = Object.assign({}, b2.song.gig, { promoter: {} });
    return { pack: write(b2, own, 'dep'), notes };
  }
  const keepSecs = (secs, base, dur) => { const b = base ? base.song.sections : [], used = new Set(); return secs.map((s, i) => { const o = b.find(x => x.name === s.n && !used.has(x.id)); if (o) used.add(o.id); return Object.assign({}, o, { id: o ? o.id : '', name: s.n, start: r3(s.t), end: i + 1 < secs.length ? r3(secs[i + 1].t) : dur != null && dur >= s.t ? r3(dur) : null }) }).map((s, i, a) => { if (!s.id) { let n = i + 1; while (a.some(x => x.id === 'section-' + n)) n++; s.id = 'section-' + n } return s }) };
  const sameWords = (words, lines) => { const a = String(words).split('\n').filter(l => l.trim() && !markerOf(l)).map(l => splitWho(l).text), b = lines.filter(l => l.text).map(l => l.text); return a.length === b.length && a.every((x, i) => x === b[i]) };
  /* what a pack puts on a dep. song: the fields to set, and the files by the id dep. keeps them under */
  function toDep(pack, was) {
    const p = P.normalise(pack), s = p.song, x = isObj(p.extensions.dep) ? p.extensions.dep : {}, v = mainVersion(p), a = mainAsset(p), files = {}, set = {}, missing = [];
    if (s.title) set.name = s.title.slice(0, 80);
    const src = s.lines.length ? s.lines : linesFrom(s.words, null, []), nw = t => (String(t).replace(/\[[^\]]*\]/g, ' ').match(/\S+/g) || []).length;
    if (src.length) set.lines = src.map(l => ({ t: l.start, x: l.text, w: V2W[l.voice] || '', wt: Array.isArray(l.wordTimes) && l.start != null && l.wordTimes.length === nw(l.text) ? l.wordTimes.slice() : null }));
    const secs = s.sections.filter(q => q.start != null && q.name).map(q => ({ t: q.start, n: q.name.slice(0, 20) })); if (secs.length) set.sections = secs.sort((m, n) => m.t - n.t);
    if (s.tempoBpm) set.bpm = s.tempoBpm; if (v && v.firstBeatSec != null) set.off = v.firstBeatSec; if (s.key) set.pkey = s.key.slice(0, 8);
    if (Object.keys(s.credits).length) set.credits = clone(s.credits); if (/^https:\/\//.test(str(s.release.link))) set.releaseLink = s.release.link;
    const n = (k, lo, hi) => { const q = num(x[k]); if (q != null) set[k] = Math.min(hi, Math.max(lo, q)) }; n('trim', -24, 12); n('tempo', .8, 1.2); n('key', -6, 6); n('countin', 0, 2); n('lo', -12, 12); n('hi', -12, 12); for (const k of ['bed', 'manual', 'free']) if (typeof x[k] === 'boolean') set[k] = x[k]; for (const k of ['chords', 'ts']) if (typeof x[k] === 'string' && x[k]) set[k] = x[k].slice(0, 4000);
    if (a) { files.main = assetBytes(a); set.fileName = a.name; set.fileType = a.mime; if (!files.main) missing.push(a.name || 'the backing track') }
    const had = new Map((was && was.versions || []).map(q => [q.id, q]));
    const vs = s.versions.filter(q => q !== v && q.assetId).map(q => { const f = p.assets.find(z => z.id === q.assetId), b = assetBytes(f); if (b) files['v:' + q.id] = b; else if (!had.has(q.id)) missing.push(q.label || (f && f.name) || 'a version'); return { id: q.id, name: q.label || q.role || 'version', role: q.role, ofs: q.offsetSec, trim: q.trimDb, muted: q.muted, dur: q.durationSec, bpm: q.tempoBpm, off: q.firstBeatSec, file: f ? f.name : '', type: f ? f.mime : '' } }); if (vs.length) set.versions = vs;
    const ls = (Array.isArray(x.layers) ? x.layers : []).filter(l => isObj(l) && str(l.id)).map(l => { const b = assetBytes(p.assets.find(z => z.id === 'lay-' + l.id)); if (b) files['l:' + l.id] = b; else if (!(was && (was.layers || []).some(q => q.id === l.id))) missing.push(l.name || 'a layer'); return { id: l.id, name: str(l.name).slice(0, 24) || 'layer', beat: !!l.beat, on: l.guide ? l.on === true : l.on !== false, guide: !!l.guide } }); if (ls.length) set.layers = ls;
    return { set, files, missing, base: slim(p) };
  }
  /* what stays beside a tool's own copy: the whole pack, less the audio that tool now keeps itself */
  function slim(p, ids) { const c = clone(p), own = ids || (a => a.id === INSTR || /^(ver|lay)-/.test(a.id) || a === mainAsset(c)); c.assets = c.assets.map(a => own(a) && a.embedded ? Object.assign(a, { embedded: false, dataUrl: '', missing: true }) : a); return P.normalise(c) }

  /* ---------- take. and next thing. ---------- */
  const CRED = ['writer', 'producer', 'featured', 'release'];
  function fromTake(t, base) {
    base = base ? P.normalise(base) : null; const src = Array.isArray(t.lines) ? t.lines : Array.isArray(t.words) ? t.words : [], notes = [];
    const lines = forward(keepIds(src.map(l => typeof l === 'string' ? { text: l } : l).filter(isObj).map(l => { const w = splitWho(l.text || l.x || ''); return { id: '', text: w.text, section: '', start: num(l.songTimeSec) == null ? num(l.time) == null ? num(l.t) == null ? num(l.start) : l.t : l.time : l.songTimeSec, end: null, voice: w.voice } }), base ? base.song.lines : []), notes);
    const c = isObj(t.credits) ? t.credits : {}, song = { id: (base && base.song.id) || uid('song'), title: str(t.title), caption: str(t.caption), altText: str(t.altText), workedHook: isObj(t.worked) && t.worked.thisOneWorked ? str(t.worked.hookLine) : '', credits: Object.fromEntries(Object.entries(c).filter(([, v]) => typeof v === 'string' && v)) };
    // dep.'s times and draft.'s words stand. take. only brings them when the pack had none
    if (!base || !base.song.lines.length) { song.lines = lines; song.words = wordsOf(lines, []); const q = num(t.bpm) || num(t.tempo); if (q) song.tempoBpm = q }
    if (/^https:\/\//.test(str(t.releaseLink))) song.release = { link: t.releaseLink };
    const ext = clone(t); delete ext.kind; return { pack: write(base, { song, ext }, 'take'), notes };
  }
  function toTake(pack) {
    const p = P.normalise(pack), s = p.song, x = isObj(p.extensions.take) ? clone(p.extensions.take) : {}, c = s.credits, out = Object.assign(x, { kind: 'kept-set-song-pack', version: 1, title: s.title, releaseLink: str(s.release.link), credits: Object.fromEntries(CRED.map(k => [k, str(c[k])])), caption: s.caption, altText: s.altText });
    delete out.lines; if (s.tempoBpm) out.bpm = s.tempoBpm;
    // the taps against a take stay with the line they were made on
    const old = (Array.isArray(x.words) ? x.words : []).slice(); out.words = s.lines.filter(l => l.text).map(l => { const k = old.findIndex(o => isObj(o) && o.text === l.text), o = k < 0 ? null : old.splice(k, 1)[0]; return { text: l.text, time: l.start, stamp: o && num(o.stamp) != null ? o.stamp : null } });
    if (s.workedHook) out.worked = { thisOneWorked: true, hookLine: s.workedHook }; return out;
  }
  function fromNext(n, base) {
    base = base ? P.normalise(base) : null; const s = isObj(n.song) ? n.song : {}, jobs = isObj(s.jobs) ? s.jobs : {}, song = { id: (base && base.song.id) || str(s.packSong) || uid('song'), title: str(s.title), artist: str(s.artist) }; const day = str(s.release) || str(s.releaseDate) || str(s.date); if (/^\d{4}-\d\d-\d\d$/.test(day)) song.release = { date: day };
    const ext = clone(n); delete ext.kind; void jobs; return { pack: write(base, { song, ext }, 'next-thing'), notes: [] };
  }

  /* ---------- reading any pack a tool here has ever written ---------- */
  async function read(text) {
    if (typeof text !== 'string' || !text.trim()) return { ok: false, errors: ['that file is empty.'], warnings: [], pack: null };
    if (text.length > P.LIMITS.maxPackChars) return { ok: false, errors: ['that file is too big for a song pack.'], warnings: [], pack: null };
    let o; try { o = JSON.parse(text.replace(/^\uFEFF/, '')) } catch (e) { return { ok: false, errors: ['that isn\'t a song pack: it can\'t be read.'], warnings: [], pack: null } }
    if (!isObj(o)) return { ok: false, errors: ['that isn\'t a song pack.'], warnings: [], pack: null };
    let from = 'song pack', notes = [];
    try {
      if (o.format === undefined && o.kind === 'stitch-song-pack') { if (o.version !== 1) return { ok: false, errors: ['that pack is version ' + String(o.version).slice(0, 12) + '. this opens version 1.'], warnings: [], pack: null }; const r = await fromDraft(o); o = r.pack; notes = r.notes; from = 'draft. pack' }
      else if (o.kind === 'kept-set-song-pack') { const r = fromTake(o); o = r.pack; notes = r.notes; from = 'take. pack' }
      else if (o.kind === 'next-thing-song-pack') { o = fromNext(o).pack; from = 'next thing. pack' }
      else if (o.format === undefined) return { ok: false, errors: ['that isn\'t a stitch song pack.'], warnings: [], pack: null };
    } catch (e) { return { ok: false, errors: ['that pack is damaged: ' + (e && e.message || 'it can\'t be read') + '.'], warnings: [], pack: null } }
    const v = P.validate(o); return { ok: v.ok, errors: v.errors, warnings: v.warnings.concat(notes), pack: v.ok ? v.pack : null, from };
  }

  /* ---------- a diff in plain words ---------- */
  const sec = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'), show = v => v == null || v === '' ? 'nothing' : isObj(v) && v.summarised ? 'a file' : isObj(v) || Array.isArray(v) ? Object.values(v).filter(q => typeof q === 'string' || typeof q === 'number').slice(0, 3).join(', ') || 'details' : String(v).length > 70 ? String(v).slice(0, 70) + '…' : String(v);
  const NAMES = { title: 'title', artist: 'artist', tempoBpm: 'tempo', key: 'key', caption: 'caption', altText: 'alt text', workedHook: 'the hook that worked' }, GROUP = { credits: 'credits', release: 'release', cover: 'cover', look: 'look', gig: 'the gig', deadlines: 'deadlines', versions: 'versions', sections: 'parts' };
  function plain(d) {
    const out = [], g = {}, bump = (k, c) => (g[k] = g[k] || []).push(c); let added = 0, gone = 0, text = 0, time = 0, other = 0;
    for (const c of d.changes) { if (c.volatile) continue; const f = c.field; let m;
      if ((m = f.match(/^song\.lines\[(.+?)\](?:\.(\w+))?$/))) { if (!m[2]) c.kind === 'added' ? added++ : gone++; else if (m[2] === 'text') text++; else if (/start|end|wordTimes/.test(m[2])) time++; else other++; continue }
      if (/^song\.(words|lines)/.test(f) || f === 'song.id') { if (f === 'song.lines' ) added++; continue }
      if ((m = f.match(/^song\.(\w+)$/)) && NAMES[m[1]]) { out.push(NAMES[m[1]] + ': ' + show(c.from) + ' → ' + show(c.to)); continue }
      if ((m = f.match(/^song\.(\w+)/)) && GROUP[m[1]]) { bump(GROUP[m[1]], c); continue }
      if (/^assets/.test(f)) { bump('files', c); continue } if (/^status/.test(f)) { bump('where each tool is up to', c); continue } if (/^extensions/.test(f)) { bump('settings kept for ' + ((f.match(/^extensions\.([\w-]+)/) || [])[1] || 'other tools') + '.', c); continue }
      bump('other details', c) }
    const L = n => n + (n === 1 ? ' line' : ' lines'), w = []; if (added) w.push(L(added) + ' new'); if (gone) w.push(L(gone) + ' gone'); if (text) w.push(L(text) + ' reworded'); if (time) w.push(L(time) + ' with new times'); if (other) w.push(L(other) + ' with a new part or voice'); if (w.length) out.splice(Math.min(1, out.length), 0, 'words: ' + w.join(', '));
    for (const k of Object.keys(g)) { const c = g[k]; out.push(k + ': ' + (c.length === 1 ? (c[0].kind === 'removed' ? show(c[0].from) + ' goes' : show(c[0].from) === 'nothing' ? show(c[0].to) : show(c[0].from) + ' → ' + show(c[0].to)) : c.length + ' changes')) }
    return out;
  }
  const contents = p => { const s = p.song, t = s.lines.filter(l => l.text), n = t.filter(l => l.start != null).length, a = p.assets, out = []; out.push(t.length ? t.length + (t.length > 1 ? ' lines' : ' line') + (n ? ', ' + n + ' timed' : ', none timed') : 'no words'); if (s.tempoBpm) out.push(Math.round(s.tempoBpm * 10) / 10 + ' bpm'); if (s.sections.length) out.push(s.sections.length + (s.sections.length > 1 ? ' parts' : ' part')); if (s.versions.length > 1) out.push(s.versions.length + ' versions'); const e = a.filter(x => x.embedded); if (e.length) out.push(e.length + (e.length > 1 ? ' files inside' : ' file inside') + ', ' + Math.max(1, Math.round(embedded(p) / 1e6)) + ' mb'); return out };

  /* ---------- kept on this device: the pack each tool was last given, and the versions before a change ---------- */
  const store = (() => { let p = null; const open = () => p || (p = new Promise((res, rej) => { const r = indexedDB.open('stitch-spine', 1); r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('base')) d.createObjectStore('base'); if (!d.objectStoreNames.contains('prev')) d.createObjectStore('prev', { keyPath: 'k' }) }; r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); p = null }; res(r.result) }; r.onerror = () => { p = null; rej(r.error) } }));
    const tx = (st, mode, fn) => open().then(d => new Promise((res, rej) => { const t = d.transaction(st, mode), r = fn(t.objectStore(st)); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error) }));
    return { base: (tool, key) => tx('base', 'readonly', s => s.get(tool + ':' + key)).catch(() => null), setBase: (tool, key, pack) => tx('base', 'readwrite', s => pack ? s.put(pack, tool + ':' + key) : s.delete(tool + ':' + key)),
      prevs: tool => tx('prev', 'readonly', s => s.getAll()).then(a => a.filter(x => !tool || x.tool === tool).sort((a, b) => b.at - a.at)).catch(() => []),
      // kept before the change is made. if it can't be kept, the change isn't made
      async keep(tool, name, data) { const rec = { k: uid('prev'), tool, name, at: Date.now(), data }; await tx('prev', 'readwrite', s => s.put(rec)); const old = (await this.prevs(tool)).slice(10); for (const o of old) await tx('prev', 'readwrite', s => s.delete(o.k)); return rec.k },
      get: k => tx('prev', 'readonly', s => s.get(k)), drop: k => tx('prev', 'readwrite', s => s.delete(k)) } })();

  /* ---------- the look before the leap ---------- */
  const CSS = ':host{all:initial}*{box-sizing:border-box;border-radius:0}.b{position:fixed;inset:0;z-index:2147483000;background:rgba(35,26,21,.6);display:flex;align-items:flex-end;justify-content:center}.d{background:#e8e2d8;color:#231a15;font:400 18px/1.4 Jost,Futura,"Century Gothic",system-ui,sans-serif;text-transform:lowercase;width:100%;max-width:640px;max-height:88dvh;overflow:auto;overscroll-behavior:contain;padding:22px 7% calc(22px + env(safe-area-inset-bottom,0px))}@media(min-width:700px){.b{align-items:center}}h2{font-size:26px;font-weight:400;line-height:1.15;margin:0 0 6px;overflow-wrap:anywhere}p{margin:6px 0}.dim{color:#6b5d52;font-size:16px}ul{margin:12px 0;padding:0;list-style:none;border-top:1px solid #c0b5a8}li{padding:8px 0;border-bottom:1px solid #c0b5a8;overflow-wrap:anywhere}.w{border-left:3px solid #8a5240;padding:4px 10px;margin:10px 0}.r{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}button{font:inherit;text-transform:lowercase;min-height:48px;padding:0 18px;border:1px solid #231a15;background:transparent;color:#231a15;cursor:pointer}button.go{background:#8a5240;border-color:#8a5240;color:#e8e2d8}button:focus-visible,label:focus-within{outline:3px solid #8a5240;outline-offset:2px}button:disabled{opacity:.45}label{display:flex;gap:10px;align-items:center;min-height:44px}input{accent-color:#8a5240;width:22px;height:22px;flex:none;margin:0}label span{min-width:0;overflow-wrap:anywhere}';
  /* o: {title, lead, items, warn, choices:[{id,label,go,twice}], ticks:[{id,label,on}]}. answers {id, ticks} or null when closed */
  function ask(o) { return new Promise(done => {
    const host = document.createElement('div'); host.setAttribute('data-stitch-ask', ''); const sh = host.attachShadow({ mode: 'open' }), was = document.activeElement, st = document.createElement('style'); st.textContent = CSS; sh.append(st);
    const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e }, b = el('div', 'b'), d = el('div', 'd'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', o.title); d.append(el('h2', '', o.title));
    for (const x of [].concat(o.lead || [])) d.append(el('p', 'dim', x)); if (o.items && o.items.length) { const u = el('ul'); for (const x of o.items) u.append(el('li', '', x)); d.append(u) } for (const x of o.warn || []) d.append(el('p', 'w', x));
    const tk = {}; for (const t of o.ticks || []) { const l = el('label'), i = el('input'); i.type = 'checkbox'; i.checked = !!t.on; tk[t.id] = i; l.append(i, el('span', '', t.label)); d.append(l) }
    const row = el('div', 'r'), end = v => { host.remove(); document.removeEventListener('keydown', key, true); try { was && was.focus && was.focus() } catch (e) { /* it has gone */ } done(v) }, val = id => ({ id, ticks: Object.fromEntries(Object.entries(tk).map(([k, i]) => [k, i.checked])) }); let armed = null;
    for (const c of o.choices || []) { const n = el('button', c.go ? 'go' : '', c.label); n.type = 'button'; n.dataset.id = c.id; n.onclick = () => { if (c.twice && armed !== c.id) { armed = c.id; n.textContent = c.twice; return } end(val(c.id)) }; row.append(n) }
    const x = el('button', '', o.close || 'leave it as it is.'); x.type = 'button'; x.dataset.id = 'close'; x.onclick = () => end(null); row.append(x); d.append(row); b.append(d); sh.append(b);
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); end(null) } else if (e.key === 'Tab') { const f = [...sh.querySelectorAll('button,input')], i = f.indexOf(sh.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus() } else if (sh.activeElement) e.stopPropagation() };
    b.onclick = e => { if (e.target === b) end(null) }; document.addEventListener('keydown', key, true); document.body.append(host); (row.querySelector('button') || x).focus({ preventScroll: true }); d.scrollTop = 0 }) }
  /* the whole import question: what is in it, what changes, what is missing. never writes anything itself */
  function look(current, incoming, o) { const d = P.diff(current, incoming), items = d.ok ? plain(d) : [], miss = d.missingAssets.filter(a => !(o.have || []).includes(a.id)); return ask({ title: o.title || (incoming.song.title || 'untitled') + '.', lead: [contents(incoming).join(' · ') + '.'].concat(o.lead || [], current ? items.length ? 'this would change:' : 'nothing in it is different.' : 'nothing is saved until you choose.'), items: current ? items : [], warn: (miss.length ? ['not inside this pack: ' + miss.map(a => a.name || a.kind || a.id).join(', ') + '. add ' + (miss.length > 1 ? 'them' : 'it') + ' from your files.'] : []).concat(o.warn || []), choices: o.choices, ticks: o.ticks, close: o.close }) }

  /* ---------- out: only ever says what the phone really told us ---------- */
  const fileName = t => (String(t || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'song');
  const toFile = (pack, name) => new File([P.serialise(pack)], (name || fileName(pack.song.title)) + '.song.json', { type: 'application/json' });
  /* call straight from the tap: nothing is awaited before the share sheet */
  function send(file) { const can = navigator.share && navigator.canShare && (() => { try { return navigator.canShare({ files: [file] }) } catch (e) { return false } })(); const touch = matchMedia('(pointer:coarse)').matches;
    if (can && touch) return navigator.share({ files: [file], title: file.name }).then(() => ({ how: 'shared', say: 'the share sheet closed. if you chose files, check it\'s there.' }), e => e && e.name === 'AbortError' ? { how: 'cancelled', say: 'nothing sent.' } : download(file, 'sharing didn\'t work here. ')); return Promise.resolve(download(file, '')) }
  /* safari ties a file read from storage to the record it came from: replace or delete the record and the file goes dead.
     so anything read back is copied first. a file that can't be read throws, and is never passed on as if it were fine */
  async function fresh(v) {
    if (typeof Blob !== 'undefined' && v instanceof Blob) { const b = await v.arrayBuffer(); return typeof File !== 'undefined' && v instanceof File ? new File([b], v.name, { type: v.type, lastModified: v.lastModified }) : new Blob([b], { type: v.type }) }
    if (Array.isArray(v)) return Promise.all(v.map(fresh));
    if (v && Object.getPrototypeOf(v) === Object.prototype) { const o = {}; for (const k of Object.keys(v)) o[k] = await fresh(v[k]); return o }
    return v;
  }
  function download(file, pre) { try { const u = URL.createObjectURL(file), a = document.createElement('a'); a.href = u; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return { how: 'download', say: (pre || '') + 'the download has started. check your downloads for ' + file.name + '.' } } catch (e) { return { how: 'failed', say: (pre || '') + 'the file couldn\'t be saved. nothing has changed. try again.' } } }

  /* the one demo song, the same in every tool and named as a demo. it comes in like any song pack: you see it first */
  const DEMO = 'demo song (try me)';
  async function demo() { const r = await fetch('/stitch/demo.song.json'); if (!r.ok) throw new Error('no demo'); return new File([await r.blob()], 'demo.song.json', { type: 'application/json' }) }

  return { DEMO, demo, MAIN, INSTR, mediaType, asset, assetBytes, embedded, linesFrom, keepIds, timesFor, wordsOf, markerOf, splitWho, forward, fromDraft, toDraft, fromDep, toDep, fromTake, toTake, fromNext, write, slim, read, plain, contents, mainAsset, mainVersion, store, ask, look, toFile, fileName, fresh, send, download, sec, uid, contract: P };
});
