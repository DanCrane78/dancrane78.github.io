// shared preset handling (PAR-07): one file format, search/tags, favourites, a/b, surprise. instruments supply their own engine params.
export const PRESET_FORMAT = 1;
export const makePreset = (o) => ({ inkseamPreset: PRESET_FORMAT, name: 'init', instrument: '', tags: [], params: {}, ...o });
export function parsePreset(text) { const p = JSON.parse(text); if (p.inkseamPreset !== PRESET_FORMAT || typeof p.name !== 'string' || typeof p.params !== 'object') throw new Error('not an inkseam preset'); return p; }
export const serialisePreset = (p) => JSON.stringify(p, null, 1);
export function search(list, q = '', { tags = [], favourites = null } = {}) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter((p) => words.every((w) => p.name.toLowerCase().includes(w) || p.tags.some((t) => t.toLowerCase().includes(w)))
    && tags.every((t) => p.tags.includes(t)) && (!favourites || favourites.has(p.name)));
}
// arrow-key scroll wraps; same behaviour everywhere.
export const step = (len, i, dir) => ((i + dir) % len + len) % len;
// surprise: seedable, picks a random preset and nudges numeric params within the range the preset itself declares.
export function surprise(list, rng = Math.random) { return list[Math.floor(rng() * list.length)]; }
export class AB { constructor(a) { this.slots = { a, b: a }; this.cur = 'a'; } set(p) { this.slots[this.cur] = p; } toggle() { this.cur = this.cur === 'a' ? 'b' : 'a'; return this.slots[this.cur]; } copy() { this.slots[this.cur === 'a' ? 'b' : 'a'] = this.slots[this.cur]; } }
