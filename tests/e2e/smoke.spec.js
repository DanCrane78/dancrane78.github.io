const { test, expect } = require('@playwright/test'); const fs = require('fs'); const path = require('path');
const { PAPER_LIVE, LOCAL_ROUTES } = require('./routes');
const shots = path.resolve(__dirname, '../out/screenshots'); fs.mkdirSync(shots, { recursive: true });
const slug = (s) => s.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '');
async function loadClean(page, url) {
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/i.test(m.text())) errors.push(m.text()); });
  const r = await page.goto(url, { waitUntil: 'domcontentloaded' }); expect(r.status()).toBeLessThan(400); await page.waitForLoadState('load'); return errors;
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
for (const route of LOCAL_ROUTES) test(`smoke local ${route}: loads, no console errors, no horizontal overflow, screenshot`, async ({ page }, info) => {
  const errors = await loadClean(page, route); await expect(page.locator('body')).toBeVisible();
  expect(await overflow(page), 'horizontal overflow px').toBeLessThanOrEqual(0); expect(errors).toEqual([]);
  await page.screenshot({ path: path.join(shots, `${slug(route)}-${info.project.name}.png`), fullPage: false });
});
// paper live: external, version 0.33.0 is the base, smoke only. its engine is not touched or driven. BUG-001 (blank version) is a later chunk: recorded, not asserted.
test('smoke paper live: route answers, renders, no page errors, screenshot (no engine interaction)', async ({ page }, info) => {
  test.skip(!!process.env.OFFLINE, 'OFFLINE set: external paper route not reachable from this runner'); const errors = [];
  page.on('pageerror', (e) => errors.push(String(e))); const r = await page.goto(PAPER_LIVE, { waitUntil: 'domcontentloaded', timeout: 45000 });
  expect(r.status()).toBe(200); await page.waitForLoadState('load'); await expect(page.locator('body')).toBeVisible(); expect((await page.title()).length).toBeGreaterThan(0);
  expect(errors).toEqual([]); await page.screenshot({ path: path.join(shots, `paper-live-${info.project.name}.png`) });
  const text = await page.locator('body').innerText(); info.annotations.push({ type: 'known-bug', description: `BUG-001 paper version string: ${/version\s+\d/i.test(text) ? 'present on landing text' : 'not in landing text (BUG-001 blank version in about, known, later chunk, not asserted)'}` });
});
