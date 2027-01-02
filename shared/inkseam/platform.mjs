// shared platform bits (PAR-12): pwa registration, credits, error/empty states, aria. no proprietary art or code is listed as a source.
export const CREDITS = [
  { item: 'all instrument dsp and presets', source: 'original, written for inkseam', licence: 'own' },
  { item: 'aaf export, standard definitions', source: 'pyaaf2, copyright (c) 2017 mark reid. notice in docs/source-use/export-sheet.md', licence: 'mit' },
  // per rare item: append { item, source, licence, clean-room: true, log: 'docs/source-use/<item>.md' }
];
export const STATES = {
  empty: (what) => ({ role: 'status', text: `no ${what} yet` }),
  error: (what, fix) => ({ role: 'alert', text: `${what} didn't work. ${fix}` }),
  unsupported: (what) => ({ role: 'alert', text: `this browser can't ${what}. try a recent chrome, safari or firefox` }),
};
export async function registerPwa(swUrl, nav = globalThis.navigator, opts = {}) { if (!nav?.serviceWorker) return { ok: false, reason: 'unsupported' }; try { const reg = await nav.serviceWorker.register(swUrl, { updateViaCache: 'none', ...opts }); if (reg?.addEventListener && globalThis.document) watchUpdate(reg, nav); return { ok: true, reg }; } catch (e) { return { ok: false, reason: String(e) }; } }
// a new version waits until you say so, because changing the page under someone who is playing would stop the sound. one bar, one button, for every route.
let asked = false, moving = false; function watchUpdate(reg, nav) { const offer = () => { if (!reg.waiting || !reg.active || !nav.serviceWorker.controller || asked || globalThis.parent !== globalThis) return; asked = true; const d = document, root = d.querySelector('.ik-shell') || d.body, bar = d.createElement('div'); bar.setAttribute('role', 'status'); bar.dataset.testid = 'update-bar'; bar.style.cssText = 'position:sticky;top:0;z-index:30;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:center;padding:env(safe-area-inset-top) 20px 0;background:var(--paper,#e8e2d8);color:var(--ink,#231a15);border-bottom:1px solid currentColor'; const t = d.createElement('span'), b = d.createElement('button'), x = d.createElement('button'); t.textContent = 'a new version is ready.'; b.type = x.type = 'button'; b.textContent = 'update.'; b.dataset.testid = 'update-now'; x.textContent = 'later.'; b.title = 'load the new version. what you made is kept'; x.title = 'carry on. it will be there next time';
    b.addEventListener('click', async () => { moving = true; b.disabled = true; globalThis.__saveNow && await globalThis.__saveNow(); for (const r of await nav.serviceWorker.getRegistrations()) r.waiting?.postMessage('go'); setTimeout(() => location.reload(), 2500); }); x.addEventListener('click', () => bar.remove()); bar.append(t, b, x); root.prepend(bar); };
  nav.serviceWorker.addEventListener('controllerchange', () => { if (moving) location.reload(); }); const see = (w) => w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(); }); reg.addEventListener('updatefound', () => see(reg.installing)); see(reg.installing); offer(); globalThis.document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update?.().catch(() => {}); }); }
export const ariaLabel = (name, help) => ({ 'aria-label': name, ...(help ? { 'aria-description': help } : {}) });
export function creditsHtml(list = CREDITS) { const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); return `<ul>${list.map((c) => `<li>${esc(c.item)}: ${esc(c.source)} (${esc(c.licence)})</li>`).join('')}</ul>`; }
