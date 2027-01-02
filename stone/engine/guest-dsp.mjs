// stone. with guests: each pad may be a sound from hollow. only loaded when guests have been sent over. params.guests = [{ name, p } or null, one per pad].
import { renderNotes as own } from './dsp.mjs'; import { renderHit } from '../../hollow/engine/dsp.mjs'; export * from './dsp.mjs';
const made = new Map(); export function guestHits(guests, sr) { return guests.slice(0, 8).map((g) => { if (!g?.p) return null; const k = sr + JSON.stringify(g.p); if (!made.has(k)) { if (made.size > 64) made.clear(); made.set(k, renderHit(g.p, sr)); } return made.get(k); }); }
export function renderNotes(notes, params, o = {}) { const { guests, ...rest } = params || {}; return own(notes, rest, guests ? { ...o, guests: guestHits(guests, o.sr || 44100) } : o); }
