// aaf: a compound file (ole structured storage) holding the aaf object tree. own writer, from the published aaf and cfb layouts.
// audio only, embedded. each stem becomes mono tracks, because that is what the widest range of importers accept. no midi, no effects.
import { concat, guidBytes } from './bytes.mjs';
const FREE = 0xffffffff, END = 0xfffffffe, FATSECT = 0xfffffffd, SS = 4096, MS = 64;
const u16 = (v) => [v & 255, v >> 8 & 255], u32 = (v) => [v & 255, v >>> 8 & 255, v >>> 16 & 255, v >>> 24 & 255], i64 = (v) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigInt64(0, BigInt(v), true); return [...b]; };
const wide = (s) => { const o = []; for (let i = 0; i < s.length; i++) o.push(...u16(s.charCodeAt(i))); o.push(0, 0); return o; };
// an auid in text form -> the 16 bytes stored on disk (first three fields little-endian).
const auid = (s) => { const h = s.replace(/-/g, '').match(/../g).map((x) => parseInt(x, 16)); return [h[3], h[2], h[1], h[0], h[5], h[4], h[7], h[6], ...h.slice(8)]; };
// ---- compound file. node: { c: class id text, s: { name: bytes }, d: { name: node } }
export function compoundFile(root) { const dirs = [], big = [], mini = []; let miniAt = 0;
  const cmp = (a, b) => a.length - b.length || (a.toUpperCase() < b.toUpperCase() ? -1 : 1);
  const add = (name, type, cls) => { dirs.push({ name, type, cls, left: FREE, right: FREE, child: FREE, color: 1, start: 0, size: 0 }); return dirs.length - 1; };
  const fill = (i, node) => { const kids = []; for (const [n, x] of Object.entries(node.s || {})) { const k = add(n, 2), e = dirs[k]; e.size = x.length; if (!x.length) e.start = END; else if (x.length < SS) { e.start = miniAt; mini.push(x); miniAt += Math.ceil(x.length / MS); } else big.push([e, x]); kids.push(k); }
    for (const [n, d] of Object.entries(node.d || {})) { const k = add(n, 1, d.c); fill(k, d); kids.push(k); }
    kids.sort((a, b) => cmp(dirs[a].name, dirs[b].name)); const full = Math.floor(Math.log2(kids.length + 1)); // a balanced tree; only the last, partly filled row is red
    const tree = (lo, hi, depth) => { if (lo > hi) return FREE; const m = (lo + hi) >> 1, e = dirs[kids[m]]; e.color = depth >= full ? 0 : 1; e.left = tree(lo, m - 1, depth + 1); e.right = tree(m + 1, hi, depth + 1); return kids[m]; }; dirs[i].child = tree(0, kids.length - 1, 0); };
  add('Root Entry', 5, root.c); fill(0, root);
  const miniBytes = new Uint8Array(Math.ceil(miniAt * MS / SS) * SS), miniFat = []; let p = 0; for (const x of mini) { miniBytes.set(x, p * MS); const k = Math.ceil(x.length / MS); for (let i = 0; i < k; i++) miniFat.push(i === k - 1 ? END : p + i + 1); p += k; }
  while (miniFat.length % (SS / 4)) miniFat.push(FREE);
  const dirSect = Math.ceil(dirs.length * 128 / SS), mfSect = miniFat.length * 4 / SS, msSect = miniBytes.length / SS, data = big.reduce((a, [, x]) => a + Math.ceil(x.length / SS), 0), body = dirSect + mfSect + msSect + data;
  let fatS = 1, difS = 0; for (;;) { const f = Math.ceil((body + fatS + difS) / (SS / 4)), d = f > 109 ? Math.ceil((f - 109) / (SS / 4 - 1)) : 0; if (f === fatS && d === difS) break; fatS = f; difS = d; }
  const fat = new Uint32Array(fatS * SS / 4).fill(FREE), parts = []; let at = 0; const chain = (n) => { const s = at; for (let i = 0; i < n; i++, at++) fat[at] = i === n - 1 ? END : at + 1; return n ? s : END; };
  const dirStart = chain(dirSect), mfStart = chain(mfSect), msStart = chain(msSect); for (const [e, x] of big) e.start = chain(Math.ceil(x.length / SS)); const fatStart = at; for (let i = 0; i < fatS; i++) fat[at++] = FATSECT; const difStart = difS ? at : END; for (let i = 0; i < difS; i++) fat[at++] = 0xfffffffc;
  dirs[0].start = msStart; dirs[0].size = miniAt * MS;
  const head = new Uint8Array(SS), hv = new DataView(head.buffer); head.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]); head.set(auid('0d010201-0200-0000-060e-2b3403020101'), 8); hv.setUint16(24, 62, true); hv.setUint16(26, 4, true); hv.setUint16(28, 0xfffe, true); hv.setUint16(30, 12, true); hv.setUint16(32, 6, true);
  for (const [o, v] of [[40, dirSect], [44, fatS], [48, dirStart], [52, 0], [56, SS], [60, mfStart], [64, mfSect], [68, difStart], [72, difS]]) hv.setUint32(o, v, true); for (let i = 0; i < 109; i++) hv.setUint32(76 + i * 4, i < fatS ? fatStart + i : FREE, true); parts.push(head);
  const db = new Uint8Array(dirSect * SS), dv = new DataView(db.buffer); for (let i = 0; i < db.length / 128; i++) { const o = i * 128, e = dirs[i]; if (!e) { for (const k of [68, 72, 76]) dv.setUint32(o + k, FREE, true); continue; } if (e.name.length > 31) throw new Error(`aaf name too long: ${e.name}`); const nb = wide(e.name); db.set(nb, o); dv.setUint16(o + 64, nb.length, true); db[o + 66] = e.type; db[o + 67] = e.color; dv.setUint32(o + 68, e.left, true); dv.setUint32(o + 72, e.right, true); dv.setUint32(o + 76, e.child, true); if (e.cls) db.set(auid(e.cls), o + 80); dv.setUint32(o + 116, e.type === 1 ? 0 : e.start, true); dv.setUint32(o + 120, e.size, true); }
  parts.push(db); const le = (a) => { const b = new Uint8Array(a.length * 4), v = new DataView(b.buffer); a.forEach((x, i) => v.setUint32(i * 4, x, true)); return b; }; parts.push(le(miniFat), miniBytes);
  for (const [, x] of big) { parts.push(x); const pad = (SS - x.length % SS) % SS; if (pad) parts.push(new Uint8Array(pad)); } parts.push(le(fat));
  for (let d = 0; d < difS; d++) { const t = new Uint32Array(SS / 4).fill(FREE); for (let i = 0; i < SS / 4 - 1; i++) { const k = 109 + d * (SS / 4 - 1) + i; if (k < fatS) t[i] = fatStart + k; } t[SS / 4 - 1] = d === difS - 1 ? END : difStart + d + 1; parts.push(le(t)); }
  return concat(parts); }
