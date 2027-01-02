// byte helpers shared by every daw writer. pure, no dom.
export const enc = new TextEncoder();
export const utf8 = (s) => enc.encode(s);
export const xml = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// a number as text with no exponent and no trailing zeros, so every parser reads the same value.
export const num = (v, dp = 12) => { const s = Number(v).toFixed(dp); return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s; };
export function concat(parts) { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); n = 0; for (const p of parts) { o.set(p, n); n += p.length; } return o; }
const TABLE = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
export function crc32(b, c = 0) { c = ~c >>> 0; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; }
export async function sha256(b) { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', b)); return [...d].map((x) => x.toString(16).padStart(2, '0')).join(''); }
// a stable guid from text (fnv, four lanes), so the same export gives the same file.
export function guidBytes(text) { const o = new Uint8Array(16), v = new DataView(o.buffer); for (let k = 0; k < 4; k++) { let h = (0x811c9dc5 ^ (k * 0x9e3779b1)) >>> 0; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i) + k; h = Math.imul(h, 16777619) >>> 0; h ^= h >>> 13; } v.setUint32(k * 4, h); } o[6] = (o[6] & 15) | 64; o[8] = (o[8] & 63) | 128; return o; }
export const guid = (text) => { const h = [...guidBytes(text)].map((x) => x.toString(16).padStart(2, '0')).join(''); return `{${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}}`.toUpperCase(); };
