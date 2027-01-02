// smoke: nav lists every built instrument (none disabled), header + title carry the right name, no banned wording, existing routes load.
const { test, expect } = require('@playwright/test');
const NAMES = { tear: 'tear.', choir: 'choir.', paper: 'paper.', timber: 'split wood.', forest: 'forest.', thread: 'thread.', steps: 'steps.', turbulence: 'turbulence.', stone: 'stone.', hollow: 'hollow.', scissors: 'scissors.', patchwork: 'patchwork.' };
for (const [id, label] of Object.entries(NAMES)) test(`livefix ${id}: nav complete, name right, wording clean`, async ({ page }) => {
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`/${id}/`); await page.getByTestId(id === 'patchwork' ? 'add-button' : 'pad-0').or(page.getByTestId('chord-0')).first().waitFor({ timeout: 15000 });
  const nav = page.locator('nav.ik-switch'); await expect(nav.locator('a')).toHaveCount(12); await expect(nav.locator('[aria-disabled]')).toHaveCount(0);
  await expect(nav.locator('a[aria-current=page]')).toHaveText(label);
  expect((await page.title()).toLowerCase()).toContain(label.replace('.', ''));
  const text = (await page.locator('body').innerText()).toLowerCase();
  for (const bad of ['no wrong notes', 'staging only', 'not live']) expect(text).not.toContain(bad);
  if (id !== 'timber') expect(text).not.toMatch(/\btimber\b/); else expect(text.replace(/\bmaterial\b.*$/m, '')).not.toMatch(/\btimber\b/);
  expect(errs).toEqual([]); });
for (const r of ['/', '/beta/', '/bass/', '/tonight/']) test(`livefix existing route ${r} loads`, async ({ page }) => { const res = await page.goto(r); expect(res.status()).toBeLessThan(400); });
