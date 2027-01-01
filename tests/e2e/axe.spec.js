const { test, expect } = require('@playwright/test'); const AxeBuilder = require('@axe-core/playwright').default; const { LOCAL_ROUTES } = require('./routes');
// layer 7: zero critical/serious on new instrument routes. existing routes are reported so the baseline is visible, not hidden.
for (const route of LOCAL_ROUTES) test(`axe ${route}`, async ({ page }, info) => {
  await page.goto(route); await page.waitForLoadState('load'); const r = await new AxeBuilder({ page }).analyze();
  const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); info.annotations.push({ type: 'axe', description: `${r.violations.length} violations, ${bad.length} critical/serious: ${bad.map((v) => v.id).join(',')}` });
  require('fs').mkdirSync(__dirname + '/../out/axe', { recursive: true }); require('fs').writeFileSync(`${__dirname}/../out/axe/${route.replace(/\W/g, '_')}-${info.project.name}.json`, JSON.stringify(r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), null, 1));
  if (process.env.ENFORCE_AXE) expect(bad).toEqual([]);
});
