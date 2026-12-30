// draft., timing the words: one tap a line, then the line lights up on the pad and can still be rewritten. node stitch/tests/drafttime.e2e.js [phone|laptop]
const { go, run, wav, until, sleep } = require('./lib.js'), fs = require('fs'), path = require('path');
const n = process.argv[2] === 'laptop' ? 'laptop' : 'phone', [width, height] = n === 'phone' ? [390, 664] : [1280, 800], touch = n === 'phone';
run('drafttime ' + n, async ({ t, base, phone, tmp }) => {
  const p = await phone({ viewport: { width, height }, hasTouch: touch, isMobile: touch }); p.setDefaultTimeout(9000);
  await p.goto(base + '/draft/'); await p.waitForSelector('main textarea');
  const b = x => p.getByRole('button', { name: x, exact: true }), line = i => p.locator('main textarea').nth(i), T = '.app-time', tap = p.locator('[data-tap]');
  const shot = x => process.env.SHOT ? p.screenshot({ path: process.env.SHOT + n + '-' + x + '.png' }) : 0;
  const words = ['[verse 4 bars]', 'walking home tonight', 'under the light', 'nothing left to say', 'my friend'];
  await line(0).fill(words[0]); for (const w of words.slice(1)) { await p.keyboard.press('Enter'); await p.keyboard.type(w) }
  await go(p, 'time the words.'); t('no beat: it says so, with a way to add one', await b('add your beat.').isVisible());
  const f = path.join(tmp, 'beat.wav'); fs.writeFileSync(f, wav(12)); await p.setInputFiles('input[aria-label="choose your beat"]', f); await until(p, () => /beat\.wav/.test(document.body.innerText), 20000); await sleep(1200);
  await go(p, 'time the words.'); await tap.waitFor(); t('one big button, and it says start', await tap.innerText() === 'start.' && /walking home/.test(await p.innerText('[data-now]')), await p.innerText(T));
  t('the button is on the screen without scrolling, and big', await tap.evaluate(e => { const r = e.getBoundingClientRect(); return r.height >= 100 && r.top >= 0 && r.bottom <= innerHeight }), await tap.boundingBox()); await shot('start');
  const press = () => touch ? tap.tap() : tap.click();
  await press(); await until(p, () => /^tap/.test(document.querySelector('[data-tap]').innerText)); await sleep(900); const at = []; const t0 = Date.now();
  for (let i = 0; i < 4; i++) { if (i) await sleep(1400); at.push((Date.now() - t0) / 1000); await press(); if (i === 0) { await sleep(60); t('it moves to the next line', /under the light/.test(await p.innerText('[data-now]')), await p.innerText('[data-now]')); await shot('tap') } }
  await until(p, () => /all timed/.test(document.querySelector('.app-time').innerText)); const got = await p.evaluate(() => 0) || await (async () => { await b('go to the pad.').click(); return p.evaluate(() => [...document.querySelectorAll('main textarea')].map(e => (/timed at (\d+):(\d+)/.exec(e.getAttribute('aria-label')) || []).slice(1).map(Number)).filter(x => x.length).map(x => x[0] * 60 + x[1])) })();
  t('four taps, four lines timed, in order', got.length === 4 && got.every((x, i) => !i || x >= got[i - 1]) && Math.abs(got[3] - got[0] - (at[3] - at[0])) < 1.2, [got, at]);
  t('and the beat stops by itself', await p.evaluate(() => !document.querySelector('[data-lit]')));
  await go(p, 'time the words.'); t('all done: the button plays it back', await tap.innerText() === 'play it back.'); await press();
  const litIs = i => until(p, i => { const e = [...document.querySelectorAll('main textarea')][i]; return !!e.closest('[data-lit]') && document.querySelectorAll('[data-lit]').length === 1 }, 9000, i).then(() => true, () => false);
  t('on the pad, the first line lights up when it comes', await litIs(1)); await shot('lit');
  await p.addScriptTag({ path: path.join(__dirname, '../../stitch-src/node_modules/axe-core/axe.min.js') }); const low = await p.evaluate(async () => (await axe.run(document.querySelector('main'), { runOnly: ['color-contrast'] })).violations.flatMap(v => v.nodes.map(x => x.html.slice(0, 90)))); t('the lit line reads', !low.length, low); t('then the next', await litIs(2));
  await line(2).click(); await p.keyboard.press('End'); await p.keyboard.type(' of the moon'); t('you can rewrite the lit line as it plays', await line(2).inputValue() === 'under the light of the moon' && await line(2).evaluate(e => document.activeElement === e), await line(2).inputValue());
  t('the line keeps its time', /timed at/.test(await line(2).getAttribute('aria-label'))); t('and the light carries on, with your cursor left where it was', await litIs(3) && await line(2).evaluate(e => document.activeElement === e)); await shot('edit');
  await until(p, () => /(^|\n)saved\./.test(document.body.innerText)); await p.reload(); await p.waitForSelector('main textarea'); await sleep(500); t('kept: the new words and every time', await line(2).inputValue() === 'under the light of the moon' && await p.locator('main textarea[aria-label*="timed at"]').count() === 4);
  for (const w of touch ? [320, 390] : [1280]) { await p.setViewportSize({ width: w, height: 568 }); await go(p, 'time the words.'); await sleep(200); t(w + ': nothing slides sideways', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.app-time button')].every(e => e.getBoundingClientRect().right <= innerWidth))) }
});
