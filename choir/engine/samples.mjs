// epic-choir sample chunks: lazy by part + vowel only. nothing loads on first load; one chunk loads when a part/vowel is chosen. failure = the formant voice keeps singing.
// manifest: choir/samples/manifest.json (chunk name, bytes, sha256 once fetched). chunks are fetched + transcoded by tools/choir-samples/fetch.mjs, never committed in bulk.
import { PARTS, VOWELS } from './dsp.mjs';
export const chunkName = (part, vowel) => `${part}-${VOWELS[Math.round(vowel)] ?? VOWELS[0]}`;
export const vowelIndex = (v) => Math.min(4, Math.max(0, Math.round(Number.isFinite(+v) ? +v : 0)));
export class SampleStore {
  constructor({ base = new URL('../samples/', import.meta.url).href, fetchFn = (...a) => fetch(...a), decode, manifest = null } = {}) { this.base = base; this.f = fetchFn; this.decode = decode; this.manifest = manifest; this.have = new Map(); this.pending = new Map(); this.failed = new Set(); this.log = []; }
  async loadManifest() { if (!this.manifest) { const r = await this.f(this.base + 'manifest.json'); if (!r.ok) throw new Error('no sample manifest'); this.manifest = await r.json(); } return this.manifest; }
  // resolves to a decoded buffer, or null when the chunk is not available (offline, not fetched yet, blocked): the caller keeps the formant pad.
  async get(part, vowel) { if (!PARTS.includes(part)) return null; const name = chunkName(part, vowelIndex(vowel)); if (this.have.has(name)) return this.have.get(name); if (this.failed.has(name)) return null;
    if (!this.pending.has(name)) this.pending.set(name, (async () => { try { const m = await this.loadManifest(), ent = m.chunks[name]; if (!ent) throw new Error('not in manifest'); this.log.push(name);
      const r = await this.f(this.base + ent.file); if (!r.ok) throw new Error('http ' + r.status); const bytes = await r.arrayBuffer(); if (ent.sha256 && await sha256(bytes) !== ent.sha256) throw new Error('hash mismatch'); const b = await this.decode(bytes); this.have.set(name, b); return b; } catch { this.failed.add(name); return null; } finally { this.pending.delete(name); } })());
    return this.pending.get(name); }
}
export async function sha256(bytes) { const h = await crypto.subtle.digest('SHA-256', bytes); return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join(''); }
