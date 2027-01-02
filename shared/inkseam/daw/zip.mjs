// zip and gzip, stored (no compression: wav does not shrink). sorted entries and one fixed date, so the same export is byte-identical.
import { utf8, crc32, concat } from './bytes.mjs';
export const unsafeName = (n) => !n || n.startsWith('/') || /^[a-zA-Z]:/.test(n) || n.includes('\\') || n.split('/').some((p) => p === '..' || p === '' || p === '.');
export const ZIP_LIMIT = 0xffffffff;
// entries: [{ name, data: Uint8Array }] -> array of Uint8Array parts (ready for a Blob, so a large export is not copied twice).
export function zipParts(entries) {
  const list = [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)), parts = [], dir = [], seen = new Set(); let at = 0;
  for (const { name, data } of list) { if (unsafeName(name)) throw new Error(`unsafe file name ${name}`); if (seen.has(name.toLowerCase())) throw new Error(`two files called ${name}`); seen.add(name.toLowerCase());
    const nb = utf8(name), crc = crc32(data), fields = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 4, 0, true); v.setUint16(o + 6, 0, true); v.setUint16(o + 8, 0x21, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, data.length, true); v.setUint32(o + 18, data.length, true); v.setUint16(o + 22, nb.length, true); v.setUint16(o + 24, 0, true); };
    const h = new Uint8Array(30 + nb.length), hv = new DataView(h.buffer); hv.setUint32(0, 0x04034b50, true); fields(hv, 4); h.set(nb, 30);
    const c = new Uint8Array(46 + nb.length), cv = new DataView(c.buffer); cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); fields(cv, 6); cv.setUint32(42, at, true); c.set(nb, 46);
    parts.push(h, data); dir.push(c); at += h.length + data.length; if (at > ZIP_LIMIT) throw new Error('the bundle is over 4 gb'); }
  const size = dir.reduce((a, d) => a + d.length, 0), e = new Uint8Array(22), ev = new DataView(e.buffer); ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, list.length, true); ev.setUint16(10, list.length, true); ev.setUint32(12, size, true); ev.setUint32(16, at, true);
  return [...parts, ...dir, e];
}
export const zip = (entries) => concat(zipParts(entries));
export function unzip(b) { const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = {}; let p = b.length - 22; while (p >= 0 && v.getUint32(p, true) !== 0x06054b50) p--; if (p < 0) throw new Error('not a zip'); let n = v.getUint16(p + 10, true), o = v.getUint32(p + 16, true); const dec = new TextDecoder();
  while (n--) { const size = v.getUint32(o + 20, true), nl = v.getUint16(o + 28, true), xl = v.getUint16(o + 30, true), cl = v.getUint16(o + 32, true), at = v.getUint32(o + 42, true); if (v.getUint16(o + 10, true) !== 0) throw new Error('only stored zips are read here'); const name = dec.decode(b.subarray(o + 46, o + 46 + nl)), s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true); out[name] = b.subarray(s, s + size); if (crc32(out[name]) !== v.getUint32(o + 16, true)) throw new Error(`${name} is damaged`); o += 46 + nl + xl + cl; } return out; }
// gzip with stored blocks: valid for every reader and the same bytes in every browser.
export function gzip(data) { const parts = [Uint8Array.of(31, 139, 8, 0, 0, 0, 0, 0, 0, 255)]; let p = 0; do { const n = Math.min(65535, data.length - p), last = p + n >= data.length; parts.push(Uint8Array.of(last ? 1 : 0, n & 255, n >> 8, ~n & 255, (~n >> 8) & 255), data.subarray(p, p + n)); p += n; } while (p < data.length);
  const t = new Uint8Array(8), v = new DataView(t.buffer); v.setUint32(0, crc32(data), true); v.setUint32(4, data.length >>> 0, true); parts.push(t); return concat(parts); }
