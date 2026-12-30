// the home screen pictures: dep.'s icon (one light) and draft song.'s (one torn page), the padded ones android crops, and the opening screens iphones show. node stitch-src/icons.js (only when a mark changes)
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), ROOT = path.resolve(__dirname, '..');
const logo = fs.readFileSync(path.join(ROOT, 'stitch/logo.svg'), 'utf8'), dep = fs.readFileSync(path.join(ROOT, 'stage/icon.svg'), 'utf8'), draft = fs.readFileSync(path.join(ROOT, 'draft/icon.svg'), 'utf8');
// iphones since the 8, upright, in css pixels and how many dots to each. older or newer ones open on the plain colour
const SCREENS = [[440, 956, 3], [430, 932, 3], [420, 912, 3], [402, 874, 3], [393, 852, 3], [390, 844, 3], [428, 926, 3], [414, 896, 3], [414, 896, 2], [375, 812, 3], [375, 667, 2]];
const MARKS = { draft: [draft.replace(/#e8e2d8/gi, '~').replace(/#231a15/gi, '#e8e2d8').replace(/~/g, '#231a15'), '#231a15'], stitch: [logo, '#e8e2d8'], dep: [dep, '#231a15'] };
const links = k => SCREENS.map(([w, h, d]) => `<link rel="apple-touch-startup-image" media="(device-width:${w}px) and (device-height:${h}px) and (-webkit-device-pixel-ratio:${d}) and (orientation:portrait)" href="/stitch/splash/${k}-${w}x${h}-${d}.png">`).join('');
module.exports = { SCREENS, links };
if (require.main === module) (async () => {
  const b = await chromium.launch(), shot = async (svg, bg, w, h, size, out, dpr = 1) => { const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }); await p.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:${bg}"><img style="width:${size}px;height:${size}px" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}">`); await p.waitForFunction(() => document.images[0].complete); await p.screenshot({ path: path.join(ROOT, out) }); await p.close() };
  const small = fs.readFileSync(path.join(ROOT, 'stage/icon-small.svg'), 'utf8'), padded = fs.readFileSync(path.join(ROOT, 'stage/icon-maskable.svg'), 'utf8');
  await shot(small, '#231a15', 32, 32, 32, 'stage/icon-32.png');
  for (const n of [180, 192, 512]) await shot(dep, '#231a15', n, n, n, `stage/icon-${n}.png`);
  for (const n of [192, 512]) await shot(padded, '#231a15', n, n, n, `stage/icon-maskable-${n}.png`);
  for (const n of [180, 192, 512]) await shot(draft, '#e8e2d8', n, n, n, `draft/icon-${n}.png`);
  for (const n of [192, 512]) { await shot(draft, '#e8e2d8', n, n, n * .8, `draft/icon-maskable-${n}.png`); await shot(logo, '#e8e2d8', n, n, n * .84, `stitch/icon-maskable-${n}.png`) }
  fs.mkdirSync(path.join(ROOT, 'stitch/splash'), { recursive: true });
  for (const [k, [svg, bg]] of Object.entries(MARKS)) for (const [w, h, d] of SCREENS) await shot(svg, bg, w, h, 120, `stitch/splash/${k}-${w}x${h}-${d}.png`, d);
  await b.close();
})();
