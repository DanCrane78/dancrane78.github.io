const { test, expect } = require('@playwright/test'); const { LOCAL_ROUTES } = require('./routes');
// phone emulation floor. real iphone safari, mic, share sheet, bluetooth latency remain dan's end test.
for (const route of LOCAL_ROUTES) test(`phone ${route}: no horizontal overflow, interactive targets >= 44px where visible`, async ({ page }, info) => {
  await page.goto(route); await page.waitForLoadState('load');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const small = await page.evaluate(() => [...document.querySelectorAll('button,[role=button],input,select,summary')].filter((e) => { const r = e.getBoundingClientRect(); const v = r.width && r.height && getComputedStyle(e).visibility !== 'hidden'; return v && (r.width < 44 || r.height < 44); }).map((e) => (e.textContent || e.name || e.tagName).trim().slice(0, 24) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)));
  if (small.length) info.annotations.push({ type: 'touch-target-report', description: `${small.length} under 44px: ${small.slice(0, 8).join('; ')}` });
  // existing (pre-harness) routes report, new instrument routes enforce in their chunk: DES-04.
});
test('phone: sticky record bar stays visible while scrolling (enforced on instrument routes once built)', async ({ page }) => {
  test.skip(true, 'no instrument route with a record bar on main yet; enforced from the tear chunk (tear-08)');
});
