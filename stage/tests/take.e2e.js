// browser test for take. in dep. and its send on to ident.: real pages, real storage, a phone-sized screen (375 x 812), chromium
// with chromium's own fake camera and mic (a test pattern and a beep), so this proves the flow, not a real phone's camera, mic or sync.
// run from the site's folder: node stage/tests/take.e2e.js   (serves the folder itself; needs playwright and chromium). SHOT=dir saves screenshots.
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..');
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.json':'application/json','.wasm':'application/wasm','.mjs':'text/javascript','.woff2':'font/woff2'};
function serve(){return new Promise(res=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0].split('#')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
 if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});s.listen(0,()=>res(s))})}
const res=[];const t=(name,ok,got)=>{res.push([name,!!ok,got]);console.log((ok?'pass ':'FAIL ')+name+(got!==undefined?': '+JSON.stringify(got).slice(0,300):''))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(page,fn,ms,arg){const end=Date.now()+(ms||30000);for(;;){if(await page.evaluate(fn,arg).catch(()=>false))return true;if(Date.now()>end)throw new Error('timed out: '+fn.toString().slice(0,140));await sleep(250)}}
const idbAll=(page,db,st)=>page.evaluate(([db,st])=>new Promise((res)=>{const r=indexedDB.open(db,1);r.onsuccess=()=>{try{const q=r.result.transaction(st).objectStore(st).getAll();q.onsuccess=()=>{res(q.result);r.result.close()}}catch(e){res(null)}};r.onerror=()=>res(null)}),[db,st]);
const audioKeys=page=>page.evaluate(()=>new Promise(res=>{const r=indexedDB.open('dc-stage',1);r.onsuccess=()=>{const s=r.result.transaction('audio').objectStore('audio');const q=s.getAllKeys();q.onsuccess=()=>{const ks=q.result;const out={};let n=ks.length;if(!n)return res(out);for(const k of ks){const g=s.get(k);g.onsuccess=()=>{out[k]=g.result.byteLength;if(!--n)res(out)}}}}}));
const R0=f=>fs.readFileSync(path.join(ROOT,f),'utf8');const SHOT=process.env.SHOT;const shot=async(page,n)=>{if(SHOT){fs.mkdirSync(SHOT,{recursive:true});await page.screenshot({path:path.join(SHOT,n+'.png'),fullPage:false})}};
const txt=page=>page.evaluate(()=>document.body.innerText);
const words=page=>page.inputValue('#take-words');
const btn=(page,name)=>page.getByRole('button',{name,exact:true});
const strip=s=>s.map(({take,credits,releaseLink,...x})=>x);
(async()=>{const srv=await serve();const base='http://localhost:'+srv.address().port;
 const br=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 const cx=await br.newContext({viewport:{width:375,height:812},deviceScaleFactor:1,hasTouch:true,acceptDownloads:true,permissions:['camera','microphone']});
 const errs=[],offsite=[];cx.on('request',q=>{const u=new URL(q.url());if(!/^(localhost|127\.0\.0\.1)$/.test(u.hostname)&&!/^(blob|data):/.test(q.url()))offsite.push(q.url())});
 await cx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort());
 const page=await cx.newPage();page.on('pageerror',e=>errs.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|404|ERR_FAILED/.test(m.text()))errs.push(m.text())});
 page.on('dialog',d=>{errs.push('a dialog: '+d.message());d.dismiss()});
 try{
 // 1. dep. with a timed song of our own, in a set, and its finished song added in ident.
 await page.goto(base+'/stage/');
 await until(page,()=>new Promise(res=>{const r=indexedDB.open('dc-stage',1);r.onsuccess=()=>{try{const q=r.result.transaction('songs').objectStore('songs').getAll();q.onsuccess=()=>res(q.result.some(s=>s.demo))}catch(e){res(false)}};r.onerror=()=>res(false)}),60000);
 await page.evaluate(async()=>{const wv=(sec,f)=>{const sr=22050,n=sr*sec,ab=new ArrayBuffer(44+n*2),v=new DataView(ab);const w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.round(8000*Math.sin(i/f)*(i%11025<2000?1:.1)),true);return ab};
  const r=await new Promise(res=>{const q=indexedDB.open('dc-stage',1);q.onsuccess=()=>res(q.result)});
  const song={id:'own1',name:'my own song',dur:12,bpm:120,off:0,lufs:-14,trim:0,peaks:[],wave:null,sections:[{t:0,n:'verse'}],lines:[{t:1,x:'my first line',w:'a',wt:null},{t:3,x:'my second line',w:'b',wt:[3,3.3,3.6]},{t:5,x:'my third line',w:'',wt:null}],added:Date.now(),tempo:1,key:0,countin:1,layers:[],credits:{writer:'me'},releaseLink:'https://example.com/my-own-song'};
  await new Promise(res=>{const t=r.transaction(['songs','audio','sets'],'readwrite');t.objectStore('songs').put(song);t.objectStore('audio').put(wv(12,9),'own1');t.objectStore('sets').put({id:'gig1',name:'friday',items:[{id:'own1',go:'wait'}],slot:20});t.oncomplete=res});r.close();
  const m=await new Promise(res=>{const q=indexedDB.open('dep-clips',1);q.onupgradeneeded=()=>q.result.createObjectStore('media');q.onsuccess=()=>res(q.result)});
  await new Promise(res=>{const t=m.transaction('media','readwrite');const f=new File([wv(12,5)],'my own song (master).wav',{type:'audio/wav'});t.objectStore('media').put({blob:f,size:f.size,name:f.name},'mix:own1');t.oncomplete=res});m.close()});
 await page.reload();await sleep(800);
 const before={songs:await idbAll(page,'dc-stage','songs'),sets:await idbAll(page,'dc-stage','sets'),audio:await audioKeys(page)};
 const ins=await page.evaluate(()=>({home:!!document.querySelector('#takeHome'),song:!!document.querySelector('#takeBtn'),draft:!!document.querySelector('#draftHome')}));
 t('dep. has take. on home and on the song, beside draft.',ins.home&&ins.song&&ins.draft,ins);

 // 2. take. from dep.'s home: the prototype's one screen, three steps, and no merge pack export
 await page.click('#takeHome');await page.waitForURL(/take\.html/);await page.waitForSelector('#take-words');
 let s0=await txt(page);
 t('take. opens: the song, the words, film it',/1\. the song\./.test(s0)&&/2\. the words\./.test(s0)&&/3\. film it\./.test(s0)&&/record take\./.test(s0));
 t('the merge pack export is gone from the room',!/merge pack|take it with you/.test(s0));
 t('the words from dep. panel lists dep.\'s songs, no file, no paste',await page.locator('#take-dep-song option',{hasText:'my own song'}).count()===1&&!/add dep\. song file|paste dep\. words/.test(s0));
 await shot(page,'01-take-empty');

 // 3. opened on a song: words with their timings, tempo, the instrumental and the original, pulled straight in (nothing here yet, so no question)
 await page.goto(base+'/stage/take.html#song=own1');
 await until(page,()=>/3 lines, 3 timed/.test(document.body.innerText),15000);await sleep(600);
 const s1={w:await words(page),t:await txt(page),title:await page.inputValue('#take-title'),bpm:await page.inputValue('#take-bpm'),hash:await page.evaluate(()=>location.hash)};
 t('dep. words pulled in whole, with their timings',s1.w==='my first line\nmy second line\nmy third line'&&/my own song — 3 lines, 3 timed/.test(s1.t),s1.w);
 t('title and tempo from the song',s1.title==='my own song'&&s1.bpm==='120',[s1.title,s1.bpm]);
 t('dep.\'s track is the instrumental, ident.\'s finished song is the original',/my own song \(dep\.\) · 0:12/.test(s1.t)&&/my own song \(master\)\.wav · 0:12/.test(s1.t));
 const cr1=await page.evaluate(()=>({w:document.querySelector('#take-credit-writer').value,l:document.querySelector('#take-release-link').value}));
 t('the credits and release link on the song come in with the words',cr1.w==='me'&&cr1.l==='https://example.com/my-own-song',cr1);
 t('the autocue marker, the song times on the lines, and the address tidied',/autocue · dep\./.test(s1.t)&&/0:03/.test(s1.t)&&s1.hash==='',s1.hash);
 await shot(page,'02-take-pulled');

 // 4. reopened plain: words, timings and settings remembered, dep.'s track back by itself
 await page.goto(base+'/stage/take.html');await until(page,()=>/my own song \(dep\.\) · 0:12/.test(document.body.innerText),15000);
 t('reopened: words and the track come back with nothing to add',(await words(page))===s1.w&&/3 lines, 3 timed/.test(await txt(page)));
 const v1=await page.evaluate(()=>JSON.parse(localStorage.getItem('take-v1')));
 t('take-v1 keeps its own shape, with the dep. song added beside it',v1&&v1.depSong==='own1'&&v1.wordsSource==='dep'&&Array.isArray(v1.importedTimes)&&v1.importedTimes[1]===3&&'syncNudge' in v1,v1);

 // 4b. open in ident. before any take: ident. opens on the song, words timed, credits and release link carried
 const pre=await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='open in ident.');return{b:!!b&&!!b.offsetParent,line:/no take yet\. ident\. opens on the song, words timed/.test(document.body.innerText)}});
 t('take.: open in ident. is there before recording, with a plain line',pre.b&&pre.line,pre);
 await btn(page,'open in ident.').click();await page.waitForURL(/\/ident\/#song=own1/,{timeout:15000});
 await until(page,()=>window.__clips&&window.__clips.state().song==='own1',20000);await sleep(800);
 const pi=await page.evaluate(()=>({st:window.__clips.state().lines,c:document.querySelector('#carryN').innerText,h:document.querySelector('#carryN').hidden}));
 t('ident. opens on the song before a take: its timed words and the credits and release link, carried',pi.st===3&&!pi.h&&/credits: written by me\./.test(pi.c)&&/release link: https:\/\/example\.com\/my-own-song\./.test(pi.c),pi);
 const d4=(await idbAll(page,'dc-stage','songs')).find(x=>x.id==='own1');
 t('nothing new typed, so the song is left as it was',JSON.stringify(d4)===JSON.stringify(before.songs.find(x=>x.id==='own1')));
 const demo=(await idbAll(page,'dc-stage','songs')).find(x=>x.demo);await page.selectOption('#song',demo.id);await sleep(600);
 const pb=await page.evaluate(()=>({h:document.querySelector('#carryN').hidden,t:document.querySelector('#carryN').innerText}));
 t('a song with no credits: nothing carried, nothing made up',pb.h&&pb.t==='',pb);
 await page.goto(base+'/stage/take.html');await until(page,()=>/my own song \(dep\.\) · 0:12/.test(document.body.innerText),15000);

 // 5. words edited here, then the song opened again: it asks, says what changes, keeps the old words to put back
 await page.fill('#take-words','my first line\nmy second line, changed here\nmy third line');
 await until(page,()=>/edited here\. dep\. itself is unchanged/.test(document.body.innerText),5000);
 await page.goto(base+'/stage/take.html#song=own1');await until(page,()=>/pulling this in changes what is here/.test(document.body.innerText),15000);
 let s5=await txt(page);t('it asks first, and says what changes',/the words here \(3 lines, 3 timed\) make way for the words in dep\. \(3 lines, 3 timed\)/.test(s5),(s5.match(/the words here[^\n]*/)||[''])[0]);
 t('nothing changed while it asks',(await words(page)).includes('changed here'));
 await btn(page,'keep what is here.').click();await sleep(300);
 t('keep what is here: the edited words stay',(await words(page)).includes('changed here')&&!/pulling this in/.test(await txt(page)));
 await btn(page,'pull from dep. again.').click();await until(page,()=>/pulling this in changes/.test(document.body.innerText),5000);await btn(page,'pull them in.').click();await sleep(400);
 t('pull them in: dep.\'s words again',(await words(page))===s1.w);
 await btn(page,'put the previous words back.').click();await sleep(300);
 t('and the edited words can be put back',(await words(page)).includes('changed here'));
 await btn(page,'put the previous words back.').click();await sleep(300);
 t('and swapped back again',(await words(page))===s1.w&&/3 lines, 3 timed/.test(await txt(page)));
 const d5=(await idbAll(page,'dc-stage','songs')).find(x=>x.id==='own1');
 t('dep.\'s song is untouched by any of it',JSON.stringify(d5)===JSON.stringify(before.songs.find(x=>x.id==='own1')));

 // 6. film it: fake camera on, until i stop, count in at 120 bpm, the autocue follows the song
 await btn(page,'turn camera on.').click();await until(page,()=>!!document.querySelector('video')&&document.querySelector('video').readyState>=2,15000);
 await btn(page,'until i stop.').click();
 await page.getByRole('button',{name:'record take.'}).click();
 await until(page,()=>/counting in/.test(document.body.innerText),3000);const cin=await txt(page);
 await until(page,()=>/next line\./.test(document.body.innerText)&&/stop\./.test(document.body.innerText),6000);
 const cue=()=>page.evaluate(()=>[...document.querySelectorAll('.aspect-\\[9\\/16\\] p')].map(e=>e.textContent).join(' | '));
 const recA=await cue();let recB='';for(let i=0;i<24&&!/^my second line/.test(recB);i++){await sleep(250);recB=await cue()}
 await page.evaluate(()=>window.scrollTo(0,0));await shot(page,'03-recording');
 t('count in, then the autocue moves with the song',/counting in/.test(cin)&&/^my first line/.test(recA)&&/^my second line \| my third line/.test(recB),[recA,recB]);
 await page.getByRole('button',{name:'stop.',exact:true}).click();
 await until(page,()=>/that's the take\./.test(document.body.innerText),10000);await sleep(800);
 const s6=await txt(page);
 t('stop lands on the preview, dep. words already timed on both clocks',/the words, already timed\./.test(s6)&&/0:03 in clip · 0:03 song/.test(s6)&&!/tap lines in\./.test(s6));
 await shot(page,'04-preview');

 // 7. the sound for ident.: original song, nudged; the handoff says so
 await btn(page,'original song.').click();await page.click('[aria-label="Nudge the sound later by 0.1 seconds"]');
 t('original chosen, nudge +0.1s',/nudge: \+0\.1s/.test(await txt(page))&&await btn(page,'original song.').getAttribute('aria-pressed')==='true');
 const [dl]=await Promise.all([page.waitForEvent('download'),btn(page,'save ident handoff.').click()]);const ho=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
 t('the ident handoff, as prototyped',ho.kind==='take-ident-handoff'&&ho.version===1&&ho.soundChoice==='original'&&ho.syncNudgeSec===0.1&&ho.anchor.songTimeSec===0&&ho.lines.length===3&&ho.lines[1].songTimeSec===3&&ho.lines[1].videoTimeSec===3&&ho.wordsSource==='dep',ho.lines);

 // 7b. the little extras: a credit typed once, the worked mark, print credits. prints on this site
 await page.click('summary:has-text("the little extras.")');await page.fill('#take-credit-producer','a friend');
 await btn(page,'this one worked.').click();
 await page.evaluate(()=>{window.__printed=0;window.print=()=>{window.__printed++}});
 await btn(page,'print credits.').click();await sleep(300);
 const pr=await page.evaluate(()=>({n:window.__printed,open:document.querySelector('details').open,sheet:document.querySelector('.credits-sheet').innerText,old:/>\s*credits sheet\.\s*</.test(document.body.innerHTML)}));
 t('print credits. opens the extras and prints the sheet',pr.n===1&&pr.open&&/produced by:\s*a friend/.test(pr.sheet)&&/written by:\s*me/.test(pr.sheet)&&!pr.old,pr);
 const css=fs.readFileSync(path.join(ROOT,'stage/take.css'),'utf8');
 t('the a4 print styles are in the built css',/@page\{size:A4;margin:18mm\}/.test(css.replace(/\s/g,''))&&/\.credits-sheet/.test(css));
 // 8. send to ident.: the take kept on this phone, the song record gains the take, and ident. opens on it
 await btn(page,'open in ident.').click();await page.waitForURL(/\/ident\/#take=take%3Aown1/,{timeout:20000});
 const tk=(await idbAll(page,'dep-take','takes'))||[];
 t('the take is kept for ident., with both songs and the handoff',tk.length===1&&tk[0].id==='take:own1'&&tk[0].song==='own1'&&tk[0].instrumentalName==='my own song (dep.)'&&tk[0].originalFrom==='ident'&&tk[0].handoff.soundChoice==='original',tk.map(x=>({id:x.id,i:x.instrumentalName,o:x.originalName})));
 const after={songs:await idbAll(page,'dc-stage','songs'),sets:await idbAll(page,'dc-stage','sets'),audio:await audioKeys(page)};const ow=after.songs.find(x=>x.id==='own1');
 t('dep.\'s song gains the take reference, anchor, nudge and choice',ow.take&&ow.take.ref==='take:own1'&&ow.take.sound==='original'&&ow.take.nudgeSec===0.1&&ow.take.anchorSec===0,ow.take);
 t('the credits and release link live on the song record, typed once',ow.credits&&ow.credits.writer==='me'&&ow.credits.producer==='a friend'&&ow.releaseLink==='https://example.com/my-own-song',{c:ow.credits,l:ow.releaseLink});
 t('the handoff carries credits, end card, caption, alt text, captions and the worked mark',tk[0].handoff.credits.producer==='a friend'&&tk[0].handoff.endCard.link==='https://example.com/my-own-song'&&/produced by a friend/.test(tk[0].handoff.caption)&&/vertical video/.test(tk[0].handoff.altText)&&tk[0].handoff.captions.burnIn===true&&tk[0].handoff.worked.thisOneWorked===true&&tk[0].handoff.worked.hookLine==='my first line',tk[0].handoff.worked);
 t('and nothing else on dep. changes: songs, words, timings, sets, tracks',JSON.stringify(strip(after.songs))===JSON.stringify(strip(before.songs))&&JSON.stringify(after.sets)===JSON.stringify(before.sets)&&JSON.stringify(after.audio)===JSON.stringify(before.audio));

 // 9. ident. on the take: the take's video, the chosen sound from the anchor plus the nudge, the words on their lines
 await until(page,()=>window.__clips&&window.__clips.state().song==='take:own1',20000);await sleep(1500);
 const i1=await page.evaluate(()=>({st:window.__clips.state(),row:!document.querySelector('#takeRow').hidden,aud:[...document.querySelectorAll('#takeAud button')].map(b=>b.getAttribute('aria-pressed')),nv:document.querySelector('#takeNV').textContent,len:document.querySelector('#len').textContent,hid:document.querySelector('#aud').closest('.f').classList.contains('tkoff'),sel:document.querySelector('#song').value}));
 t('ident. opens on the take, sound as sent: original, +0.1 s',i1.row&&i1.sel==='take:own1'&&i1.aud[1]==='true'&&/\+0\.1 s/.test(i1.nv)&&i1.hid,i1);
 const vd=await page.evaluate(()=>new Promise(res=>{const r=indexedDB.open('dep-take',1);r.onsuccess=()=>{const q=r.result.transaction('takes').objectStore('takes').get('take:own1');q.onsuccess=()=>{const v=document.createElement('video');v.src=URL.createObjectURL(q.result.video);v.onloadedmetadata=()=>{if(isFinite(v.duration))return res(v.duration);v.ondurationchange=()=>{if(isFinite(v.duration))res(v.duration)};v.currentTime=1e7}}}}));
 t('the clip is the whole take, from the anchor (0:00), with its lines',i1.st.lines===3&&i1.st.CT.cs===0&&Math.abs(i1.st.CT.ce-vd)<.05&&vd>2&&/the whole take/.test(i1.len),{CT:i1.st.CT,video:vd});
 const i7=await page.evaluate(()=>({n:document.querySelector('#takeEndN').textContent,sh:document.querySelector('#takeSheet').innerText,end:document.querySelector('[data-t=end]').getAttribute('aria-pressed')}));
 t('ident.: the end card on, with the title, credits and release link',i7.end==='true'&&/the credits and the release link/.test(i7.n)&&/produced by:\s*a friend/.test(i7.sh)&&/example\.com\/my-own-song/.test(i7.sh),i7);
 const ec=await page.evaluate(()=>{const cv=document.querySelector('#cv'),K=window.__clips.state().CT,ce=K.ce;try{K.ce=K.cs+10;window.__clips.frame(K.cs+7);const before=cv.toDataURL();window.__clips.frame(K.cs+9.9);return{ok:true,drew:cv.toDataURL()!==before,png:cv.toDataURL()}}catch(e){return{ok:false,e:String(e)}}finally{K.ce=ce;window.__clips.frame(K.cs)}});
 if(SHOT&&ec.png)fs.writeFileSync(path.join(SHOT,'05b-end-card.png'),Buffer.from(ec.png.split(',')[1],'base64'));
 t('ident.: the take\'s end card draws (a 10 s clip, at its last second)',ec.ok&&ec.drew,ec.e);
 await page.evaluate(()=>{window.__printed=0;window.print=()=>{window.__printed++;window.__cls=document.body.classList.contains('tkprint')}});await page.click('#takePrint');
 t('ident.: print credits. prints the same sheet on its own',await page.evaluate(()=>window.__printed===1&&window.__cls===true));
 await shot(page,'05-ident-take');
 const i2=await page.evaluate(async()=>{const a=document.querySelector('#play');a.click();await new Promise(r=>setTimeout(r,1500));const st=window.__clips.state();a.click();return{t:st.tPos}});
 t('it plays',i2.t>0.5,i2);
 await page.click('#takeAud button[data-v="live"]');await sleep(300);await page.click('#takeNudge button[data-d="0"]');await sleep(300);
 const i3=await page.evaluate(()=>{const C=JSON.parse(localStorage.getItem('dep-clips'));return{a:C.audio['take:own1'],n:(C.tkNudge||{})['take:own1']&&C.tkNudge['take:own1'].live,o:C.nudge['take:own1'],p:document.querySelector('#takeAud button[data-v="live"]').getAttribute('aria-pressed')}});
 t('live take or original, and the nudge, change here without re-syncing by hand',i3.a==='live'&&i3.n===0&&i3.p==='true',i3);
 await page.click('#takeNudge button[data-d="0.5"]');await sleep(200);await page.click('#takeAud button[data-v="original"]');await sleep(300);
 const i3b=await page.evaluate(()=>document.querySelector('#takeNV').textContent);await page.reload();await until(page,()=>window.__clips&&window.__clips.state().song==='take:own1',20000);await sleep(800);
 const i3c=await page.evaluate(()=>{const C=JSON.parse(localStorage.getItem('dep-clips'));return{nv:document.querySelector('#takeNV').textContent,m:C.tkNudge['take:own1']}});
 t('the nudge is kept per sound, and stays after a reload',/\+0\.1 s/.test(i3b)&&/\+0\.1 s/.test(i3c.nv)&&i3c.m.live===0.5,{i3b,i3c});
 await page.click('#takeAud button[data-v="live"]');await sleep(300);
 const i3d=await page.evaluate(()=>document.querySelector('#takeNV').textContent);t('and the live take keeps its own',/\+0\.5 s/.test(i3d),i3d);
 await page.click('#takeNudge button[data-d="0"]');await sleep(200);
 const i4=await page.evaluate(async()=>{const a=document.querySelector('#play');a.click();await new Promise(r=>setTimeout(r,1200));const st=window.__clips.state();a.click();return{t:st.tPos,err:document.querySelector('.toast,#toast')?.textContent||''}});
 t('the live take plays too: the take\'s own sound with the instrumental under it',i4.t>0.4,i4);

 // 10. making the video file from the take
 await page.click('#make');await page.click('#eGo');
 await until(page,()=>!document.querySelector('#eDone').hidden||!document.querySelector('#exp').open,180000);
 const mk=await page.evaluate(()=>new Promise(res=>{const v=document.querySelector('#eVid');const out={info:document.querySelector('#eInfo').textContent,open:document.querySelector('#exp').open};if(!v.src)return res(out);const go=()=>{out.dur=v.duration;res(out)};if(v.readyState>=1)go();else v.onloadedmetadata=go;setTimeout(()=>res(out),5000)}));
 t('a take marked this one worked. in take. stays marked when it is made',await page.evaluate(()=>document.querySelector('#eWorked').getAttribute('aria-pressed')==='true'&&/carried from take\./.test(document.querySelector('#eWorkedNote').textContent)));
 t('ident. makes the video file from the take, as long as the take',mk.open&&/mp4|webm/.test(mk.info)&&Math.abs(mk.dur-vd)<.2,mk);
 const pc=await page.evaluate(()=>({c:document.querySelector('#pCap').value,a:document.querySelector('#pAlt').value}));
 t('ident.: the post uses the caption and alt text written in take.',/produced by a friend/.test(pc.c)&&/example\.com\/my-own-song/.test(pc.c)&&/^vertical video/.test(pc.a),pc);
 await shot(page,'06-ident-made');

 // 11. back on a song of dep.: the song's own sound settings, and the take's panel away
 await page.selectOption('#song','own1');await sleep(800);
 const i5=await page.evaluate(()=>({row:document.querySelector('#takeRow').hidden,aud:document.querySelector('#aud').closest('.f').classList.contains('tkoff'),bg:JSON.parse(localStorage.getItem('dep-clips')).look.bgType}));
 t('on a dep. song, ident. is as it was: its own sound choice, no take panel',i5.row&&!i5.aud,i5);
 const i6=await page.evaluate(async()=>{const a=document.querySelector('#play');a.click();await new Promise(r=>setTimeout(r,1500));const st=window.__clips.state();a.click();return{song:st.song,t:st.tPos,cs:st.CT.cs}});
 t('and a dep. song still plays as before',i6.song==='own1'&&i6.t-i6.cs>0.5,i6);

 const cn=await page.evaluate(()=>document.querySelector('#carryN').innerText);
 if(process.env.DBG)console.log('DBGC',JSON.stringify(await page.evaluate(()=>({made:JSON.parse(localStorage.getItem('dep-clips')).made,st:window.__clips.state().song,fv:document.querySelector('#eFiveNote')&&document.querySelector('#eFiveNote').textContent}))));
 t('on the song after the take: both credits and the link carried, the worked hook said',/written by me · produced by a friend/.test(cn)&&/release link:/.test(cn)&&/this one worked\. hook: my first line\./.test(cn),cn);
 const sa=await page.evaluate(async()=>{const b=document.querySelector('[data-t=safe]');const a=b.getAttribute('aria-pressed'),x=JSON.parse(localStorage.getItem('dep-clips')).x.safe;b.click();await new Promise(r=>setTimeout(r,200));const a2=b.getAttribute('aria-pressed'),x2=JSON.parse(localStorage.getItem('dep-clips')).x.safe;b.click();return{label:b.textContent,a,a2,x,x2}});
 t('ident.: keep clear of the buttons. still toggles the safe area',sa.label==='keep clear of the buttons.'&&sa.a!==sa.a2&&sa.x!==sa.x2,sa);
 await page.evaluate(()=>{const d=document.querySelector('#exp');if(d.open)d.close()});await sleep(200);await page.click('#make');await sleep(500);
 const fv=await page.evaluate(()=>{const s=document.querySelector('select[data-role=chorus]');const r={v:s&&s.value,end:document.querySelector('[data-t=end]').getAttribute('aria-pressed'),n:(document.querySelector('#eFiveNote')||{}).textContent||''};if(document.querySelector('#exp').close)document.querySelector('#exp').close();else document.querySelector('#exp').open=false;return r});
 t('the next make five of the song starts its chorus from the hook that worked, and the end card setting is the song\'s own',fv.v==='0'&&fv.end==='false'&&/the hook that worked: "my first line"/.test(fv.n),fv);

 // 12. the whole-song pack: saved, then restored over edited words, which can be put back
 await page.goto(base+'/stage/take.html');await page.waitForSelector('#take-words');await sleep(600);
 await page.click('summary:has-text("the little extras.")');
 const [pk]=await Promise.all([page.waitForEvent('download'),btn(page,'save song pack.').click()]);const pkp=await pk.path();const pkj=JSON.parse(fs.readFileSync(pkp,'utf8'));
 t('save song pack.: one small file, no audio or video in it',pkj.kind==='kept-set-song-pack'&&pkj.version===1&&pkj.words.length===3&&pkj.credits.producer==='a friend'&&fs.statSync(pkp).size<6000,fs.statSync(pkp).size);
 await page.fill('#take-words','other words\nall new');await sleep(200);
 await page.setInputFiles('input[aria-label="Restore a song pack saved from take"]',{name:'pack.json',mimeType:'application/json',buffer:fs.readFileSync(pkp)});
 await until(page,()=>/song restored from the pack/.test(document.body.innerText),5000);
 const rs=await words(page);await btn(page,'put the previous words back.').click();await sleep(300);
 t('restore song pack.: the words back, and the ones it replaced can be put back',rs===s1.w&&(await words(page))==='other words\nall new',rs);
 await btn(page,'put the previous words back.').click();await sleep(300);

 // 13. the hub: direct link, four rooms, the songs, each opening in every room
 await page.goto(base+'/stage/kept-set.html');await until(page,()=>document.querySelectorAll('li.song').length>0,10000);
 const hb=await page.evaluate(()=>({t:document.title,ni:document.querySelector('meta[name=robots]').content,rooms:[...document.querySelectorAll('.rooms a')].map(a=>a.textContent+'>'+a.getAttribute('href')),line:document.querySelector('.lede').textContent,foot:document.querySelector('footer').textContent,
  own:[...document.querySelectorAll('li.song')].find(l=>/my own song/.test(l.textContent))?.innerHTML||'',sw:document.documentElement.scrollWidth,small:[...document.querySelectorAll('a,button')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<47.5).map(e=>e.textContent)}));
 t('hub: title, noindex, the line, four rooms, the footer',hb.t==='kept set. by dan crane.'&&/noindex/.test(hb.ni)&&hb.line==='write it. play it. film it. post it.'&&hb.rooms.join('|')==='draft. the page.>/stage/draft.html|dep. the stage.>/stage/|take. the camera.>/stage/take.html|ident. the post.>/ident/'&&hb.foot==='local. no account. nothing leaves this device.',hb);
 t('hub: each song opens in draft., dep., take. and ident.',['/stage/draft.html#song=own1','/stage/#song=own1','/stage/take.html#song=own1','/ident/#song=own1'].every(h=>hb.own.includes('href="'+h+'"')),hb.own.slice(0,300));
 t('hub: 48px targets, no sideways scroll at 375',hb.small.length===0&&hb.sw<=375,hb);
 const nav=[R0('index.html'),R0('sitemap.xml')].some(x=>/kept-set/.test(x));t('hub: not in the site\'s navigation or sitemap',!nav);
 const [hp]=await Promise.all([page.waitForEvent('download'),page.locator('li.song',{hasText:'my own song'}).getByRole('button',{name:'save pack.'}).click()]);const hpj=JSON.parse(fs.readFileSync(await hp.path(),'utf8'));
 t('hub: save pack. writes the song pack take. restores',hpj.kind==='kept-set-song-pack'&&hpj.words.length===3&&hpj.words[1].time===3&&hpj.credits.producer==='a friend'&&hpj.releaseLink==='https://example.com/my-own-song',hpj.credits);
 await page.evaluate(()=>{window.__printed=0;window.print=()=>{window.__printed++;window.__sheet=document.querySelector('#sheet').innerText}});
 await page.locator('li.song',{hasText:'my own song'}).getByRole('button',{name:'print credits.'}).click();
 const hpr=await page.evaluate(()=>({n:window.__printed,s:window.__sheet}));t('hub: print credits. prints the song\'s credits sheet',hpr.n===1&&/produced by:\s*a friend/.test(hpr.s),hpr);
 await page.click('li.song:has-text("my own song") a[href="/stage/#song=own1"]');await page.waitForURL(/\/stage\/$/,{timeout:15000});
 await until(page,()=>{const t=document.querySelector('#lyrText');return t&&/my first line/.test(t.value)},15000).then(()=>t('hub: dep. opens on that song\'s words',true)).catch(e=>t('hub: dep. opens on that song\'s words',false,String(e)));
 await page.goto(base+'/stage/kept-set.html');await until(page,()=>document.querySelectorAll('li.song').length>0,10000);
 await page.evaluate(()=>navigator.serviceWorker&&navigator.serviceWorker.ready);await sleep(4000);
 await cx.setOffline(true);await page.reload().catch(()=>{});await sleep(800);
 const off=await page.evaluate(()=>({t:document.title,n:document.querySelectorAll('li.song').length})).catch(e=>({e:String(e)}));await cx.setOffline(false);
 t('hub: opens again with no signal, songs listed',off.t==='kept set. by dan crane.'&&off.n>0,off);
 const cx2=await br.newContext({viewport:{width:375,height:812}});const p2=await cx2.newPage();await p2.goto(base+'/stage/kept-set.html');await sleep(800);
 const em=await p2.evaluate(async()=>({e:!document.querySelector('#empty').hidden,t:document.querySelector('#empty').innerText,dbs:(await indexedDB.databases()).map(d=>d.name)}));
 await p2.goto(base+'/stage/');await sleep(1500);const dp=await p2.evaluate(()=>new Promise(res=>{const r=indexedDB.open('dc-stage',1);r.onsuccess=()=>{const d=r.result;res([...d.objectStoreNames].join(','))}}));
 const tiers=await p2.evaluate(()=>/£|\$\d|price|upgrade|unlock/i.test(document.body.innerText));
 t('hub on a fresh device: a plain empty state pointing to draft., only dep.\'s own store, dep. still starts, no price anywhere',em.e&&/no songs yet\. start one in draft\./.test(em.t)&&em.dbs.join()==='dc-stage'&&dp==='audio,sets,songs'&&!tiers,{em,dp,tiers});
 await cx2.close();

 // 14. the room at 375 wide, in the dark too
 await page.goto(base+'/stage/take.html');await page.waitForSelector('#take-words');await sleep(600);
 const w=await page.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,wide:[...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>document.documentElement.clientWidth+1&&!e.closest('[aria-label="Word size"]')).map(e=>e.tagName+' '+(e.textContent||'').slice(0,20))}));
 // known, from the prototype and left as it is (listed in the report): the camera flip and the three word sizes share one row that does not wrap, about 30 px too wide at 375
 t('no sideways scroll at 375 except the prototype\'s word-size row (listed, left as it is)',w.wide.length===0&&w.sw-w.cw<40,w);
 const small=await page.evaluate(()=>[...document.querySelectorAll('button,select,input:not([type=file])')].filter(e=>e.offsetParent&&!e.closest('.sr-only')&&e.getBoundingClientRect().height<43.5).map(e=>(e.getAttribute('aria-label')||e.textContent||e.id||e.type).slice(0,30)));
 t('controls are 44px or taller (prototype\'s range slider aside)',small.every(x=>/^range$|start point|^take-start/.test(x)||x==='range'),small);
 await page.emulateMedia({colorScheme:'dark'});await sleep(200);
 const dk=await page.evaluate(()=>getComputedStyle(document.body.firstElementChild.firstElementChild).backgroundColor);
 t('dark follows the system: ink page',/rgb\(35, 26, 21\)/.test(dk),dk);await shot(page,'07-dark');
 }catch(e){t('ran to the end',false,String(e&&e.stack||e));if(process.env.DBG)console.log("ERRS",JSON.stringify(errs),(await txt(page).catch(()=>"")).slice(0,1500))}
 t('nothing leaves the device',offsite.length===0,offsite.slice(0,5));
 t('no page errors',errs.length===0,errs.slice(0,5));
 await br.close();srv.close();const bad=res.filter(x=>!x[1]).length;console.log('\n'+(res.length-bad)+'/'+res.length+' pass');process.exit(bad?1:0)})();
