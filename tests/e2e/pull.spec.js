// the shared pull-the-drawing control on tear and choir: dragging the drawing moves the same params the sliders move.
const { test, expect } = require('@playwright/test');
async function drag(page, id, from, to) { const b = await page.getByTestId(id).boundingBox(); await page.mouse.move(b.x + b.width * from[0], b.y + b.height * from[1]); await page.mouse.down(); await page.mouse.move(b.x + b.width * to[0], b.y + b.height * to[1], { steps: 4 }); await page.mouse.up(); }
test('tear: pulling the drawing moves cutoff and squelch, and the sliders follow', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); await page.goto('/tear/'); await page.getByTestId('tear-graphic').scrollIntoViewIfNeeded();
  const c0 = await page.evaluate(() => window.__tear.params.cutoff), r0 = await page.evaluate(() => window.__tear.params.res);
  await drag(page, 'tear-graphic', [0.5, 0.9], [0.95, 0.1]);
  const p = await page.evaluate(() => window.__tear.params); expect(p.cutoff).toBeGreaterThan(c0 > 1500 ? c0 : 1500); expect(p.res).toBeGreaterThan(0.85); expect(r0).not.toBe(p.res);
  expect(+(await page.getByTestId('p-res').inputValue())).toBeGreaterThan(0.85); await expect(page.getByTestId('tear-graphic')).toHaveAttribute('data-pullable', 'true');
  await page.getByTestId('tear-graphic').focus(); await page.keyboard.press('ArrowDown'); expect((await page.evaluate(() => window.__tear.params.cutoff))).toBeLessThan(p.cutoff); expect(errors).toEqual([]); });
test('choir: pulling the arches moves vowel and singers', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); await page.goto('/choir/'); await page.getByTestId('choir-graphic').scrollIntoViewIfNeeded();
  await drag(page, 'choir-graphic', [0.5, 0.5], [0.97, 0.03]);
  const p = await page.evaluate(() => window.__choir.params); expect(p.vowel).toBeGreaterThan(3.7); expect(p.size).toBe(8); expect(errors).toEqual([]); });
