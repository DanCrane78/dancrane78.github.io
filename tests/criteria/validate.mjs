// criteria gate. (1) every working criteria file matches schema.json; (2) no seed criterion deleted or weakened;
// (3) "wired" criteria point at a test file that exists. usage: node tests/criteria/validate.mjs [--new <tool>]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.resolve(here, '../..');
const schema = JSON.parse(fs.readFileSync(path.join(here, 'schema.json'), 'utf8'));
const item = schema.properties.criteria.items; const TYPES = item.properties.type.enum; const SEV = ['minor', 'major', 'blocker'];
const idOk = /^[A-Za-z][A-Za-z0-9-]*-[0-9]+$/;
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const args = process.argv.slice(2);
if (args[0] === '--new') { // auto-create a stub criteria file for a new chunk
  const tool = args[1]; const f = path.join(here, `${tool}.json`); if (fs.existsSync(f)) { console.error('exists'); process.exit(1); }
  fs.writeFileSync(f, JSON.stringify({ tool, version: '1', date: new Date().toISOString().slice(0, 10), criteria: [] }, null, 2)); process.exit(0);
}
const problems = []; let total = 0; const files = fs.readdirSync(here).filter((f) => f.endsWith('.json') && f !== 'schema.json');
for (const f of files) {
  const d = read(path.join(here, f)); const ids = new Set();
  for (const k of schema.required) if (!(k in d)) problems.push(`${f}: missing ${k}`);
  for (const c of d.criteria || []) {
    total++; const w = `${f}:${c.id}`;
    for (const k of item.required) if (!(k in c)) problems.push(`${w}: missing ${k}`);
    if (!idOk.test(c.id || '')) problems.push(`${w}: bad id`); if (ids.has(c.id)) problems.push(`${w}: duplicate`); ids.add(c.id);
    if (!TYPES.includes(c.type)) problems.push(`${w}: bad type ${c.type}`); if (!SEV.includes(c.severity)) problems.push(`${w}: bad severity`);
    if (c.wired && !fs.existsSync(path.join(root, c.test.split(/[ #]/)[0]))) problems.push(`${w}: wired but test file missing: ${c.test}`);
  }
}
// seed lock: nothing in seeds/ may disappear, lose its wording, or drop severity.
const sdir = path.join(here, 'seeds'); let seeds = 0;
for (const f of fs.readdirSync(sdir)) {
  const s = read(path.join(sdir, f)); const wf = path.join(here, f);
  if (!fs.existsSync(wf)) { problems.push(`${f}: working file missing`); continue; }
  const w = read(wf); const byId = Object.fromEntries(w.criteria.map((c) => [c.id, c]));
  for (const c of s.criteria) {
    seeds++; const cur = byId[c.id];
    if (!cur) { problems.push(`${f}:${c.id}: seed criterion deleted`); continue; }
    if (!cur.statement.toLowerCase().includes(c.statement.toLowerCase().slice(0, 40))) problems.push(`${f}:${c.id}: seed statement changed`);
    if (SEV.indexOf(cur.severity) < SEV.indexOf(c.severity)) problems.push(`${f}:${c.id}: severity weakened`);
  }
}
const floor = ['PAR-01', 'PAR-14', 'SRC-01', 'SRC-04', 'DES-01', 'DES-05', 'DAW-01', 'DAW-25'];
const all = new Set(files.flatMap((f) => read(path.join(here, f)).criteria.map((c) => c.id)));
for (const id of floor) if (!all.has(id)) problems.push(`floor criterion missing: ${id}`);
console.log(`criteria: ${files.length} files, ${total} criteria, ${seeds} seed criteria locked, ${problems.length} problems`);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
