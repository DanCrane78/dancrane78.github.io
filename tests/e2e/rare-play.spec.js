// parity+design chunk smoke: forest, thread, steps, turbulence drawings are playable by hand through the one shared drawing-play (drag moves the two main macros, a touch sounds a pad).
const { test, expect } = require('@playwright/test');
const PAIRS = { forest: ['wind', 'energy'], thread: ['position', 'tension'], steps: ['focus', 'morph'], turbulence: ['drive', 'iter'] };
for (const [name, [xk, yk]] of Object.entries(PAIRS)) test(`rare-play ${name}: dragging the drawing moves its macros and a touch sounds`, async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); await page.goto(`/${name}/`);
  const D = page.getByTestId(`${name}-graphic`); await D.scrollIntoViewIfNeeded(); await expect(D).toHaveAttribute('data-playable', 'true');
  const x = page.getByTestId(`p-${xk}`), y = page.getByTestId(`p-${yk}`); const b = await D.boundingBox(); const read = async () => [+(await x.inputValue()), +(await y.inputValue())];
  await page.mouse.move(b.x + b.width * 0.1, b.y + b.height * 0.85); await page.mouse.down(); const a = await read();
  await page.mouse.move(b.x + b.width * 0.9, b.y + b.height * 0.15, { steps: 5 }); const mid = await read(); await page.mouse.up();
  expect(mid[0]).toBeGreaterThan(a[0]); expect(mid[1]).toBeGreaterThan(a[1]);
  await page.waitForFunction((n) => !!window['__' + n]?.engine, name); await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.5); await page.mouse.down();
  await expect.poll(async () => page.evaluate((n) => window['__' + n].shell.root.querySelectorAll('[data-pad][aria-pressed="true"]').length, name)).toBeGreaterThan(0); await page.mouse.up();
  expect(errors).toEqual([]); });
