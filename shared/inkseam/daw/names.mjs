// file names: plain ascii, tempo and key always in them, no collisions. the original names are kept in the manifest.
import { num } from './bytes.mjs';
export const slug = (s, fallback = 'part') => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/#/g, 'sharp').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '') || fallback;
export const bpmText = (b) => num(Math.round(b * 10) / 10, 1);
export const keyText = (k) => (k?.root ? `${k.root} ${k.scale || 'minor'}` : 'no key');
export const baseName = ({ title, bpm, key }) => `${slug(title, 'inkseam')}-${bpmText(bpm)}bpm-${slug(keyText(key))}`;
export function uniqueSlugs(names) { const seen = new Set(); return names.map((n) => { const s = slug(n); let x = s, i = 2; while (seen.has(x)) x = `${s}-${i++}`; seen.add(x); return x; }); }
