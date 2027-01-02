// shared preset dropdown: every surface with presets gets the one shared dropdown, loaded through the same path as arrows/search.
import { test, expect } from '@playwright/test';
const INST = ['tear', 'choir', 'paper', 'timber', 'forest', 'thread', 'steps', 'turbulence', 'stone'];
const PANELS = ['shift', 'diffuse', 'space', 'tiles', 'magnet', 'throat', 'place', 'chaos'];
const name = (page) => page.getByTestId('preset-name').innerText();
for (const id of INST) {
  test(`dropdown ${id}: count, choose, current marked, arrows+search after, no overflow`, async ({ page }) => {
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`/${id}/`);
    const dd = page.getByTestId('preset-dropdown'); await dd.scrollIntoViewIfNeeded();
    const btn = page.getByTestId('preset-dropdown-button'); await btn.click();
    const opts = page.getByTestId('preset-dropdown-list').getByRole('option');
    const n = await opts.count(); expect(n).toBeGreaterThan(1);
    const total = await page.evaluate((i) => (window[`__${i}`]?.PRESETS?.length ?? null), id);
    if (total) expect(n).toBe(total);
    await expect(opts.nth(0)).toHaveAttribute('aria-selected', 'true');
    expect(await opts.evaluateAll((l) => l.filter((o) => o.getAttribute('aria-selected') === 'true').length)).toBe(1);
    const target = n > 3 ? 3 : 1; const tname = (await opts.nth(target).innerText()).trim();
    await opts.nth(target).scrollIntoViewIfNeeded(); await opts.nth(target).click();
    await expect(page.getByTestId('preset-dropdown-list')).toBeHidden();
    await expect(page.getByTestId('preset-name')).toContainText(tname);
    await btn.click(); await expect(opts.nth(target)).toHaveAttribute('aria-selected', 'true');
    // outside tap closes
    await page.mouse.click(2, 2); await expect(page.getByTestId('preset-dropdown-list')).toBeHidden();
    // keyboard: open, arrow down, enter; escape closes
    await btn.focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
    const after = await name(page); expect(after).not.toContain(tname);
    await btn.click(); await page.keyboard.press('Escape'); await expect(page.getByTestId('preset-dropdown-list')).toBeHidden();
    // arrows still work after the dropdown
    const before = await name(page); await page.getByTestId('preset-next').click(); expect(await name(page)).not.toBe(before);
    if (id !== 'paper') { await page.getByTestId('preset-search').fill(tname.split('.')[0].replace(/^\d+\/\d+\s*/, '').split(' ')[0]); expect(await page.getByTestId('preset-list').locator('option').count()).toBeGreaterThan(0); }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(errs).toEqual([]);
  });
}
for (const p of PANELS) {
  test(`dropdown ${p}.: count, choose, current marked`, async ({ page }) => {
    await page.goto('/forest/'); await page.getByTestId('rack-summary').click();
    const btn = page.getByTestId(`${p}-dropdown-button`); await btn.scrollIntoViewIfNeeded();
    const sel = page.getByTestId(`${p}-preset`); const n = (await sel.locator('option').count()) - 1;
    await btn.click(); const opts = page.getByTestId(`${p}-dropdown-list`).getByRole('option');
    expect(await opts.count()).toBe(n);
    await opts.nth(2).scrollIntoViewIfNeeded(); await opts.nth(2).click();
    await expect(sel).toHaveValue('2');
    await btn.click(); await expect(opts.nth(2)).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Escape'); await expect(page.getByTestId(`${p}-dropdown-list`)).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  });
}
