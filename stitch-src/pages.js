// gathers just the stitch song. pages into a folder for cloudflare pages. node pages.js <empty folder>
// the visit counter is left out there: diagnostics are opt-in for the people trying it.
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..'), OUT = path.resolve(process.argv[2] || '');
if (!process.argv[2] || (fs.existsSync(OUT) && fs.readdirSync(OUT).length)) { console.error('give it an empty folder.'); process.exit(1) }
const site = path.join(OUT, 'site'), copy = (f, to) => fs.cpSync(path.join(ROOT, f), path.join(to || site, f), { recursive: true, filter: s => !/(^|\/)(tests|node_modules|README\.md)$/.test(s) });
fs.mkdirSync(site, { recursive: true });
for (const f of ['stage', 'draft', 'take', 'ident', 'sleeve', 'press', 'next', 'stitch', 'fonts', 'studio-sw.js', 'studio-midi.js', 'crumbs-access.js', 'favicon.ico', 'favicon.svg', 'favicon-32.png', 'site.css', '404.html']) copy(f);
copy('functions', OUT);
fs.writeFileSync(path.join(site, 'stats.js'), '/* no visit counter on this copy */\n');
fs.writeFileSync(path.join(site, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
