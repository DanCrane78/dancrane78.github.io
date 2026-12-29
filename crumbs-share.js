/* crumbs. sharing, shared by every tool: what you made in a link, a 9:16 video of the tool playing, a story card,
   the save-or-share sheet, the one quiet line about the single, and handing things from one tool to another.
   nothing leaves the phone unless you share it yourself: links carry the creation in the part after the #,
   which browsers never send to a server.

   window.crumbs = {
     pack(obj) / unpack(text)            the creation as short link text: json, squeezed (deflate) where the browser can,
                                         'z' + base64url; plain 'j' + base64url where it can't. the drum machine's format
     link(obj, path)                     a full link that opens path playing obj (#b=…)
     readLink()                          the creation in this page's link, null if none, false if it won't open
     onLink(fn)                          fn(creation or false) at load and whenever a link is opened on the open page
     shareLink(url, {title,text,toast})  the share sheet on a phone, otherwise the link is copied
     video({...})                        record the tool as a 1080 × 1920 video with its sound; opens the sheet after
     card({...})                         a 1080 × 1920 still, for a story; opens the sheet
     sheet({blob, ext, mt, base, ...})   name it, then save or share it
     single(cls)                         the line: stay home. the single. 2 february. hear it first.
     handoff.put(key,val) / take(key)    pass something to another tool through this browser's storage
     keep(where, {link,wav,video,midi})   the keep it: row. each a selector of the tool's own button, a function, or why not
     vidLabel() / vidFormat()            '● 9:16 video (mp4)' or '(webm)', as this browser records; plain '● video' buttons are relabelled
     songFit()                           on a tool opened from make a song. (?song=beat|bass|chords|pads|tune): {bpm, root, minor} to play in; else null
     songTake(layer)                     record a few bars of whatever this tool is playing and take it back into make a song.
   } */
/* crumbs. for children (/children/): a tab that came in that way gets the children's skin on the same tool. any other tab never loads it.
   opening the original crumbs. page puts the tab back to normal. see children/kids.js */
try{if(/\/crumbs\/(\?.*)?$/.test(document.referrer))sessionStorage.removeItem('cr-kids');
 if(sessionStorage.getItem('cr-kids')&&document.readyState==='loading'&&!window.kids)document.write('<link rel="stylesheet" href="/children/kids.css"><script src="/children/pics.js"><\/script><script src="/children/control.js"><\/script><script src="/children/kids.js"><\/script>')}catch(e){}
(function(){
'use strict';
if(window.crumbs)return;
const INK='#231a15',CREAM='#e8e2d8',SALMON='#d39a83',DIM='#b5aca0',FACE2='#332a25';
const b64={enc:u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')},
 dec:t=>{const s=atob(t.replace(/-/g,'+').replace(/_/g,'/'));const u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}};
async function pack(obj){const u=new TextEncoder().encode(JSON.stringify(obj));
 if(typeof CompressionStream==='undefined')return 'j'+b64.enc(u);
 try{return 'z'+b64.enc(new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()))}catch(e){return 'j'+b64.enc(u)}}
async function unpack(t){try{const u=b64.dec(t.slice(1));let txt;
  if(t[0]==='j')txt=new TextDecoder().decode(u);
  else if(t[0]==='z'&&typeof DecompressionStream!=='undefined')txt=new TextDecoder().decode(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  else return null;return JSON.parse(txt)}catch(e){return null}}
async function link(obj,path){return location.origin+(path||location.pathname)+'#b='+await pack(obj)}
/* null: no link here. false: a link that won't open (cut short, or from a newer version) */
async function readLink(){const m=/^#b=([A-Za-z0-9_-]+)$/.exec(location.hash);if(!m)return null;const o=await unpack(m[1]);
 try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}return o&&typeof o==='object'?o:false}
/* fn(o) now, and again if a link is opened while the page is already open */
function onLink(fn){const go=()=>readLink().then(o=>{if(o!==null)fn(o)});go();addEventListener('hashchange',go)}
const coarse=()=>!!(window.matchMedia&&matchMedia('(pointer:coarse)').matches);
async function shareLink(url,o){o=o||{};const say=o.toast||(m=>notice(m,{title:'done.'}));
 if(navigator.share&&coarse()){try{await navigator.share({title:o.title||'crumbs.',text:o.text||'',url});say('shared.');return true}catch(e){if(e&&e.name==='AbortError')return false}}
 try{await navigator.clipboard.writeText(url);say(o.copied||'link copied. anyone who opens it hears exactly this.');return true}
 catch(e){const n=notice(url,{title:'copy this link. this browser wouldn\'t copy it for you.'});const p=n.querySelector('p:not(.cr-state-h)');if(p){p.style.cssText='user-select:all;-webkit-user-select:all;word-break:break-all';try{const r=document.createRange();r.selectNodeContents(p);getSelection().removeAllRanges();getSelection().addRange(r)}catch(e2){}}return false}}

/* ---------- the sheet: one style for every tool, the dark brown room ---------- */
let css=false;
function style(){if(css)return;css=true;const s=document.createElement('style');s.textContent=
`.cr-sheet{position:fixed;inset:0;z-index:90;background:${INK};color:${CREAM};display:flex;overflow:auto;padding:max(20px,env(safe-area-inset-top)) 20px max(20px,env(safe-area-inset-bottom));font:16px/1.45 Jost,Futura,"Century Gothic",system-ui,sans-serif;text-transform:lowercase}
.cr-sheet form{margin:auto;width:min(100%,440px);display:flex;flex-direction:column;gap:12px}
.cr-sheet label{font-size:clamp(22px,6vw,28px);font-weight:500;line-height:1.15}
.cr-sheet input{font:inherit;font-size:18px;color:${CREAM};background:${FACE2};border:1px solid ${CREAM}33;border-radius:0;padding:14px;width:100%;text-transform:none}
.cr-sheet .cr-row{display:flex;gap:8px}.cr-sheet button{flex:1;font:inherit;text-transform:lowercase;min-height:48px;border-radius:0;border:1px solid ${CREAM}33;background:${INK};color:${CREAM};cursor:pointer}
.cr-sheet button.cr-keep{background:${CREAM};color:${INK};border-color:${CREAM};font-weight:500}
.cr-sheet img,.cr-sheet video{display:block;max-height:38vh;max-width:100%;margin:0 auto;border:1px solid ${CREAM}33}
.cr-sheet .cr-note{margin:0;color:${DIM};font-size:15px}
.cr-single{margin:10px 0 0;font-size:15px;color:${DIM}}.cr-single a{color:inherit;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}.cr-single a:hover{color:${SALMON}}
.cr-sheet .cr-single{border-top:1px solid ${CREAM}22;padding-top:12px;margin-top:4px}
.cr-keeprow{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:12px 0}.cr-keeprow .cr-keeplab{opacity:.75;margin-right:2px}.cr-keeprow button[aria-disabled=true]{opacity:.38;cursor:default}.cr-keeprow button.cr-wait{opacity:.6}.cr-kept{display:none!important}`;document.head.append(s)}
function single(cls){style();const p=document.createElement('p');p.className='cr-single'+(cls?' '+cls:'');
 const a=document.createElement('a');a.href='/#free-song';a.textContent='stay home. the single. 2 february. hear it first.';p.append(a);return p}
function fileName(v,ext,dflt){let n=(v||'').normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]+/g,' ').replace(/\s+/g,' ').trim().replace(/^\.+/,'');
 if(!n)n=dflt||'crumbs';n=n.replace(new RegExp('\\.'+ext+'$','i'),'');return n.slice(0,80)+'.'+ext}
