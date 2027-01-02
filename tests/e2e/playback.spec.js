// playback rule (issue 100, dan iphone test of 0225e9d): every instrument and every panel makes sound on the FIRST plain tap, with no record, arm, beat import or setup.
// the level is measured at the real output: connect() into the AudioDestinationNode is teed into an analyser, so a silent master fails this test
// even when the worklet reports a level. taps are real mouse/touch input, not synthetic events.
const { test, expect } = require('@playwright/test'); const { INSTRUMENT_ROUTES } = require('./routes');
test.use({ launchOptions: { executablePath: process.env.CHROMIUM || undefined, args: [] } }); // no autoplay override: chromium must see a real gesture, like safari does
const TEE = () => { const tap = new WeakMap(); window.__tapLevel = () => { let m = 0; for (const a of window.__taps || []) { const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); for (const v of d) m = Math.max(m, Math.abs(v)); } return m; };
  setInterval(() => { window.__tapMax = Math.max(window.__tapMax || 0, window.__tapLevel()); }, 15); const orig = AudioNode.prototype.connect; AudioNode.prototype.connect = function (dst, ...r) { if (typeof AudioDestinationNode !== 'undefined' && dst instanceof AudioDestinationNode && !tap.has(this)) { const a = this.context.createAnalyser(); a.fftSize = 2048; orig.call(this, a); tap.set(this, a); (window.__taps ||= []).push(a); } return orig.call(this, dst, ...r); }; };
const padId = (name) => (name === 'paper' ? 'chord-0' : 'pad-0');
// re-measure before pressing: hover help in the dock can shift the pads on a small phone
async function tap(page, id) { const b = page.getByTestId(id); await b.evaluate((n) => n.scrollIntoView({ block: 'center', behavior: 'instant' })); let r = await b.boundingBox(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(150); r = await b.boundingBox(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.evaluate(() => { window.__tapMax = 0; }); await page.mouse.down(); return async () => page.mouse.up(); }
async function heard(page) { await expect.poll(() => page.evaluate(() => window.__tapMax || 0), { timeout: 10000, message: 'output level at the destination' }).toBeGreaterThan(0.005);
  const s = await page.evaluate(() => window.__ikAudioUnlock.audioState()); expect(s.contexts).toContain('running'); expect(s.status).toBe('on'); }
for (const [name, route] of Object.entries(INSTRUMENT_ROUTES)) test(`playback ${name}: first plain tap, no record, context running, real output not silent, sound-on state shown`, async ({ page }) => {
  await page.addInitScript(TEE); const errors = []; page.on('pageerror', (e) => errors.push(String(e))); await page.goto(route); await page.getByTestId(padId(name)).waitFor({ timeout: 15000 });
  await expect(page.getByTestId('record')).toHaveAttribute('data-state', 'idle'); await expect(page.getByTestId('sound-state')).not.toHaveAttribute('data-state', 'on');
  const up = await tap(page, padId(name)); await heard(page); await expect(page.getByTestId('sound-state')).toHaveText('sound on.'); await up(); expect(errors).toEqual([]); });
const PANELS = ['shift', 'diffuse', 'space', 'chaos', 'tiles', 'magnet', 'throat', 'place'];
for (const p of PANELS) test(`playback panel ${p}: switched on, first tap on tear still sounds at the real output`, async ({ page }) => {
  await page.addInitScript(TEE); const errors = []; page.on('pageerror', (e) => errors.push(String(e))); await page.goto('/tear/'); await page.getByTestId('pad-0').waitFor({ timeout: 15000 });
  await page.getByTestId('rack-summary').click(); await page.getByTestId(`${p}-toggle`).click(); await expect(page.getByTestId(`${p}-toggle`)).toHaveAttribute('aria-pressed', 'true');
  const up = await tap(page, 'pad-0'); await heard(page); await up(); expect(errors).toEqual([]); });
test('playback: the sound button alone turns sound on with no pad pressed', async ({ page }) => { await page.addInitScript(TEE); await page.goto('/choir/'); await page.getByTestId('sound-state').click(); await expect.poll(() => page.evaluate(() => window.__ikAudioUnlock.audioState().status)).toBe('on'); });
