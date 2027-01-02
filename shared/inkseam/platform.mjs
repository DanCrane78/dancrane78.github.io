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
export async function registerPwa(swUrl, nav = globalThis.navigator) { if (!nav?.serviceWorker) return { ok: false, reason: 'unsupported' }; try { await nav.serviceWorker.register(swUrl); return { ok: true }; } catch (e) { return { ok: false, reason: String(e) }; } }
export const ariaLabel = (name, help) => ({ 'aria-label': name, ...(help ? { 'aria-description': help } : {}) });
export function creditsHtml(list = CREDITS) { const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); return `<ul>${list.map((c) => `<li>${esc(c.item)}: ${esc(c.source)} (${esc(c.licence)})</li>`).join('')}</ul>`; }
