// 128 original tear presets, generated from nine hand-set families by a seeded generator (mulberry32). no third-party patch data.
import { makePreset } from '../../shared/inkseam/presets.mjs';
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// family: base params, and how far each may wander (fraction of range, in octaves for cutoff).
const FAMILIES = [
  { id: 'squelch', words: ['wet', 'rubber', 'frog', 'drip', 'gulp', 'slick', 'lick', 'bubble'], base: { filter: 'ladder', wave: 0.05, cutoff: 260, res: 0.78, env: 0.8, decay: 150, drive: 0.4, slide: 80, accent: 0.9, sub: 0.35 }, tags: ['squelch', 'wet'] },
  { id: 'sub', words: ['floor', 'cellar', 'well', 'hum', 'tide', 'press', 'deep', 'slab'], base: { filter: 'ladder', wave: 0.0, cutoff: 700, res: 0.15, env: 0.25, decay: 300, drive: 0.05, slide: 40, accent: 0.4, sub: 0.7, osc: 0.85 }, tags: ['sub', 'clean'] },
  { id: 'slide', words: ['glide', 'drag', 'smear', 'slope', 'skid', 'ramp', 'creep', 'lean'], base: { filter: 'ladder', wave: 0.2, cutoff: 340, res: 0.6, env: 0.5, decay: 240, drive: 0.3, slide: 190, accent: 0.7, sub: 0.5 }, tags: ['slide', 'legato'] },
  { id: 'accent', words: ['snap', 'bite', 'spike', 'crack', 'flick', 'stab', 'nip', 'clip'], base: { filter: 'ladder', wave: 0.1, cutoff: 200, res: 0.7, env: 0.95, decay: 100, drive: 0.5, slide: 60, accent: 1.0, sub: 0.4 }, tags: ['accent', 'punch'] },
  { id: 'vowel', words: ['mouth', 'hollow', 'breath', 'lip', 'throat', 'hum', 'sigh', 'chant'], base: { filter: 'formant', wave: 0.3, cutoff: 500, res: 0.6, env: 0.5, decay: 220, drive: 0.25, slide: 90, accent: 0.7, sub: 0.5 }, tags: ['formant', 'vowel'], n: 8 },
  { id: 'comb', words: ['wire', 'string', 'pipe', 'rail', 'tine', 'reed', 'tube', 'comb'], base: { filter: 'comb', wave: 0.0, cutoff: 220, res: 0.7, env: 0.4, decay: 260, drive: 0.2, slide: 70, accent: 0.6, sub: 0.55 }, tags: ['comb', 'metal'], n: 8 },
  { id: 'pulse', words: ['brick', 'tooth', 'square', 'block', 'knock', 'post', 'stamp', 'tile'], base: { filter: 'ladder', wave: 0.9, pw: 0.3, cutoff: 300, res: 0.5, env: 0.6, decay: 190, drive: 0.35, slide: 70, accent: 0.8, sub: 0.6 }, tags: ['pulse', 'hollow'] },
  // heavy robotic squelch: hard-driven, very resonant, fast wide filter sweeps. formant (vowel movement), comb (metallic ring) and ladder (squelch) voices alternate. the clean sub stays on its own, undriven.
  { id: 'robot', words: ['servo', 'gear', 'relay', 'cog', 'valve', 'piston', 'motor', 'rivet'], base: { filter: 'formant', wave: 0.55, cutoff: 280, res: 0.88, env: 0.95, decay: 240, drive: 0.7, slide: 70, accent: 0.95, sub: 0.4 }, tags: ['robot', 'heavy'] },
  { id: 'rasp', words: ['tear', 'rip', 'grit', 'fibre', 'frayed', 'burr', 'scrape', 'husk'], base: { filter: 'ladder', wave: 0.0, cutoff: 700, res: 0.45, env: 0.7, decay: 120, drive: 0.95, slide: 50, accent: 0.8, sub: 0.3 }, tags: ['drive', 'rasp'] },
];
const STEP = { res: 7, env: 5, drive: 11, accent: 3, wave: 13, sub: 9, cutoff: 1, decay: 15, slide: 5 }, OFF = { res: 3, env: 8, drive: 1, accent: 12, wave: 5, sub: 10, cutoff: 0, decay: 6, slide: 2 }, WIN = { res: 0.7, env: 0.7, drive: 0.8, accent: 0.6, wave: 0.7, sub: 0.7 };
export const RANGES = { cutoff: [60, 4000], res: [0, 1], env: [0, 1], decay: [40, 900], drive: [0, 1], slide: [0, 400], accent: [0, 1], sub: [0, 1], wave: [0, 1] };
export function buildPresets() {
  const list = [], used = new Set(); let n = 0;
  for (const [fi, f] of FAMILIES.entries()) for (let i = 0; i < (f.n || 16); i++) {
    const r = rng(1000 * (fi + 1) + i * 7 + 13), w = f.words[i % 8]; const sfx = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][Math.floor(i / 8) * 4 + (i % 4)] || String(i);
    const p = { ...f.base }; // first in each family is the reference patch; the other 15 are stratified (each parameter visits 16 evenly spaced slots in its own order) so no two clones sit together
    const slot = (k) => ((i * STEP[k] + OFF[k] + fi) % 16 + r()) / 16 - 0.5; // -0.5..0.5, evenly covered across the family
    if (i) {
      for (const k of ['res', 'env', 'drive', 'accent', 'wave', 'sub']) { const w = WIN[k] * (k === 'sub' && f.id === 'sub' ? 0.5 : 1); p[k] = Math.min(RANGES[k][1], Math.max(RANGES[k][0], (p[k] ?? 0.3) + slot(k) * w)); }
      p.cutoff = Math.min(RANGES.cutoff[1], Math.max(RANGES.cutoff[0], p.cutoff * 2 ** (slot('cutoff') * 3.4)));
      p.decay = Math.min(RANGES.decay[1], Math.max(RANGES.decay[0], p.decay * 2 ** (slot('decay') * 2.6))); p.slide = Math.max(0, Math.min(400, p.slide * 2 ** (slot('slide') * 3)));
      if (f.id === 'sub') { p.osc = Math.min(1, Math.max(0.05, 0.05 + ((i * 5 + 9) % 16 + r()) / 16 * 0.95)); p.wave = Math.min(1, ((i * 5 + 1) % 16) / 15); p.res = Math.min(0.85, ((i * 3 + 2) % 16) / 15 * 0.85); p.osc = Math.max(p.osc, 0.85); p.cutoff = Math.max(p.cutoff, 700); p.sub = Math.min(p.sub, 0.7); } // phone speakers roll off under ~160 hz: the sub family keeps a filtered oscillator above the sub sine so it is audible there, not only felt.

    }
    if (f.id === 'sub' && i === 9) Object.assign(p, { wave: 0.5, cutoff: 1400, res: 0.3, env: 0.55, decay: 380, drive: 0.12, slide: 30, accent: 0.5, sub: 0.55, osc: 1 }); // 'cellar six' replaced (issue 100, 2 jan): explicit hand-set clean sub with a mid-wave oscillator and open filter so most energy sits well above 160 hz; name kept, it is still a low clean cellar-like bass.
    if (f.id === 'robot') { p.filter = ['formant', 'comb', 'ladder', 'formant'][i % 4]; if (i) { p.res = Math.min(0.96, Math.max(0.6, p.res + 0.1)); p.env = Math.max(0.6, p.env); p.drive = Math.max(0.45, p.drive); } }
    if (p.osc == null) p.osc = 1; p.pw = f.base.pw ?? 0.5; p.vowel = r();
    if (f.id === 'vowel' || f.id === 'comb') { if (i > 11) p.filter = 'ladder'; }
    let name = `${w} ${sfx}`; while (used.has(name)) name += ' b'; used.add(name); n++;
    for (const k of Object.keys(p)) if (typeof p[k] === 'number') p[k] = Math.round(p[k] * 1000) / 1000;
    list.push(makePreset({ name, instrument: 'tear', tags: [...f.tags, i === 0 ? 'reference' : 'variation'], params: p }));
  }
  return list;
}
export const PRESETS = buildPresets();
