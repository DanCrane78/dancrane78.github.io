// usage: node tools/choir-samples/fetch.mjs <epic-choir-source-dir> <out-dir>
// reads the downloaded epic-choir pack (keep its LICENSE / ATTRIBUTION.txt / SOURCE.json beside it), picks one trimmed sustain per part+vowel,
// transcodes with ffmpeg to mono 32 kbps opus-in-ogg, writes chunks + updates choir/samples/manifest.json with bytes and sha256.
// never run on first load, never commit the source pack (~740 MB). not run in CI: the source is fetched by hand.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const [src, out] = process.argv.slice(2); if (!src || !out) { console.error('usage: fetch.mjs <source-dir> <out-dir>'); process.exit(2); }
const mf = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../choir/samples/manifest.json'), m = JSON.parse(fs.readFileSync(mf, 'utf8')); fs.mkdirSync(path.join(out, 'chunks'), { recursive: true });
const all = fs.readdirSync(src, { recursive: true }).map(String).filter((f) => /\.(wav|flac|ogg)$/i.test(f));
for (const name of Object.keys(m.chunks)) { const [part, vowel] = name.split('-'); const hit = all.find((f) => f.toLowerCase().includes(part) && f.toLowerCase().includes(vowel)); if (!hit) { console.error('missing source for', name); continue; }
  const dst = path.join(out, m.chunks[name].file); execFileSync('ffmpeg', ['-y', '-i', path.join(src, hit), '-t', '6', '-ac', '1', '-ar', '32000', '-c:a', 'libopus', '-b:a', '32k', dst], { stdio: 'ignore' });
  const b = fs.readFileSync(dst); if (b.length > m.budget.perChunkBytesMax) throw new Error(`${name} over budget`); m.chunks[name].bytes = b.length; m.chunks[name].sha256 = crypto.createHash('sha256').update(b).digest('hex'); }
fs.writeFileSync(mf, JSON.stringify(m, null, 1)); console.log('done; copy ATTRIBUTION/LICENSE/SOURCE.json into choir/samples/ and commit only the chunks that fit the budget');
