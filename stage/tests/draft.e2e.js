// browser test for draft. in dep.: real pages, real storage, a phone-sized screen (375 x 812), chromium.
// run from the site's folder: node stage/tests/draft.e2e.js   (serves the folder itself; needs playwright and chromium). SHOT=dir saves screenshots.
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..');
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.json':'application/json','.wasm':'application/wasm','.mjs':'text/javascript'};
function serve(){return new Promise(res=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0].split('#')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
 if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});s.listen(0,()=>res(s))})}
// a backing track: 16 s of kick, snare and a low note at 120 bpm, as a 16-bit wav
function wav(sec=16,bpm=120){const sr=22050,n=sr*sec,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
 const beat=60/bpm*sr;for(let i=0;i<n;i++){const k=Math.floor(i/beat),ph=(i-k*beat)/sr;let v=.15*Math.sin(2*Math.PI*55*i/sr);if(k%2===0)v+=.8*Math.exp(-ph*30)*Math.sin(2*Math.PI*(60+80*Math.exp(-ph*40))*ph);else v+=.4*Math.exp(-ph*25)*(Math.random()*2-1);b.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(v*20000))),44+i*2)}return b}
const res=[];const t=(name,ok,got)=>{res.push([name,!!ok,got]);console.log((ok?'pass ':'FAIL ')+name+(got!==undefined?': '+JSON.stringify(got).slice(0,300):''))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// poll a check that answers with a promise (page.waitForFunction takes a promise for a yes)
async function until(page,fn,ms){const end=Date.now()+(ms||30000);for(;;){if(await page.evaluate(fn).catch(()=>false))return true;if(Date.now()>end)throw new Error('timed out: '+fn.toString().slice(0,120));await sleep(250)}}
// dep's storage, read from inside a page
const depAll=(page,st)=>page.evaluate(st=>new Promise((res,rej)=>{const r=indexedDB.open('dc-stage',1);r.onsuccess=()=>{const q=r.result.transaction(st).objectStore(st).getAll();q.onsuccess=()=>{res(q.result);r.result.close()};q.onerror=()=>rej(q.error)}}),st);
const audioKeys=page=>page.evaluate(()=>new Promise(res=>{const r=indexedDB.open('dc-stage',1);r.onsuccess=()=>{const s=r.result.transaction('audio').objectStore('audio');const q=s.getAllKeys();q.onsuccess=()=>{const ks=q.result;const out={};let n=ks.length;if(!n)return res(out);for(const k of ks){const g=s.get(k);g.onsuccess=()=>{out[k]=g.result.byteLength;if(!--n)res(out)}}}}}));
const SHOT=process.env.SHOT;const shot=async(page,n)=>{if(SHOT){fs.mkdirSync(SHOT,{recursive:true});await page.screenshot({path:path.join(SHOT,n+'.png')})}};
const pad=page=>page.evaluate(()=>[...document.querySelectorAll('main textarea')].map(x=>x.value).join('\n').replace(/\n+$/,''));
const txt=page=>page.evaluate(()=>document.body.innerText);
const footBtn=(page,re)=>page.locator('footer button').filter({hasText:re}).first();
const depSongGet=(page,id)=>page.evaluate(id=>new Promise(res=>{const r=indexedDB.open('dc-stage',1);r.onsuccess=()=>{const q=r.result.transaction('songs').objectStore('songs').get(id);q.onsuccess=()=>{res(q.result);r.result.close()}}}),id);
const oldAll=page=>page.evaluate(()=>new Promise(res=>{const r=indexedDB.open('dep-draft',1);r.onsuccess=()=>{const q=r.result.transaction('drafts').objectStore('drafts').getAll();q.onsuccess=()=>{res(q.result);r.result.close()}}}));
async function saved(page){await until(page,()=>/^saved\.$/.test((document.querySelector('header p')||{}).textContent||''),15000)}
(async()=>{const srv=await serve();const base='http://localhost:'+srv.address().port;const tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'draft-'));const trk=path.join(tmp,'my beat.wav');fs.writeFileSync(trk,wav());
 const br=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const cx=await br.newContext({viewport:{width:375,height:812},deviceScaleFactor:1,hasTouch:true,acceptDownloads:true});
 const errs=[],offsite=[];cx.on('request',q=>{const u=new URL(q.url());if(!/^(localhost|127\.0\.0\.1)$/.test(u.hostname)&&!/^(blob|data):/.test(q.url()))offsite.push(q.url())});
 await cx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort());
 const page=await cx.newPage();page.on('pageerror',e=>errs.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|404|ERR_FAILED/.test(m.text()))errs.push(m.text())});
 page.on('dialog',d=>{errs.push('a dialog: '+d.message());d.dismiss()});
 try{
 // 1. dep. with its demo, a song of our own in a set, and a draft from the earlier draft. page
 await page.goto(base+'/stage/');
 await until(page,()=>new Promise(res=>{const r=indexedDB.open('dc-stage',1);r.onsuccess=()=>{try{const q=r.result.transaction('songs').objectStore('songs').getAll();q.onsuccess=()=>res(q.result.some(s=>s.demo))}catch(e){res(false)}};r.onerror=()=>res(false)}),60000);
 await page.evaluate(async()=>{const r=await new Promise(res=>{const q=indexedDB.open('dc-stage',1);q.onsuccess=()=>res(q.result)});const sr=22050,n=sr*12,ab=new ArrayBuffer(44+n*2),v=new DataView(ab);const w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.round(8000*Math.sin(i/9)*(i%11025<2000?1:.1)),true);
  const song={id:'own1',name:'my own song',dur:12,bpm:120,off:0,lufs:-14,trim:0,peaks:[],wave:null,sections:[{t:0,n:'verse'},{t:8,n:'hook'}],lines:[{t:1,x:'my old first line',w:'a',wt:null},{t:3,x:'my old second line',w:'b',wt:[3,3.3,3.6,3.9]}],added:Date.now(),tempo:1.1,key:2,countin:1,layers:[]};
  await new Promise(res=>{const t=r.transaction(['songs','audio','sets'],'readwrite');t.objectStore('songs').put(song);t.objectStore('audio').put(ab,'own1');t.objectStore('sets').put({id:'gig1',name:'friday',items:[{id:'own1',go:'wait'}],slot:20});t.oncomplete=res})});
 await page.evaluate(async b64=>{const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer;const d=await new Promise(res=>{const r=indexedDB.open('dep-draft',1);r.onupgradeneeded=()=>{const x=r.result;x.createObjectStore('drafts',{keyPath:'id'});x.createObjectStore('tracks');x.createObjectStore('sent',{keyPath:'k',autoIncrement:true});x.createObjectStore('handoff',{keyPath:'id'})};r.onsuccess=()=>res(r.result)});
  const L=(vs,cur,w)=>({id:Math.random().toString(36),vs,cur,w,bar:null,t:null,wt:null,s:0});
  await new Promise(res=>{const t=d.transaction(['drafts','tracks'],'readwrite');t.objectStore('drafts').put({v:1,id:'old1',name:'old one',created:Date.now()-9e5,updated:Date.now()-9e5,src:{kind:'file',name:'old beat.wav'},bpm:100,off:.5,beats:4,sections:[],lines:[L(['first old line','first old line v2'],1,'a'),L([''],0,''),L(['third'],0,'')],loop:{on:true,a:2,b:3},learn:0});t.objectStore('tracks').put(bytes,'old1');t.oncomplete=res});d.close()},fs.readFileSync(trk).toString('base64'));
 await page.reload();await sleep(800);
 const before={songs:await depAll(page,'songs'),sets:await depAll(page,'sets'),audio:await audioKeys(page),old:await oldAll(page)};
 t('dep. has its demo, our song in a set, and an old draft',before.songs.some(s=>s.demo)&&before.songs.some(s=>s.id==='own1')&&before.sets.some(s=>s.id==='gig1')&&before.old.length===1);

 // 2. the ways in from dep.: home, the set, the song, the demo
 const ins=await page.evaluate(()=>({home:!!document.querySelector('#draftHome')&&getComputedStyle(document.querySelector('#draftHome')).display!=='none',set:!!document.querySelector('#draftSet'),song:!!document.querySelector('#draftBtn'),tiers:document.body.innerText.match(/unlock|upgrade|\bpro\b|pay /i)}));
 t('dep. has draft. on home, by the set, on the song, with no tier prompt',ins.home&&ins.set&&ins.song&&!ins.tiers,ins);
 await page.click('#draftHome');await page.waitForURL(/draft\.html/);await page.waitForSelector('main textarea');await sleep(1500);await shot(page,'01-old-draft');

 // 3. the old draft comes across: its chosen words, who says them, its loop, and its own track
 await until(page,()=>/instrumental\./.test(document.body.innerText),15000);await sleep(1200);
 let o1={pad:await pad(page),t:await txt(page),title:await page.inputValue('input[aria-label="draft title"]')};
 t('the old draft opens as a pad: chosen version, who says it, the gap',o1.title==='old one'&&o1.pad==='1: first old line v2\n\nthird',o1.pad);
 await page.click('[aria-label="open instrumental track controls"]');o1.t=await txt(page);
 t('with its track and its loop, bars 2 to 3, back',/old beat\.wav/.test(o1.t)&&/bars 2–3/.test(o1.t),o1.t.match(/bars \d+–\d+/)?.[0]);
 const old2=await oldAll(page);t('the old store is left exactly as it was',JSON.stringify(old2)===JSON.stringify(before.old));

 // 4. dep.'s song screen opens draft. on the song: words, sections, tempo, and its own track, nothing to add
 await page.goto(base+'/stage/draft.html#song=own1');await until(page,()=>/instrumental\./.test(document.body.innerText)&&document.querySelector('input[aria-label="draft title"]').value==='my own song',15000);await sleep(1500);
 const s1={pad:await pad(page),t:await txt(page),hash:await page.evaluate(()=>location.hash)};
 t('on the song: its words with who says them, its section as a marker',s1.pad==='[verse]\n1: my old first line\n2: my old second line',s1.pad);
 t('its tempo is kept, not swapped for a heard one',/120\s*bpm\./.test(s1.t)&&!/using it, with the first beat/.test(s1.t),(s1.t.match(/heard about[^\n]*/)||[''])[0]);
 t('and the address is tidied',s1.hash==='');
 t('the pad is in front, the track one tap away',await page.locator('[aria-label="open instrumental track controls"]').isVisible());
 await shot(page,'02-song');

 // 5. writing: one more line, autosave
 const ta=page.locator('main textarea').nth(2);await ta.click();await page.keyboard.press('End');await page.keyboard.press('Enter');await page.keyboard.type('a brand new line');
 await saved(page);t('the pad takes a new line and saves itself',(await pad(page)).endsWith('2: my old second line\na brand new line'));

 // 6. loop 4 bars from bar one, mark it as a chorus, and it all comes back after closing
 await page.click('[aria-label="open instrumental track controls"]');await page.click('[aria-label="loop 4 bars from bar one"]');await until(page,()=>/bars 1–4/.test(document.body.innerText),5000);
 await page.click('[aria-label="mark this loop as chorus, 4 bars"]');await saved(page);
 t('mark this loop as: [chorus 4 bars] goes in the pad',(await pad(page)).includes('[chorus 4 bars]'),await pad(page));
 await page.goto(base+'/stage/draft.html');await until(page,()=>/instrumental\./.test(document.body.innerText),15000);await sleep(1200);await page.click('[aria-label="open instrumental track controls"]');await until(page,()=>/bars 1–4/.test(document.body.innerText),15000);
 const r1={pad:await pad(page),title:await page.inputValue('input[aria-label="draft title"]')};
 t('reopened: the same draft, its words, markers, track and loop',r1.title==='my own song'&&r1.pad.includes('a brand new line')&&r1.pad.includes('[chorus 4 bars]'),r1);
 await shot(page,'03-loop');

 // 7. play, and the same "no sound came out" guard as on stage
 await footBtn(page,/^play\.$/).click();
 await until(page,()=>{const a=document.querySelector('audio');return a&&!a.paused&&a.currentTime>0.3},10000);t('play plays the song\'s track through the media element',true);
 await page.evaluate(()=>{document.querySelector('audio').playbackRate=0});
 await until(page,()=>/starting it again|going again/.test(document.body.innerText),8000);
 await until(page,()=>/going again/.test(document.body.innerText),8000);t('a stall: it starts the sound again once, and says so',true);
 await page.evaluate(()=>{const a=document.querySelector('audio');a.defaultPlaybackRate=0;a.playbackRate=0});
 await until(page,()=>/no sound came out, so it's stopped, ready at \d+:\d\d\. tap play to try again\. on an iphone, check the silent switch and the volume\./.test(document.body.innerText),12000);
 const ns=await page.evaluate(()=>({paused:document.querySelector('audio').paused,btn:[...document.querySelectorAll('footer button')].map(b=>b.textContent)}));
 t('a second stall: stopped, ready, with the silent-switch note, as on stage',ns.paused&&ns.btn.includes('play.'),ns);
 await page.evaluate(()=>{const a=document.querySelector('audio');a.defaultPlaybackRate=1;a.playbackRate=1});
 await footBtn(page,/^play\.$/).click();await until(page,()=>{const a=document.querySelector('audio');return!a.paused&&!/no sound came out/.test(document.body.innerText)},8000);
 t('play again clears the note',true);await footBtn(page,/^pause\.$/).click();

 // 8. put the words on the dep. song: see what changes, say yes, dep. hears; and put them back
 const page2=await cx.newPage();page2.on('pageerror',e=>errs.push('dep tab: '+e));await page2.goto(base+'/stage/');await sleep(1500);
 await footBtn(page,/^more\.$/).click();await page.waitForSelector('[aria-label="which dep. song"]');
 t('more. offers the song this draft came from',(await page.inputValue('[aria-label="which dep. song"]'))==='own1');
 const pre=await depSongGet(page,'own1');
 await page.getByText('check what changes.').click();await page.waitForSelector('text=put these words on my own song.');
 const plan=await txt(page);await shot(page,'04-check');
 t('the check says what stays, what goes on untimed, and changes nothing yet',/2 lines stay as they are, with their timing/.test(plan)&&/1 new or changed line goes on untimed/.test(plan)&&/a brand new line/.test(plan)&&JSON.stringify(await depSongGet(page,'own1'))===JSON.stringify(pre));
 await page.getByText('put these words on my own song.').click();await until(page,()=>/its old words are kept here/.test(document.body.innerText),8000);
 const post=await depSongGet(page,'own1');
 const want=[{t:1,x:'my old first line',w:'a',wt:null},{t:3,x:'my old second line',w:'b',wt:[3,3.3,3.6,3.9]},{t:null,x:'a brand new line',w:'',wt:null}];
 t('the song has the words: kept lines keep their times and word times, the new one is untimed',JSON.stringify(post.lines)===JSON.stringify(want),post.lines);
 const keep=o=>{const c={...o};delete c.lines;delete c.draftAt;return JSON.stringify(c)};
 t('nothing else on the song changed: name, tempo, sections, key, layers',keep(post)===keep(pre));
 t('its track, the other songs and the sets are untouched',JSON.stringify(await audioKeys(page))===JSON.stringify(before.audio)&&JSON.stringify(await depAll(page,'sets'))===JSON.stringify(before.sets)&&JSON.stringify((await depAll(page,'songs')).filter(s=>s.id!=='own1'))===JSON.stringify(before.songs.filter(s=>s.id!=='own1')));
 await until(page2,()=>/new words from draft/.test(document.body.innerText),8000).catch(()=>{});
 t('dep. open in another tab is told',/new words from draft/.test(await page2.evaluate(()=>document.body.innerText)));
 await page.getByText('put the old words back.').click();await until(page,()=>/has its old words back/.test(document.body.innerText),8000);
 t('put the old words back: exactly as they were',JSON.stringify((await depSongGet(page,'own1')).lines)===JSON.stringify(pre.lines));
 await page2.close();

 // 9. a file added by hand: tempo heard, loop kept, and after closing it says plainly to add the file again
 await page.goto(base+'/stage/draft.html#new');await page.waitForSelector('main textarea');await sleep(600);
 await page.setInputFiles('input[aria-label="choose an instrumental audio file"]',trk);
 await until(page,()=>/heard about \d+ bpm|couldn't hear a tempo/.test(document.body.innerText),20000);
 const hd=(await txt(page)).match(/heard about \d+ bpm\. [a-z .]+?\./)?.[0]||'no tempo heard';t('the tempo is listened for on the device, with how sure it is',/heard about \d+ bpm\. (pretty sure|fairly sure|not sure)/.test(hd),hd);
 await page.click('[aria-label="loop 2 bars from bar one"]');await page.locator('main textarea').first().click();await page.keyboard.type('a line to a file');await saved(page);
 await page.goto(base+'/stage/draft.html');await page.waitForSelector('main textarea');await until(page,()=>/written to my beat\.wav/.test(document.body.innerText),10000);
 const m1=await txt(page);t('reopened without the file: it says so plainly, and keeps the loop',/this draft was written to my beat\.wav\. add it again to hear it\. the loop, first beat and markers are kept\./.test(m1)&&(await pad(page))==='a line to a file');
 await shot(page,'05-missing');
 await page.setInputFiles('input[aria-label="choose an instrumental audio file"]',trk);await until(page,()=>/bars 1–2/.test(document.body.innerText),15000);
 t('adding the file again brings the 2-bar loop back',true);

 // 10. import: replace asks twice
 await page.click('[aria-label="import words from notes or a file"]');await page.fill('#import-words-box','[verse 4 bars]\nline one\nline two\n[chorus]\nhook line');
 await page.click('[aria-label="replace this pad with imported words"]');const im1=await pad(page);
 await page.click('[aria-label="replace this pad with imported words"]');const im2=await pad(page);
 t('replace asks twice: the first tap changes nothing',im1==='a line to a file'&&im2.startsWith('[verse 4 bars]\nline one'),[im1,im2]);
 await saved(page);

 // 11. export .lrc: from the first beat, bars advance; a section with no bar count stays untimed
 await footBtn(page,/^more\.$/).click().catch(()=>{});await page.waitForSelector('text=download .lrc');
 const [dl]=await Promise.all([page.waitForEvent('download'),page.getByText('download .lrc').click()]);const lrc=fs.readFileSync(await dl.path(),'utf8');
 const lr=lrc.split('\n');t('.lrc: the verse is timed from the first beat, the chorus without bars is not',/^\[\d\d:\d\d\.\d\d\]\[verse 4 bars\]$/.test(lr[0])&&/^\[\d\d:\d\d\.\d\d\]line one$/.test(lr[1])&&/^\[\d\d:\d\d\.\d\d\]line two$/.test(lr[2])&&lr.includes('hook line')&&!lr.some(l=>/\]hook line/.test(l)),lr);

 // 12. night, and more. stays as left; the drafts list has all three drafts
 await page.click('[aria-label="night mode"]');await saved(page).catch(()=>{});
 await page.goto(base+'/stage/draft.html');await page.waitForSelector('main textarea');await sleep(800);
 const nm=await page.evaluate(()=>({night:document.querySelector('.app-root').classList.contains('app-night'),more:!!document.querySelector('section[aria-label=more]'),drafts:[...document.querySelectorAll('section[aria-label=more] li')].length,fg:getComputedStyle(document.querySelector('main textarea:not(.pad-marker)')).color}));
 t('night and more. are remembered; lyrics are paper on ink',nm.night&&nm.more&&nm.fg==='rgb(232, 226, 216)',nm);
 t('the drafts list holds the old one, the song\'s and the new one',nm.drafts===3,nm.drafts);
 await shot(page,'06-night');
 await page.click('[aria-label="night mode"]');

 // 13. phone layout: no sideways scroll; what is under 44px tall in portrait
 await page.goto(base+'/stage/draft.html#song=own1');await until(page,()=>/instrumental\./.test(document.body.innerText),15000);await sleep(800);
 await page.click('[aria-label="open instrumental track controls"]');await sleep(300);
 const lay=await page.evaluate(()=>{const small=[];for(const el of document.querySelectorAll('button,select,input:not([type=hidden]):not([type=file]),a[href],[role=button]')){const r=el.getBoundingClientRect();if(!r.width||!r.height||getComputedStyle(el).visibility==='hidden')continue;if(el.closest('label[aria-hidden]'))continue;if(r.height<43.5)small.push((el.getAttribute('aria-label')||el.textContent||el.type).trim().slice(0,30)+' '+Math.round(r.width)+'x'+Math.round(r.height))}
  const hs=[...document.querySelectorAll('[aria-label^="drag loop"]')].map(e=>Math.round(e.getBoundingClientRect().width));return{w:document.documentElement.scrollWidth,small,hs}});
 t('no sideways scroll at 375 wide',lay.w<=375,lay.w);
 t('loop handles are at least 56px',lay.hs.length===2&&lay.hs.every(w=>w>=56),lay.hs);
 t('controls under 44px tall in portrait (listed, not hidden)',true,lay.small);

 // 14. flip: the sideways split, each side scrolling on its own
 await page.click('[aria-label^="flip sideways"]');await sleep(500);
 const fl=await page.evaluate(()=>{const r=document.querySelector('.app-root');const p=document.querySelector('.app-pad'),k=document.querySelector('.app-track');return{rot:r.classList.contains('app-rotated'),split:getComputedStyle(r).display,pad:getComputedStyle(p).overflowY,trk:getComputedStyle(k).overflowY}});
 t('flip turns the page and splits waveform and pad, each scrolling',fl.rot&&fl.split==='grid'&&fl.pad==='auto'&&fl.trk==='auto',fl);await shot(page,'07-flip');
 await page.click('[aria-label^="flip sideways"]');

 // 15. nothing left the device; no errors
 t('nothing was sent anywhere but this page\'s own files',offsite.length===0,offsite);
 t('no errors on the page',errs.length===0,errs);
 }catch(e){t('the run finished',false,String(e&&e.stack||e));await shot(page,'zz-fail')}
 await br.close();srv.close();const bad=res.filter(r=>!r[1]);console.log('\n'+(res.length-bad.length)+'/'+res.length+' pass');process.exit(bad.length?1:0)})();
