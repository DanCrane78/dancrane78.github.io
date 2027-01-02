// deterministic stratified preset families. each family keeps its character (the base row) and 15 variations move every parameter by a
// low-discrepancy amount (one irrational step per parameter, no Math.random), so variations are spread apart instead of nudged. the name
// comes from the parameter that moved furthest, so the word matches what changed.
const STEP = [0.6180339887, 0.4142135624, 0.7320508076, 0.2360679775, 0.6457513111, 0.3166247904, 0.8284271247, 0.1622776602, 0.5677643628, 0.3589792, 0.7015621187, 0.2645751311, 0.4494897428];
const r3 = (x) => Math.round(Math.min(1, Math.max(0, x)) * 1000) / 1000;
// keys: parameter names. words[k] = [word when low, word when high]. win[k] = how far a variation may move that parameter.
export function stratify({ bases, keys, words, win, per = 16, skip = [] }) {
  const out = [], used = new Set();
  bases.forEach((b, f) => {
    for (let i = 0; i < per; i++) {
      const p = {}; let best = null;
      keys.forEach((k, j) => {
        let d = 0; if (i > 0 && !skip.includes(k)) { const u = (((i + 0.5 + f * 0.37) * STEP[j] + f * 0.113 * (j + 1)) % 1); d = (u - 0.5) * 2 * win[k]; }
        const v = r3(b[k] + d); p[k] = v; const n = Math.abs(v - b[k]) / win[k]; if (i > 0 && (!best || n > best.n)) best = { n, word: words[k][v < b[k] ? 0 : 1] };
      });
      let name = i === 0 ? b.name : `${b.name} ${best.word}`; let c = 2; const root = name; while (used.has(name)) name = `${root} ${c++}`; used.add(name);
      out.push({ name, family: b.name, params: p, word: i === 0 ? '' : best.word });
    }
  });
  return out;
}
