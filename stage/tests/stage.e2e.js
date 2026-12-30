// the stage screen: nothing cut off, no empty boxes, the words on time to the end, and it all works with no signal.
const{run,sleep,until}=require('../../stitch/tests/lib.js');
// on the newest phones, on their side, and an se. safari's own bars take about 180, so a short height is a phone in the browser
const SIZES=[[375,667],[390,664],[393,852],[402,874],[430,932],[440,956],[667,375],[844,390],[932,430]];
const cut=p=>p.evaluate(()=>{const W=innerWidth,H=innerHeight,o=[],pb=document.querySelector('#stParts .prow').getBoundingClientRect();
 for(const e of document.querySelectorAll('#tStage button,#stNext,#stName,#stTime,#stBeats,#stLyr,.top button,.top a')){const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;const who=(e.id||e.textContent.trim().slice(0,16))+' '+[r.left,r.top,r.right,r.bottom].map(Math.round);
  /* the parts are one row that slides along: one can wait off its end, but the part you're in is whole, and none is cut top or bottom */const sl=e.closest('.pslide');
  if(!sl&&(r.left<0||r.right>W)||r.top<0||r.bottom>H+.5)o.push('off the screen: '+who);
  if(sl&&(r.top<pb.top-2||r.bottom>pb.bottom+2))o.push('cut by its row: '+who);if(sl&&e.classList.contains('here')){const q=sl.getBoundingClientRect();if(r.left<q.left-2||r.right>q.right+2)o.push('the part you are in is cut: '+who)}
  if(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+1)o.push('words cut: '+who)}
 if(document.documentElement.scrollWidth>W)o.push('the page slides sideways');return o});
// a letter the font can't draw shows as an empty box. every mark on the stage has to look different from one that can't exist
const boxes=p=>p.evaluate(()=>{const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});c.width=c.height=60;const px=(ch,f)=>{g.clearRect(0,0,60,60);g.font='32px '+f;g.fillText(ch,10,42);return g.getImageData(0,0,60,60).data.join('')};const bad=[],seen=new Set();
 const w=document.createTreeWalker(document.querySelector('#tStage'),4);for(let n;n=w.nextNode();){const f=getComputedStyle(n.parentElement).fontFamily,no=px('\u{10fffe}',f);for(const ch of n.nodeValue){if(/\s/.test(ch)||seen.has(ch))continue;seen.add(ch);if(/[\u25a0-\u25a2\u2b1b\u2b1c\ufffd]/.test(ch)||px(ch,f)===no)bad.push(ch.codePointAt(0).toString(16))}}
 for(const i of document.querySelectorAll('#stBeats i,#stCnt i')){const s=getComputedStyle(i);if(s.borderTopWidth!=='0px')bad.push('a beat light is an empty box')}return bad});
