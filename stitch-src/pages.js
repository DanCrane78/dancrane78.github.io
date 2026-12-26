// gathers just the stitch song. pages into a folder for cloudflare pages. node pages.js <empty folder>
// the visit counter is left out there: diagnostics are opt-in for the people trying it.
// production (main) is only gathered when github's gate has passed, in both browsers, on this very commit. no answer means no.
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const GATES = ['gate (chromium)', 'gate (webkit)'];
async function gated(sha, ask = fetch) {
  let r; try { r = await ask('https://api.github.com/repos/DanCrane78/dancrane78.github.io/commits/' + sha + '/check-runs?per_page=100', { headers: { accept: 'application/vnd.github+json', 'user-agent': 'stitch-song-build' } }) } catch (e) { return 'github didn\'t answer, so the gate can\'t be checked.' }
  if (!r.ok) return 'github answered ' + r.status + ', so the gate can\'t be checked.';
  const runs = ((await r.json()).check_runs || []).filter(c => c.app && c.app.slug === 'github-actions');
  for (const g of GATES) { const last = runs.filter(c => c.name === g).sort((a, b) => b.id - a.id)[0]; if (!last) return g + ' has not run on this commit.'; if (last.status !== 'completed') return g + ' has not finished.'; if (last.conclusion !== 'success') return g + ' is shut.' }
  return '';
}
function gather(OUT, sha) {
  const site = path.join(OUT, 'site'), copy = (f, to) => fs.cpSync(path.join(ROOT, f), path.join(to || site, f), { recursive: true, filter: s => !/(^|\/)(tests|node_modules|README\.md)$/.test(s) });
  fs.mkdirSync(site, { recursive: true });
  for (const f of ['stage', 'draft', 'take', 'ident', 'sleeve', 'press', 'next', 'stitch', 'fonts', 'studio-sw.js', 'studio-midi.js', 'crumbs-access.js', 'favicon.ico', 'favicon.svg', 'favicon-32.png', 'site.css', '404.html']) copy(f);
  copy('functions', OUT);
  fs.writeFileSync(path.join(site, 'stats.js'), '/* no visit counter on this copy */\n');
  fs.writeFileSync(path.join(site, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  /* which build this is: after the date, wherever the version shows, and in the name of the offline copy, so a new build or a rollback reaches phones that have been here before */
  const id = /^[0-9a-f]{7,40}$/.test(sha || '') ? sha.slice(0, 7) : ''; if (!id) return;
  for (const [f, re, to] of [['stitch/bar.js', /(beta \d+\.\d+\. \d{1,2} [a-z]+ 20\d\d\.)/g, '$1 build ' + id + '.'], ['stitch/evaluators/index.html', /(beta \d+\.\d+\. \d{1,2} [a-z]+ 20\d\d\.)/g, '$1 build ' + id + '.'], ['stitch/index.html', /(beta \d+\.\d+\. \d{1,2} [a-z]+ 20\d\d\.)/g, '$1 build ' + id + '.'], ['studio-sw.js', /(const C='dc-studio-v\d+)'/g, "$1-" + id + "'"]]) {
    const p = path.join(site, f), was = fs.readFileSync(p, 'utf8'), now = was.replace(re, to); if (was === now) throw new Error('nowhere to put the build in ' + f); fs.writeFileSync(p, now) }
}
module.exports = { gated, gather };
if (require.main === module) (async () => {
  const OUT = path.resolve(process.argv[2] || ''), sha = process.env.CF_PAGES_COMMIT_SHA; if (!process.argv[2] || (fs.existsSync(OUT) && fs.readdirSync(OUT).length)) { console.error('give it an empty folder.'); process.exit(1) }
  if (process.env.CF_PAGES && process.env.CF_PAGES_BRANCH === 'main') { const no = await gated(sha); if (no) { console.error('not going to production: ' + no); process.exit(1) } console.log('the gate is open for ' + sha + '.') }
  gather(OUT, sha);
})().catch(e => { console.error(e); process.exit(1) });
