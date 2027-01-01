// one-off: build working criteria from the muse-reviewed seeds (seed shape has no type/test). seeds/ is never edited.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const sdir = path.join(here, 'seeds');
const guess = (s) => /screenshot|contrast|design|graphic|ink/i.test(s) ? 'e2e' : /sticky|phone|touch/i.test(s) ? 'phone' : /export|bar-exact|wav|midi|parse/i.test(s) ? 'export'
  : /beat|tempo|pitch|note|audio|energy|click|louder|bright|sub|null|spectrum|drive/i.test(s) ? 'audio' : /preset|render|bypass|alias|nan|stab/i.test(s) ? 'unit-dsp' : 'dan-phone';
for (const f of fs.readdirSync(sdir)) {
  const out = path.join(here, f); if (fs.existsSync(out)) continue;
  const s = JSON.parse(fs.readFileSync(path.join(sdir, f), 'utf8'));
  const tool = s.tool; s.version = s.version || '1';
  s.criteria = s.criteria.map((c) => ({ ...c, type: c.type || guess(c.statement), test: c.test || `tests/e2e/${tool}.spec.js (planned, built in the ${tool} chunk)`, wired: c.wired ?? false, status: c.status || 'not-run', evidence: c.evidence ?? null }));
  fs.writeFileSync(out, JSON.stringify(s, null, 2) + '\n');
}
