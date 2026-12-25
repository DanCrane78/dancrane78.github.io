// builds each tool here into its own folder at the site root: /draft/, /take/, /press/, /sleeve/, /next/
// npm run build            all of them        npm run build -- draft take    only those
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const here = __dirname, bin = n => path.join(here, 'node_modules/.bin', n), all = ['draft', 'take', 'press', 'sleeve', 'next'].filter(t => fs.existsSync(path.join(here, t, 'main.tsx')));
const want = process.argv.slice(2).length ? process.argv.slice(2) : all, out = process.env.OUT || path.resolve(here, '..');
for (const t of want) {
  const to = path.join(out, t); fs.mkdirSync(to, { recursive: true });
  execFileSync(bin('bun'), ['build', t + '/main.tsx', '--outfile', path.join(to, t + '.js'), '--minify', '--target', 'browser', '--define', 'process.env.NODE_ENV="production"'], { cwd: here, stdio: 'inherit' });
  execFileSync(bin('tailwindcss'), ['-i', t + '/theme.css', '-o', path.join(to, t + '.css'), '--minify'], { cwd: here, stdio: ['ignore', 'ignore', 'inherit'] });
}
