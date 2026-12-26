/* stitch song pack contract v1. Dependency-free. Browser + Node.
 *
 * Spine rules (BUG-01/02/03 fixes, 2026-12-24):
 * - diff() deep-compares every field, including credits/release/assets
 *   content/status/extensions and unknown fields. Nothing changes silently.
 * - normalise() preserves unknown fields at every level (additive
 *   versioning) and carries song.sections, song.versions (dep. aligned
 *   versions) and song.gig (gig bag. fields) as first-class fields.
 * - validate() is strict: types, ranges, duplicate ids, line/section
 *   order, ISO dates, ISRC/UPC/link formats, dataUrl mime allowlist,
 *   embedded size caps, bytes/sha256 agreement with the actual embedded
 *   bytes, and prototype-pollution-safe handling of hostile keys.
 * Import flow stays: parse -> diff preview -> confirm -> replace,
 * previous pack restorable. This module never merges on its own.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.StitchSongPack = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FORMAT = 'stitch-song-pack';
  const VERSION = 1;
  const TOOLS = ['next-thing', 'draft', 'dep', 'take', 'sleeve', 'ident', 'press'];
  const VERSION_ROLES = ['full-instrumental', 'instrumental', 'backing', 'guest-verse', 'full-vocal', 'full', 'vocal', 'custom', 'other'];
  const ASSET_KINDS = ['instrumental', 'backing', 'vocal', 'voice-take', 'audio', 'take-video', 'video', 'cover', 'image', 'document', 'other'];
  /* Embedded dataUrls may only carry media. No text/html, no svg (script),
     no javascript: or any other scheme. */
  const EMBEDDED_MIMES = [
    'audio/wav', 'audio/x-wav', 'audio/vnd.wave', 'audio/mpeg', 'audio/mp4',
    'audio/x-m4a', 'audio/m4a', 'audio/aac', 'audio/ogg', 'audio/webm',
    'audio/flac', 'audio/aiff', 'audio/x-aiff',
    'image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif',
    'image/avif', 'image/heic', 'image/heif',
    'video/mp4', 'video/x-m4v', 'video/webm', 'video/quicktime'
  ];
  /* Non-embedded asset references may also point at documents. */
  const REFERENCE_MIMES = EMBEDDED_MIMES.concat(['text/plain', 'application/pdf']);
  const MIME_GROUPS = [
    ['audio/wav', 'audio/x-wav', 'audio/vnd.wave'],
    ['audio/mp4', 'audio/x-m4a', 'audio/m4a'],
    ['audio/aiff', 'audio/x-aiff'],
    ['image/jpeg', 'image/jpg'],
    ['video/mp4', 'video/x-m4v']
  ];
  const LIMITS = {
    maxEmbeddedBytesPerAsset: 20 * 1024 * 1024, /* draft instrumental cap */
    maxEmbeddedBytesTotal: 20 * 1024 * 1024,
    maxPackChars: 32 * 1024 * 1024,
    maxDataUrlChars: Math.ceil((20 * 1024 * 1024) / 3) * 4 + 128,
    maxWordsChars: 200000,
    maxStringChars: 200000,
    maxLines: 10000,
    maxSections: 500,
    maxVersions: 50,
    maxAssets: 200,
    maxDeadlines: 500,
    maxDepth: 32,
    tempoMin: 20,
    tempoMax: 300,
    maxTimeSec: 86400
  };
  const DANGEROUS_KEYS = { '__proto__': true, 'constructor': true, 'prototype': true };
  const VOLATILE_PATHS = { packId: true, createdAt: true, updatedAt: true, exportedBy: true };
  const SLUG = /^[a-z0-9][a-z0-9._-]*$/i;

  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const str = v => (typeof v === 'string' ? v : '');
  const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const numOr = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

  /* Deep clone that can never pollute prototypes: dangerous keys are
     dropped, non-JSON values (functions, undefined, circular refs) are
     dropped. validate() reports them as errors before this is trusted. */
  function cloneSafe(value, seen) {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (typeof value !== 'object') return undefined;
    seen = seen || new Set();
    if (seen.has(value)) return undefined;
    seen.add(value);
    let out;
    if (Array.isArray(value)) {
      out = value.map(v => {
        const c = cloneSafe(v, seen);
        return c === undefined ? null : c;
      });
    } else {
      out = {};
      for (const k of Object.keys(value)) {
        if (DANGEROUS_KEYS[k]) continue;
        const c = cloneSafe(value[k], seen);
        if (c !== undefined) out[k] = c;
      }
    }
    seen.delete(value);
    return out;
  }

  /* Start from a safe clone of the source (unknown fields preserved),
     then overlay canonical fields so defaults/types are guaranteed. */
  function overlay(source, canonical) {
    const out = isObj(source) ? cloneSafe(source) : {};
    for (const k of Object.keys(canonical)) out[k] = canonical[k];
    return out;
  }

  /* Auto ids never collide with explicit ones, so a legacy pack with
     missing ids normalises into a pack that still validates. */
  function assignIds(items, prefix) {
    const used = new Set(items.map(x => str(x.id)).filter(Boolean));
    return items.map((item, i) => {
      if (str(item.id)) return item;
      let n = i + 1;
      while (used.has(prefix + '-' + n)) n++;
      used.add(prefix + '-' + n);
      return Object.assign({}, item, { id: prefix + '-' + n });
    });
  }
  function normaliseLine(l, i) {
    return overlay(l, {
      id: str(l.id) || 'line-' + (i + 1),
      text: str(l.text),
      section: str(l.section),
      start: num(l.start),
      end: num(l.end),
      voice: str(l.voice)
    });
  }
  function normaliseSection(s, i) {
    return overlay(s, {
      id: str(s.id) || 'section-' + (i + 1),
      name: str(s.name) || str(s.label),
      start: num(s.start),
      end: num(s.end)
    });
  }
  function normaliseVersion(v, i) {
    return overlay(v, {
      id: str(v.id) || 'version-' + (i + 1),
      label: str(v.label),
      role: str(v.role),
      assetId: str(v.assetId),
      offsetSec: numOr(v.offsetSec, 0),
      trimDb: numOr(v.trimDb, 0),
      muted: !!v.muted,
      durationSec: num(v.durationSec),
      tempoBpm: num(v.tempoBpm),
      firstBeatSec: num(v.firstBeatSec)
    });
  }
  function normaliseAsset(a) {
    const embedded = !!a.embedded;
    const dataUrl = str(a.dataUrl);
    return overlay(a, {
      id: str(a.id),
      kind: str(a.kind),
      name: str(a.name),
      mime: str(a.mime),
      bytes: num(a.bytes),
      sha256: str(a.sha256).toLowerCase(),
      embedded,
      dataUrl,
      durationSec: num(a.durationSec),
      missing: !!a.missing || (!embedded && !dataUrl)
    });
  }
  function normaliseDeadline(d) {
    if (typeof d === 'string') return d;
    if (!isObj(d)) return d;
    return overlay(d, {
      id: str(d.id),
      label: str(d.label),
      dueAt: str(d.dueAt),
      tool: str(d.tool)
    });
  }
  function normaliseGig(g) {
    const src = isObj(g) ? g : {};
    const promoter = isObj(src.promoter)
      ? overlay(src.promoter, {
          name: str(src.promoter.name),
          phone: str(src.promoter.phone),
          email: str(src.promoter.email)
        })
      : {};
    return overlay(src, {
      venue: str(src.venue),
      address: str(src.address),
      date: str(src.date),
      loadInAt: str(src.loadInAt),
      stageAt: str(src.stageAt),
      leaveHomeAt: str(src.leaveHomeAt),
      parking: str(src.parking),
      fee: typeof src.fee === 'number' || typeof src.fee === 'string' ? src.fee : '',
      promoter,
      notes: str(src.notes)
    });
  }
  function normaliseSong(s) {
    const src = isObj(s) ? s : {};
    const objField = k => (isObj(src[k]) ? cloneSafe(src[k]) : {});
    return overlay(src, {
      id: str(src.id),
      title: str(src.title),
      artist: str(src.artist),
      tempoBpm: num(src.tempoBpm),
      key: str(src.key),
      words: str(src.words),
      lines: Array.isArray(src.lines) ? assignIds(src.lines.filter(isObj), 'line').map(normaliseLine) : [],
      sections: Array.isArray(src.sections) ? assignIds(src.sections.filter(isObj), 'section').map(normaliseSection) : [],
      versions: Array.isArray(src.versions) ? assignIds(src.versions.filter(isObj), 'version').map(normaliseVersion) : [],
      credits: objField('credits'),
      release: objField('release'),
      cover: objField('cover'),
      look: objField('look'),
      caption: str(src.caption),
      altText: str(src.altText),
      workedHook: str(src.workedHook),
      deadlines: Array.isArray(src.deadlines) ? src.deadlines.map(normaliseDeadline) : [],
      gig: normaliseGig(src.gig)
    });
  }
  function normaliseStatus(status) {
    const out = {};
    if (!isObj(status)) return out;
    for (const k of Object.keys(status)) {
      if (DANGEROUS_KEYS[k]) continue;
      if (typeof status[k] === 'string') out[k] = status[k];
    }
    return out;
  }
  function normalise(input) {
    const p = isObj(input) ? input : {};
    return overlay(p, {
      format: FORMAT,
      version: VERSION,
      packId: str(p.packId),
      createdAt: str(p.createdAt),
      updatedAt: str(p.updatedAt),
      exportedBy: str(p.exportedBy),
      song: normaliseSong(p.song),
      assets: Array.isArray(p.assets) ? p.assets.filter(isObj).map(normaliseAsset) : [],
      status: normaliseStatus(p.status),
      extensions: isObj(p.extensions) ? cloneSafe(p.extensions) : {}
    });
  }

  /* ---------- dates ---------- */
  function validDateParts(y, m, d) {
    if (m < 1 || m > 12 || d < 1) return false;
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    return d <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  }
  /* ISO date (2026-12-24) or date-time with optional offset. Rejects
     rollover dates like 2026-02-30 that Date.parse silently moves. */
  function isIsoDate(value, requireTime) {
    if (typeof value !== 'string') return false;
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[Tt ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(?:[Zz]|[+-]\d{2}:?\d{2})?)?$/.exec(value);
    if (!m) return false;
    if (!validDateParts(+m[1], +m[2], +m[3])) return false;
    if (m[4] === undefined) return !requireTime;
    if (+m[4] > 23 || +m[5] > 59 || (m[6] !== undefined && +m[6] > 60)) return false;
    return Number.isFinite(Date.parse(value));
  }

  /* ---------- base64 + sha256 (dependency-free, sync) ---------- */
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const B64_LOOKUP = (() => {
    const t = new Int16Array(128).fill(-1);
    for (let i = 0; i < B64.length; i++) t[B64.charCodeAt(i)] = i;
    return t;
  })();
  function decodeBase64(payload) {
    const clean = payload.replace(/=+$/, '');
    const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
    let acc = 0, bits = 0, pos = 0;
    for (let i = 0; i < clean.length; i++) {
      const v = B64_LOOKUP[clean.charCodeAt(i) & 127];
      acc = (acc << 6) | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out[pos++] = (acc >> bits) & 0xff;
      }
    }
    return out.subarray(0, pos);
  }
  const SHA_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  function sha256Hex(bytes) {
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const len = bytes.length;
    const padded = new Uint8Array((((len + 9 + 63) >> 6) << 6));
    padded.set(bytes);
    padded[len] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(padded.length - 4, (len << 3) >>> 0);
    view.setUint32(padded.length - 8, Math.floor(len / 0x20000000));
    const w = new Uint32Array(64);
    for (let block = 0; block < padded.length; block += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(block + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + s1 + ch + SHA_K[i] + w[i]) | 0;
        const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (s0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7]
      .map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }

  function mimeEquivalent(a, b) {
    if (a === b) return true;
    return MIME_GROUPS.some(g => g.indexOf(a) !== -1 && g.indexOf(b) !== -1);
  }

  /* ---------- validation ---------- */
  function validate(input) {
    const errors = [];
    const warnings = [];
    const err = m => { if (errors.length < 100) errors.push(m); };
    const warn = m => { if (warnings.length < 100) warnings.push(m); };
    if (!isObj(input)) return { ok: false, errors: ['pack is not an object'], warnings, pack: null };

    /* Whole-tree safety walk: hostile keys, circular refs, non-JSON
       values, runaway depth/strings, scriptable URLs in link fields. */
    const seen = new Set();
    (function walk(value, path, depth) {
      if (depth > LIMITS.maxDepth) { err(path + ' is nested too deeply'); return; }
      if (typeof value === 'string') {
        const cap = /\.dataUrl$/.test(path) ? LIMITS.maxDataUrlChars : LIMITS.maxStringChars;
        if (value.length > cap) err(path + ' is too long (' + value.length + ' chars)');
        if (value.indexOf('\0') !== -1) err(path + ' contains a NUL character');
        return;
      }
      if (value === null || typeof value === 'boolean') return;
      if (typeof value === 'number') {
        if (!Number.isFinite(value)) err(path + ' is not a finite number');
        return;
      }
      if (typeof value !== 'object') { err(path + ' is not a JSON value'); return; }
      if (seen.has(value)) { err(path + ' is circular'); return; }
      seen.add(value);
      if (Array.isArray(value)) {
        value.forEach((v, i) => walk(v, path + '[' + i + ']', depth + 1));
      } else {
        for (const k of Object.keys(value)) {
          if (DANGEROUS_KEYS[k]) { err(path + '.' + k + ' is a forbidden key'); continue; }
          const v = value[k];
          if (/^(url|link|href)$/i.test(k) && typeof v === 'string' && v &&
              !/^https:\/\//i.test(v)) {
            err(path + '.' + k + ' must be an https link');
          }
          walk(v, path + '.' + k, depth + 1);
        }
      }
      seen.delete(value);
    })(input, 'pack', 0);

    if (input.format !== FORMAT) err('format must be stitch-song-pack');
    if (input.version !== VERSION) err('unsupported pack version: ' + String(input.version));

    const checkStr = (obj, key, path, opts) => {
      opts = opts || {};
      if (!has(obj, key) || obj[key] === undefined) {
        if (opts.required) err(path + ' is required');
        return '';
      }
      const v = obj[key];
      if (typeof v !== 'string') { err(path + ' must be a string'); return ''; }
      if (opts.required && !v.trim()) err(path + ' is required');
      if (v.length > (opts.max || 10000)) err(path + ' is too long');
      if (opts.pattern && v && !opts.pattern.test(v)) err(path + ' has an invalid format');
      return v;
    };
    const checkNum = (obj, key, path, opts) => {
      opts = opts || {};
      if (!has(obj, key) || obj[key] === undefined || obj[key] === null) {
        if (opts.required) err(path + ' is required');
        return null;
      }
      const v = obj[key];
      if (typeof v !== 'number' || !Number.isFinite(v)) { err(path + ' must be a number'); return null; }
      if (opts.integer && !Number.isInteger(v)) err(path + ' must be a whole number');
      if (opts.min !== undefined && v < opts.min) err(path + ' must be at least ' + opts.min);
      if (opts.max !== undefined && v > opts.max) err(path + ' must be at most ' + opts.max);
      return v;
    };
    const checkBool = (obj, key, path) => {
      if (has(obj, key) && obj[key] !== undefined && typeof obj[key] !== 'boolean') {
        err(path + ' must be true or false');
      }
    };
    const checkObj = (obj, key, path) => {
      if (!has(obj, key) || obj[key] === undefined) return {};
      if (!isObj(obj[key])) { err(path + ' must be an object'); return {}; }
      return obj[key];
    };
    const checkArr = (obj, key, path, max) => {
      if (!has(obj, key) || obj[key] === undefined) return [];
      if (!Array.isArray(obj[key])) { err(path + ' must be an array'); return []; }
      if (obj[key].length > max) err(path + ' has too many entries (max ' + max + ')');
      return obj[key];
    };
    const checkTempo = (obj, key, path) =>
      checkNum(obj, key, path, { min: LIMITS.tempoMin, max: LIMITS.tempoMax });
    const checkTimes = (item, path) => {
      const start = checkNum(item, 'start', path + '.start', { min: 0, max: LIMITS.maxTimeSec });
      const end = checkNum(item, 'end', path + '.end', { min: 0, max: LIMITS.maxTimeSec });
      if (start !== null && end !== null && end < start) err(path + ' ends before it starts');
      return start;
    };
    const checkOrder = (starts, path) => {
      let prev = null;
      starts.forEach((s, i) => {
        if (s === null) return;
        if (prev !== null && s < prev) err(path + '[' + i + '] is out of time order');
        prev = s;
      });
    };
    const checkUniqueIds = (items, path, idRequired) => {
      const ids = new Set();
      items.forEach((item, i) => {
        if (!isObj(item)) { err(path + '[' + i + '] must be an object'); return; }
        const id = checkStr(item, 'id', path + '[' + i + '].id',
          { required: !!idRequired, max: 128 });
        if (id && ids.has(id)) err(path + ' has duplicate id: ' + id);
        if (id) ids.add(id);
      });
      return ids;
    };

    /* Canonical packs always carry packId/dates (makePack sets them);
       older packs missing them import with a warning, not a refusal. */
    if (!checkStr(input, 'packId', 'packId', { max: 128 })) warn('packId is missing');
    const createdAt = checkStr(input, 'createdAt', 'createdAt', { max: 64 });
    const updatedAt = checkStr(input, 'updatedAt', 'updatedAt', { max: 64 });
    if (!createdAt) warn('createdAt is missing');
    if (!updatedAt) warn('updatedAt is missing');
    if (createdAt && !isIsoDate(createdAt, true)) err('createdAt is not a valid ISO date-time');
    if (updatedAt && !isIsoDate(updatedAt, true)) err('updatedAt is not a valid ISO date-time');
    if (isIsoDate(createdAt, true) && isIsoDate(updatedAt, true) &&
        Date.parse(updatedAt) < Date.parse(createdAt)) {
      err('updatedAt is before createdAt');
    }
    const exportedBy = checkStr(input, 'exportedBy', 'exportedBy', { max: 64 });
    if (exportedBy && !SLUG.test(exportedBy)) err('exportedBy has an invalid format');
    if (exportedBy && TOOLS.indexOf(exportedBy) === -1) warn('unknown exportedBy tool: ' + exportedBy);
    checkObj(input, 'extensions', 'extensions');

    const status = checkObj(input, 'status', 'status');
    for (const k of Object.keys(status)) {
      if (!SLUG.test(k)) err('status key has an invalid format: ' + k);
      if (typeof status[k] !== 'string') err('status.' + k + ' must be a string');
      else if (status[k].length > 200) err('status.' + k + ' is too long');
    }

    const song = checkObj(input, 'song', 'song');
    if (!has(input, 'song')) err('song is required');
    checkStr(song, 'id', 'song.id', { required: true, max: 128 });
    const title = checkStr(song, 'title', 'song.title', { max: 500 });
    if (!title) warn('song.title is empty');
    checkStr(song, 'artist', 'song.artist', { max: 500 });
    checkTempo(song, 'tempoBpm', 'song.tempoBpm');
    checkStr(song, 'key', 'song.key', { max: 32 });
    checkStr(song, 'words', 'song.words', { max: LIMITS.maxWordsChars });
    checkStr(song, 'caption', 'song.caption', { max: 10000 });
    checkStr(song, 'altText', 'song.altText', { max: 10000 });
    checkStr(song, 'workedHook', 'song.workedHook', { max: 10000 });
    checkObj(song, 'credits', 'song.credits');
    checkObj(song, 'cover', 'song.cover');
    checkObj(song, 'look', 'song.look');

    const release = checkObj(song, 'release', 'song.release');
    for (const k of ['isrc', 'upc', 'date', 'link', 'url', 'label', 'distributor']) {
      if (has(release, k) && release[k] !== undefined && typeof release[k] !== 'string') {
        err('song.release.' + k + ' must be a string');
      }
    }
    if (typeof release.isrc === 'string' && release.isrc) {
      if (!/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(release.isrc.replace(/[-\s]/g, '').toUpperCase())) {
        err('song.release.isrc is not a valid ISRC');
      }
    }
    if (typeof release.upc === 'string' && release.upc) {
      if (!/^\d{12,14}$/.test(release.upc.replace(/[-\s]/g, ''))) {
        err('song.release.upc is not a valid UPC/EAN');
      }
    }
    if (typeof release.date === 'string' && release.date && !isIsoDate(release.date, false)) {
      err('song.release.date is not a valid ISO date');
    }

    const lines = checkArr(song, 'lines', 'song.lines', LIMITS.maxLines);
    checkUniqueIds(lines, 'song.lines');
    checkOrder(lines.map((l, i) => {
      if (!isObj(l)) return null;
      checkStr(l, 'text', 'song.lines[' + i + '].text', { max: 10000 });
      checkStr(l, 'section', 'song.lines[' + i + '].section', { max: 200 });
      checkStr(l, 'voice', 'song.lines[' + i + '].voice', { max: 200 });
      return checkTimes(l, 'song.lines[' + i + ']');
    }), 'song.lines');

    const sections = checkArr(song, 'sections', 'song.sections', LIMITS.maxSections);
    checkUniqueIds(sections, 'song.sections');
    checkOrder(sections.map((s, i) => {
      if (!isObj(s)) return null;
      checkStr(s, 'name', 'song.sections[' + i + '].name', { max: 200 });
      checkStr(s, 'label', 'song.sections[' + i + '].label', { max: 200 });
      return checkTimes(s, 'song.sections[' + i + ']');
    }), 'song.sections');

    const assets = checkArr(input, 'assets', 'assets', LIMITS.maxAssets);
    const assetIds = checkUniqueIds(assets, 'assets', true);
    let embeddedTotal = 0;
    assets.forEach((a, i) => {
      const path = 'assets[' + i + ']';
      if (!isObj(a)) return;
      const kind = checkStr(a, 'kind', path + '.kind', { max: 64 });
      if (kind && ASSET_KINDS.indexOf(kind) === -1) warn('unknown asset kind: ' + kind);
      checkStr(a, 'name', path + '.name', { max: 500 });
      const mime = checkStr(a, 'mime', path + '.mime', { max: 128 }).toLowerCase();
      if (mime && REFERENCE_MIMES.indexOf(mime) === -1) {
        err(path + '.mime is not an allowed media type: ' + mime);
      }
      const bytes = checkNum(a, 'bytes', path + '.bytes', { integer: true, min: 0, max: 2147483647 });
      checkNum(a, 'durationSec', path + '.durationSec', { min: 0, max: LIMITS.maxTimeSec });
      checkBool(a, 'embedded', path + '.embedded');
      checkBool(a, 'missing', path + '.missing');
      const sha = checkStr(a, 'sha256', path + '.sha256', { max: 64 });
      if (sha && !/^[a-fA-F0-9]{64}$/.test(sha)) err(path + '.sha256 is not a SHA-256 hash');
      const dataUrl = checkStr(a, 'dataUrl', path + '.dataUrl', { max: LIMITS.maxDataUrlChars });

      if (a.embedded && !dataUrl) err('embedded asset has no dataUrl: ' + (a.id || path));
      if (dataUrl && !a.embedded) err(path + ' has a dataUrl but embedded is not true');
      if (a.embedded && a.missing) err(path + ' is both embedded and missing');
      if (!a.embedded && !dataUrl) warn('asset missing: ' + (a.name || a.id || path));

      if (dataUrl && dataUrl.length > LIMITS.maxDataUrlChars) {
        /* Refuse by length first: never decode an oversized payload. */
        err(path + ' embedded data is over the ' +
            Math.round(LIMITS.maxEmbeddedBytesPerAsset / 1048576) + 'MB limit');
      } else if (dataUrl) {
        const m = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
        if (!m) {
          err(path + '.dataUrl is not an allowed base64 media data URL');
        } else {
          const dataMime = m[1].toLowerCase();
          if (EMBEDDED_MIMES.indexOf(dataMime) === -1) {
            err(path + '.dataUrl media type is not allowed: ' + dataMime);
          }
          if (mime && !mimeEquivalent(mime, dataMime)) {
            err(path + '.mime does not match its dataUrl media type');
          }
          if (m[2].length % 4 !== 0) {
            err(path + '.dataUrl base64 payload is malformed');
          } else {
            const decoded = decodeBase64(m[2]);
            if (decoded.length === 0) err(path + '.dataUrl is empty');
            if (decoded.length > LIMITS.maxEmbeddedBytesPerAsset) {
              err(path + ' embedded data is over the ' +
                  Math.round(LIMITS.maxEmbeddedBytesPerAsset / 1048576) + 'MB limit');
            }
            embeddedTotal += decoded.length;
            if (bytes !== null && bytes !== decoded.length) {
              err(path + '.bytes does not match its embedded data size');
            }
            if (sha && /^[a-fA-F0-9]{64}$/.test(sha) &&
                sha256Hex(decoded) !== sha.toLowerCase()) {
              err(path + '.sha256 does not match its embedded data');
            }
            if (!sha) warn(path + ' embedded asset has no sha256');
          }
        }
      }
    });
    if (embeddedTotal > LIMITS.maxEmbeddedBytesTotal) {
      err('embedded assets total over the ' +
          Math.round(LIMITS.maxEmbeddedBytesTotal / 1048576) + 'MB limit');
    }

    const versions = checkArr(song, 'versions', 'song.versions', LIMITS.maxVersions);
    checkUniqueIds(versions, 'song.versions');
    versions.forEach((v, i) => {
      const path = 'song.versions[' + i + ']';
      if (!isObj(v)) return;
      checkStr(v, 'label', path + '.label', { max: 200 });
      const role = checkStr(v, 'role', path + '.role', { max: 64 });
      if (role && VERSION_ROLES.indexOf(role) === -1) warn('unknown version role: ' + role);
      const assetId = checkStr(v, 'assetId', path + '.assetId', { max: 128 });
      if (assetId && !assetIds.has(assetId)) {
        err(path + '.assetId does not match any asset in the pack: ' + assetId);
      }
      if (!assetId) warn(path + ' has no assetId');
      checkNum(v, 'offsetSec', path + '.offsetSec', { min: -120, max: 120 });
      checkNum(v, 'trimDb', path + '.trimDb', { min: -60, max: 24 });
      checkNum(v, 'durationSec', path + '.durationSec', { min: 0, max: LIMITS.maxTimeSec });
      checkNum(v, 'firstBeatSec', path + '.firstBeatSec', { min: 0, max: 3600 });
      checkTempo(v, 'tempoBpm', path + '.tempoBpm');
      checkBool(v, 'muted', path + '.muted');
    });

    const gig = checkObj(song, 'gig', 'song.gig');
    for (const k of ['venue', 'address', 'parking', 'notes']) {
      checkStr(gig, k, 'song.gig.' + k, { max: 2000 });
    }
    for (const k of ['date', 'loadInAt', 'stageAt', 'leaveHomeAt']) {
      const v = checkStr(gig, k, 'song.gig.' + k, { max: 64 });
      if (v && !isIsoDate(v, false)) err('song.gig.' + k + ' is not a valid ISO date/time');
    }
    if (has(gig, 'fee') && gig.fee !== undefined && gig.fee !== '') {
      if (typeof gig.fee === 'number') {
        if (!Number.isFinite(gig.fee) || gig.fee < 0) err('song.gig.fee must not be negative');
      } else if (typeof gig.fee !== 'string' || gig.fee.length > 200) {
        err('song.gig.fee must be a number or short string');
      }
    }
    const promoter = checkObj(gig, 'promoter', 'song.gig.promoter');
    checkStr(promoter, 'name', 'song.gig.promoter.name', { max: 500 });
    checkStr(promoter, 'phone', 'song.gig.promoter.phone', { max: 64 });
    const email = checkStr(promoter, 'email', 'song.gig.promoter.email', { max: 320 });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      err('song.gig.promoter.email is not a valid email address');
    }

    const deadlines = checkArr(song, 'deadlines', 'song.deadlines', LIMITS.maxDeadlines);
    const deadlineIds = new Set();
    deadlines.forEach((d, i) => {
      const path = 'song.deadlines[' + i + ']';
      if (typeof d === 'string') {
        if (!isIsoDate(d, false)) err(path + ' is not a valid ISO date/time');
        return;
      }
      if (!isObj(d)) { err(path + ' must be an object or ISO date string'); return; }
      const id = checkStr(d, 'id', path + '.id', { max: 128 });
      if (id && deadlineIds.has(id)) err('song.deadlines has duplicate id: ' + id);
      if (id) deadlineIds.add(id);
      checkStr(d, 'label', path + '.label', { max: 500 });
      checkStr(d, 'tool', path + '.tool', { max: 64 });
      const dueAt = checkStr(d, 'dueAt', path + '.dueAt', { max: 64 });
      if (dueAt && !isIsoDate(dueAt, false)) err(path + '.dueAt is not a valid ISO date/time');
    });

    return { ok: errors.length === 0, errors, warnings, pack: normalise(input) };
  }

  /* ---------- deep diff (BUG-01) ---------- */
  function deepEqual(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    return ka.every(k => has(b, k) && deepEqual(a[k], b[k]));
  }
  /* Long strings (above all embedded dataUrls) are summarised so a diff
     preview never dumps megabytes of base64 into the UI or a log. */
  function summarise(value, path) {
    if (typeof value === 'string') {
      if (/\.dataUrl$/.test(path) || value.length > 1000) {
        const comma = value.indexOf(',');
        return {
          summarised: true,
          length: value.length,
          prefix: comma !== -1 && comma < 80 ? value.slice(0, comma + 1) : value.slice(0, 80)
        };
      }
      return value;
    }
    if (Array.isArray(value)) return value.map((v, i) => summarise(v, path + '[' + i + ']'));
    if (isObj(value)) {
      const out = {};
      for (const k of Object.keys(value)) out[k] = summarise(value[k], path + '.' + k);
      return out;
    }
    return value === undefined ? null : value;
  }
  function isIdArray(arr) {
    if (!arr.length) return false;
    const ids = new Set();
    return arr.every(item => {
      if (!isObj(item) || typeof item.id !== 'string' || !item.id || ids.has(item.id)) return false;
      ids.add(item.id);
      return true;
    });
  }
  function deepDiff(path, a, b, changes) {
    if (deepEqual(a, b)) return;
    const push = (field, from, to, kind) => {
      const change = { field, kind, from: summarise(from, field), to: summarise(to, field) };
      if (VOLATILE_PATHS[field]) change.volatile = true;
      changes.push(change);
    };
    if (isObj(a) && isObj(b)) {
      const keys = Object.keys(a).concat(Object.keys(b).filter(k => !has(a, k)));
      for (const k of keys) {
        const child = path ? path + '.' + k : k;
        if (!has(a, k)) push(child, null, b[k], 'added');
        else if (!has(b, k)) push(child, a[k], null, 'removed');
        else deepDiff(child, a[k], b[k], changes);
      }
      return;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      if (isIdArray(a) && isIdArray(b)) {
        const byIdA = new Map(a.map(x => [x.id, x]));
        const byIdB = new Map(b.map(x => [x.id, x]));
        for (const item of a) {
          const child = path + '[' + item.id + ']';
          if (!byIdB.has(item.id)) push(child, item, null, 'removed');
          else deepDiff(child, item, byIdB.get(item.id), changes);
        }
        for (const item of b) {
          if (!byIdA.has(item.id)) push(path + '[' + item.id + ']', null, item, 'added');
        }
        const commonA = a.map(x => x.id).filter(id => byIdB.has(id));
        const commonB = b.map(x => x.id).filter(id => byIdA.has(id));
        if (commonA.join('\n') !== commonB.join('\n')) {
          push(path + '.order', commonA, commonB, 'order');
        }
        return;
      }
      const n = Math.max(a.length, b.length);
      for (let i = 0; i < n; i++) {
        const child = path + '[' + i + ']';
        if (i >= a.length) push(child, null, b[i], 'added');
        else if (i >= b.length) push(child, a[i], null, 'removed');
        else deepDiff(child, a[i], b[i], changes);
      }
      return;
    }
    push(path, a === undefined ? null : a, b === undefined ? null : b, 'changed');
  }
  function diff(current, incoming) {
    const b = validate(incoming);
    if (!b.ok) {
      return { ok: false, errors: b.errors, warnings: b.warnings, changes: [], requiresConfirm: false, missingAssets: [] };
    }
    const warnings = b.warnings.slice();
    let baseline;
    if (current === null || current === undefined) {
      baseline = normalise({});
    } else {
      const a = validate(current);
      if (!a.ok) warnings.push('current pack is invalid: ' + a.errors.join('; '));
      baseline = a.pack || normalise({});
    }
    const changes = [];
    deepDiff('', baseline, b.pack, changes);
    return {
      ok: true,
      errors: [],
      warnings,
      changes,
      /* packId/timestamps/exporter alone never force a confirm, but they
         are still listed above so the preview shows everything. */
      requiresConfirm: changes.some(c => !c.volatile),
      missingAssets: b.pack.assets.filter(x => x.missing)
    };
  }

  function makePack(song, assets, exportedBy, options) {
    const now = new Date().toISOString();
    const opts = isObj(options) ? options : {};
    const base = {};
    for (const k of Object.keys(opts)) {
      if (!DANGEROUS_KEYS[k] && ['song', 'assets', 'format', 'version'].indexOf(k) === -1) {
        base[k] = opts[k];
      }
    }
    base.packId = str(opts.packId) || 'pack-' + Date.now().toString(36);
    base.createdAt = str(opts.createdAt) || now;
    base.updatedAt = str(opts.updatedAt) || now;
    base.exportedBy = str(exportedBy);
    base.song = song;
    base.assets = assets;
    if (!isObj(base.status)) base.status = {};
    if (!isObj(base.extensions)) base.extensions = {};
    return normalise(base);
  }
  function serialise(pack) {
    const v = validate(pack);
    if (!v.ok) throw new Error(v.errors.join('; '));
    return JSON.stringify(v.pack, null, 2);
  }
  function parse(text) {
    if (typeof text !== 'string') {
      return { ok: false, errors: ['pack text is not a string'], warnings: [], pack: null };
    }
    if (text.length > LIMITS.maxPackChars) {
      return { ok: false, errors: ['pack file is too large'], warnings: [], pack: null };
    }
    let raw;
    try {
      raw = JSON.parse(text.replace(/^\uFEFF/, ''));
    } catch (e) {
      return { ok: false, errors: ['not valid JSON'], warnings: [], pack: null };
    }
    return validate(raw);
  }

  return {
    FORMAT, VERSION, TOOLS, VERSION_ROLES, ASSET_KINDS,
    EMBEDDED_MIMES, REFERENCE_MIMES, LIMITS,
    normalise, validate, diff, makePack, serialise, parse, sha256Hex
  };
});
