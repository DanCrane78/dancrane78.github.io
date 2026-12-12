// one offline cache for the music tools (drum machine, sampler, song maker, pad maker, bass maker, voice maker, melody doodle, jam room, tape machine, effects pad, stage, ident) and crumbs., the page that lists them.
// the tool pages, icons and the Jost font are kept up front; drum kit sounds are kept the first time they play.
// anything else on the site (the fan pages, the press kit) goes straight to the network, untouched.
const C='dc-studio-v33';
const CORE=['/drums/','/sampler/','/songmaker/','/pads/','/bass/','/voice/','/doodle/','/jam/','/tape/','/tape/dsp.js','/fx/','/fx/engine.js','/stage/','/stage/engine.js','/stage/qrcode.js','/stage/passport.html','/stage/rider.html','/ident/','/ident/ident.webmanifest','/ident/icon.svg','/ident/icon-small.svg','/ident/icon-180.png','/ident/icon-192.png','/ident/icon-512.png','/ident/fonts/jost.woff2','/crumbs/','/crumbs/crumbs.webmanifest','/crumbs/icon.svg','/crumbs/icon-small.svg','/crumbs/icon-180.png','/crumbs/icon-192.png','/crumbs/icon-512.png','/mini.js','/site.css','/img/make/drum-machine-480.jpg','/stage/jspdf.umd.min.js','/stage/rider-fonts.js','/studio.webmanifest','/studio-midi.js','/studio-key.js','/studio-sounds.js','/favicon.svg','/favicon-32.png','/apple-touch-icon.png','/stats.js','/epk/assets/fonts/jost-latin.woff2','/epk/assets/fonts/jost-latin-ext.woff2'];
const TOOL=/^\/(drums|sampler|songmaker|pads|bass|voice|doodle|jam|tape|fx|stage|ident|crumbs)(\/|$)/;
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(CORE.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>(k.startsWith('dc-studio-')&&k!==C)||k.startsWith('dc-sampler-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 const mine=u.origin===location.origin&&(TOOL.test(u.pathname)||CORE.includes(u.pathname)),font=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
 if(!mine&&!font)return;
 // drum kit sounds and fonts never change: cache first. pages: network first. other files: answer from the cache at once, refresh it in the background.
 const still=font||/\/(packs|fonts)\//.test(u.pathname);
 e.respondWith(caches.open(C).then(async c=>{const hit=await c.match(r,{ignoreSearch:u.origin===location.origin&&r.mode==='navigate'});
  if(hit&&still)return hit;
  // a tool page itself: the newest from the network when online, so an update shows on the first visit; the saved copy only offline
  if(r.mode==='navigate')return fetch(r).then(res=>{if(res&&res.ok)c.put(r,res.clone());return res}).catch(()=>hit||Response.error());
  const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque'))c.put(r,res.clone());return res}).catch(()=>hit||Response.error());
  if(hit){e.waitUntil(net.catch(()=>{}));return hit}return net}))});
