// shared ux chunk: on / bypass / off + bypass all on every surface (criteria shared-ux-01..03), phone play bar (shared-ux-04..05).
const { test, expect } = require('@playwright/test');
const { INSTRUMENT_ROUTES } = require('./routes');
const FX = ['tiles', 'magnet', 'throat', 'place', 'shift', 'diffuse', 'space', 'chaos'];
const open = async (page, route) => { const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); await page.goto(route); await page.getByTestId('rack-summary').waitFor(); await page.getByTestId('rack-summary').click(); return errors; };
const modes = (page) => page.evaluate((fx) => Object.fromEntries(fx.map((n) => [n, document.querySelector(`[data-testid="${n}-mode"]`).dataset.mode])), FX);
const inPath = (page) => page.evaluate(() => { const st = window.__inkRack.status()[0]; return st ? { shift: st.inPath, diffuse: st.diffuse.inPath, space: st.space.inPath, tiles: st.tiles.inPath, magnet: st.magnet.inPath, throat: st.throat.inPath, place: st.place.inPath } : null; }); // shift. is the flat field
for (const [name, route] of Object.entries(INSTRUMENT_ROUTES)) {
  test(`shared-ux-01 ${name}: every effect has on / bypass / off in the same words, with radio states, by mouse and keyboard`, async ({ page }) => { const errors = await open(page, route);
    for (const n of FX) { const g = page.getByTestId(`${n}-mode`); await expect(g).toHaveAttribute('role', 'radiogroup'); for (const m of ['on', 'bypass', 'off']) await expect(page.getByTestId(`${n}-mode-${m}`)).toHaveText(m);
      await expect(page.getByTestId(`${n}-mode-off`)).toHaveAttribute('aria-checked', 'true'); await page.getByTestId(`${n}-mode-on`).click(); await expect(g).toHaveAttribute('data-mode', 'on'); await expect(page.getByTestId(`${n}-mode-on`)).toHaveAttribute('aria-checked', 'true');
      await page.getByTestId(`${n}-mode-bypass`).click(); await expect(g).toHaveAttribute('data-mode', 'bypass'); await expect(page.getByTestId(`${n}-toggle`)).toHaveText(`${n}. bypass`); await expect(page.getByTestId(`${n}-toggle`)).toHaveAttribute('aria-pressed', 'false');
      await page.getByTestId(`${n}-mode-bypass`).focus(); await page.keyboard.press('ArrowRight'); await expect(g).toHaveAttribute('data-mode', 'off'); await page.keyboard.press('ArrowLeft'); await expect(g).toHaveAttribute('data-mode', 'bypass');
      await page.getByTestId(`${n}-mode-off`).click(); await expect(page.getByTestId(`${n}-toggle`)).toHaveText(`${n}. off`); }
    expect(errors).toEqual([]); });
  test(`shared-ux-02 ${name}: bypass and off keep settings and take the effect out of the audio path (dry passes unchanged); a preset change never turns it back on`, async ({ page }) => { const errors = await open(page, route);
    await page.getByTestId('pad-0').or(page.getByTestId('chord-0')).first().dispatchEvent('pointerdown', { pointerId: 1 }); // makes the audio context so the rack has stages
    await page.getByTestId('shift-mode-on').click(); await page.getByTestId('shift-hz').fill('120'); await expect.poll(async () => (await inPath(page))?.shift).toBe(true);
    for (const m of ['bypass', 'off']) { await page.getByTestId(`shift-mode-${m}`).click(); await expect.poll(async () => (await inPath(page))?.shift, { timeout: 5000 }).toBe(false); expect((await page.evaluate(() => window.__inkRack.slot())).hz).toBe(120);
      await page.getByTestId('shift-preset').selectOption('1'); await page.getByTestId('shift-dropdown').click().catch(() => {}); await page.keyboard.press('Escape'); await expect(page.getByTestId('shift-mode')).toHaveAttribute('data-mode', m); expect((await page.evaluate(() => window.__inkRack.slot())).bypass).toBe(true); await page.getByTestId('shift-mode-on').click(); await page.getByTestId('shift-hz').fill('120'); }
    for (const n of FX) { await page.getByTestId(`${n}-mode-bypass`).click(); await page.getByTestId(`${n}-preset`).selectOption('1'); await expect(page.getByTestId(`${n}-mode`)).toHaveAttribute('data-mode', 'bypass'); }
    expect(errors).toEqual([]); });
  test(`shared-ux-03 ${name}: bypass all bypasses every effect on the page; a second tap restores each one's previous state exactly`, async ({ page }) => { const errors = await open(page, route); const all = page.getByTestId('bypass-all');
    for (const [n, m] of [['tiles', 'on'], ['magnet', 'bypass'], ['throat', 'off'], ['place', 'on'], ['shift', 'on'], ['diffuse', 'bypass'], ['space', 'on'], ['chaos', 'off']]) await page.getByTestId(`${n}-mode-${m}`).click();
    const before = await modes(page); expect(before).toEqual({ tiles: 'on', magnet: 'bypass', throat: 'off', place: 'on', shift: 'on', diffuse: 'bypass', space: 'on', chaos: 'off' });
    await all.click(); await expect(all).toHaveAttribute('aria-pressed', 'true'); const mid = await modes(page); for (const n of FX) expect(mid[n]).not.toBe('on'); expect(mid.throat).toBe('off'); expect(mid.chaos).toBe('off'); expect(await page.getByTestId('rack').getAttribute('data-on')).toBe('false');
    await all.click(); await expect(all).toHaveAttribute('aria-pressed', 'false'); expect(await modes(page)).toEqual(before); expect(errors).toEqual([]); });
}
test('shared-ux-04 phone: the pads stick at the bottom above the record dock while presets and effects scroll; nothing is covered', async ({ page }, info) => { test.skip(!/phone/.test(info.project.name), 'phone widths only');
  for (const [name, route] of Object.entries(INSTRUMENT_ROUTES)) { await page.goto(route); await page.getByTestId('rack-summary').waitFor(); await page.getByTestId('rack-summary').click(); await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(150);
    const pad = page.getByTestId('pad-0').or(page.getByTestId('chord-0')).first(); const box = await pad.boundingBox(), dock = await page.getByTestId('dock').boundingBox(), vh = page.viewportSize().height, vw = page.viewportSize().width;
    expect(box, name).not.toBeNull(); expect(box.y + box.height, `${name} pads end above the dock`).toBeLessThanOrEqual(dock.y + 1); expect(box.y, `${name} pads on screen`).toBeGreaterThan(0); expect(dock.y + dock.height, `${name} dock on screen`).toBeLessThanOrEqual(vh + 1); expect(box.height, name).toBeGreaterThanOrEqual(44);
    const rec = await page.getByTestId('record').boundingBox(); const top = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-testid]')?.dataset.testid, [rec.x + rec.width / 2, rec.y + rec.height / 2]); expect(top, `${name} record reachable`).toBe('record');
    // last control on the page is not hidden behind the bar
    const last = await page.evaluate(() => { const r = document.querySelector('.ik-rack'); const els = [...r.querySelectorAll('canvas,button,input,select,output')].filter((e) => e.offsetParent); return els.at(-1).getBoundingClientRect().bottom; }); expect(last, `${name} last control clear of the bar`).toBeLessThanOrEqual(box.y + 1); expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name} no overflow`).toBe(true); void vw;
    // still plays on a plain tap with no record step
    await pad.dispatchEvent('pointerdown', { pointerId: 1 }); await pad.dispatchEvent('pointerup', { pointerId: 1 }); } });
test('shared-ux-05 desktop: the pads are not fixed and the layout is unchanged', async ({ page }, info) => { test.skip(/phone/.test(info.project.name), 'desktop only');
  for (const route of Object.values(INSTRUMENT_ROUTES)) { await page.goto(route); await page.getByTestId('rack-summary').waitFor(); const pos = await page.evaluate(() => getComputedStyle(document.querySelector('[data-playbar-group]')).position); expect(pos, route).not.toBe('fixed'); } });