run('stage',async({t,base,phone,signal,shot})=>{
 const p=await phone({viewport:{width:390,height:664},serviceWorkers:'allow'});await p.goto(base+'/stage/');
 await until(p,()=>!document.querySelector('#welcome').hidden,15000);await p.click('#wSkip');await p.click('#tb-stage');
 const first=await p.evaluate(()=>[document.querySelector('#stName').textContent,document.querySelector('#stLyr').innerText.trim(),document.querySelector('#stBeats').hidden]);
 t('while the demo is made the stage says so, never an empty dark screen',/demo song/.test(first[0])&&(/making the demo/.test(first[1])&&first[2]||/lights down/.test(first[1])),first);
 await until(p,()=>/^demo song/.test(document.querySelector('#stName').textContent),60000);await sleep(400);
 const each=async on=>{for(const[w,h]of SIZES){await p.setViewportSize({width:w,height:h});await sleep(350);const o=await cut(p);t('nothing cut off, '+(on?'playing':'waiting')+', '+w+' by '+h,!o.length,o);const l=await p.evaluate(()=>document.querySelector('#stLyr').clientHeight);t('and room for the words',l>=70,l);if(w===393||w===844)await shot(p,w+(on?'-playing':'-waiting'))}};
 await each(false);t('no missing letters or empty boxes',!(await boxes(p)).length,await boxes(p));
 /* the whole song: what line is lit against what the audio clock says, all the way */
 await p.setViewportSize({width:390,height:844});await p.click('#stPlay');await until(p,()=>document.querySelector('#stPlay').classList.contains('playing'),9000);
 const lines=await p.evaluate(()=>new Promise((res,rej)=>{const r=indexedDB.open('dc-stage');r.onsuccess=()=>{const q=r.result.transaction('songs').objectStore('songs').getAll();q.onsuccess=()=>{r.result.close();res(q.result.find(s=>s.demo).lines.filter(l=>l.t!=null).map(l=>[l.t,l.x]))}};r.onerror=()=>rej(r.error)}));
 await p.evaluate(()=>{const seen=window.__seen=[];const box=document.querySelector('#stLyr');let was=null;const look=()=>{const e=box.querySelector('.ln.cur');if(e!==was){was=e;if(e)seen.push([performance.now(),[...box.querySelectorAll('.ln')].indexOf(e)])}requestAnimationFrame(look)};look()});
 await sleep(2500);await each(true);t('no empty boxes while it plays',!(await boxes(p)).length,await boxes(p));await p.setViewportSize({width:390,height:844});
 await until(p,()=>!document.querySelector('#stPlay').classList.contains('playing'),60000);
 const seen=await p.evaluate(()=>window.__seen);const off=seen.map(([at,i])=>at/1000-lines[i][0]),mid=[...off].sort((a,b)=>a-b)[off.length>>1],late=off.map(x=>Math.round((x-mid)*1000));
 const all=seen.length>=lines.length-1;t('every timed line came up, in order',all&&seen.every((s,k)=>!k||s[1]===seen[k-1][1]+1),{seen:seen.length,of:lines.length});
 const half=late.length>>1,avg=a=>a.reduce((x,y)=>x+y,0)/a.length,drift=Math.round(avg(late.slice(half))-avg(late.slice(0,half)));
 t('the words don\'t drift from first line to last',Math.abs(drift)<60&&late.filter(x=>Math.abs(x)>200).length<=1,{drift,late});console.log('  drift over the song '+drift+' ms, each line '+late.join(' '));
 /* no signal: the installed copy, server gone */
 await until(p,()=>navigator.serviceWorker&&navigator.serviceWorker.controller||navigator.serviceWorker.ready.then(()=>true),20000);/* dep. says so itself first: a page left while it is still looking makes safari complain, and would prove less */const ready=()=>until(p,()=>/works with no signal/.test(document.querySelector('#tnList').textContent),30000);await ready();await p.reload();await until(p,()=>!!navigator.serviceWorker.controller,20000);
 await until(p,async()=>{for(const k of await caches.keys()){const c=await caches.open(k);if(await c.match('/stage/engine.js'))return true}return false},30000);
 await ready();await signal(p,false);await p.reload();await until(p,()=>document.querySelector('#tb-stage').offsetWidth>0,15000);await p.click('#tb-stage');await until(p,()=>/^demo song/.test(document.querySelector('#stName').textContent),9000);await p.click('#stPlay');await until(p,()=>document.querySelector('#stPlay').classList.contains('playing'),9000);
 const a=await p.textContent('#stTime');await sleep(2200);t('with no signal the stage opens and the song plays',await p.textContent('#stTime')!==a);await until(p,()=>document.querySelector('.ln.cur'),9000);t('and the words come up',true);await p.setViewportSize({width:390,height:664});await sleep(400);const o=await cut(p);t('and nothing is cut off there either',!o.length,o);
 t('jost is there with no signal',await p.evaluate(()=>document.fonts.check('16px Jost')));await signal(p,true)});
