// moves the offline version on when anything it saves has changed. run it last, before a commit: node stitch-src/stamp.js
const fs = require('fs'), path = require('path'), crypto = require('crypto'), ROOT = path.resolve(__dirname, '..'), F = path.join(ROOT, 'studio-sw.js');
const sum = () => { const sw = fs.readFileSync(F, 'utf8'), h = crypto.createHash('sha256'); h.update(sw.replace(/^const (C|SUM)=.*$/gm, '')); for (const f of eval(sw.match(/const CORE=(\[[^\]]*\])/)[1])) { const p = path.join(ROOT, f.endsWith('/') ? f + 'index.html' : f); h.update(f); if (fs.existsSync(p)) h.update(fs.readFileSync(p)) } return h.digest('hex').slice(0, 16) };
const was = () => fs.readFileSync(F, 'utf8').match(/^const SUM='(.*)'/m)[1];
module.exports = { sum, was };
if (require.main === module) { const n = sum(); if (n === was()) console.log('nothing the offline copy keeps has changed.'); else { let v; fs.writeFileSync(F, fs.readFileSync(F, 'utf8').replace(/dc-studio-v(\d+)/, (_, x) => 'dc-studio-v' + (v = +x + 1)).replace(/^const SUM='.*'/m, `const SUM='${n}'`)); console.log('offline version ' + v + '.') } }
