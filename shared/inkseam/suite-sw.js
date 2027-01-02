// one offline store for the whole suite. every route's sw.js is two lines that load this, so there is one version, one cache and one copy of each shared file.
// the list and the version are written by `npm run offline` (tools/offline-list.mjs) into offline.js. nothing here is edited by hand when a file is added.
importScripts('/shared/inkseam/offline.js');
const NAME = `inkseam-${self.SUITE.v}`, OLD = /^(tear|choir|paper|timber|forest|thread|steps|turbulence|stone|hollow|scissors|sheet)-\d+$/;
self.addEventListener('install', (e) => e.waitUntil((async () => { const c = await caches.open(NAME), have = new Set((await c.keys()).map((r) => new URL(r.url).pathname)), want = self.SUITE.files.filter((f) => !have.has(f)); for (let i = 0; i < want.length; i += 12) await c.addAll(want.slice(i, i + 12).map((f) => new Request(f, { cache: 'reload' }))); if ((await caches.keys()).some((k) => OLD.test(k))) await self.skipWaiting(); })())); // pages from before the one store had no update button, so they are moved on at once
// the store before this one is kept until the next update, so a page that is still open on it never loses a file.
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) { const m = /^inkseam-(\d+)$/.exec(k); if (OLD.test(k) || (m && +m[1] < self.SUITE.v - 1)) await caches.delete(k); } await self.clients.claim(); })()));
self.addEventListener('message', (e) => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', (e) => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/samples/chunks/')) { e.respondWith(caches.open('choir-samples').then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((n) => { if (n.ok) c.put(e.request, n.clone()); return n; })))); return; }
  e.respondWith(caches.open(NAME).then((c) => c.match(e.request, { ignoreSearch: e.request.mode === 'navigate' })).then((r) => r || fetch(e.request))); });
