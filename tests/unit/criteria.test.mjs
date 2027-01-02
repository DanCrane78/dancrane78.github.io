import test from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const dir = path.resolve(import.meta.dirname, '../criteria');
test('criteria schema + seed lock + floor ids (PAR-01..14 SRC-01..04 DES-01..05 DAW-01..25 present)', () => { const o = execFileSync('node', [path.join(dir, 'validate.mjs')]).toString(); assert.match(o, /0 problems/);
  const ids = new Set(fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'schema.json').flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f))).criteria.map((c) => c.id)));
  const n = (p, a, b) => Array.from({ length: b - a + 1 }, (_, i) => `${p}-${String(a + i).padStart(2, '0')}`);
  for (const id of [...n('PAR', 1, 14), ...n('SRC', 1, 4), ...n('DES', 1, 5), ...n('DAW', 1, 25)]) assert.ok(ids.has(id), id); });
test('validator catches a deleted or weakened seed (negative test)', () => { const tmp = path.join(dir, 'tear.json'), orig = fs.readFileSync(tmp, 'utf8'); const d = JSON.parse(orig);
  try { d.criteria.shift(); fs.writeFileSync(tmp, JSON.stringify(d)); assert.throws(() => execFileSync('node', [path.join(dir, 'validate.mjs')], { stdio: 'pipe' })); } finally { fs.writeFileSync(tmp, orig); } });
