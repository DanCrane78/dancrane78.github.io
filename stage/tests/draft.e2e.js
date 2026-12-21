// browser test for draft. with dep.: real pages, real storage, a phone-sized screen.
// run from the site's folder: node stage/tests/draft.e2e.js   (serves the folder itself on a free port; needs playwright and chromium)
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
(async()=>{const srv=await serve();const base='http://localhost:'+srv.address().port;const tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'draft-'));const trk=path.join(tmp,'my beat.wav');fs.writeFileSync(trk,wav());
 const br=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const cx=await br.newContext({viewport:{width:375,height:812},deviceScaleFactor:1,hasTouch:true,acceptDownloads:true});
 const errs=[];const page=await cx.newPage();page.on('pageerror',e=>errs.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|404/.test(m.text()))errs.push(m.text())});
 let dialogs=[],answer=true;page.on('dialog',d=>{dialogs.push(d.message());if(d.type()==='prompt')d.accept('verse');else answer?d.accept():d.dismiss()});
 try{
 // 1. dep makes its demo on a first visit; we add a song of our own with words, the way dep adds any file
 await page.goto(base+'/stage/');await page.waitForFunction(()=>window.__dep!==undefined||document.readyState==='complete');
 await until(page,()=>new Promise(res=>{const r=indexedDB.open('dc-stage',1);r.onsuccess=()=>{try{const q=r.result.transaction('songs').objectStore('songs').getAll();q.onsuccess=()=>res(q.result.some(s=>s.demo))}catch(e){res(false)}};r.onerror=()=>res(false)}));
 await page.evaluate(async()=>{const r=await new Promise(res=>{const q=indexedDB.open('dc-stage',1);q.onsuccess=()=>res(q.result)});const sr=22050,n=sr*12,ab=new ArrayBuffer(44+n*2),v=new DataView(ab);const w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.round(8000*Math.sin(i/9)*(i%11025<2000?1:.1)),true);
  const song={id:'own1',name:'my own song',dur:12,bpm:120,off:0,lufs:-14,trim:0,peaks:[],wave:null,sections:[{t:0,n:'verse'},{t:8,n:'hook'}],lines:[{t:1,x:'my old first line',w:'a',wt:null},{t:3,x:'my old second line',w:'b',wt:[3,3.3,3.6,3.9]}],added:Date.now(),tempo:1.1,key:2,countin:1,layers:[]};
  await new Promise(res=>{const t=r.transaction(['songs','audio','sets'],'readwrite');t.objectStore('songs').put(song);t.objectStore('audio').put(ab,'own1');t.objectStore('sets').put({id:'gig1',name:'friday',items:[{id:'own1',go:'wait'}],slot:20});t.oncomplete=res})});
 const before={songs:await depAll(page,'songs'),sets:await depAll(page,'sets'),audio:await audioKeys(page)};
 t('dep. made its demo, and our song and set are in',before.songs.some(s=>s.demo)&&before.songs.some(s=>s.id==='own1')&&before.sets.some(s=>s.id==='gig1'),before.songs.map(s=>s.name));

 // 2. dep's song screen opens draft. on that song
 await page.goto(base+'/stage/draft.html#song=own1');await page.waitForSelector('#trk b');
 const st0=await page.evaluate(()=>({name:__draft.doc.name,bpm:__draft.doc.bpm,parts:__draft.doc.sections.map(x=>x.n),lines:__draft.doc.lines.length,offer:!!document.querySelector('#takeW'),hash:location.hash}));
 t('draft. opens on the song: its name, tempo and parts, and no words put in for you',st0.name==='my own song'&&st0.bpm===120&&st0.parts.join()==='verse,hook'&&st0.lines===0,st0);
 t('the song\'s words in dep. are offered, not brought in',st0.offer);
 await page.click('#takeW');const tw=await page.evaluate(()=>__draft.doc.lines.map(l=>[l.bar,l.t,l.vs[0]]));t('pressing "bring them in": dep.\'s lines arrive, each in its bar, with its time',tw.length===2&&tw[0][0]===1&&tw[1][0]===2&&tw[1][1]===3,tw);
 await page.click('#undoBtn');t('and undo takes them out again',(await page.evaluate(()=>__draft.doc.lines.length))===0);

 // 3. writing: lines, enter for the next, syllables, who, versions
 await page.click('#addLine');await page.keyboard.type('Out in the night');await page.keyboard.press('Enter');await page.keyboard.type('under the light');await page.keyboard.press('Enter');await page.keyboard.type('every day we play');
 const w1=await page.evaluate(()=>({lines:__draft.doc.lines.map(l=>[l.bar,l.vs[l.cur]]),syl:[...document.querySelectorAll('[data-k=syl]')].map(e=>e.textContent)}));
 t('three lines written, each in a bar, with syllables shown',w1.lines.length===3&&w1.lines.every(l=>l[0]>=1)&&w1.syl.join('|')==='4 syl|4 syl|5 syl',w1);
 await page.click('#rhymeBtn');await page.click('#lines li:nth-child(2) .ltx');
 const rh=await page.evaluate(()=>({letters:[...document.querySelectorAll('[data-k=rh]')].map(e=>e.hidden?'':e.textContent),ideas:(document.querySelector('#ideas')||{}).textContent||'',lines:__draft.doc.lines.map(l=>l.vs[l.cur])}));
 t('rhyme ideas: letters for night and light, ideas shown, nothing typed in',rh.letters.slice(0,2).join()==='a,a'&&/bright|fight/.test(rh.ideas)&&rh.lines.join('|')==='Out in the night|under the light|every day we play',rh);
 await page.click('#rhymeBtn');
 await page.click('#lines li:nth-child(1) [data-a=who]');
 await page.click('#lines li:nth-child(1) summary');await page.click('#lines li:nth-child(1) [data-a=vadd]');await page.keyboard.press('End');await page.keyboard.type(' tonight');
 const v1=await page.evaluate(()=>__draft.doc.lines[0]);t('a new version keeps the first one; who says it is set',v1.vs.length===2&&v1.vs[0]==='Out in the night'&&v1.vs[1]==='Out in the night tonight'&&v1.w==='a',v1);

 // 4. undo and redo
 await page.click('body',{position:{x:5,y:200}});
 const pre=await page.evaluate(()=>JSON.stringify(__draft.doc.lines.map(l=>l.vs)));await page.click('#undoBtn');
 const un=await page.evaluate(()=>__draft.doc.lines[0].vs);t('undo takes back the typing in one go',un.length===2&&un[1]==='Out in the night',un);
 await page.click('#undoBtn');const un2=await page.evaluate(()=>__draft.doc.lines[0].vs);t('undo again takes back the new version',un2.length===1,un2);
 await page.click('#redoBtn');await page.click('#redoBtn');const re=await page.evaluate(()=>JSON.stringify(__draft.doc.lines.map(l=>l.vs)));t('redo brings both back',re===pre);

 // 5. the loop goes round and stays in its bars
 await page.waitForFunction(()=>!/opening/.test(document.querySelector('#trk').textContent));
 await page.evaluate(()=>__draft.seek(2.1));await page.click('#loop1');await page.click('#playBtn');await sleep(2600);
 const lp=await page.evaluate(()=>({pos:__draft.pos(),play:__draft.play,loop:__draft.doc.loop}));t('looping bar 2: still playing, still in bar 2 after more than a bar',lp.play&&lp.loop.on&&lp.loop.a===2&&lp.pos>=2&&lp.pos<4,lp);
 await page.click('#nextBtn');await sleep(200);const nx=await page.evaluate(()=>({pos:__draft.pos(),loop:__draft.doc.loop}));t('next part while looping: the loop moves to the hook',nx.loop.a===5&&nx.pos>=8&&nx.pos<12,nx);
 await page.click('#againBtn');await sleep(100);const ag=await page.evaluate(()=>__draft.pos());t('again: back to the loop\'s top',ag>=8&&ag<8.6,ag);
 await page.click('#loopBtn');await page.click('#playBtn');

 // 6. time: tap the lines as it plays
 await page.click('#modeSeg [data-v=time]');t('the tap button shows in time mode',await page.isVisible('#tapBtn'));
 await page.evaluate(()=>__draft.seek(0));await page.click('#playBtn');await sleep(900);await page.click('#tapBtn');await sleep(1500);await page.click('#tapBtn');await sleep(300);await page.click('#playBtn');
 await page.click('#lines li:nth-child(3) [data-a=bu]');await page.click('#lines li:nth-child(3) [data-a=bu]');
 const tm=await page.evaluate(()=>__draft.doc.lines.map(l=>[l.t,l.bar]));t('two lines tapped while it played, each in the bar it was tapped in',tm[0][0]>.5&&tm[0][0]<1.5&&tm[1][0]>2&&tm[1][0]<3.2&&tm[0][1]===1&&tm[1][1]===2&&tm[2][0]===null&&tm[2][1]===3,tm);

 // 7. autosave: reload and it's all there
 await sleep(600);await page.reload();await page.waitForSelector('#trk b');
 const rl=await page.evaluate(()=>({lines:__draft.doc.lines.map(l=>[l.vs,l.t,l.w]),mode:document.querySelector('#modeSeg [aria-pressed=true]').dataset.v}));
 t('after a reload: every line, version, who and tap is back',rl.lines.length===3&&rl.lines[0][0].length===2&&rl.lines[0][2]==='a'&&rl.lines[1][1]!=null,rl);

 // 8. learn: hear it back with words hidden
 await page.click('#modeSeg [data-v=learn]');await page.click('#lvlSeg [data-v=\"2\"]');await page.evaluate(()=>__draft.seek(1.2));await page.click('#playBtn');await sleep(400);
 const ln=await page.evaluate(()=>document.querySelector('#lCur').textContent);await page.click('#playBtn');t('learn, first letters: the line on now shows only its first letters',/^1?\s*O·+ i· t·· n····/.test(ln.trim())||/O·/.test(ln),ln);
 await page.click('#modeSeg [data-v=write]');

 // 9. send to dep.: says what's there, asks before replacing, and changes nothing if you say no
 const sum=await page.textContent('#outSum');t('before sending: how many lines are tapped and from their bar',/3 lines/.test(sum)&&/tapped/.test(sum),sum);
 dialogs=[];answer=false;await page.click('#sendBtn');await sleep(300);
 const nope=await depAll(page,'songs');t('cancel the replace: dep.\'s words stay exactly as they were',dialogs.length===1&&/already has 2 lines/.test(dialogs[0])&&JSON.stringify(nope.find(s=>s.id==='own1').lines)===JSON.stringify(before.songs.find(s=>s.id==='own1').lines),dialogs);
 // dep open in a second tab hears about it
 const page2=await cx.newPage();page2.on('pageerror',e=>errs.push('dep tab: '+e));await page2.goto(base+'/stage/');await sleep(1500);
 dialogs=[];answer=true;await page.bringToFront();await page.click('#sendBtn');await sleep(800);
 const after={songs:await depAll(page,'songs'),sets:await depAll(page,'sets'),audio:await audioKeys(page)};const own=after.songs.find(s=>s.id==='own1'),own0=before.songs.find(s=>s.id==='own1');
 t('sent: the song now has the draft\'s words, with their taps and bars',own.lines.length===3&&own.lines[0].x==='Out in the night tonight'&&own.lines[0].w==='a'&&own.lines[0].t>.5&&own.lines[2].t===4,own.lines);
 const strip=s=>{const o={...s};delete o.lines;delete o.draftAt;return JSON.stringify(o)};
 t('only the words changed: the song\'s tempo, speed, key, parts, layers and everything else are as they were',strip(own)===strip(own0));
 t('every other song is untouched',JSON.stringify(after.songs.filter(s=>s.id!=='own1'))===JSON.stringify(before.songs.filter(s=>s.id!=='own1')));
 t('every set is untouched',JSON.stringify(after.sets)===JSON.stringify(before.sets));
 t('every song\'s sound is untouched',JSON.stringify(after.audio)===JSON.stringify(before.audio),after.audio);
 const heard=await page2.evaluate(()=>(document.querySelector('.toast,#toast,[role=status]')||{}).textContent||document.body.innerText.match(/new words from draft[^\n]*/)?.[0]||'');t('dep. open in another tab is told, and takes the new words',/new words from draft/.test(heard)||/new words from draft/.test(await page2.evaluate(()=>document.body.innerText)),heard);
 t('ident.: the lyric video link shows once every line has a time and it\'s in dep.',await page.isVisible('#identLink')&&(await page.getAttribute('#identLink','href'))==='/ident/#song=own1');
 // undo the send
 dialogs=[];await page.click('#unsendBtn');await sleep(500);const back=(await depAll(page,'songs')).find(s=>s.id==='own1');
 t('undo the last send: the song has its old words and word times back',JSON.stringify(back.lines)===JSON.stringify(own0.lines)&&dialogs.length===1,back.lines);
 // .lrc
 const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#lrcBtn')]);const lrc=fs.readFileSync(await dl.path(),'utf8');t('.lrc saved with the times and who',/\[00:0\d\.\d\d\]1: Out in the night tonight/.test(lrc)&&/\[00:04\.00\]/.test(lrc),lrc);

 // 10. words in from a file or paste: added after yours, or replacing them only after you say yes
 await page.click('#pasteBtn');await page.fill('#pasteText','2: a pasted line\n\n1: and another');dialogs=[];answer=false;await page.click('#pasteRep');
 const kept=await page.evaluate(()=>__draft.doc.lines.length);t('replace my lines, then cancel: your lines stay',kept===3&&dialogs.length===1,kept);
 await page.click('#pasteAdd');const added=await page.evaluate(()=>__draft.doc.lines.map(l=>l.vs[l.cur]));t('add after my lines: yours first, then the pasted ones',added.length===6&&added[0].startsWith('Out')&&added[3]==='a pasted line',added);
 await page.click('#undoBtn');
 // dep's own words come in only when you press, and ask first if you have lines
 
 // 11. a new song: your own file, a line, sent to dep. as a new song; dep adds it its own way
 dialogs=[];answer=true;await page.click('#dNew');await page.setInputFiles('#trkFile',trk);await page.waitForFunction(()=>/my beat/.test(document.querySelector('#trk').textContent),null,{timeout:20000});
 const g=await page.evaluate(()=>({bpm:__draft.doc.bpm,src:__draft.doc.src}));t('a file of your own: its tempo is worked out',Math.abs(g.bpm-120)<2||Math.abs(g.bpm-60)<1,g);
 await page.click('#addLine');await page.keyboard.type('a brand new song');
 const opt=await page.evaluate(()=>document.querySelector('#outSel').value);t('sending a file of your own offers it as a new song in dep.',opt==='+new',opt);
 await page.click('#sendBtn');await page.waitForURL(/\/stage\/(\?|$|#)/,{timeout:15000});
 await until(page,()=>new Promise(res=>{const r=indexedDB.open('dc-stage',1);r.onsuccess=()=>{try{const q=r.result.transaction('songs').objectStore('songs').getAll();q.onsuccess=()=>res(q.result.some(s=>s.name==='my beat'))}catch(e){res(false)}};r.onerror=()=>res(false)}));
 const nsongs=await depAll(page,'songs'),nsets=await depAll(page,'sets');const ns=nsongs.find(s=>s.name==='my beat');
 t('dep. added the new song with its words, in a set',ns&&ns.lines.length===1&&ns.lines[0].x==='a brand new song'&&nsets.some(st=>st.items.some(it=>it.id===ns.id)),ns&&ns.lines);
 t('and the old songs and the friday set are still as they were',JSON.stringify(nsongs.filter(s=>s.id!==ns.id).map(strip))===JSON.stringify(before.songs.map(strip))&&JSON.stringify(nsets.find(s=>s.id==='gig1'))===JSON.stringify(before.sets.find(s=>s.id==='gig1')));
 t('the address no longer carries ?draft, so a reload adds nothing twice',!/draft=/.test(page.url()),page.url());
 await page.goto(base+'/stage/draft.html');await page.waitForSelector('#dList option',{state:'attached'});
 const linked=await page.evaluate(()=>__draft.doc.src);t('that draft now writes to the new song in dep.',linked&&linked.kind==='dep'&&linked.id===ns.id,linked);

 // 12. phone: big type, nothing wider than the screen, controls big enough to hit; night mode stays
 await page.screenshot({path:process.env.SHOT||path.join(tmp,'draft-phone.png'),fullPage:true});
 const lay=await page.evaluate(()=>{const small=[...document.querySelectorAll('button,summary,select,input')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&e.offsetParent!==null&&(r.height<44||r.width<44)}).map(e=>(e.id||e.dataset.a||e.textContent).slice(0,20));
  return{over:document.documentElement.scrollWidth-innerWidth,small,font:parseFloat(getComputedStyle(document.querySelector('.ltx')).fontSize)}});
 t('at 375 px: nothing runs off the side, every control is at least 44 px, lines in big type',lay.over<=0&&!lay.small.length&&lay.font>=22,lay);
 await page.click('#nightBtn');await page.reload();await page.waitForSelector('#dList option',{state:'attached'});t('night mode stays on after a reload',await page.evaluate(()=>document.documentElement.classList.contains('night')));
 // 13. keys: space plays and stops when you're not typing
 await page.click('#where');await page.keyboard.press('Space');await sleep(300);const sp=await page.evaluate(()=>__draft.play);await page.keyboard.press('Space');t('space plays and stops',sp&&!(await page.evaluate(()=>__draft.play)));
 // 14. tiers stay dormant and out of sight
 t('no tier prompt anywhere, at any point',!(await page.$('#tierAsk'))&&!(await page2.$('#tierAsk')));
 await page.goto(base+'/stage/');await sleep(800);t('dep. still opens cleanly',!(await page.$('#tierAsk')));
 }catch(e){t('the run finished',false,String(e&&e.stack||e))}
 t('no errors on the pages',!errs.length,errs);
 await br.close();srv.close();const ok=res.filter(x=>x[1]).length;console.log(ok+'/'+res.length+' pass');process.exitCode=ok===res.length?0:1})();
