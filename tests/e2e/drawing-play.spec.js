// parity+design chunk 4 smoke: every rack drawing is playable by hand (drag moves its two main macros), keyboard nudges, first tap still sounds, and no banned user-facing words.
const { test, expect } = require('@playwright/test');
const PAIRS = { shift: ['shift-hz', 'shift-mix'], diffuse: ['diffuse-macro', 'diffuse-mix'], space: ['space-size', 'space-decay'], chaos: ['chaos-rate', 'chaos-depth'], tiles: ['tiles-punch', 'tiles-weight'], magnet: ['magnet-memory', 'magnet-warmth'], throat: ['throat-vowel', 'throat-body'] };
const open = async (page, route) => { const errors = []; page.on('pageerror', (e) => errors.push(String(e))); await page.goto(route); await page.getByTestId('rack-summary').click(); return errors; };
for (const [name, [xid, yid]] of Object.entries(PAIRS)) test(`drawing-play ${name}: dragging the drawing moves its two macros, arrows nudge`, async ({ page }) => {
  const errors = await open(page, '/tear/'); const D = page.getByTestId(`${name}-drawing`); await D.scrollIntoViewIfNeeded(); await expect(D).toHaveAttribute('data-playable', 'true');
  const x = page.getByTestId(xid), y = page.getByTestId(yid); const b = await D.boundingBox(); const read = async () => [await x.inputValue(), await y.inputValue()];
  await page.mouse.move(b.x + b.width * 0.15, b.y + b.height * 0.8); await page.mouse.down(); await page.mouse.move(b.x + b.width * 0.15, b.y + b.height * 0.8); const a = await read();
  await page.mouse.move(b.x + b.width * 0.85, b.y + b.height * 0.2, { steps: 4 }); await page.mouse.up(); const z = await read();
  expect(+z[0]).toBeGreaterThan(+a[0]); expect(+z[1]).toBeGreaterThan(+a[1]);
  await D.focus(); await page.keyboard.press('ArrowLeft'); expect(+(await x.inputValue())).toBeLessThan(+z[0]); expect(errors).toEqual([]); });
test('drawing-play: routes load and carry no banned words (first-tap sound is covered by playback.spec)', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  for (const r of ['/', '/beta/', '/bass/', '/ident/', '/tonight/', '/tear/', '/choir/', '/paper/', '/forest/', '/thread/', '/steps/', '/turbulence/', '/stone/', '/timber/']) {
    const res = await page.goto(r); expect(res.status(), r).toBeLessThan(400); const t = (await page.locator('body').innerText()).toLowerCase();
    for (const w of ['no wrong notes', 'staging only', 'not live']) expect(t, `${r} ${w}`).not.toContain(w); if (r !== '/timber/' && r !== '/ident/' && r !== '/' && r !== '/beta/' && r !== '/bass/') expect(t, `${r} timber`).not.toMatch(/\btimber\b/); }
  expect(errors).toEqual([]); });
