const { test, expect } = require('@playwright/test'); const { LOCAL_ROUTES } = require('./routes');
// layer 8 floor: first playable < 3 s on a throttled 4g profile. measured with CDP throttling, chromium only.
for (const route of LOCAL_ROUTES) test(`perf ${route}: load under 3 s on throttled 4g`, async ({ page, context, browserName }, info) => {
  test.skip(browserName !== 'chromium'); const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
  const t = Date.now(); await page.goto(route, { waitUntil: 'load' }); const ms = Date.now() - t; info.annotations.push({ type: 'load-ms', description: String(ms) }); expect(ms).toBeLessThan(3000);
});
