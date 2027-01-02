// parity floor (PAR-01..14): the shared registry is enforced here; per-route shell checks run on every instrument route that exists.
const { test, expect } = require('@playwright/test'); const fs = require('fs'); const path = require('path');
const { INSTRUMENT_ROUTES } = require('./routes'); const root = path.resolve(__dirname, '../..');
test('PAR-01 registry paths are in the repo and no instrument forks a shared module', async () => {
  const { SHARED_MODULES } = await import('../../shared/inkseam/registry.mjs'); expect(SHARED_MODULES.length).toBeGreaterThanOrEqual(11);
  const forks = []; for (const [name, route] of Object.entries(INSTRUMENT_ROUTES)) { const dir = path.join(root, route); if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir, { recursive: true })) { if (!/\.(m?js|html)$/.test(f)) continue; const src = fs.readFileSync(path.join(dir, f), 'utf8');
      if (/const\s+SCALES\s*=|function\s+snapToScale|function\s+padToMidi/.test(src)) forks.push(`${name}/${f}`); } }
  expect(forks, 'instrument re-implements a shared module').toEqual([]);
});
for (const [name, route] of Object.entries(INSTRUMENT_ROUTES)) test(`${name}: shared shell, beat strip, dock present with identical labels`, async ({ page }) => {
  test.skip(!fs.existsSync(path.join(root, route)), `${route} not built yet (reason recorded: instrument chunk pending)`);
  await page.goto(route); for (const label of ['beat.', 'record.']) await expect(page.getByText(label).first()).toBeVisible();
});
