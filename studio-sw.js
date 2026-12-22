// one offline cache for the music tools (drum machine, sampler, tiny song, soft chords, bass maker, ooh, melody doodle, the band, ensemble, 1925, next door’s party, flip, grey sunday, postcard, facekit, hand theremin, colours, hues, wobble, beatbox, stage, ident) and crumbs., the page that lists them.
// the tool pages, icons and the Jost font are kept up front; drum kit sounds are kept the first time they play.
// anything else on the site (the fan pages, the press kit) goes straight to the network, untouched.
const C='dc-studio-v101';
const CORE=['/crumbs-access.js','/fonts/display.css','/fonts/dan-crane-display.woff2','/crumbs-share.js','/song/','/crumbs.css','/crumbs/about/','/greysunday/kit.js','/tape/girl-and-clown.mp3','/drums/','/sampler/','/songmaker/','/pads/','/bass/','/voice/','/doodle/','/jam/','/ensemble/','/ensemble/qrcode.js','/img/make/ensemble-480.jpg','/tape/','/tape/dsp.js','/fx/','/fx/engine.js','/chop/','/greysunday/','/postcard/','/facekit/','/theremin/','/colours/','/hues/','/wobble/','/beatbox/','/beatbox/onset.js','/stage/','/stage/engine.js','/stage/qrcode.js','/stage/passport.html','/stage/draft.html','/stage/draft.js','/stage/draft.css','/stage/kept-set.html','/stage/take.html','/stage/take.js','/stage/take.css','/stage/rider.html','/ident/','/ident/ident.webmanifest','/ident/icon.svg','/ident/icon-small.svg','/ident/icon-180.png','/ident/icon-192.png','/ident/icon-512.png','/ident/fonts/jost.woff2','/crumbs/','/crumbs/crumbs.webmanifest','/crumbs/icon.svg','/crumbs/icon-small.svg','/crumbs/icon-180.png','/crumbs/icon-192.png','/crumbs/icon-512.png','/mini.js','/site.css','/img/make/drum-machine-480.jpg','/stage/jspdf.umd.min.js','/stage/rider-fonts.js','/stage/remote.html','/stage/dep.webmanifest','/stage/icon.svg','/stage/icon-small.svg','/stage/icon-32.png','/stage/icon-180.png','/stage/icon-192.png','/stage/icon-512.png','/stage/icon-maskable-192.png','/stage/icon-maskable-512.png','/studio.webmanifest','/studio-midi.js','/drums/fm-voices.txt','/studio-key.js','/studio-sounds.js','/crumbs-samples.js','/crumbs-kits.js','/sounds/vdrums/kit.js','/sounds/lib.js','/sounds/grey/kits.js','/favicon.svg','/favicon-32.png','/apple-touch-icon.png','/stats.js','/epk/assets/fonts/jost-latin.woff2','/epk/assets/fonts/jost-latin-ext.woff2'];
const TOOL=/^\/(song|drums|sampler|songmaker|pads|bass|voice|doodle|jam|ensemble|tape|fx|chop|greysunday|postcard|facekit|theremin|colours|hues|wobble|beatbox|stage|ident|crumbs|sounds)(\/|$)/;
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(CORE.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>(k.startsWith('dc-studio-')&&k!==C)||k.startsWith('dc-sampler-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 const mine=u.origin===location.origin&&(TOOL.test(u.pathname)||CORE.includes(u.pathname)),font=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
 if(!mine&&!font)return;
 // drum kit sounds, the sampled instruments (/sounds/), fonts and postcard's face reader (about 18 mb, fetched only when faces are turned on) never change: cache first.
 // the code (pages, scripts, manifests): the newest from the network, so a page and its engine always match after an update;
 // the kept copy if there's no signal, or if the network takes over 4 s (a weak signal at a venue shouldn't hold the app up).
 // pictures and the rest: answer from the cache at once, refresh it in the background.
 // songs people add are kept in the page's own storage (indexeddb), never fetched, so they never land in this cache, and a new cache never touches them.
 const still=font||/\/(packs|fonts)\//.test(u.pathname)||/^\/sounds\/.+\.mp3$/.test(u.pathname)||u.pathname.startsWith('/postcard/vendor/'),code=r.mode==='navigate'||/\.(js|mjs|html|webmanifest|json|css)$/.test(u.pathname);
 e.respondWith(caches.open(C).then(async c=>{const hit=await c.match(r,{ignoreSearch:u.origin===location.origin&&r.mode==='navigate'});
  if(hit&&still)return hit;
  const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque'))c.put(r,res.clone());return res});
  if(code){if(!hit)return net.catch(()=>Response.error());e.waitUntil(net.catch(()=>{}));
   return Promise.race([net.catch(()=>hit),new Promise(ok=>setTimeout(()=>ok(hit),4000))])}
  if(hit){e.waitUntil(net.catch(()=>{}));return hit}return net.catch(()=>Response.error())}))});
