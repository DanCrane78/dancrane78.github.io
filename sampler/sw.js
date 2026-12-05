// retired: the sampler now shares one offline cache with the drum machine and song maker (/studio-sw.js).
// anyone who still has this worker installed gets it removed and its cache cleared on their next visit.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('dc-sampler-')).map(k=>caches.delete(k)))).then(()=>self.registration.unregister()))});
