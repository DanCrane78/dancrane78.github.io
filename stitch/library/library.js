/* stitch song. whole library: everything the tools keep in this browser, as one dated file, and back again.
   nothing leaves the device by itself. the file goes where you send it: files, icloud drive, google drive, dropbox.
   layout: 'STITCHL1', the length of the list (uint32, little endian), the list as json, then every audio and picture file end to end. */
(function (root, factory) { const api = factory(root); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.StitchLibrary = api })(typeof self !== 'undefined' ? self : globalThis, function (root) {
  'use strict';
  const MAGIC = 'STITCHL1', VERSION = 1, isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  /* each tool's own stores, set up exactly as the tool itself sets them up */
  const DBS = {
    'dc-stage': { songs: { keyPath: 'id' }, audio: null, sets: { keyPath: 'id' } },
    'dep-draft-pad': { drafts: { keyPath: 'id', autoIncrement: true }, sent: { keyPath: 'k', autoIncrement: true } },
    'draft-instrumental': { blobs: null, meta: null },
    'draft-voice': { takes: { keyPath: 'id' }, comps: { keyPath: 'k' } },
    'dep-draft': { drafts: { keyPath: 'id' }, tracks: null, sent: { keyPath: 'k', autoIncrement: true }, handoff: { keyPath: 'id' } },
    'take-db': { media: null }, 'dep-take': { takes: { keyPath: 'id' } }, 'dep-clips': { media: null }, 'sleeve': { img: null },
    'stitch-press': { sheets: { keyPath: 'id', autoIncrement: true } }, 'stitch-spine': { base: null, prev: { keyPath: 'k' } }
  };
  const SKIP = new Set(['dep-draft-pad/sent', 'dep-draft/sent', 'dep-draft/handoff', 'stitch-spine/prev']);
  /* what is kept in small storage. anything not named here stays out of the file: keys, tokens and passes above all */
  const LS = [['dc-stage', 'dep.', 'settings', 1], ['gig-bag:v1', 'dep.', 'gig bag'], ['dep-draft-pad', 'draft.', 'drafts kept without a database'], ['dep-draft-pad-settings', 'draft.', 'settings', 1], ['draft-recovery', 'draft.', 'recovery copies'], ['draft-syllables', 'draft.', 'syllables on or off', 1], ['draft-rhymes', 'draft.', 'rhymes on or off', 1], ['draft-rhyme-help', 'draft.', 'rhyme help on or off', 1], ['draft-grid', 'draft.', 'the syllable grid on or off', 1], ['draft-times', 'draft.', 'times on or off', 1], ['draft-night', 'draft.', 'night on or off', 1], ['draft-look', 'draft.', 'colours and text size', 1], ['draft-haptics', 'draft.', 'buzz on or off', 1], ['draft-round', 'draft.', 'what loops while you write', 1], ['draft-finished', 'draft.', 'what you finished, and when'], ['draft-target', 'draft.', 'the days you picked to finish by', 1], ['draft-streak', 'draft.', 'weeks in a row on or off', 1], ['draft-freestyle', 'draft.', 'a freestyle still waiting for an answer'],
    ['take-v1', 'take.', 'the take you are on'], ['take-v1-before', 'take.', 'the one before'], ['dep-clips', 'ident.', 'your post and look'], ['sleeve-design-v1', 'sleeve.', 'your cover'], ['sleeve-settings-v1', 'sleeve.', 'settings', 1], ['next-thing-v1', 'next thing.', 'your songs and jobs'], ['press.inspiration.', 'press.', 'inspiration', 0, 1], ['press.draft.', 'press.', 'unsaved edits', 0, 1]];
  const NEVER = /(^|[-_.:])(cf|token|key|secret|pexels|entitlement|access|pass|password|account)([-_.:]|$)/i;
  const lsRule = k => NEVER.test(k) ? null : LS.find(r => r[4] ? k.startsWith(r[0]) : k === r[0]) || null;

  /* ---------- values <-> json and files ---------- */
  const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })();
  const crc = u => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = TABLE[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 };
  const isBlob = v => typeof Blob !== 'undefined' && v instanceof Blob;
  async function enc(v, bins) {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? v : { $n: String(v) };
    if (typeof v !== 'object') return undefined;
    if (v instanceof Date) return { $d: v.toISOString() };
    if (isBlob(v) || v instanceof ArrayBuffer || ArrayBuffer.isView(v)) { const b = isBlob(v), u = b ? new Uint8Array(await v.arrayBuffer()) : v instanceof ArrayBuffer ? new Uint8Array(v) : new Uint8Array(v.buffer, v.byteOffset, v.byteLength); bins.push({ n: u.length, crc: crc(u), part: b ? v : new Blob([u]) }); const o = { $b: bins.length - 1, t: b ? typeof File !== 'undefined' && v instanceof File ? 'file' : 'blob' : v instanceof ArrayBuffer ? 'ab' : v.constructor.name }; if (b) { o.type = v.type; if (o.t === 'file') { o.name = v.name; o.at = v.lastModified } } return o }
    if (Array.isArray(v)) { const a = []; for (const x of v) { const y = await enc(x, bins); a.push(y === undefined ? null : y) } return a }
    const o = {}; let odd = false; for (const k of Object.keys(v)) { const y = await enc(v[k], bins); if (y !== undefined) { o[k] = y; if (k[0] === '$') odd = true } } return odd ? { $o: o } : o;
  }
  const VIEWS = { Uint8Array, Int8Array, Uint8ClampedArray, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array };
  async function dec(v, bin) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) { const a = []; for (const x of v) a.push(await dec(x, bin)); return a }
    if ('$n' in v) return Number(v.$n); if ('$d' in v) return new Date(v.$d);
    if ('$b' in v) { const ab = await bin(v.$b); if (v.t === 'file') return new File([ab], String(v.name || 'file'), { type: String(v.type || ''), lastModified: +v.at || 0 }); if (v.t === 'blob') return new Blob([ab], { type: String(v.type || '') }); if (v.t === 'ab') return ab; if (VIEWS[v.t]) return new VIEWS[v.t](ab); throw new Error('a file in it is of a kind this can\'t read.') }
    const s = '$o' in v ? v.$o : v, o = {}; for (const k of Object.keys(s)) { if (k === '__proto__') continue; o[k] = await dec(s[k], bin) } return o;
  }

  /* ---------- the stores ---------- */
  const rq = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) });
  function open(name) { return new Promise((res, rej) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => { for (const [s, o] of Object.entries(DBS[name])) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, o || undefined) }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('another tab is holding ' + name + '.')) }) }
  async function here(name) { if (indexedDB.databases) try { return (await indexedDB.databases()).some(d => d.name === name) } catch (e) { /* ask by opening it */ } return true }
  async function withDb(name, fn) { const d = await open(name); try { return await fn(d) } finally { d.close() } }
  const getRec = (db, st, key) => withDb(db, d => d.objectStoreNames.contains(st) ? rq(d.transaction(st).objectStore(st).get(key)) : undefined);
  const putRec = (db, st, key, val) => withDb(db, d => new Promise((res, rej) => { const t = d.transaction(st, 'readwrite'), s = t.objectStore(st); if (val === undefined) s.delete(key); else s.keyPath ? s.put(val) : s.put(val, key); t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error) }));

  /* ---------- what belongs together ---------- */
  const at = t => { const n = typeof t === 'number' ? t : Date.parse(t || ''); return Number.isFinite(n) ? n : null };
  const TOOL = { 'dc-stage': 'dep.', 'dep-draft-pad': 'draft.', 'draft-instrumental': 'draft.', 'draft-voice': 'draft.', 'dep-draft': 'the older draft. page', 'take-db': 'take.', 'dep-take': 'take.', 'dep-clips': 'ident.', 'sleeve': 'sleeve.', 'stitch-press': 'press.', 'stitch-spine': 'song packs' };
  /* a list of {db, store, key} for everything here, grouped so a song never goes anywhere without its audio */
  async function index() {
    const keys = {}, vals = {}; for (const db of Object.keys(DBS)) { if (!(await here(db))) continue; await withDb(db, async d => { for (const st of Object.keys(DBS[db])) { if (SKIP.has(db + '/' + st) || !d.objectStoreNames.contains(st)) continue; const s = d.transaction(st).objectStore(st), k = await rq(s.getAllKeys()); keys[db + '/' + st] = k; if (s.keyPath && db !== 'dep-take' && db !== 'draft-voice') vals[db + '/' + st] = await rq(d.transaction(st).objectStore(st).getAll()) } }) }
    const used = new Set(), units = [], has = (p, k) => (keys[p] || []).includes(k), rec = (p, k) => { used.add(p + '|' + k); const [db, store] = p.split('/'); return { db, store, key: k } };
    for (const sg of vals['dc-stage/songs'] || []) { const ks = [sg.id, ...(sg.layers || []).map(l => l.id), ...(sg.versions || []).map(v => v.id)], miss = ks.filter(k => !has('dc-stage/audio', k)).map(k => k === sg.id ? sg.name : ((sg.layers || []).concat(sg.versions || []).find(l => l.id === k) || {}).name + ' on ' + sg.name); units.push({ id: 'dc-stage/songs|' + sg.id, tool: 'dep.', kind: 'song', label: sg.name || 'untitled', stamp: at(sg.upd), missing: miss, recs: [rec('dc-stage/songs', sg.id), ...ks.filter(k => has('dc-stage/audio', k)).map(k => rec('dc-stage/audio', k)), ...(has('stitch-spine/base', 'dep:' + sg.id) ? [rec('stitch-spine/base', 'dep:' + sg.id)] : [])] }) }
    for (const s of vals['dc-stage/sets'] || []) units.push({ id: 'dc-stage/sets|' + s.id, tool: 'dep.', kind: 'set', label: s.name || 'untitled', stamp: at(s.upd), missing: [], recs: [rec('dc-stage/sets', s.id)] });
    for (const d of vals['dep-draft-pad/drafts'] || []) { const k = 'draft-' + d.id, x = d.extra || {}, own = has('draft-instrumental/blobs', k), song = x.song && has('dc-stage/audio', x.song); units.push({ id: 'dep-draft-pad/drafts|' + d.id, uid: d.uid || null, num: d.id, tool: 'draft.', kind: 'draft', label: d.title || 'untitled', stamp: at(d.updatedAt), missing: (d.trackName || x.trackName) && !own && !song ? [d.trackName || x.trackName] : [], recs: [rec('dep-draft-pad/drafts', d.id), ...['blobs', 'meta'].filter(s => has('draft-instrumental/' + s, k)).map(s => rec('draft-instrumental/' + s, k)), ...(d.voice ? [...(keys['draft-voice/takes'] || []).filter(v => String(v).startsWith(d.voice + ':')).map(v => rec('draft-voice/takes', v)), ...(has('draft-voice/comps', d.voice) ? [rec('draft-voice/comps', d.voice)] : [])] : []), ...(has('stitch-spine/base', 'draft:' + d.id) ? [rec('stitch-spine/base', 'draft:' + d.id)] : [])] }) }
    for (const s of vals['stitch-press/sheets'] || []) units.push({ id: 'stitch-press/sheets|' + s.id, uid: s.uid || null, num: s.id, tool: 'press.', kind: 'sheet', label: s.name || (s.data && s.data.artist) || 'untitled', stamp: Math.max(at(s.updatedAt) || 0, at(s.photoAt) || 0) || at(s.updatedAt), missing: [], recs: [rec('stitch-press/sheets', s.id), ...(has('stitch-spine/base', 'press:' + s.id) ? [rec('stitch-spine/base', 'press:' + s.id)] : [])] });
    /* draft. copied the older page's drafts across once and left the first ones where they were. a draft that's in both is one draft: the first copy goes in the file, and isn't counted */
    const carried = new Set((vals['dep-draft-pad/drafts'] || []).map(d => d.extra && d.extra.oldId).filter(Boolean));
    const mine = (vals['dc-stage/songs'] ? JSON.parse(root.localStorage.getItem('dc-stage') || '{}').mine || [] : []);
    for (const p of Object.keys(keys)) for (const k of keys[p]) { if (used.has(p + '|' + k)) continue; const db = p.split('/')[0]; let label = String(k), kind = 'other'; if (p === 'dc-stage/audio') { const m = mine.find(x => 'snd:' + x.id === k); kind = m ? 'sound' : 'loose audio'; label = m ? m.name : 'audio with no song' } else if (p === 'dep-draft/drafts') { kind = carried.has(k) ? 'old' : 'draft'; label = ((vals[p] || []).find(d => d.id === k) || {}).name || 'untitled' } else if (p === 'dep-draft/tracks') { kind = 'old'; label = 'an instrumental from the older draft. page' } else if (db === 'draft-instrumental') { kind = 'loose audio'; label = 'an instrumental with no saved draft' } else if (db === 'draft-voice') { kind = 'loose audio'; label = p.endsWith('takes') ? 'a voice take from a deleted draft' : 'which takes a deleted draft used' } else if (db === 'stitch-spine') { kind = 'pack'; label = 'the last pack for ' + String(k).split(':')[0] + '.' } units.push({ id: p + '|' + k, tool: TOOL[db], kind, label, stamp: null, missing: [], recs: [rec(p, k)] }) }
    for (let i = 0; i < root.localStorage.length; i++) { const k = root.localStorage.key(i), r = lsRule(k); if (r) units.push({ id: 'ls|' + k, tool: r[1], kind: r[3] ? 'setting' : 'other', label: r[2], stamp: null, missing: [], recs: [{ ls: 1, key: k }] }) }
    /* what a tool writes the first time it opens, with nothing of yours in it yet */
    const json = k => { try { return JSON.parse(root.localStorage.getItem(k)) || {} } catch (e) { return {} } }, bare = { 'next-thing-v1': v => Array.isArray(v.songs) && !v.songs.length, 'take-v1': v => 'title' in v && !v.title && !v.lyricsText, 'sleeve-design-v1': v => !!v.words && v.words.title && v.words.title.text === 'your song.' && v.words.artist && v.words.artist.text === 'your name.' };
    for (const u of units) { const r = u.recs[0]; if (r.ls ? bare[r.key] && bare[r.key](json(r.key)) : r.store === 'sets' && !((vals['dc-stage/sets'] || []).find(s => s.id === r.key) || { items: [1] }).items?.length) u.bare = true }
    /* the demo is never counted as yours: the song itself, a set with nothing else in it, or a tool with only the demo open */
    const DEMO = 'demo song (try me)', isDemo = new Set((vals['dc-stage/songs'] || []).filter(s => s.demo).map(s => s.id)), only = { 'next-thing-v1': v => Array.isArray(v.songs) && v.songs.length > 0 && v.songs.every(s => s.demo), 'take-v1': v => v.title === DEMO };
    for (const u of units) { const r = u.recs[0], its = r.store === 'sets' ? ((vals['dc-stage/sets'] || []).find(s => s.id === r.key) || {}).items || [] : null; if (r.ls ? only[r.key] && only[r.key](json(r.key)) : its ? its.length > 0 && its.every(i => isDemo.has(i.id)) : isDemo.has(r.key) || u.label === DEMO) u.demo = true }
    return units;
  }
  /* people's names and numbers stay out unless they are asked for */
  function strip(v) { if (Array.isArray(v)) return v.map(strip); if (!isObj(v) || isBlob(v) || v instanceof ArrayBuffer || ArrayBuffer.isView(v) || v instanceof Date) return v; const o = {}; for (const k of Object.keys(v)) { if (/^(promoter|phone|email|contact|contacts|pasted|source|raw)$/i.test(k)) continue; o[k] = strip(v[k]) } return o }
  const touchy = r => r.ls ? r.key === 'gig-bag:v1' : r.db === 'dc-stage' && r.store === 'sets' || r.db === 'stitch-spine';
  function clean(r, v, contacts) { if (contacts || !touchy(r)) return v; if (r.ls) { try { return JSON.stringify(strip(JSON.parse(v))) } catch (e) { return undefined } } if (r.db === 'stitch-spine') { if (!v || !v.song || !v.song.gig) return v; return Object.assign({}, v, { song: Object.assign({}, v.song, { gig: strip(v.song.gig) }) }) } return v.gig ? Object.assign({}, v, { gig: strip(v.gig) }) : v }
  const fresh = v => root.StitchSpine && root.StitchSpine.fresh ? root.StitchSpine.fresh(v) : v;
  const read = r => r.ls ? Promise.resolve(root.localStorage.getItem(r.key)).then(v => v == null ? undefined : v) : getRec(r.db, r.store, r.key).then(fresh);
  async function pack(u, bins, contacts) { const out = []; for (const r of u.recs) { const v = clean(r, await read(r), contacts); if (v !== undefined) out.push(Object.assign({}, r, { v: await enc(v, bins) })) } return Object.assign({}, u, { recs: out }) }

  /* ---------- out ---------- */
  async function save(o) {
    o = o || {}; const now = new Date(), units = [], bins = []; const all = await index(); let i = 0;
    for (const u of all) { if (o.onStep) o.onStep(++i, all.length, u.label); units.push(await pack(u, bins, o.contacts)) }
    const list = { app: 'stitch song.', format: 'stitch-library', version: VERSION, at: now.toISOString(), contacts: !!o.contacts, units, bins: bins.map(b => ({ n: b.n, crc: b.crc })) }, json = new TextEncoder().encode(JSON.stringify(list)), head = new Uint8Array(12); head.set(new TextEncoder().encode(MAGIC)); new DataView(head.buffer).setUint32(8, json.length, true);
    const p = n => String(n).padStart(2, '0'), name = 'stitch-library-' + now.getFullYear() + '-' + p(now.getMonth() + 1) + '-' + p(now.getDate()) + '-' + p(now.getHours()) + p(now.getMinutes()) + '.stitch';
    return { file: new File([head, json, ...bins.map(b => b.part)], name, { type: 'application/octet-stream' }), list, missing: units.flatMap(u => u.missing) };
  }

  /* ---------- in: read it, check every byte, say what is what. changes nothing ---------- */
  async function look(file) {
    const no = m => { throw Object.assign(new Error(m), { plain: true }) };
    if (!file || file.size < 12) no('that file is empty.'); const head = new Uint8Array(await file.slice(0, 12).arrayBuffer()); const magic = new TextDecoder().decode(head.subarray(0, 8));
    if (magic === 'DCSTAGE1') no('that is one dep. set, not a whole library. open it in dep., under set.'); if (magic !== MAGIC) no(/^\s*\{/.test(magic) ? 'that looks like a song pack. open it in the tool you want the song in.' : 'that isn\'t a stitch song. library file.');
    const n = new DataView(head.buffer).getUint32(8, true); if (12 + n > file.size) no('that file is cut short. try the copy you saved it from.');
    let list; try { list = JSON.parse(new TextDecoder().decode(await file.slice(12, 12 + n).arrayBuffer())) } catch (e) { no('that file is damaged: its list can\'t be read.') }
    if (!isObj(list) || list.format !== 'stitch-library' || !Array.isArray(list.units) || !Array.isArray(list.bins)) no('that file is damaged: its list doesn\'t make sense.');
    if (list.version !== VERSION) no(list.version > VERSION ? 'that file is from a newer stitch song. (version ' + String(list.version).slice(0, 8) + '). update this page first, then try again.' : 'that file is an older kind this can\'t open.');
    let o = 12 + n; const spot = list.bins.map(b => { const s = o; if (!isObj(b) || !Number.isInteger(b.n) || b.n < 0) no('that file is damaged: its list doesn\'t make sense.'); o += b.n; return s }); if (o !== file.size) no('that file is cut short: ' + (o > file.size ? 'some audio is missing from the end.' : 'its size is wrong.'));
    const bin = async i => { if (!list.bins[i]) no('that file is damaged: a file inside is missing.'); return file.slice(spot[i], spot[i] + list.bins[i].n).arrayBuffer() };
    for (let i = 0; i < list.bins.length; i++) if (crc(new Uint8Array(await bin(i))) !== list.bins[i].crc) no('that file is damaged: some audio in it doesn\'t match. nothing was changed. try another copy.');
    // only stores this page knows. a file can't write anywhere else
    let odd = 0; const units = list.units.filter(u => { const good = isObj(u) && Array.isArray(u.recs) && u.recs.length && u.recs.every(r => isObj(r) && (r.ls ? typeof r.key === 'string' && typeof r.v === 'string' && lsRule(r.key) : DBS[r.db] && r.store in DBS[r.db] && !SKIP.has(r.db + '/' + r.store) && (typeof r.key === 'string' || Number.isFinite(r.key)) && r.v !== undefined && (!DBS[r.db][r.store] || isObj(r.v) && r.v[DBS[r.db][r.store].keyPath] === r.key))); if (!good) odd++; return good });
    const twice = new Set(units.flatMap(u => u.recs.map(r => r.db === 'dep-draft-pad' && isObj(r.v) && isObj(r.v.extra) ? r.v.extra.oldId : null)).filter(Boolean)); for (const u of units) if (u.recs[0].db === 'dep-draft' && (u.recs[0].store === 'tracks' || twice.has(u.recs[0].key))) u.kind = 'old';
    const mine = await index(), rows = [];
    for (const u of units) { let m = mine.find(x => x.id === u.id), id = u.id;
      // numbers are handed out per device, so draft 3 there isn't draft 3 here unless it is the same draft
      if (u.num != null) { m = u.uid ? mine.find(x => x.uid === u.uid && x.kind === u.kind) : m; if (m && !u.uid && (m.uid || m.label !== u.label)) m = null; if (m) id = m.id }
      let state = 'new'; if (m) { const a = [], mp = await pack(m, a, list.contacts), sig = (x, b) => JSON.stringify(x.recs.map(r => [r.db || '', r.store || '', r.v]), (k, v) => isObj(v) && '$b' in v ? [v.t, b[v.$b] && b[v.$b].n, b[v.$b] && b[v.$b].crc] : v);
        const flat = x => u.num != null ? Object.assign({}, x, { recs: x.recs.map(r => isObj(r.v) && 'id' in r.v ? Object.assign({}, r, { v: Object.assign({}, r.v, { id: 0 }) }) : r) }) : x;
        state = sig(flat(mp), a) === sig(flat(u), list.bins) ? 'same' : u.stamp && m.stamp && u.stamp !== m.stamp ? u.stamp > m.stamp ? 'newer' : 'older' : 'differs' }
      rows.push({ unit: u, state, to: m || null, setting: u.kind === 'setting' }) }
    const got = new Set(rows.filter(r => r.to).map(r => r.to.id));
    return { list, rows, bin, odd, onlyHere: mine.filter(u => !got.has(u.id)), missing: units.flatMap(u => Array.isArray(u.missing) ? u.missing : []) };
  }

  /* ---------- the library as it was, kept before anything changes ---------- */
  const PREV = { name: 'stitch-library' };
  function prevDb() { return new Promise((res, rej) => { const r = indexedDB.open(PREV.name, 1); r.onupgradeneeded = () => r.result.createObjectStore('prev'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) }) }
  async function prevDo(mode, fn) { const d = await prevDb(); try { return await new Promise((res, rej) => { const t = d.transaction('prev', mode), r = fn(t.objectStore('prev')); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error) }) } finally { d.close() } }
  const previous = () => prevDo('readonly', s => s.get('now')).catch(() => null);
  async function keep(recs, why) { const tag = Date.now().toString(36) + Math.random().toString(36).slice(2, 5), list = []; try { for (let i = 0; i < recs.length; i++) { const r = recs[i], v = await read(r); list.push({ ls: r.ls, db: r.db, store: r.store, key: r.key, had: v !== undefined }); if (v !== undefined) await prevDo('readwrite', s => s.put(v, tag + ':' + i)) } } catch (e) { await drop(tag, recs.length); throw Object.assign(new Error('there isn\'t room on this device to keep your library as it is now, so nothing was changed. free some space and try again.'), { plain: true }) } return { tag, at: Date.now(), why, list } }
  const drop = (tag, n) => prevDo('readwrite', s => { for (let i = 0; i < n; i++) s.delete(tag + ':' + i) }).catch(() => {});
  const write = (r, v) => { if (r.ls) { v === undefined ? root.localStorage.removeItem(r.key) : root.localStorage.setItem(r.key, v); return Promise.resolve() } return putRec(r.db, r.store, r.key, v) };
  const undoFrom = async p => { for (let i = 0; i < p.list.length; i++) { const r = p.list[i]; await write(r, r.had ? await fresh(await prevDo('readonly', s => s.get(p.tag + ':' + i))) : undefined) } };
  /* todo: [{rec, value()}]. kept first, then written. if one write fails, everything written goes back */
  async function change(todo, why) {
    const old = await previous(), p = await keep(todo.map(t => t.rec), why); let k = 0;
    try { for (; k < todo.length; k++) await write(todo[k].rec, await todo[k].value()) }
    catch (e) { let back = true; try { await undoFrom(p) } catch (x) { back = false } if (back) await drop(p.tag, p.list.length); else await prevDo('readwrite', s => s.put(p, 'now')); throw Object.assign(new Error(back ? 'it didn\'t all fit on this device, so everything was put back as it was.' : 'it stopped part way. your library as it was is kept here: use put it back.'), { plain: true, cause: e }) }
    await prevDo('readwrite', s => s.put(p, 'now')); if (old) await drop(old.tag, old.list.length); tell(); return p;
  }
  const tell = () => { try { const b = new BroadcastChannel('stitch-library'); b.postMessage({ t: 'restored' }); b.close() } catch (e) { /* the tools read it when they next open */ } };
  /* o: {mode: 'merge'|'replace', differs, settings, older}. merge never touches a thing that is newer here */
  async function restore(l, o) {
    const todo = [], take = l.rows.filter(r => r.state !== 'same' && (o.mode === 'replace' || r.state === 'new' || (r.setting ? o.settings : r.state === 'newer' || r.state === 'differs' && o.differs))), seen = {};
    const next = async (db, st) => { const k = db + '/' + st; if (!(k in seen)) seen[k] = Math.max(0, ...(await here(db) ? await withDb(db, d => rq(d.transaction(st).objectStore(st).getAllKeys())) : []).filter(Number.isFinite), ...l.rows.filter(r => r.unit.num != null).map(r => r.unit.num)); return ++seen[k] };
    for (const r of take) { const u = r.unit; let map = x => x, num = null;
      if (u.num != null) { const [db, st] = u.id.split('|')[0].split('/'), clash = o.mode !== 'replace' && !r.to && l.onlyHere.some(x => x.id === u.id); num = r.to ? r.to.num : clash ? await next(db, st) : u.num; if (num !== u.num) map = k => k === u.num ? num : typeof k === 'string' ? k.replace(new RegExp('([-:])' + u.num + '$'), '$1' + num) : k }
      if (r.to) for (const m of r.to.recs) if (!u.recs.some(x => (x.ls ? 'ls' : x.db + '/' + x.store) === (m.ls ? 'ls' : m.db + '/' + m.store) && map(x.key) === m.key)) todo.push({ rec: m, value: async () => undefined });
      for (const x of u.recs) { const rec = x.ls ? { ls: 1, key: x.key } : { db: x.db, store: x.store, key: map(x.key) }; todo.push({ rec, value: async () => { const v = await dec(x.v, l.bin); if (num != null && isObj(v) && v.id === u.num) v.id = num; return v } }) } }
    if (o.mode === 'replace') for (const u of l.onlyHere) for (const m of u.recs) if (!todo.some(t => t.rec.key === m.key && t.rec.db === m.db && t.rec.store === m.store && !t.rec.ls === !m.ls)) todo.push({ rec: m, value: async () => undefined });
    if (!todo.length) return { changed: 0 }; await change(todo, o.mode === 'replace' ? 'before a file replaced it' : 'before a file was added to it'); return { changed: take.length };
  }
  /* put it back, and keep what it replaces, so that can be put back too */
  async function putBack() { const p = await previous(); if (!p) return false; const vals = []; const now = await keep(p.list, 'before the older one was put back'); for (let i = 0; i < p.list.length; i++) vals.push(i);
    try { await undoFrom(p) } catch (e) { await undoFrom(now).catch(() => {}); await drop(now.tag, now.list.length); throw Object.assign(new Error('it couldn\'t be put back. your library is as it was a moment ago.'), { plain: true, cause: e }) } await prevDo('readwrite', s => s.put(now, 'now')); await drop(p.tag, p.list.length); tell(); return true }

  return { MAGIC, VERSION, DBS, LS, index, save, look, restore, previous, putBack, crc, enc, dec, lsRule, strip };
});