// ---- aaf objects. property formats: 0x82 data, 0x22 one object, 0x32 list, 0x3a set, 0x02 reference, 0x42 stream.
const squeeze = (name, pid) => `${name}-${pid.toString(16)}`; // stream names stay under the 31 letter limit
const obj = (cls, props) => { const n = { c: cls, s: {}, d: {} }, list = []; for (const [pid, fmt, v, name] of props) { let data = v; if (fmt !== 0x82 && fmt !== 0x02) { const nm = squeeze(name, pid); if (fmt === 0x22) n.d[nm] = v; else if (fmt === 0x42) n.s[nm] = v;
      else { const k = v.length, idx = fmt === 0x32 ? [...u32(k), ...u32(k), ...u32(FREE), ...v.flatMap((_, i) => u32(i))] : [...u32(k), ...u32(k), ...u32(FREE), ...u16(v.pid), v.keys[0].length, ...v.keys.flatMap((key, i) => [...u32(i), ...u32(1), ...key])]; n.s[`${nm} index`] = Uint8Array.from(idx); v.forEach((o, i) => { n.d[`${nm}{${i.toString(16)}}`] = o; }); }
      data = fmt === 0x42 ? [0x55, ...wide(nm)] : wide(nm); } list.push([pid, fmt, data]); }
  const head = [0x4c, 0x20, ...u16(list.length)], body = []; for (const [pid, fmt, d] of list) { head.push(...u16(pid), ...u16(fmt), ...u16(d.length)); body.push(...d); } n.s.properties = Uint8Array.from([...head, ...body]); return n; };