/* a file name every browser keeps: no curly quotes, middle dots, accents or characters a file system refuses */
function plainName(n){return String(n).replace(/\s*·\s*/g,' - ').replace(/[‘’]/g,"'").replace(/[“”]/g,'').replace(/[\\/:*?"<>|]+/g,'').replace(/[–—]/g,'-').normalize('NFD').replace(/[\u0300-\u036f]/g,'').normalize('NFC').replace(/\s+/g,' ').trim()||'crumbs'}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=plainName(name);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
/* videos and cards are numbered greysunday01, greysunday02… on this device; the number moves on only when one is saved */
const numKey=b=>'dc-'+b+'-vid';
const nextNum=b=>{try{return(+localStorage.getItem(numKey(b))||0)+1}catch(e){return 1}};
function sheet(o){style();const {blob,ext,mt,base}=o,say=o.toast||(()=>{});
 const box=document.createElement('div');box.className='cr-sheet';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
 const f=document.createElement('form'),lab=document.createElement('label'),inp=document.createElement('input'),row=document.createElement('div'),keep=document.createElement('button'),drop=document.createElement('button'),note=document.createElement('p');
 const id='cr-name-'+Date.now();lab.htmlFor=id;inp.id=id;lab.textContent=o.ask||(/^video/.test(mt)?'call your video.':'call it.');
 inp.type='text';inp.maxLength=80;inp.autocomplete='off';inp.spellcheck=false;inp.enterKeyHint='done';inp.value=o.name||(base+String(nextNum(base)).padStart(2,'0'));
 row.className='cr-row';keep.type='submit';keep.className='cr-keep';keep.textContent=coarse()&&navigator.share?'save or share':'save';drop.type='button';drop.textContent='throw it away';row.append(keep,drop);
 note.className='cr-note';note.textContent=o.note||((blob.size/1048576).toFixed(1)+' mb, '+ext+'.'+(ext==='webm'?' this browser only makes webm. safari and chrome make mp4, which instagram and tiktok prefer.':''));
 let prev=null,url='';if(o.preview!==false&&/^(video|image)/.test(mt)){url=URL.createObjectURL(blob);prev=document.createElement(/^video/.test(mt)?'video':'img');prev.src=url;prev.alt='';if(prev.tagName==='VIDEO'){prev.muted=true;prev.loop=true;prev.playsInline=true;prev.autoplay=true}}
 f.append(lab);if(prev)f.append(prev);f.append(inp,row,note,single());box.append(f);document.body.append(box);
 const close=()=>{box.remove();if(url)URL.revokeObjectURL(url);removeEventListener('keydown',esc)};
 const esc=e=>{if(e.key==='Escape'){e.preventDefault();drop.click()}};addEventListener('keydown',esc);
 setTimeout(()=>{inp.focus();inp.select()},60);
 return new Promise(res=>{
  drop.onclick=()=>{if(!confirm(/^video/.test(mt)?'throw this video away?':'throw this away?'))return;close();res(false)};
  f.onsubmit=async e=>{e.preventDefault();const name=fileName(inp.value,ext,base);close();try{localStorage.setItem(numKey(base),String(nextNum(base)))}catch(err){}
   const file=typeof File==='function'?new File([blob],name,{type:mt}):null;
   if(file&&navigator.canShare&&coarse()){try{if(navigator.canShare({files:[file]})){await navigator.share({files:[file]});res(true);return}}catch(err){if(err&&err.name==='AbortError'){say('not shared. it\'s not saved either.');res(false);return}}}
   download(blob,name);say('saved '+name+'.');res(true)}})}

/* ---------- video: the tool drawn onto a 1080 × 1920 canvas thirty times a second, with its sound ---------- */
const vidType=()=>{if(!window.MediaRecorder||!MediaRecorder.isTypeSupported)return '';return ['video/mp4;codecs="avc1.42E01F,mp4a.40.2"','video/mp4;codecs=avc1,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||''};
function canVideo(){return !!(vidType()&&document.createElement('canvas').captureStream)}
let fontReady=null;
function loadFont(){if(!fontReady)fontReady=(document.fonts&&document.fonts.load?Promise.all([document.fonts.load('500 64px Jost'),document.fonts.load('400 40px Jost')]).catch(()=>{}):Promise.resolve());return fontReady}
const FONT='Jost,Futura,"Century Gothic",sans-serif';
/* the burned-in words: the tool's name at the top, crumbs. by dan crane at the foot, both inside the parts reels and stories leave clear */
function stamp(x,W,H,tool){x.save();x.textBaseline='alphabetic';x.textAlign='left';x.fillStyle=CREAM;x.font='500 60px '+FONT;x.fillText(tool,72,250);
 x.textAlign='center';x.fillStyle=DIM;x.font='400 38px '+FONT;x.fillText('crumbs. by dan crane',W/2,H-300);x.restore()}
function wrapText(x,text,cx,y,maxW,lh){const words=String(text).split(/\s+/);let line='',ly=y;for(const w of words){const t=line?line+' '+w:w;if(x.measureText(t).width>maxW&&line){x.fillText(line,cx,ly);line=w;ly+=lh}else line=t}if(line)x.fillText(line,cx,ly);return ly}
/* o: {ctx, from: the audio node to record, tool: 'grey sunday.', base: 'greysunday', sec, draw(x,W,H,el), onTick(el,sec), onDone(), toast}
   draw paints the tool over the dark brown room; the words go on top. returns {stop}, or null if this browser can't */
function video(o){const say=o.toast||(()=>{}),type=vidType(),cv=document.createElement('canvas');
 if(!type||!cv.captureStream){say('this browser can\'t record video. the wav still works.');return null}
 const W=1080,H=1920,sec=o.sec||20;cv.width=W;cv.height=H;const x=cv.getContext('2d'),c=o.ctx;
 const dest=c.createMediaStreamDestination(),tap=c.createGain();tap.gain.value=o.gain||.75;o.from.connect(tap);tap.connect(dest);
 const ms=new MediaStream([...cv.captureStream(30).getVideoTracks(),...dest.stream.getAudioTracks()]);
 let rec;try{rec=new MediaRecorder(ms,{mimeType:type,videoBitsPerSecond:6e6,audioBitsPerSecond:192000})}catch(e){try{rec=new MediaRecorder(ms)}catch(e2){say('this browser can\'t record video.');try{o.from.disconnect(tap)}catch(e3){}return null}}
 const chunks=[];rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
 let raf=0,ending=false,shown=-1,t0=0;
 const frame=()=>{const el=(performance.now()-t0)/1000;x.globalAlpha=1;x.fillStyle=INK;x.fillRect(0,0,W,H);try{o.draw(x,W,H,el)}catch(e){}stamp(x,W,H,o.tool||'crumbs.');
  const s=Math.floor(el);if(s!==shown){shown=s;if(o.onTick)o.onTick(s,sec)}if(el>=sec&&!ending)end();raf=requestAnimationFrame(frame)};
 const end=()=>{if(ending)return;ending=true;setTimeout(()=>{try{rec.stop()}catch(e){}},250)};
 rec.onstop=()=>{cancelAnimationFrame(raf);try{o.from.disconnect(tap)}catch(e){}ms.getTracks().forEach(t=>t.stop());if(o.onDone)o.onDone();
  const mt=(rec.mimeType||type).split(';')[0],ext=/mp4/.test(mt)?'mp4':'webm',blob=new Blob(chunks,{type:mt});
  if(blob.size<2000){say('the video didn\'t record. try again?');return}sheet({blob,mt,ext,base:o.base,name:o.name,toast:say})};
 loadFont().then(()=>{t0=performance.now();rec.start(1000);frame()});
 return {stop:end,type:/mp4/.test(type)?'mp4':'webm'}}
/* a story card: o.draw paints it, then the sheet. png */
async function card(o){await loadFont();const W=1080,H=1920,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
 x.fillStyle=INK;x.fillRect(0,0,W,H);o.draw(x,W,H);if(o.stamp!==false)stamp(x,W,H,o.tool||'crumbs.');
 const blob=await new Promise(r=>cv.toBlob(r,'image/png'));if(!blob){(o.toast||(()=>{}))('couldn\'t make the card on this device.');return}
 return sheet({blob,mt:'image/png',ext:'png',base:o.base,toast:o.toast,ask:'call your card.'})}

/* ---------- handing things between tools: the same store the drum machine and tiny song already use ---------- */
function db(fn){return new Promise(res=>{let r;try{r=indexedDB.open('dc-handoff',1)}catch(e){return res(null)}r.onupgradeneeded=()=>r.result.createObjectStore('x');r.onerror=()=>res(null);
 r.onsuccess=()=>{try{const t=r.result.transaction('x','readwrite'),q=fn(t.objectStore('x'));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>res(null)}catch(e){res(null)}}})}
const handoff={put:(k,v)=>db(o=>o.put(v,k)),take:async k=>{const v=await db(o=>o.get(k));if(v!=null)await db(o=>o.delete(k));return v},peek:k=>db(o=>o.get(k))};

/* ---------- what a video button makes, said on the button: mp4 where this browser records mp4, webm where it falls
   back. it's the same check the recorders use, so it never promises one and hands over the other ---------- */
function vidFormat(){const t=vidType();return t&&document.createElement('canvas').captureStream?(/mp4/.test(t)?'mp4':'webm'):''}
function vidLabel(dot){const f=vidFormat();return (dot===false?'':'● ')+'9:16 video'+(f?' ('+f+')':'')}
/* every button that reads plain "● video" (the tools set that again after each recording) reads what it makes */
function labelVideos(root){const R=root||document;
 // the help line under a tool ("press ● video under the picture") and a note that says it name the same format as the button
 for(const e of R.querySelectorAll('b,strong,.toast,[role=status]')){if(e.childElementCount)continue;const t=e.textContent;if(t.includes('● video'))e.textContent=t.split('● video').join(vidLabel())}
 for(const b of R.querySelectorAll('button')){if(b.childElementCount)continue;const t=b.textContent.trim();
 if(t==='● video')b.textContent=vidLabel();
 // while one films, its button reads "■ 3 / 20 s": say so to a screen reader too
 const rec=/^■ \d+ \/ \d+ s$/.test(t);if(rec)b.dataset.crVid='1';if(b.dataset.crVid&&b.getAttribute('aria-pressed')!==String(rec))b.setAttribute('aria-pressed',String(rec))}}
function watchVideos(){labelVideos();if(!window.MutationObserver)return;let q=false;
 new MutationObserver(()=>{if(q)return;q=true;requestAnimationFrame(()=>{q=false;labelVideos()})}).observe(document.body,{subtree:true,childList:true,characterData:true})}

/* ---------- keep it: the same row on every tool. link · wav · video · midi. each one presses the tool's own button,
   so what it makes stays the tool's; one a tool can't make is greyed, and a tap says why ---------- */
let KW=0;const NOTHIS={link:'this one can\'t be shared as a link.',wav:'this one doesn\'t make a sound file.',video:'this one doesn\'t make a video.',midi:'this one plays sounds, not notes, so there\'s no midi.'};
function keep(where,o){style();o=o||{};const say=o.toast||(()=>{});const row=document.createElement('div');row.className='cr-keeprow';row.setAttribute('role','group');row.setAttribute('aria-label','keep it');
 const lab=document.createElement('span');lab.className='cr-keeplab';lab.textContent='keep it:';row.append(lab);
 const greyed=[];
 for(const k of ['link','wav','video','midi']){let v=o[k];const b=document.createElement('button');b.type='button';b.dataset.k=k;const base=k==='video'?vidLabel(false):k;b.textContent=base;
  if(k==='video'&&v&&!canVideo())v='this browser can\'t record video.';
  if(typeof v==='string'&&!/^[#.]/.test(v)||!v){if(k==='video')b.textContent='9:16 video';const why=v||NOTHIS[k];b.setAttribute('aria-disabled','true');b.title=why;b.onclick=()=>say(why);greyed.push([k==='video'?'video':k,why])}
  else if(typeof v==='function')b.onclick=v;
  else{const sel=v;const tgt=()=>document.querySelector(sel);b.onclick=()=>{const t=tgt();if(!t)return;if(t.disabled){say(t.title||'not yet.');return}t.click()};
   // follow the tool's own button: greyed while it is, and showing its count while it records
   const sync=()=>{const t=tgt();if(!t)return;const on=t.getAttribute('aria-pressed')==='true';b.setAttribute('aria-pressed',on);b.textContent=on?t.textContent.trim():base;b.classList.toggle('cr-wait',!!t.disabled)};
   const t=tgt();if(t&&window.MutationObserver)new MutationObserver(sync).observe(t,{attributes:true,childList:true,characterData:true,subtree:true});sync()}
  row.append(b)}
 // say in words why a button is greyed, not only on hover or tap
 if(greyed.length){const id='crkw'+(++KW);const p=document.createElement('p');p.className='cr-keepwhy';p.id=id;p.textContent='greyed out. '+greyed.map(([k,w])=>k+': '+w).join(' ');row.append(p);for(const x of row.querySelectorAll('[aria-disabled=true]'))x.setAttribute('aria-describedby',id)}
 // the tool's own buttons the row stands in for: still there (and pressed by the row), just not shown twice
 for(const h of o.hide||[]){const e=document.querySelector(h);if(e)e.classList.add('cr-kept')}
 if(typeof where==='string')where=document.querySelector(where);if(where){if(o.before)where.before(row);else if(o.inside)where.append(row);else where.after(row)}return row}

/* ---------- a 16-bit stereo wav of channels, for handing a sound to another tool ---------- */
function wav(chs,sr){const n=chs[0].length,R=chs[1]||chs[0],B=new ArrayBuffer(44+n*4),v=new DataView(B),w=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};
 w(0,'RIFF');v.setUint32(4,36+n*4,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,sr,true);v.setUint32(28,sr*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*4,true);
 let o=44;for(let i=0;i<n;i++){v.setInt16(o,Math.max(-1,Math.min(1,chs[0][i]))*32767,true);v.setInt16(o+2,Math.max(-1,Math.min(1,R[i]))*32767,true);o+=4}return new Uint8Array(B)}
/* send a sound to the sampler: it lands on the first empty layer there, chopped onto pads */
async function toSampler(o,say){try{await handoff.put('sampler',{v:1,from:o.from,name:o.name,bpm:o.bpm,wav:o.wav})}catch(e){(say||(()=>{}))("couldn't hand it over: this browser's storage is full.");return}location.href='/sampler/?from='+encodeURIComponent(o.from)}

/* ---------- make a song.: the tools it sends people to play in its key and tempo, and record a few bars back into it ----------
   everything a tool sends to its speakers is also fed, silently, to one quiet node per sound engine, so a take hears
   exactly what you hear. nothing is recorded until you press the button, and the take goes straight back to /song/ on this device. */
const SONG_TOOLS=/^\/(facekit|beatbox|wobble|theremin|colours|postcard|voice)\//;
// note a visit from the song now, before the tool tidies its address
try{if(/^\/(tape|fx|hues|songmaker)\//.test(location.pathname)&&new URLSearchParams(location.search).get('from')==='song')sessionStorage.setItem('dc-song-fin',location.pathname)}catch(e){}
const LAYERS={beat:'the beat',bass:'the bass',chords:'the rhythm',pads:'the pads',tune:'the lead'};
const songParam=()=>{try{const v=new URLSearchParams(location.search).get('song');if(v&&LAYERS[v]){sessionStorage.setItem('dc-song-route',location.pathname+'|'+v);return v}
 const r=(sessionStorage.getItem('dc-song-route')||'').split('|');return r[0]===location.pathname&&LAYERS[r[1]]?r[1]:null}catch(e){return null}};
function songState(){try{const o=JSON.parse(localStorage.getItem('dc-song')||'null');if(o&&o.bpm)return o}catch(e){}return null}
function songFit(){if(!songParam())return null;const o=songState()||{bpm:84,root:9,minor:true};return {bpm:o.bpm,root:o.root,minor:!!o.minor}}
const TAPS=new Map(),RAW=window.AudioNode?AudioNode.prototype.connect:null;
if(SONG_TOOLS.test(location.pathname)&&window.AudioNode){const oc=AudioNode.prototype.connect,od=AudioNode.prototype.disconnect;
 const tapOf=c=>{let g=TAPS.get(c);if(!g){g=c.createGain();TAPS.set(c,g)}return g};
 AudioNode.prototype.connect=function(d,...r){if(d&&window.AudioDestinationNode&&d instanceof AudioDestinationNode){try{oc.call(this,tapOf(d.context))}catch(e){}}return oc.call(this,d,...r)};
 AudioNode.prototype.disconnect=function(...a){if(a[0]&&window.AudioDestinationNode&&a[0] instanceof AudioDestinationNode){try{od.call(this,tapOf(a[0].context))}catch(e){}}return od.apply(this,a)}}
const SONG_BARS={beat:2,bass:2,chords:4,pads:4,tune:2};
let taking=false;
async function songTake(layer,btn,say){say=say||(t=>notice(t,{title:'not yet.'}));if(taking)return;
 const live=[...TAPS.entries()].filter(([c])=>c.state==='running');
 if(!live.length){say('play something first, then record it into your song.');return}
 const st=songState()||{bpm:84},bpm=st.bpm||84,bars=SONG_BARS[layer]||2,sec=bars*4*60/bpm,[c,tap]=live[live.length-1],sr=c.sampleRate;
 taking=true;const L=[],R=[];let n=0;const sp=c.createScriptProcessor(4096,2,2),sink=c.createGain();sink.gain.value=0;
 sp.onaudioprocess=e=>{if(n>=sec*sr)return;L.push(e.inputBuffer.getChannelData(0).slice());R.push(e.inputBuffer.getChannelData(1).slice());n+=4096};
 RAW.call(tap,sp);RAW.call(sp,sink);RAW.call(sink,c.destination);
 const label=btn&&btn.textContent,t0=performance.now();
 await new Promise(res=>{const tick=()=>{const left=Math.max(0,sec-(performance.now()-t0)/1000);if(btn)btn.textContent='● recording '+bars+' bars… '+left.toFixed(1)+' s';if(n>=sec*sr||left<=0&&performance.now()-t0>sec*1000+1500)return res();setTimeout(tick,100)};tick()});
 try{tap.disconnect(sp)}catch(e){}try{sp.disconnect()}catch(e){}try{sink.disconnect()}catch(e){}taking=false;if(btn)btn.textContent=label;
 const len=Math.round(sec*sr),cat=a=>{const o=new Float32Array(len);let k=0;for(const x of a){o.set(x.subarray(0,Math.min(x.length,len-k)),k);k+=x.length;if(k>=len)break}return o};
 const l=cat(L),r=cat(R);let pk=0;for(let i=0;i<len;i++)pk=Math.max(pk,Math.abs(l[i]),Math.abs(r[i]));
 if(pk<.01){say('that was silent. play something while it records.');return}
 const from=location.pathname.split('/')[1];
 try{await handoff.put('song-take',{v:1,layer,from,bpm,bars,sr,wav:wav([l,r],sr)})}catch(e){failed('take',{why:"this browser's storage is full."});return}
 try{sessionStorage.removeItem('dc-song-route')}catch(e){}location.href='/song/?take='+layer}
/* the bar a tool shows when make a song. sent you: back, and record into your song */
function songBar(){const fin=/^\/(tape|fx|hues|songmaker)\//.test(location.pathname)&&(()=>{try{if(new URLSearchParams(location.search).get('from')==='song')sessionStorage.setItem('dc-song-fin',location.pathname);return sessionStorage.getItem('dc-song-fin')===location.pathname}catch(e){return false}})();
 if(fin){style();const a=document.createElement('a');a.href='/song/';a.textContent='← back to your song.';a.className='cr-songback';a.onclick=()=>{try{sessionStorage.removeItem('dc-song-fin')}catch(e){}};
  const css=document.createElement('style');css.textContent='.cr-songback{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));z-index:80;display:inline-flex;align-items:center;min-height:48px;padding:0 16px;background:'+SALMON+';color:'+INK+'!important;font:500 16px Jost,Futura,"Century Gothic",system-ui,sans-serif;text-transform:lowercase;text-decoration:none;border:0}';
  document.head.append(css);document.body.append(a);return}
 const layer=songParam(),dead={'/theremin/':'tune','/colours/':'tune','/wobble/':'bass'}[location.pathname];
 if(!layer&&!dead)return;style();const css=document.createElement('style');css.textContent=
`.cr-songbar{position:fixed;left:0;right:0;bottom:0;z-index:80;display:flex;gap:8px;padding:10px max(12px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));background:${INK};border-top:1px solid ${CREAM}33;font:16px/1.3 Jost,Futura,"Century Gothic",system-ui,sans-serif;text-transform:lowercase}
.cr-songbar a,.cr-songbar button{display:flex;align-items:center;justify-content:center;min-height:48px;padding:0 14px;border:1px solid ${CREAM}33;border-radius:0;background:${INK};color:${CREAM};font:inherit;text-decoration:none;cursor:pointer}
.cr-songbar button{flex:1;background:${SALMON};border-color:${SALMON};color:${INK};font-weight:500}
body.cr-hasbar{padding-bottom:calc(84px + env(safe-area-inset-bottom))!important}
.cr-songin{display:block;margin:10px 0}.cr-songin button{min-height:44px}`;document.head.append(css);
 if(layer){const bar=document.createElement('div');bar.className='cr-songbar';bar.setAttribute('role','region');bar.setAttribute('aria-label','your song');
  const back=document.createElement('a');back.href='/song/';back.textContent='← your song.';back.onclick=()=>{try{sessionStorage.removeItem('dc-song-route')}catch(e){}};
  const rec=document.createElement('button');rec.type='button';rec.textContent='● record '+SONG_BARS[layer]+' bars into '+LAYERS[layer]+'.';rec.onclick=()=>songTake(layer,rec);
  bar.append(back,rec);document.body.append(bar);document.body.classList.add('cr-hasbar');return}
 // theremin, colours and wobble: no longer a dead end, even when you came straight here
 const row=document.querySelector('.cr-keeprow');if(!row)return;const p=document.createElement('p');p.className='cr-songin';
 const b=document.createElement('button');b.type='button';b.textContent='record a loop into your song.';b.title='a few bars of what you play here go into make a song., as '+LAYERS[dead]+'.';
 b.onclick=()=>songTake(dead,b);p.append(b);row.after(p)}
/* ---------- when something goes wrong: one calm notice, in plain words, with a way back. it stays until you close it ---------- */
function notice(text,o){o=o||{};const old=document.querySelector('.cr-notice');if(old)old.remove();
 const box=document.createElement('div');box.className='cr-state cr-notice';box.setAttribute('role','alert');
 const h=document.createElement('p');h.className='cr-state-h';h.textContent=o.title||"that didn't work.";const p=document.createElement('p');p.textContent=text;box.append(h,p);
 const row=document.createElement('div');row.className='cr-state-row';
 for(const a of o.actions||[]){const b=document.createElement(a.href?'a':'button');if(a.href)b.href=a.href;else b.type='button';b.textContent=a.label;b.onclick=e=>{if(!a.href){box.remove();a.fn&&a.fn()}};row.append(b)}
 const ok=document.createElement('button');ok.type='button';ok.textContent=o.actions&&o.actions.length?'not now':'ok';ok.onclick=()=>box.remove();row.append(ok);box.append(row);
 document.body.append(box);(row.querySelector('button,a')||ok).focus({preventScroll:true});return box}
/* the camera or the microphone said no: why, and what to do instead */
function problem(e,o){o=o||{};const d=o.device||'microphone',n=e&&e.name,back=o.back?' '+o.back:'';let t,m;
 if(n==='NotAllowedError'||n==='SecurityError'||n==='PermissionDeniedError'){t='the '+d+' isn\'t allowed.';m='you can let it in from your browser\'s settings (on an iphone: settings, apps, safari, '+(d==='camera'?'camera':'microphone')+').'+back}
 else if(n==='NotFoundError'||n==='OverconstrainedError'||n==='DevicesNotFoundError'){t='no '+d+' found.';m='this device doesn\'t seem to have one, or it\'s switched off.'+back}
 else if(n==='NotReadableError'||n==='TrackStartError'||n==='AbortError'){t='the '+d+'\'s busy.';m='another app is using it. close that, then try again.'+back}
 else{t='this browser can\'t use the '+d+' here.';m='an up-to-date safari, chrome or firefox can.'+back}
 return notice(m,{title:t,actions:o.retry?[{label:'try again',fn:o.retry}]:[]})}
/* a save or an export failed */
function failed(what,o){o=o||{};return notice((o.why?o.why+' ':'')+'nothing is lost: what you made is still here. a shorter one, or closing other tabs, often helps.',{title:'the '+what+" didn't save.",actions:o.retry?[{label:'try again',fn:o.retry}]:[]})}
/* a browser that can't make sound at all */
function needAudio(){if(window.AudioContext||window.webkitAudioContext)return true;notice('crumbs. needs a browser that can make sound. an up-to-date safari, chrome or firefox will do.',{title:"this browser can't play these.",actions:[{label:'all the tools',href:'/crumbs/'}]});return false}
/* ---------- phone or not: words in a .cr-dev span read their data-desk text on a computer ---------- */
function deviceWords(){if(coarse())return;for(const s of document.querySelectorAll('.cr-dev[data-desk]'))s.textContent=s.dataset.desk}
/* ---------- sound and camera follow the page ----------
   every tool's audio context and camera/mic stream is noted here, so that:
   the first tap anywhere wakes the sound (iphone safari starts it asleep), and lets it play with the ring switch on silent;
   leaving the page stops the sound and lets go of the camera and microphone; coming back with the back button wakes the sound again. */
const ACS=new Set(),STREAMS=new Set();
/* ---------- a tool that builds its screen in script asks (data-cr-hold on <html>) for its main area to stay
   hidden, with a quiet "loading…", until that's done: so nothing jumps about while a slow connection brings the page in */
let release=()=>{};
(function(){const h=document.documentElement;if(!h.hasAttribute('data-cr-hold'))return;h.classList.add('cr-wait');
 const go=release=()=>requestAnimationFrame(()=>h.classList.remove('cr-wait'));
 // data-cr-hold="boot": the tool says when (crumbs.release()), once its starting song or kit is in
 if(h.getAttribute('data-cr-hold')!=='boot')document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go,{once:true}):go();setTimeout(go,15000)})();
(function(){const N=window.AudioContext||window.webkitAudioContext;if(!N)return;
 try{class A extends N{constructor(...a){super(...a);ACS.add(this)}}
  if(window.AudioContext)window.AudioContext=A;if(window.webkitAudioContext)window.webkitAudioContext=A}catch(e){}
 /* an iphone won't give a page the microphone while the page says it only plays sound ('playback', which beats the ring switch).
    so while the microphone is being asked for, or is on, that goes back to 'auto', and returns when it's off */
 const AS=navigator.audioSession;let td=null,mics=0,type='';
 for(let o=AS;o&&!td;o=Object.getPrototypeOf(o))td=Object.getOwnPropertyDescriptor(o,'type');
 if(td&&td.set)try{Object.defineProperty(AS,'type',{configurable:true,get:()=>td.get.call(AS),set:v=>{type=v;td.set.call(AS,mics?'auto':v)}})}catch(e){td=null}else td=null;
 const micOn=()=>{mics++;if(td)try{td.set.call(AS,'auto')}catch(e){}},micOff=()=>{mics=Math.max(0,mics-1);if(td&&!mics&&type)try{td.set.call(AS,type)}catch(e){}};
 const md=navigator.mediaDevices;if(md&&md.getUserMedia){const g=md.getUserMedia.bind(md);md.getUserMedia=async c=>{const a=!!(c&&c.audio);if(a)micOn();
  let s;try{s=await g(c)}catch(e){if(a)micOff();throw e}
  STREAMS.add(s);if(a){let n=s.getAudioTracks().length;if(!n)micOff();
   for(const t of s.getAudioTracks()){let off=false;const gone=()=>{if(off)return;off=true;if(!--n)micOff()},st=t.stop;t.stop=()=>{st.call(t);gone()};t.addEventListener('ended',gone)}}
  return s}}
 const wake=()=>{try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
  for(const c of ACS)if(c.state==='suspended')c.resume().catch(()=>{})};
 for(const ev of ['pointerdown','touchend','keydown'])addEventListener(ev,wake,{once:true,capture:true,passive:true});
 let was=[];
 addEventListener('pagehide',()=>{was=[...ACS].filter(c=>c.state==='running');for(const c of was)c.suspend().catch(()=>{});
  for(const s of STREAMS)for(const t of s.getTracks())t.stop();STREAMS.clear()});
 addEventListener('pageshow',e=>{if(e.persisted)for(const c of was)c.resume().catch(()=>{})});
})();
const ready=fn=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',fn):fn();
/* the version, in every tool's footer as well as on the about page. change it here, on /crumbs/about/ and in the /crumbs/ footer together */
const VERSION='2026.12.20a';
function stampFooter(){const f=document.querySelector('footer.crf');if(!f||f.querySelector('.crf-ver'))return;const p=document.createElement('p');p.className='crf-ver';p.textContent='crumbs. version '+VERSION+'.';f.append(p)}
/* footer: the tool before and after this one, in the order of the crumbs. page */
const ORDER=[['greysunday','the grey sunday beat machine'],['facekit','facekit'],['voice','ooh.'],['doodle','melody doodle'],['postcard','postcard'],['tape','1925.'],['theremin','hand theremin'],['colours','colours'],['wobble','wobble'],['beatbox','beatbox'],
 ['drums','drum machine'],['bass','bass maker'],['pads','soft chords.'],['sampler','sampler'],['songmaker','tiny song.'],['jam','the band.'],['chop','flip.'],['fx','next door\'s party.'],['hues','hues']];
function footNav(){const f=document.querySelector('footer.crf');if(!f||f.querySelector('.crf-nav'))return;const m=location.pathname.match(/^\/([a-z]+)\//);const i=m?ORDER.findIndex(x=>x[0]===m[1]):-1;if(i<0)return;
 const pv=ORDER[(i+ORDER.length-1)%ORDER.length],nx=ORDER[(i+1)%ORDER.length],n=document.createElement('nav');n.className='crf-nav';n.setAttribute('aria-label','another tool');
 const a=(t,r,txt)=>{const e=document.createElement('a');e.href='/'+t[0]+'/';e.rel=r;e.textContent=txt;return e};
 n.append(a(pv,'prev','← '+pv[1]),a(nx,'next',nx[1]+' →'));f.prepend(n)}
/* transport that stays: a tool marks its play button with data-cr-dock, and when that button scrolls off the screen a copy of it
   sits at the bottom. the copy presses the real one and shows what it shows. */
function dock(){const src=document.querySelector('[data-cr-dock]');if(!src||!window.IntersectionObserver)return;
 const bar=document.createElement('div');bar.className='cr-dock';bar.hidden=true;bar.setAttribute('role','region');bar.setAttribute('aria-label','play');
 const b=document.createElement('button');b.type='button';b.className='cr-primary';b.onclick=()=>src.click();bar.append(b);document.body.append(bar);
 const sync=()=>{b.textContent=src.textContent.trim();const pr=src.getAttribute('aria-pressed');if(pr)b.setAttribute('aria-pressed',pr);else b.removeAttribute('aria-pressed');b.disabled=!!src.disabled;if(src.title)b.title=src.title};
 sync();new MutationObserver(sync).observe(src,{attributes:true,childList:true,characterData:true,subtree:true});
 new IntersectionObserver(es=>{const R=es[0].boundingClientRect,off=!es[0].isIntersecting&&R.width>0&&R.bottom<=0;bar.hidden=!off;document.documentElement.classList.toggle('cr-docked',off)}).observe(src)}
if(!document.querySelector('script[src^="/crumbs-access.js"]')){const sc=document.createElement('script');sc.src='/crumbs-access.js';document.head.append(sc)}
ready(()=>{stampFooter();try{footNav()}catch(e){}try{dock()}catch(e){}watchVideos();deviceWords();try{songBar()}catch(e){}if(/^\/(greysunday|facekit|voice|doodle|postcard|tape|drums|bass|pads|sampler|songmaker|jam|chop|fx|theremin|colours|hues|wobble|beatbox|song)\//.test(location.pathname))needAudio()});

/* the song some tools open with: girl and clown. crumbs. for children plays a nursery rhyme there instead (children/rhymes.js), and a flip of one can be sent to either */
const rhyme=()=>window.rhymes&&rhymes.on?rhymes.pick():null;
const getRhymes=()=>window.rhymes?Promise.resolve(window.rhymes):new Promise((ok,no)=>{const s=document.createElement('script');s.src='/children/rhymes.js';s.onload=()=>ok(window.rhymes);s.onerror=()=>{s.remove();no(new Error('no rhymes'))};document.head.append(s)});
async function demoSong(kind){const k=kind&&kind!=='gc'?kind:rhyme()||'gc';
 if(k==='gc'){const r=await fetch('/tape/girl-and-clown.mp3');if(!r.ok)throw new Error('no song');return{kind:'gc',ab:await r.arrayBuffer(),name:'girl and clown',short:'girl and clown',full:'massive cranes · girl and clown'}}
 const R=await getRhymes(),ab=await R.wav(k);return{kind:k,ab,name:R.name(k),short:R.short(k),full:R.name(k)}}
window.crumbs={version:VERSION,rhyme,demoSong,pack,unpack,link,readLink,onLink,shareLink,video,canVideo,card,sheet,single,handoff,download,stamp,wrapText,keep,vidLabel,vidFormat,wav,toSampler,notice,problem,failed,release:()=>release(),plainName,songFit,songTake,songState,FONT,col:{INK,CREAM,SALMON,DIM,FACE2},loadFont};
})();
