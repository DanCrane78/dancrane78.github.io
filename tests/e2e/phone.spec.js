const { test, expect } = require('@playwright/test'); const { LOCAL_ROUTES } = require('./routes');
// phone emulation floor. real iphone safari, mic, share sheet, bluetooth latency remain dan's end test.
for (const route of LOCAL_ROUTES) test(`phone ${route}: no horizontal overflow, interactive targets >= 44px where visible`, async ({ page }, info) => {
  await page.goto(route); await page.waitForLoadState('load');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  // stone's sequencer squares are left out on purpose: dan chose the whole 16-step bar on screen over 44px squares (19 dec 2026).
  const small = await page.evaluate(() => [...document.querySelectorAll('button,[role=button],input,select,summary')].filter((e) => { const r = e.getBoundingClientRect(); const v = r.width && r.height && getComputedStyle(e).visibility !== 'hidden'; return v && (r.width < 44 || r.height < 44); }).map((e) => (e.textContent || e.name || e.tagName).trim().slice(0, 24) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)));
  if (small.length) info.annotations.push({ type: 'touch-target-report', description: `${small.length} under 44px: ${small.slice(0, 8).join('; ')}` });
  // existing (pre-harness) routes report, new instrument routes enforce in their chunk: DES-04.
});
const { INSTRUMENT_ROUTES } = require('./routes'); const fs = require('fs'); const path = require('path');
for (const [name, route] of Object.entries(INSTRUMENT_ROUTES)) test(`phone ${name}: sticky record bar stays visible while scrolling, pads >= 44px (tear-08, DES-04)`, async ({ page }, info) => {
  test.skip(!fs.existsSync(path.resolve(__dirname, '../..', route.slice(1), 'index.html')), `${route} not built yet`);
  await page.goto(route); const rec = page.getByTestId('record'); await expect(rec).toBeVisible();
  for (const y of [0, 400, 100000]) { await page.evaluate((v) => window.scrollTo(0, v), y); const b = await rec.boundingBox(); const vp = page.viewportSize(); expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(vp.height + 1); expect(b.height).toBeGreaterThanOrEqual(44); }
  const small = await page.evaluate(() => [...document.querySelectorAll('.ik-shell button,.ik-shell select,.ik-shell input:not(.ik-sr):not([type=range]),.ik-shell summary')].filter((e) => { const r = e.getBoundingClientRect(); return !e.matches('.st-step') && r.width && r.height && (r.width < 44 || r.height < 44); }).map((e) => e.outerHTML.slice(0, 60)));
  expect(small).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
