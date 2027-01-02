const { test, expect } = require('@playwright/test'); const AxeBuilder = require('@axe-core/playwright').default; const { LOCAL_ROUTES } = require('./routes');
// layer 7: zero critical/serious on new instrument routes. existing routes are reported so the baseline is visible, not hidden.
for (const route of LOCAL_ROUTES) test(`axe ${route}`, async ({ page }, info) => {
  await page.goto(route); await page.waitForLoadState('load'); const r = await new AxeBuilder({ page }).analyze();
  const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); info.annotations.push({ type: 'axe', description: `${r.violations.length} violations, ${bad.length} critical/serious: ${bad.map((v) => v.id).join(',')}` });
  require('fs').mkdirSync(__dirname + '/../out/axe', { recursive: true }); require('fs').writeFileSync(`${__dirname}/../out/axe/${route.replace(/\W/g, '_')}-${info.project.name}.json`, JSON.stringify(r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), null, 1));
  if (process.env.ENFORCE_AXE) expect(bad).toEqual([]);
});
// shared shell + beat strip are new code: zero critical/serious is enforced here, with a beat loaded so the strip is in its full state.
test('axe shared shell + beat strip harness (enforced)', async ({ page }) => {
  await page.goto('/shared/inkseam/harness/'); await page.getByTestId('beat-file').setInputFiles(require('path').resolve(__dirname, '../out/fixtures/beat-120bpm-aminor.wav')); await expect(page.getByTestId('beat-key')).toHaveText('a minor, sure.');
  const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});
test('axe tear (enforced, beat loaded)', async ({ page }) => {
  await page.goto('/tear/'); await page.getByTestId('beat-file').setInputFiles(require('path').resolve(__dirname, '../out/fixtures/beat-120bpm-aminor.wav')); await expect(page.getByTestId('beat-key')).toHaveText('a minor, sure.');
  const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});

test('axe choir (enforced, beat loaded)', async ({ page }) => {
  await page.goto('/choir/'); await page.getByTestId('beat-file').setInputFiles(require('path').resolve(__dirname, '../out/fixtures/beat-120bpm-aminor.wav')); await expect(page.getByTestId('beat-key')).toHaveText('a minor, sure.');
  const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});

test('axe paper (enforced, beat loaded)', async ({ page }) => {
  await page.goto('/paper/'); await page.getByTestId('beat-file').setInputFiles(require('path').resolve(__dirname, '../out/fixtures/beat-120bpm-aminor.wav')); await expect(page.getByTestId('beat-key')).toHaveText('a minor, sure.');
  const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});

test('axe timber (enforced, beat loaded)', async ({ page }) => {
  await page.goto('/timber/'); await page.getByTestId('beat-file').setInputFiles(require('path').resolve(__dirname, '../out/fixtures/beat-120bpm-aminor.wav')); await expect(page.getByTestId('beat-key')).toHaveText('a minor, sure.', { timeout: 15000 });
  const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});

test('axe forest (enforced, beat loaded)', async ({ page }) => {
  await page.goto('/forest/'); await page.getByTestId('beat-file').setInputFiles(require('path').resolve(__dirname, '../out/fixtures/beat-120bpm-aminor.wav')); await expect(page.getByTestId('beat-key')).toHaveText('a minor, sure.', { timeout: 15000 });
  const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});

test('axe thread (enforced, beat loaded)', async ({ page }) => {
  await page.goto('/thread/'); await page.getByTestId('beat-file').setInputFiles(require('path').resolve(__dirname, '../out/fixtures/beat-120bpm-aminor.wav')); await expect(page.getByTestId('beat-key')).toHaveText('a minor, sure.', { timeout: 15000 });
  const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});

test('axe steps (enforced, beat loaded)', async ({ page }) => {
  await page.goto('/steps/'); await page.getByTestId('beat-file').setInputFiles(require('path').resolve(__dirname, '../out/fixtures/beat-120bpm-aminor.wav')); await expect(page.getByTestId('beat-key')).toHaveText('a minor, sure.', { timeout: 15000 });
  const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});

test('axe turbulence (enforced, beat loaded)', async ({ page }) => {
  await page.goto('/turbulence/'); await page.getByTestId('beat-file').setInputFiles(require('path').resolve(__dirname, '../out/fixtures/beat-120bpm-aminor.wav')); await expect(page.getByTestId('beat-key')).toHaveText('a minor, sure.', { timeout: 15000 });
  const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});

test('axe tonight hub (enforced)', async ({ page }) => {
  await page.goto('/tonight/'); const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});

test('axe stone (enforced, beat loaded)', async ({ page }) => {
  await page.goto('/stone/'); await page.getByTestId('beat-file').setInputFiles(require('path').resolve(__dirname, '../out/fixtures/beat-120bpm-aminor.wav')); await expect(page.getByTestId('beat-key')).toHaveText('a minor, sure.', { timeout: 15000 });
  const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});

// the shared rack, opened, with shift. on (enforced).
test('axe shared effects rack open (enforced)', async ({ page }) => {
  await page.goto('/thread/'); await page.getByTestId('rack-summary').click(); await page.getByTestId('shift-toggle').click(); const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});
test('axe shared effects rack with diffuse on (enforced)', async ({ page }) => {
  await page.goto('/forest/'); await page.getByTestId('rack-summary').click(); await page.getByTestId('diffuse-toggle').click(); const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')}`)).toEqual([]);
});
test('axe shared effects rack with space on (enforced)', async ({ page }) => {
  await page.goto('/forest/'); await page.getByTestId('rack-summary').click(); await page.getByTestId('space-toggle').click(); const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target)}`)).toEqual([]);
});
test('axe shared effects rack with tiles on, depth open (enforced)', async ({ page }) => {
  await page.goto('/forest/'); await page.getByTestId('rack-summary').click(); await page.getByTestId('tiles-toggle').click(); await page.getByTestId('tiles-depth').locator('summary').click(); const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')}`)).toEqual([]);
});
test('axe shared effects rack with magnet on, depth open (enforced)', async ({ page }) => {
  await page.goto('/forest/'); await page.getByTestId('rack-summary').click(); await page.getByTestId('magnet-toggle').click(); await page.getByTestId('magnet-depth').locator('summary').click(); const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')}`)).toEqual([]);
});
test('axe shared effects rack with throat on, depth open (enforced)', async ({ page }) => {
  await page.goto('/forest/'); await page.getByTestId('rack-summary').click(); await page.getByTestId('throat-toggle').click(); await page.getByTestId('throat-depth').locator('summary').click(); const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')}`)).toEqual([]);
});
test('axe shared effects rack with place on, depth open (enforced)', async ({ page }) => {
  await page.goto('/forest/'); await page.getByTestId('rack-summary').click(); await page.getByTestId('place-toggle').click(); await page.getByTestId('place-depth').locator('summary').click(); const r = await new AxeBuilder({ page }).analyze(); const bad = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact)); expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')}`)).toEqual([]);
});
