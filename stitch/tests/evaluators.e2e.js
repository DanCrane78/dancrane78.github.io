// the two week test page: linked from next thing. and the landing, the version agrees, the emails carry the questions, it opens with no signal. node stitch/tests/evaluators.e2e.js
const{run,sleep,until}=require('./lib.js');
run('evaluators',async({t,base,phone,shot})=>{const p=await phone({serviceWorkers:'allow'});p.setDefaultTimeout(9000);
 await p.goto(base+'/stitch/');const ver=(await p.locator('#ver').innerText()).trim();t('the landing goes to next thing.',await p.locator('a[href="/next/"]').count()>0);await p.locator('a[href="/stitch/evaluators/"]').first().click();await p.waitForURL('**/stitch/evaluators/');
 t('it opens from the landing, with the same version and date',(await p.locator('#ver').innerText()).trim()===ver,ver);
 const mail=async id=>{const u=new URL(await p.locator(id).getAttribute('href'));return{to:u.pathname,s:u.searchParams.get('subject'),b:u.searchParams.get('body')||''}},a=await mail('#tell'),j=await mail('#join'),h=await mail('#help');
 t('every email goes to dan',[a,j,h].every(x=>x.to==='dan@massivecranes.com'),[a.to,j.to,h.to]);
 t('the five questions are in the email, in order, with the version',/1\. finished\?[^]*2\. what broke\?[^]*3\. would you gig with dep\.\?[^]*4\. what price would you pay\?[^]*5\. can dan quote you\? yes or no\.[^]*phone model:/.test(a.b)&&a.b.includes(ver),a.b);
 t('asking to join is four things and no more',j.b.trim().split(/\s*\r?\n\s*\r?\n\s*/).join('|')==='name:|email:|how often i write:|phone model:',j.b);
 t('there is no form, so nothing typed can be sent from the page',await p.locator('form,input,textarea').count()===0);
 const txt=(await p.locator('main').innerText()).toLowerCase();for(const w of ['14 days','free for you for good','known limits','what stays private','stuck?','draft. and dep.'])t('it says: '+w,txt.includes(w));
 for(const u of await p.locator('main a[href^="/"]').evaluateAll(x=>[...new Set(x.map(e=>e.getAttribute('href')))]))t(u+' is there',(await p.request.get(base+u)).ok());
 await shot(p,'evaluators');for(const w of [320,390,1280]){await p.setViewportSize({width:w,height:844});await sleep(150);const g=await p.evaluate(()=>document.documentElement.scrollWidth);t('fits at '+w,g<=w,g)}await p.setViewportSize({width:390,height:844});
 await p.goto(base+'/next/');const l=p.locator('main a[href="/stitch/evaluators/"]');await l.waitFor();await shot(p,'next');t('next thing. goes to the landing and the test, before there is a song',await p.locator('main a[href="/stitch/"]').isVisible());
 await p.getByRole('button',{name:'start my song blank.'}).click();await sleep(400);t('and after there is one',await p.locator('main a[href="/stitch/"]').count()===1&&await l.count()===1);
 await until(p,()=>navigator.serviceWorker.ready.then(()=>caches.match('/stitch/evaluators/')).then(r=>!!r),20000);await p.context().setOffline(true);await p.goto(base+'/stitch/evaluators/');t('it opens with no signal',/two week test/.test(await p.locator('h1').innerText()));await p.context().setOffline(false);
});
