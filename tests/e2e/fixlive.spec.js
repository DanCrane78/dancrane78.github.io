const { test, expect } = require('@playwright/test');
const fs = require('fs'); const path = require('path');
const NAMES = { tear: 'tear', choir: 'choir', paper: 'paper', timber: 'split wood', forest: 'forest', thread: 'thread', steps: 'steps', turbulence: 'turbulence', stone: 'stone' };
const root = path.resolve(__dirname, '../..');
for (const [r, n] of Object.entries(NAMES)) test(`fix-live ${r}: header + title say ${n}, nav has 9 live links, none struck or disabled, current marked`, async ({ page }) => {
  await page.goto(`/${r}/`); await page.getByTestId('header-name').waitFor();
  await expect(page.getByTestId('header-name')).toHaveText(`${n}.`); expect(await page.title()).toContain(n);
  const nav = page.getByRole('navigation', { name: 'instruments' }); await expect(nav.locator('a')).toHaveCount(9); await expect(nav.locator('[aria-disabled]')).toHaveCount(0); await expect(nav.locator('span')).toHaveCount(0);
  await expect(nav.locator('a[aria-current=page]')).toHaveCount(1);
  expect(await nav.locator('a').evaluateAll((l) => l.map((a) => getComputedStyle(a).textDecorationLine))).toEqual(Array(9).fill('none'));
  const text = await page.locator('body').innerText(); expect(text.toLowerCase()).not.toContain('no wrong notes'); expect(text).not.toMatch(/staging only|not live|phone preview/i);
  if (r === 'timber') { expect(text.toLowerCase()).not.toContain('timber'); }
  else expect(text.toLowerCase()).not.toMatch(/\btimber\b/);
  if (!['paper', 'stone'].includes(r)) await expect(page.getByTestId('free')).toHaveText('in key.');
});
test('fix-live hub: nine links all split wood named, each route loads, no user copy with old wording', async ({ page, request }) => {
  await page.goto('/tonight/'); const t = (await page.locator('body').innerText()).toLowerCase();
  expect(t).toContain('split wood'); expect(t).not.toContain('timber'); expect(t).not.toMatch(/staging only|not live|phone preview/); expect(await page.title()).toBe('tonight.');
  const hrefs = await page.locator('#routes a').evaluateAll((l) => l.map((a) => a.href)); expect(hrefs.length).toBe(9);
  for (const h of hrefs) { const res = await request.get(h); expect(res.status(), h).toBe(200); }
  for (const p of ['/', '/beta/', '/bass/']) expect((await request.get(p)).status(), p).toBe(200);
});
test('fix-live source: no "no wrong notes" in shared modules or instrument sources', () => {
  const bad = []; for (const d of ['shared/inkseam', 'tear', 'choir', 'paper', 'timber', 'forest', 'thread', 'steps', 'turbulence', 'stone', 'tonight']) {
    const walk = (p) => fs.readdirSync(p, { withFileTypes: true }).forEach((e) => { const f = path.join(p, e.name); if (e.isDirectory()) return walk(f); if (!/\.(mjs|js|html)$/.test(e.name)) return; if (/no wrong notes/i.test(fs.readFileSync(f, 'utf8'))) bad.push(f); }); walk(path.join(root, d)); }
  expect(bad).toEqual([]);
});
