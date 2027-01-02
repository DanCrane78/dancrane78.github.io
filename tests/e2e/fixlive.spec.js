const { test, expect } = require('@playwright/test');
const { INSTRUMENT_ROUTES } = require('./routes');
// fix-live 1: copy, nav, header/title, hub inventory. user copy must never say "no wrong notes" or staging wording.
const BAD = /no wrong notes|staging only|not live|phone preview/i;
test('hub lists every built route, none struck through, no dead links, no bad copy', async ({ page, request }) => {
  await page.goto('/tonight/'); await expect(page).toHaveTitle('tonight.');
  const hrefs = await page.locator('#routes a').evaluateAll((l) => l.map((a) => a.getAttribute('href')));
  for (const r of Object.values(INSTRUMENT_ROUTES)) expect(hrefs).toContain('..' + r);
  for (const a of await page.locator('#routes a').all()) expect(await a.evaluate((e) => getComputedStyle(e).textDecorationLine)).toBe('none');
  for (const h of hrefs) expect((await request.get(new URL(h, page.url()).href)).status()).toBe(200);
  expect(await page.locator('body').innerText()).not.toMatch(BAD);
});
for (const [name, route] of Object.entries(INSTRUMENT_ROUTES)) test(`${name}: header name, title, nav links all working, in key wording`, async ({ page }) => {
  await page.goto(route); await page.getByTestId('instrument-name').waitFor();
  await expect(page.getByTestId('instrument-name')).toHaveText(name + '.'); expect(await page.title()).toMatch(new RegExp('^' + name + '\\.'));
  const nav = page.getByRole('navigation', { name: 'instruments' }); await expect(nav.locator('a')).toHaveCount(9); await expect(nav.locator('[aria-disabled]')).toHaveCount(0);
  await expect(nav.locator('[aria-current=page]')).toHaveCount(1); await expect(nav.locator('[aria-current=page]')).toHaveText(name + '.');
  for (const a of await nav.locator('a').all()) expect(await a.evaluate((e) => getComputedStyle(e).textDecorationLine)).not.toContain('line-through');
  expect(await page.locator('body').innerText()).not.toMatch(BAD);
  if (await page.getByTestId('free').count()) await expect(page.getByTestId('free')).toHaveText(/in key\.|free\./);
});
// the pad bar must not move when hover/tap help text changes (it made chaos-on first taps land on the wrong control on phones).
test('phone: pad bar does not move when help text changes (chaos on)', async ({ page }, info) => {
  test.skip(!/phone/.test(info.project.name)); await page.goto('/tear/'); await page.getByTestId('pad-0').waitFor();
  await page.getByTestId('rack-summary').click(); await page.getByTestId('chaos-toggle').click();
  const y = () => page.getByTestId('pad-0').evaluate((n) => Math.round(n.getBoundingClientRect().y)); const y0 = await y();
  const r = await page.getByTestId('pad-0').boundingBox(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(300); expect(await y()).toBe(y0);
  await page.getByTestId('chaos-toggle').hover(); await page.waitForTimeout(300); expect(await y()).toBe(y0);
});
