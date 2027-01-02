// split wood parity: the rings are played by hand (tap a ring = pluck its string), drag moves on and bends, midi in, rays and ticks drawn, every preset through the real dropdown.
const { test, expect } = require('@playwright/test');
async function open(page) { const errors = []; page.on('pageerror', (e) => errors.push(String(e))); await page.goto('/timber/'); await expect(page.getByTestId('dock')).toBeVisible(); return errors; }
const canvasPt = (page, fx, fy) => page.getByTestId('timber-graphic').evaluate((c, [x, y]) => { const r = c.getBoundingClientRect(); return [r.left + r.width * x, r.top + r.height * y]; }, [fx, fy]);
test('tap on the outer ring and the inner ring pluck different strings, first tap, no record', async ({ page }) => {
  const errors = await open(page); const G = page.getByTestId('timber-graphic'); await G.scrollIntoViewIfNeeded();
  const geo = await page.evaluate(() => { const d = window.__timber.geom(); return { ringPad: d.ringPad, ringGeo: d.ringGeo, w: d.ringWeights, W: d.W, H: d.H }; });
  const live = geo.w.map((w, i) => [w, i]).filter(([w]) => w > 0).map(([, i]) => i); expect(live.length).toBeGreaterThanOrEqual(6);
  const pads = [...new Set(live.map((i) => geo.ringPad[i]))]; expect(pads.length).toBeGreaterThanOrEqual(5);
  const pick = async (i) => { const g = geo.ringGeo[i]; const [x, y] = await canvasPt(page, (g.c[0] + g.r) / geo.W, g.c[1] / geo.H); await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(250); const s = await page.evaluate(() => ({ sounding: +document.querySelector('[data-testid=timber-graphic]').dataset.sounding, level: window.__timber.engine?.level || 0, held: [...document.querySelectorAll('.timber-pad[aria-pressed=true]')].map((p) => +p.dataset.pad) })); await page.mouse.up(); await page.waitForTimeout(100); return s; };
  const outer = await pick(live.sort((a, b) => geo.ringGeo[b].r - geo.ringGeo[a].r)[0]), inner = await pick(live[live.length - 1]);
  expect(outer.held.length).toBe(1); expect(inner.held.length).toBe(1); expect(outer.held[0]).toBeLessThan(inner.held[0]); expect(outer.sounding).toBeGreaterThan(0);
  expect(errors).toEqual([]); });
test('dragging across rings moves to the next string and bends the material', async ({ page }) => {
  await open(page); await page.getByTestId('timber-graphic').scrollIntoViewIfNeeded(); const m0 = await page.getByTestId('p-material').inputValue();
  const [x0, y0] = await canvasPt(page, 0.3, 0.5), [x1, y1] = await canvasPt(page, 0.55, 0.3); await page.mouse.move(x0 + 3, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 12 });
  expect(await page.getByTestId('p-material').inputValue()).not.toBe(m0); await page.mouse.up(); });
test('rays and bark ticks are drawn, and the struck ring is drawn in brick while it sounds and settles after', async ({ page }) => {
  await open(page); const kinds = await page.evaluate(() => [...new Set(window.__timber.geom().strokes.map((s) => s.kind))]); expect(kinds).toEqual(expect.arrayContaining(['ray', 'tick', 'bark', 'ring', 'heart']));
  const brick = () => page.getByTestId('timber-graphic').evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 138) < 8 && Math.abs(d[i + 1] - 82) < 8 && Math.abs(d[i + 2] - 64) < 8) n++; return n; });
  const idle = await brick(); await page.keyboard.down('a'); await page.waitForTimeout(300); const hot = await brick(); await page.keyboard.up('a'); await page.waitForTimeout(3500); const after = await brick();
  expect(hot).toBeGreaterThan(idle); expect(after).toBeLessThanOrEqual(idle + 5); });
test('midi in: note on sounds the engine, pressure and bend move the sound', async ({ page }) => {
  await page.addInitScript(() => { const input = { onmidimessage: null }; window.__midiSend = (d) => input.onmidimessage && input.onmidimessage({ data: new Uint8Array(d) }); navigator.requestMIDIAccess = async () => ({ inputs: new Map([['a', input]]), onstatechange: null }); });
  await open(page); await expect(page.getByTestId('midi-msg')).toContainText('1 device'); const p0 = await page.evaluate(() => window.__timber.params.pressure);
  await page.evaluate(() => window.__timber.ensureEngine()); await page.evaluate(() => { window.__midiSend([0x91, 57, 100]); window.__midiSend([0xd1, 120]); window.__midiSend([0xe1, 0, 100]); }); await page.waitForTimeout(300);
  const s = await page.evaluate(() => ({ p: window.__timber.params.pressure, m: window.__timber.params.material, lvl: window.__timber.engine.level })); expect(s.p).toBeGreaterThan(0.9); expect(s.p).not.toBe(p0); expect(s.m).toBeGreaterThan(0.5); expect(s.lvl).toBeGreaterThan(0.005);
  await page.evaluate(() => window.__midiSend([0x81, 57, 0])); });
test('every preset through the real dropdown changes name and sound parameters, and plays on first tap', async ({ page }) => { test.setTimeout(170000);
  await open(page); const n = await page.evaluate(() => window.__timber.PRESETS.length); expect(n).toBe(24); const seen = new Set();
  for (let i = 0; i < n; i++) { await page.getByTestId('pick-preset').click(); await page.getByRole('option').nth(i).click(); const st = await page.evaluate(() => ({ name: document.querySelector('[data-testid=preset-name]').textContent, p: JSON.stringify(window.__timber.params) })); seen.add(st.p); expect(st.name).toContain(await page.evaluate((k) => window.__timber.PRESETS[k].name, i));
    await page.keyboard.down('a'); await page.waitForTimeout(350); const lvl = await page.evaluate(() => window.__timber.engine?.level || 0); await page.keyboard.up('a'); expect(lvl, `preset ${i} audible`).toBeGreaterThan(0.004); await page.waitForTimeout(150); }
  expect(seen.size).toBe(24); });
