// timing the words: the tap buttons always do something, the beat sits by the words, and slowed down never follows you. node stage/tests/timing.e2e.js phone|laptop
const { run, wav, until, sleep, DB } = require('../../stitch/tests/lib.js');
const S = { phone: [390, 844], laptop: [1280, 800] };
const n = S[process.argv[2]] ? process.argv[2] : 'phone';
run('timing ' + n, async ({ base, phone, t: ok }) => {
  const [width, height] = S[n], touch = n === 'phone', p = await phone({ viewport: { width, height }, hasTouch: touch, isMobile: touch }); p.setDefaultTimeout(8000);
  await p.goto(base + '/stage/'); await until(p, () => !document.querySelector('#welcome').hidden, 20000); await p.click('#wSkip');
  { const e = Date.now() + 40000; while (!(await DB.all(p, 'dc-stage', 'songs')).some(s => s.demo) && Date.now() < e) await sleep(300) } await sleep(1200);
  await p.setInputFiles('#file', { name: 'own.wav', mimeType: 'audio/wav', buffer: wav(60, 120, 60) });
  { const e = Date.now() + 20000; while (!(await DB.all(p, 'dc-stage', 'songs')).some(s => s.name === 'own') && Date.now() < e) await sleep(200) } await sleep(900);
  await p.click('#tb-song'); await p.selectOption('#songSel', { label: 'own' }); await p.fill('#lyrText', Array.from({ length: 8 }, (_, i) => '1: line number ' + (i + 1)).join('\n')); await p.click('#lyrUse'); await sleep(300);
  const T = () => p.evaluate(() => [...document.querySelectorAll('#lineList .t')].map(e => e.textContent === 'not timed' ? null : e.textContent.split(':').reduce((a, x) => a * 60 + parseFloat(x), 0)));
  const hit = async b => { await p[touch ? 'tap' : 'click'](b || '#tapBtn'); return p.evaluate(() => __dep.pos()) }, label = () => p.textContent('#tapBtn');
  ok('stopped, the big button is on and says start', !(await p.isDisabled('#tapBtn')) && await label() === 'start', await label());
  await hit(); await until(p, () => __dep.at.play && __dep.pos() > .9, 9000);
  ok('pressing it starts the song and times nothing yet', (await T()).every(t => t == null) && /tap/.test(await label()), JSON.stringify(await T()));
  const a = await hit(), t1 = (await T())[0]; ok('the next tap times line one where the song is', t1 != null && Math.abs(t1 - a) < .3, t1 + ' at ' + a);
  await p.click('#syncGo'); await until(p, () => !__dep.at.play); await p.click('#sPlay'); await until(p, () => __dep.at.play, 9000); await sleep(1500);
  ok('play says stop while it plays', /stop/.test(await p.textContent('#sPlay')), await p.textContent('#sPlay'));
  ok('and the big button says tap', /tap/.test(await label()), await label());
  const b = await hit('#tapB'), t2 = (await T())[1]; ok('play, then tap: the next line is timed, for who you tapped', t2 != null && Math.abs(t2 - b) < .3 && (await p.inputValue('#lyrText')).split('\n')[1].startsWith('2:'), t2 + ' at ' + b);
  await sleep(500); const c = await hit(), t3 = (await T())[2]; ok('and carries on down the words', t3 != null && Math.abs(t3 - c) < .3, t3 + ' at ' + c);
  const g = await p.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(); return { gap: r('#syncNow').top - r('#sBeats').bottom, all: r('#tapBtn').bottom - r('#sBeats').top, wide: document.documentElement.scrollWidth - innerWidth } });
  ok('beat, words and tap sit together', g.gap >= 0 && g.gap < 40 && g.all < 260 && g.wide <= 0, JSON.stringify(g));
  await p.click('#tSong [data-r=".5"]'); await sleep(500); ok('half speed is on', await p.evaluate(() => __dep.at.rate) === .5);
  await p.click('#syncGo'); await sleep(300); await p.click('#tb-set'); await p.click('#tb-song'); await p.click('#sPlay'); await until(p, () => __dep.at.play, 9000); await sleep(500);
  ok('leave and come back: full speed again', await p.evaluate(() => __dep.at.rate) === 1 && await p.getAttribute('#sp1', 'aria-pressed') === 'true');
  ok('nothing said about the sound while it is as it was made', await p.isHidden('#sWhy'));
  await p.click('#tmDn'); await p.click('#tmDn'); ok('its saved speed changed: said by play, with a way back', /98% speed/.test(await p.textContent('#sWhyT')) && await p.isVisible('#sWhyB'), await p.textContent('#sWhyT'));
  await p.evaluate(() => document.querySelector('.deck').scrollIntoView()); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + n + '-why.png' });
  await p.click('#sWhyB'); await sleep(400); ok('one press puts it back', await p.isHidden('#sWhy') && await p.textContent('#tmOut') === '100%' && await p.evaluate(() => __dep.at.tempo) === 1);
  const wave = () => p.evaluate(() => document.querySelector('#sWcv').toDataURL().length + document.querySelector('#sWcv').toDataURL().slice(-4000)), w1 = await wave(); await sleep(1500); ok('the playing line still moves along the wave', await wave() !== w1);
  // the sound's clock made to run at 80%, as it does when a laptop can't fill the buffer in time
  await p.evaluate(() => { const P = BaseAudioContext.prototype, g = Object.getOwnPropertyDescriptor(P, 'currentTime').get; let z = null; Object.defineProperty(P, 'currentTime', { configurable: true, get() { const c = g.call(this); if (z == null) z = c; return z + (c - z) * .8 } }) });
  await until(p, () => /broke up/.test(document.querySelector('#sWhyT').textContent) && !document.querySelector('#sWhy').hidden, 14000).then(() => ok('falling behind is said on the page', true), () => ok('falling behind is said on the page', false));
  if (process.env.SHOT) await p.evaluate(() => document.querySelector('.deck').scrollIntoView()).then(() => p.screenshot({ path: process.env.SHOT + n + '.png' }));
});