const CLS = (x) => `0d010101-0101-${x}-060e-2b3402060101`, SOUND = [0x201, 0x02, [...u16(2), ...u16(0x1b01), 0x10, ...auid('01030202-0200-0000-060e-2b3404010101')]];
const STAMP = [...u16(2027), 1, 1, 0, 0, 0, 0], umid = (t) => [0x06, 0x0a, 0x2b, 0x34, 1, 1, 1, 5, 1, 1, 0x0f, 0x20, 0x13, 0, 0, 0, ...guidBytes(t)];
const b64 = (s) => { const r = atob(s), b = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return b; }, inflate = (n) => ({ c: n.c, s: Object.fromEntries(Object.entries(n.s).map(([k, v]) => [k, b64(v)])), d: Object.fromEntries(Object.entries(n.d || {}).map(([k, v]) => [k, inflate(v)])) });
const pcm = (x) => { const b = new Uint8Array(x.length * 3); for (let i = 0, o = 0; i < x.length; i++) { const v = x[i], q = Math.round((v > 1 ? 1 : v < -1 ? -1 : v === v ? v : 0) * 8388607); b[o++] = q & 255; b[o++] = q >> 8 & 255; b[o++] = q >> 16 & 255; } return b; };
// tracks: [{ name, samples: Float32Array }], all starting at 0. dictionary: aaf-dictionary.json, already parsed.
export function aaf({ title, sr, tracks, dictionary }) { const rate = [...u32(sr), ...u32(1)], mobs = [], ess = [];
  const slot = (id, name, seg) => obj(CLS('3b00'), [[0x4801, 0x82, u32(id)], [0x4802, 0x82, wide(name)], [0x4b02, 0x82, i64(0)], [0x4b01, 0x82, rate], [0x4803, 0x22, seg, 'Segment']]);
  const clip = (len, src, sid) => obj(CLS('1100'), [SOUND, [0x202, 0x82, i64(len)], [0x1201, 0x82, i64(0)], [0x1101, 0x82, src || Array(32).fill(0)], [0x1102, 0x82, u32(sid)]]);
  const mob = (cls, name, id, slots, extra = []) => { const o = obj(CLS(cls), [[0x4402, 0x82, wide(name)], [0x4401, 0x82, id], [0x4405, 0x82, STAMP], [0x4404, 0x82, STAMP], [0x4403, 0x32, slots, 'Slots'], ...extra]); mobs.push([id, o]); };
  const comp = []; tracks.forEach((t, i) => { const len = t.samples.length, data = pcm(t.samples), fid = umid(`${title}/${i}/file/${t.name}`), mid = umid(`${title}/${i}/clip/${t.name}`);
    const desc = obj(CLS('4800'), [[0x3d07, 0x82, u32(1)], [0x3d0a, 0x82, u16(3)], [0x3001, 0x82, rate], [0x3d09, 0x82, u32(sr * 3)], [0x3d01, 0x82, u32(24)], [0x3d03, 0x82, rate], [0x3002, 0x82, i64(len)]]);
    mob('3700', `${t.name}.wav`, fid, [slot(1, '', clip(len, null, 0))], [[0x4701, 0x22, desc, 'EssenceDescription']]); mob('3600', t.name, mid, [slot(1, t.name, clip(len, fid, 1))]);
    ess.push([fid, obj(CLS('2300'), [[0x2701, 0x82, fid], [0x2702, 0x42, data, 'Data']])]);
    comp.push(slot(i + 1, t.name, obj(CLS('0f00'), [SOUND, [0x202, 0x82, i64(len)], [0x1001, 0x32, [clip(len, mid, 1)], 'Components']]))); });
  mob('3500', title, umid(`${title}/arrangement`), comp, [[0x4408, 0x82, auid('0d010102-0101-0700-060e-2b3404010101')]]);
  const set = (list, pid) => { const v = list.map((x) => x[1]); v.keys = list.map((x) => x[0]); v.pid = pid; return v; };
  const content = obj(CLS('1800'), [[0x1901, 0x3a, set(mobs, 0x4401), 'Mobs'], [0x1902, 0x3a, set(ess, 0x2701), 'EssenceData']]);
  const ident = obj(CLS('3000'), [[0x3c01, 0x82, wide('inkseam')], [0x3c02, 0x82, wide('inkseam')], [0x3c04, 0x82, wide('1')], [0x3c05, 0x82, [...guidBytes('inkseam export sheet')]], [0x3c06, 0x82, STAMP], [0x3c08, 0x82, wide('web')], [0x3c09, 0x82, [...guidBytes(`${title}/generation`)]]]);
  const header = obj(CLS('2f00'), [[0x3b04, 0x22, inflate(dictionary.dict), 'Dictionary'], [0x3b03, 0x22, content, 'Content'], [0x3b09, 0x82, auid('0d011201-0100-0000-060e-2b3404010105')], [0x3b07, 0x82, u32(1)], [0x3b05, 0x82, [1, 2]], [0x3b06, 0x32, [ident], 'IdentificationList'], [0x3b02, 0x82, STAMP], [0x3b01, 0x82, u16(0x4949)]]);
  const root = obj('b3b398a5-1c90-11d4-8053-080036210804', [[1, 0x22, inflate(dictionary.meta), 'MetaDictionary'], [2, 0x22, header, 'Header']]);
  root.s['referenced properties'] = Uint8Array.from([0x4c, ...u16(3), ...u32(10), ...[1, 3, 0, 1, 4, 0, 2, 0x3b04, 0x2605, 0].flatMap(u16)]); return compoundFile(root); }
