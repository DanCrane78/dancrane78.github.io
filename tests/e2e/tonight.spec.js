const { test, expect } = require('@playwright/test');
const ROUTES = ['tear', 'choir', 'paper', 'timber', 'forest', 'thread', 'steps', 'turbulence', 'stone'];
test('tonight hub: nine links, qr drawn, no errors', async ({ page }) => {
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('/tonight/');
  await expect(page.locator('#routes a')).toHaveCount(9);
  await expect(page.locator('#qr svg')).toBeVisible();
  await expect(page.locator('#url')).toContainText('/tonight/');
  expect(errs).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
for (const r of ROUTES) test(`tonight hub -> ${r} loads and pad starts audio`, async ({ page }) => {
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|manifest|404/.test(m.text())) errs.push(m.text()); });
  await page.goto('/tonight/'); await page.locator(`#routes a[href="../${r}/"]`).click(); await page.waitForURL(`**/${r}/`);
  await expect(page.locator('#root, body').first()).toBeVisible();
  const pad = page.getByTestId(r === 'paper' ? 'chord-0' : 'pad-0'); await pad.waitFor({ timeout: 15000 }); await pad.dispatchEvent('pointerdown', { pointerId: 1 });
  await page.waitForFunction((n) => (() => { const g = window['__' + n]; const l = g && (n === 'paper' ? g.level : g.engine && g.engine.level); return l > 0.02; })(), r, { timeout: 10000 });
  await pad.dispatchEvent('pointerup', { pointerId: 1 });
  expect(errs).toEqual([]);
});
