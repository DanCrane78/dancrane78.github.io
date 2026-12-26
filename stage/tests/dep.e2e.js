// dep. in a browser: the gig bag, levels to the little desk and back, versions, song packs out and in, the set file. node stage/tests/dep.e2e.js
const fs=require('fs'),path=require('path'),L=require('../../stitch/tests/lib.js');const{wav,until,sleep,DB}=L;
const EMAIL='From: "Sam Reed" <sam@thecellar.co.uk>\nSubject: friday\n\nHi, looking forward to the gig.\n\nVenue: The Cellar\nAddress: 12 Dock Street, Leeds, LS10 1JF\nDate: 14 March 2027\nLoad-in: 5.30pm\nStage time: 8:15pm\nParking is round the back. Fee is £150 on the night.\nPhone: 07700 900123\n\nCheers,\nSam';
L.run('dep',async({t,base,phone,tmp,shot})=>{
 const w=(n,b)=>{const f=path.join(tmp,n);fs.writeFileSync(f,b);return f};
 // a set with one quiet song, one loud one, and a second cut that comes in 60 ms late
 const main=wav(16,120,55,.9),quiet=wav(12,100,70,.12),late=(()=>{const h=main.subarray(0,44),pad=Buffer.alloc(Math.round(22050*.06)*2),b=Buffer.concat([h,pad,main.subarray(44)]);b.writeUInt32LE(b.length-44,40);b.writeUInt32LE(b.length-8,4);return b})();
 const A=w('loud one.wav',main),B=w('quiet one.wav',quiet),V=w('no hook.wav',late),bad=w('broken.wav',Buffer.from('not audio at all'));
 const p=await phone();p.setDefaultTimeout(9000);await p.goto(base+'/stage/');await sleep(300);await until(p,()=>!document.querySelector('#welcome').hidden||document.querySelectorAll('#setList li').length,20000);await p.click('#wSkip').catch(()=>{});
 await until(p,()=>/demo/.test(document.querySelector('#libList').textContent),30000);
 await p.setInputFiles('#file',[A,B]);await until(p,()=>/quiet one/.test(document.querySelector('#setList').textContent)&&/loud one/.test(document.querySelector('#setList').textContent),20000);
 const songs=()=>DB.all(p,'dc-stage','songs'),byName=async n=>(await songs()).find(s=>s.name===n),G=(f,a)=>p.evaluate(([f,a])=>new Function('r','a',f)(document.querySelector('#gigHost').shadowRoot,a),[f,a]);
 t('songs are stamped with when they changed',(await byName('loud one')).upd>1e12);
 await p.evaluate(()=>{window.confirm=()=>true});
 /* gig bag */
 await p.click('#tb-gig');await until(p,()=>document.querySelector('#gigHost').shadowRoot&&document.querySelector('#gigHost').shadowRoot.querySelector('#scrapeBtn'));
 t('it is five sections in dep., with no merge pack left in it',await G("return r.querySelectorAll('section').length===5&&!/merge pack/i.test(r.textContent)"));
 await G("r.querySelector('#pasteText').value=a;r.querySelector('#scrapeBtn').click()",EMAIL);
 const f=await G("return Object.fromEntries(['venue','address','promoter','phone','email','date','loadin','stage','notes'].map(k=>[k,r.querySelector('#gi-'+k).value]))");
 t('the email fills the boxes',f.venue==='The Cellar'&&/LS10 1JF/.test(f.address)&&f.date==='2027-03-14'&&f.loadin==='17:30'&&f.stage==='20:15'&&/sam@/.test(f.email)&&/07700/.test(f.phone)&&/Parking/.test(f.notes),f);
 t('leave home is worked back from load-in',await G("return r.querySelector('#leaveTime').textContent")==='16:30');
 await G("var i=r.querySelector('#gi-venue');i.value='The Wardrobe';i.dispatchEvent(new Event('input'));r.querySelector('#scrapeBtn').click()");
 t('a box you corrected is never written over',await G("return r.querySelector('#gi-venue').value==='The Wardrobe'&&!r.querySelector('#conflictBox').hidden"));
 t('google links leave the promoter out',await G("return ![...r.querySelectorAll('#gcalLinks a')].some(a=>/07700|sam%40/.test(a.href))&&r.querySelectorAll('#gcalLinks a').length===3"));
 const[ics]=await Promise.all([p.waitForEvent('download'),G("r.querySelector('#icsBtn').click()")]);const ic=fs.readFileSync(await ics.path(),'utf8');
 t('the calendar file has all three, at the clock time you typed',(ic.match(/BEGIN:VEVENT/g)||[]).length===3&&ic.includes('DTSTART:20270314T201500')&&ic.includes('DTSTART:20270314T163000')&&ic.includes('DTSTART:20270314T173000'),ic);
 await G("[...r.querySelectorAll('#bag .item')].slice(0,3).forEach((b,i)=>r.querySelectorAll('#bag .item')[i].click())");t('packed is packed',/^3 of/.test(await G("return r.querySelector('#count').textContent")));
 await shot(p,'gig');
 /* levels */
 const dm=await byName('loud one'),dq=await byName('quiet one');
 await G("r.querySelector('#setBtn').click()");await until(p,()=>/listened to/.test(document.querySelector('#gigHost').shadowRoot.querySelector('#setToast').textContent),40000);
 t('it listens to the real set, with no files added again',await G("return r.querySelectorAll('#depTracks .track').length")>=2);
 await G("r.querySelector('#dep').scrollIntoView()");await shot(p,'levels');
 /* the loudness evening already brings these together, so push one out by hand and look again */
 await p.click('#tb-song');await p.selectOption('#songSel',dq.id);for(let i=0;i<6;i++)await p.click('#trDn');await p.click('#tb-gig');await sleep(400);
 const plan=await G("var b=[...r.querySelectorAll('#depTrims button')].find(b=>/see them/.test(b.textContent));if(!b)return null;b.click();return r.querySelector('#depTrims').textContent");
 t('suggested levels are shown before anything changes',/quiet one\. now -6\.0 db, would be/.test(plan||'')&&(await byName('quiet one')).trim===-6,plan);
 const words0=JSON.stringify((await byName('quiet one')).lines);
 await G("[...r.querySelectorAll('#depTrims button')].find(b=>/set these/.test(b.textContent)).click()");await sleep(500);const tr=(await byName('quiet one')).trim;
 t('set, they are the song\'s own level on the little desk',tr>-6&&tr<=0,tr);t('nothing else in the song moved',JSON.stringify((await byName('quiet one')).lines)===words0);
 await p.reload();await until(p,()=>!document.querySelector('#tGig').hidden&&document.querySelector('#gigHost').shadowRoot&&/undo the last/.test(document.querySelector('#gigHost').shadowRoot.textContent),15000);
 await G("[...r.querySelectorAll('#depTrims button')].find(b=>/undo the last/.test(b.textContent)).click()");await sleep(500);t('undo works, even after a reload',(await byName('quiet one')).trim===-6);
 t('the gig came back after the reload',await G("return r.querySelector('#gi-venue').value")==='The Wardrobe');
 /* versions */
 await p.evaluate(()=>{window.confirm=()=>true});await p.click('#tb-song');await p.selectOption('#songSel',dm.id);await p.fill('#lyrText','1: one two three\n2: four five six');await p.click('#lyrUse');
 await p.setInputFiles('#verFile',V);await until(p,()=>/ms (late|early)|lines up\.|couldn't match/.test(document.querySelector('#verList').textContent),30000);
 const vt=await p.textContent('#verList');t('a second cut is checked against the first',/comes in (5[5-9]|6[0-5]) ms late/.test(vt)&&/no drift/.test(vt),vt);
 await p.click('#verList [data-a=fix]');await sleep(300);let v=(await byName('loud one')).versions[0];t('lined up in one tap',Math.abs(v.ofs+.06)<.005,v.ofs);
 await p.click('#verUndo');await sleep(400);t('and undone in one',(await byName('loud one')).versions[0].ofs===0);
 await p.setInputFiles('#verFile',bad);await until(p,()=>/couldn't open/.test(document.querySelector('#verNote').textContent));t('a broken file adds nothing',(await byName('loud one')).versions.length===1);await shot(p,'versions');
 /* on stage */
 
 await p.click('#tb-stage');
 if(!/loud one/.test(await p.textContent('.st-song'))){await p.click('#stCount');await sleep(300);await p.click('#pickList li button:has-text("loud one")')}
 await until(p,()=>document.querySelector('#stParts button.ver[data-v]:not([data-v=main]):not(:disabled)'),15000);
 t('the versions are buttons beside the parts',await p.locator('#stParts button.ver').count()===2);
 await p.click('#stPlay');await sleep(700);await p.locator('#stParts button.ver').nth(1).click();t('it waits for the bar',await p.evaluate(()=>document.querySelectorAll('#stParts button.ver')[1].classList.contains('going')));
 await until(p,()=>document.querySelectorAll('#stParts button.ver')[1].getAttribute('aria-pressed')==='true',5000);t('then changes, and the song plays on',await p.evaluate(()=>document.querySelector('#stPlay').classList.contains('playing')));await shot(p,'stage');
 await p.click('#stParts [data-k=undo]');await until(p,()=>document.querySelectorAll('#stParts button.ver')[0].getAttribute('aria-pressed')==='true',5000);t('undo goes back',true);
 await p.click('#stStop');await until(p,()=>!document.querySelector('#stPlay').classList.contains('playing'),8000);await p.click('#tb-set');await sleep(120);t('stopped and off the stage quickly is not called cut off mid-song',await p.evaluate(()=>JSON.parse(localStorage.getItem('dc-stage-resume')).play===false));await sleep(400);
 /* the version's audio goes missing */
 const vid=(await byName('loud one')).versions[0].id;
 /* song pack out */
 await p.click('#tb-song');await p.selectOption('#songSel',dm.id);const ask=(id)=>p.evaluate(id=>{const h=[...document.querySelectorAll('[data-stitch-ask]')].pop();if(!h)return false;const b=h.shadowRoot.querySelector('[data-id='+id+']');if(!b)return false;b.click();return true},id),dlg=()=>until(p,()=>document.querySelector('[data-stitch-ask]')),dt=()=>p.evaluate(()=>{const h=[...document.querySelectorAll('[data-stitch-ask]')].pop();return h?h.shadowRoot.querySelector('.d').innerText:''});
 await p.click('#spOut');await dlg();const d1=await dt();t('the gig is offered, not assumed',/with the gig/.test(d1)&&await p.evaluate(()=>[...document.querySelector('[data-stitch-ask]').shadowRoot.querySelectorAll('input')].map(i=>i.checked).join())==='true,false,false',d1);
 await p.evaluate(()=>{document.querySelector('[data-stitch-ask]').shadowRoot.querySelectorAll('input')[1].click()});await ask('go');await until(p,()=>{const h=document.querySelector('[data-stitch-ask]');return h&&/ready/.test(h.shadowRoot.textContent)},15000);
 const[dl]=await Promise.all([p.waitForEvent('download'),ask('send')]);const pf=path.join(tmp,'one.song.json');fs.copyFileSync(await dl.path(),pf);const pk=JSON.parse(fs.readFileSync(pf,'utf8'));
 t('the pack has the words, both versions and the audio',pk.song.lines.length===2&&pk.song.versions.length===2&&pk.assets.filter(a=>a.embedded).length===2,{l:pk.song.lines.length,v:pk.song.versions,a:pk.assets.map(a=>[a.id,a.embedded])});
 t('the gig is in it, without the promoter',pk.song.gig.venue==='The Wardrobe'&&pk.song.gig.stageAt==='2027-03-14T20:15'&&pk.song.gig.leaveHomeAt==='2027-03-14T16:30'&&!/07700|sam@|Sam Reed/.test(JSON.stringify(pk.song.gig)),pk.song.gig);
 t('it says what beat it is on',pk.extensions.dep.beat.tempo>0&&/bpm/.test(pk.extensions.dep.beat.header));
 /* in: what would change, then change it, then put it back */
 pk.song.title='loud one, again';pk.song.lines[0].text='one two four';pk.song.words=pk.song.words.replace('three','four');pk.extensions.press={keep:'me'};pk.oddity={a:1};pk.updatedAt=new Date(Date.now()+1000).toISOString();const pf2=w('two.song.json',JSON.stringify(pk));
 await p.setInputFiles('#spFile',pf2);await dlg();const d2=await dt();t('it shows what would change first',/this would change/.test(d2)&&(await byName('loud one')),d2);await shot(p,'pack');
 await ask('close');await sleep(300);t('leaving it changes nothing',!!(await byName('loud one')));
 await p.setInputFiles('#spFile',pf2);await dlg();await ask('use');await until(p,()=>/done\. the one before/.test(document.querySelector('#spNote').textContent),10000);
 let s2=await byName('loud one, again');t('used, on the same song',s2&&s2.id===dm.id&&s2.lines[0].x==='one two four');t('what dep. doesn\'t know is kept',s2.pack.extensions.press.keep==='me'&&s2.pack.oddity&&s2.pack.oddity.a===1);
 await p.locator('.spBack:visible').first().click();await dlg();await ask('go');await sleep(900);const s3=await byName('loud one');t('and put back whole',s3&&s3.lines[0].x==='one two three'&&s3.versions.length===1,s3&&s3.lines);
 /* as another song */
 const n0=(await songs()).length;await p.setInputFiles('#spFile',pf2);await dlg();await ask('new');await until(p,()=>/added "/.test(document.querySelector('#spNote').textContent),15000);const all=await songs(),cp=all.find(s=>/copy$/.test(s.name));
 t('or added as a copy with files of its own',all.length===n0+1&&cp&&cp.versions[0].id!==vid&&cp.id!==dm.id,cp&&cp.versions);
 await p.setInputFiles('#spFile',w('junk.json','{"a":1'));await sleep(500);t('a file that isn\'t a pack is turned away plainly',/isn't a song pack|couldn't open/.test(await p.textContent('#spNote')),await p.textContent('#spNote'));
 /* the set file carries versions; one that is gone is named */
 await p.click('#tb-set');const save=async()=>{const[d]=await Promise.all([p.waitForEvent('download'),p.click('#bkOut')]);const b=fs.readFileSync(await d.path());return{b,j:JSON.parse(b.subarray(12,12+b.readUInt32LE(8)).toString()),say:await(sleep(300),p.textContent('#bkStat'))}};
 const s=await save();t('the set file has the other versions in it',s.j.blobs.some(b=>b.k===vid));
 const q=await phone();await q.goto(base+'/stage/');await until(q,()=>!document.querySelector('#welcome').hidden||document.querySelectorAll('#setList li').length,20000);await q.setInputFiles('#bkFile',w('x.stage',s.b));await q.locator('[data-stitch-ask] button.go').click({timeout:15000});await until(q,()=>/opened|already here/.test(document.querySelector('#toast').textContent),15000);
 t('and another device gets them',(await DB.keys(q,'dc-stage','audio')).includes(vid));
 await p.evaluate(id=>new Promise(res=>{const r=indexedDB.open('dc-stage');r.onsuccess=()=>{const x=r.result.transaction('audio','readwrite');x.objectStore('audio').delete(id);x.oncomplete=()=>{r.result.close();res()}}}),vid);
 const m=await save();await sleep(300);t('a version that is gone is named, not hidden',/not in it.*no hook/.test(await p.textContent('#bkStat')),await p.textContent('#bkStat'));
 await p.reload();await until(p,()=>document.querySelectorAll('#setList li').length>1,15000);await p.click('#tb-stage');if(!/loud one$/.test((await p.textContent('.st-song b')).trim())){await p.click('#stCount');await p.click('#pickList li:has-text("loud one") button >> nth=0')}
 await until(p,()=>/won't open/.test(document.querySelector('#stParts').textContent),15000);await p.click('#stPlay');/* a slow machine can take more than a second to start the sound */await until(p,()=>document.querySelector('#stPlay').classList.contains('playing'),8000).catch(()=>{});await sleep(400);t('and the song still plays without it',await p.evaluate(()=>document.querySelector('#stPlay').classList.contains('playing')));await p.click('#stStop');
 /* the sound engine slow to hear (a busy phone): its reports from before it heard play must not undo the press */
 {const q=await phone();await q.addInitScript(()=>{const A=window.AudioWorkletNode;window.AudioWorkletNode=class extends A{constructor(...a){super(...a);const P=this.port,o=P.postMessage.bind(P);P.postMessage=(...m)=>{if(m[0]&&m[0].t==='play')window.__said=true;return window.__slow?setTimeout(()=>o(...m),window.__slow):o(...m)}}}});await q.goto(base+'/stage/');await until(q,()=>/demo/.test(document.querySelector('#libList').textContent),60000);await q.click('#wSkip',{timeout:1500}).catch(()=>{});await q.click('#tb-stage');await until(q,()=>/^demo song/.test(document.querySelector('#stName').textContent)&&__dep.at.id,20000);await sleep(500);
  const r=await q.evaluate(async()=>{const nap=t=>new Promise(r=>setTimeout(r,t)),b=document.querySelector('#stPlay'),on=()=>b.classList.contains('playing')&&__dep.at.play;window.__said=false;window.__slow=600;b.click();const t0=performance.now();while(!window.__said&&performance.now()-t0<3000)await nap(1);let lost=0;const p0=__dep.pos();await nap(300);const crept=__dep.pos()-p0;for(let i=0;i<45;i++){await nap(20);if(!__dep.at.play)lost++}window.__slow=0;await nap(400);const s=__dep.at.s;await nap(400);return[lost,on(),__dep.at.s>s,crept]});t('a slow engine never makes a pressed play look stopped, and it plays',r[0]===0&&r[1]&&r[2],r);t('and the words wait for the sound, not run ahead of it',r[3]===0,r[3]);
  const z=await q.evaluate(async()=>{const nap=t=>new Promise(r=>setTimeout(r,t));window.__slow=300;document.querySelector('#stStop').click();let back=0;for(let i=0;i<25;i++){await nap(20);if(__dep.at.play)back++}window.__slow=0;await nap(900);return[back,__dep.at.play]});t('and never makes a pressed stop look like playing',z[0]===0&&!z[1],z);await q.close()}
 /* play pressed while the song is still changing: it plays, and it's the song you picked */
 {const got=[];for(const ms of[0,20,60,150])got.push(await p.evaluate(async ms=>{const nap=t=>new Promise(r=>setTimeout(r,t)),b=document.querySelector('#stPlay');document.querySelector('#stCount').click();const li=[...document.querySelectorAll('#pickList button')],k=li.findIndex(x=>x.getAttribute('aria-current')!=='true'),name=li[k].children[1].textContent;li[k].click();await nap(ms);b.click();const end=performance.now()+4000;while(!b.classList.contains('playing')&&performance.now()<end)await nap(50);await nap(500);const r=[ms,b.classList.contains('playing')&&__dep.at.play,document.querySelector('.st-song b').textContent.trim()===name];document.querySelector('#stStop').click();await nap(400);return r},ms));t('play pressed the moment you pick a song still plays it',got.every(g=>g[1]&&g[2]),got)}
 /* and straight after stopping another one */
 {const got=[];for(const ms of[0,20,60])got.push(await p.evaluate(async ms=>{const nap=t=>new Promise(r=>setTimeout(r,t)),b=document.querySelector('#stPlay'),yes=async f=>{const e=performance.now()+4000;while(!f()&&performance.now()<e)await nap(10);return f()};b.click();const was=await yes(()=>__dep.at.play&&__dep.at.s>.3),old=__dep.at.id;document.querySelector('#stStop').click();const open=await yes(()=>{document.querySelector('#stCount').click();return !document.querySelector('#pick').hidden}),li=[...document.querySelectorAll('#pickList button')],k=li.findIndex(x=>x.getAttribute('aria-current')!=='true'),name=li[k].children[1].textContent;li[k].click();await nap(ms);b.click();await yes(()=>__dep.at.play&&__dep.at.id!==old);await nap(500);const r=[ms,was&&open,__dep.at.play&&__dep.at.id!==old,document.querySelector('.st-song b').textContent.trim()===name];document.querySelector('#stStop').click();await nap(400);return r},ms));t('stop, pick another, play, all at once: the new one starts',got.every(g=>g[1]&&g[2]&&g[3]),got)}
 for(const wd of [320,390]){await p.setViewportSize({width:wd,height:700});await until(p,()=>!document.querySelector('#stPlay').classList.contains('playing'),8000);for(const k of ['set','song','gig','check']){await p.click('#tb-'+k);await sleep(150);const x=await p.evaluate(()=>document.documentElement.scrollWidth);t(k+' fits at '+wd,x<=wd,x)}}
});
