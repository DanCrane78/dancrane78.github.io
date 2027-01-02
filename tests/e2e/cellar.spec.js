// regression guard (issue 100): cellar six (tear sub family) chosen through the real ui (shared dropdown, then arrows) must sound at the real output on a plain tap, no record step.
// this is chromium's output level, not an iphone speaker: dan's phone is the final proof.
const { test, expect } = require('@playwright/test');
const TEE = () => { const tap = new WeakMap(); window.__tapLevel = () => { let m = 0; for (const a of window.__taps || []) { const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); for (const v of d) m = Math.max(m, Math.abs(v)); } return m; };
  const orig = AudioNode.prototype.connect; AudioNode.prototype.connect = function (dst, ...r) { if (typeof AudioDestinationNode !== 'undefined' && dst instanceof AudioDestinationNode && !tap.has(this)) { const a = this.context.createAnalyser(); a.fftSize = 2048; orig.call(this, a); tap.set(this, a); (window.__taps ||= []).push(a); } return orig.call(this, dst, ...r); }; };
const play = async (page) => { const b = page.getByTestId('pad-0'); await b.evaluate((n) => n.scrollIntoView({ block: 'center', behavior: 'instant' })); const r = await b.boundingBox(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down();
  await expect.poll(() => page.evaluate(() => window.__tapLevel?.() || 0), { timeout: 10000 }).toBeGreaterThan(0.01); await page.mouse.up(); };
test('cellar six: chosen from the shared dropdown, first plain tap sounds at the output', async ({ page }) => {
  await page.addInitScript(TEE); await page.goto('/tear/'); await page.getByTestId('pad-0').waitFor();
  await page.getByTestId('pick-preset-button').click(); await page.getByTestId('pick-preset-list').getByRole('option', { name: /cellar six/i }).click();
  await expect(page.getByTestId('preset-name')).toContainText(/cellar six/i); await expect(page.getByTestId('record')).toHaveAttribute('data-state', 'idle'); await play(page); });
test('cellar six: reached with the arrows after another preset, still sounds', async ({ page }) => {
  await page.addInitScript(TEE); await page.goto('/tear/'); await page.getByTestId('pad-0').waitFor();
  await page.getByTestId('pick-preset-button').click(); await page.getByTestId('pick-preset-list').getByRole('option', { name: /cellar six/i }).click(); await page.getByTestId('preset-next').click(); await expect(page.getByTestId('preset-name')).not.toContainText(/cellar six/i);
  await page.getByTestId('preset-prev').click(); await expect(page.getByTestId('preset-name')).toContainText(/cellar six/i); await play(page); });
test('thread rope: chosen from the shared dropdown, first plain tap sounds at the output', async ({ page }) => {
  await page.addInitScript(TEE); await page.goto('/thread/'); await page.getByTestId('pad-0').waitFor();
  await page.getByTestId('pick-preset-button').click(); await page.getByTestId('pick-preset-list').getByRole('option', { name: /rope/i }).first().click();
  await expect(page.getByTestId('preset-name')).toContainText(/rope/i); await expect(page.getByTestId('record')).toHaveAttribute('data-state', 'idle'); await play(page); });
test('thread rope: reached with the arrows after another preset, still sounds', async ({ page }) => {
  await page.addInitScript(TEE); await page.goto('/thread/'); await page.getByTestId('pad-0').waitFor();
  await page.getByTestId('pick-preset-button').click(); await page.getByTestId('pick-preset-list').getByRole('option', { name: /rope/i }).first().click(); await page.getByTestId('preset-next').click(); await page.getByTestId('preset-prev').click();
  await expect(page.getByTestId('preset-name')).toContainText(/rope/i); await play(page); });
