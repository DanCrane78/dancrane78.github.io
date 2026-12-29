/* crumbs. for children and schools: one app, one control section. every rule a school wants is a switch here, for parents and teachers alike.
   the tab's mark says which starting settings it uses: cr-kids=1 is home (everything on), cr-kids=school is a school (half volume, calm sound,
   less movement, and keep my song as the only way out). either can be changed to anything, behind the sum.
   loaded by crumbs-share.js just before kids.js, so only in a tab that came in through /children/. the originals never fetch it.
   settings: localStorage cr-control (home) and cr-control-school. nothing here records, stores or sends anything about anyone. */
(function(){'use strict';
if(window.kidsControl)return;
const rd=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}},wr=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let mark='1';try{mark=sessionStorage.getItem('cr-kids')||'1'}catch(e){}
const SCHOOL=mark==='school',KEY=SCHOOL?'cr-control-school':'cr-control',PATH=location.pathname,ACT=/^\/school\//.test(PATH);
/* clear this device: asked for in the control section, done here as the children's page opens, before anything reads a setting. by then the page
   that was open has shut and let go of its songs. only what crumbs. keeps goes: dep. and stitch song share this storage on the main site (dc-stage,
   dep-, stitch-), and a teacher's own settings (cr-control, school-settings) stay */
const OURS=k=>/^(dc-|dm-|school-|cr-(rhyme-|kids|access|name-))/.test(k)&&!/^(dc-(stage|fs-key|theme)|school-settings$)/.test(k);
const STORES=['dc-song','dc-voice','dc-postcard','dc-handoff','dc-sampler','dm-audio','dc-songmaker','dc-chop'];
function clearing(){try{if(!SCHOOL||here0!=='children'||!sessionStorage.getItem('cr-clear'))return null;sessionStorage.removeItem('cr-clear');
  for(const [st,keep] of [[localStorage,''],[sessionStorage,'cr-kids']])for(const k of Object.keys(st))if(k!==keep&&OURS(k))st.removeItem(k)}catch(e){return Promise.resolve(false)}
 const one=n=>new Promise(ok=>{let r;try{r=indexedDB.deleteDatabase(n)}catch(e){return ok(false)}const late=setTimeout(()=>ok(false),4000);r.onsuccess=()=>{clearTimeout(late);ok(true)};r.onerror=()=>{clearTimeout(late);ok(false)}});
 return Promise.all(STORES.map(one)).then(a=>a.every(Boolean))}
const here0=(PATH.match(/^\/([a-z]+)\/$/)||[])[1]||'',CLEARED=clearing();
if(CLEARED)addEventListener('load',()=>CLEARED.then(ok=>{const K=window.kids;if(!K)return;const d=K.dialog(ok?'this device is clear.':'not everything went.',[K.el('p',{text:ok?'the songs, sounds and pictures made here are gone, and my settings is back to the start. your own settings are still here.':'another tab may still have a song open. close every other crumbs. tab, then clear it again.'}),K.el('div',{class:'k-row k-end'},K.btn('done','k-go',()=>d.kClose()))])}));
const PRESET={
 home:{vol:100,save:'files',share:'ask',camera:true,mic:true,calm:false,gentle:false,still:false,real:true,kit:'',hide:[]},
 school:{vol:50,save:'link',share:'open',camera:true,mic:true,calm:true,gentle:false,still:true,real:true,kit:'kitchen',hide:[]}};
const DEF=PRESET[SCHOOL?'school':'home'];
/* before this there were two homes for these: a family's volume and saving sat in cr-kids, a teacher's in school-settings. what was set there still counts */
function old(){const o={};if(SCHOOL){const s=rd('school-settings');if(s){if(s.volume)o.vol=Math.round(s.volume*100);if(s.keep===false)o.save='none';for(const [a,b] of [['camera','camera'],['mic','mic'],['calmSound','calm'],['gentle','gentle'],['calm','still'],['real','real']])if(typeof s[a]==='boolean')o[b]=s[a]}}
 else{const s=rd('cr-kids');if(s){if(s.vol)o.vol=s.vol;if(s.share)o.share=s.share}}return o}
let mine=rd(KEY);const C=Object.assign({},DEF,old(),mine);C.vol=Math.min(100,Math.max(10,+C.vol||DEF.vol));if(!Array.isArray(C.hide))C.hide=[];
const set=(k,v)=>{C[k]=v;mine=Object.assign({},mine,{[k]:v});wr(KEY,mine)};
if(SCHOOL&&C.save==='files')C.save='link';      /* at school nothing is ever a file or a video, whatever was chosen: there's no switch for it */
const hidden=n=>C.hide.includes(n),FILES=C.save==='files',LINK=C.save!=='none';
const PLAYQ=/[?&]play\b/.test(location.search),keepOn=()=>LINK&&!PLAYQ;

/* a tool that's switched off sends you back to the start, whichever way you came */
const here=(PATH.match(/^\/([a-z]+)\//)||[])[1]||'',act=ACT&&(PATH.match(/^\/school\/([a-z]+)\//)||[])[1]||'';
if(hidden(here)||hidden('a-'+act)){try{sessionStorage.setItem('cr-kids-off','1')}catch(e){}location.replace('/children/');return}      /* nothing else on this page is set up */

/* a tool at school. a school's rules win over the children's settings: nothing goes out but keep my song, and only a teacher can hand that out.
   on a laptop or a bigger screen every control shows at once */
const PILOT=SCHOOL&&!ACT&&here!==''&&here!=='children',FULL=PILOT&&matchMedia('(min-width:1000px)').matches;

/* ---------- how it sounds ----------
   what kids.js puts between a tool and the speaker. home, with calm off: nothing but the volume. a school, or calm: a limiter so nothing jumps
   out. calm: the harsh top rolled off and a slow leveller, so a loud note swells rather than jumps. files and links are never changed */
function chain(c,g,wire){if(!SCHOOL&&!C.calm)return g;const lim=c.createDynamicsCompressor();lim.threshold.value=-14;lim.knee.value=6;lim.ratio.value=20;lim.attack.value=.003;lim.release.value=.25;wire(lim,g);if(!C.calm)return lim;
 const sh=c.createBiquadFilter(),lp=c.createBiquadFilter(),lev=c.createDynamicsCompressor(),trim=c.createGain();sh.type='highshelf';sh.frequency.value=3000;sh.gain.value=-8;lp.type='lowpass';lp.frequency.value=6000;lp.Q.value=.5;
 lev.threshold.value=-26;lev.knee.value=12;lev.ratio.value=3;lev.attack.value=.04;lev.release.value=.6;trim.gain.value=.5;      /* the leveller adds level back by itself: the trim takes it off again */
 wire(sh,lp);wire(lp,lev);wire(lev,trim);wire(trim,lim);return sh}
/* sound from audio and video elements goes round the ceiling, so it's turned down on its own */
document.addEventListener('play',e=>{const m=e.target;if(m&&'volume' in m)m.volume=Math.min(m.volume,C.vol/100)},true);
/* calm: notes start in 20 ms and fade over about half a second. chords swell in. drums keep their shape */
function soften(D){if(!D||D.__calm||!C.calm)return D;const soft=(fn,ti,att,rel)=>function(){const a=[...arguments],c=a[0],out=a[1];if(!c||!out||typeof c.createGain!=='function')return fn.apply(this,a);
  const t=Math.max(+a[ti]||0,c.currentTime),e=+a[ti+1],g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1,t+att);g.connect(out);
  if(isFinite(e)&&e>t){a[ti+1]=e+rel;g.gain.setValueAtTime(1,Math.max(t+att,e));g.gain.linearRampToValueAtTime(0,e+rel);setTimeout(()=>{try{g.disconnect()}catch(x){}},(e+rel-c.currentTime+2)*1000)}a[1]=g;return fn.apply(this,a)};
 for(const [k,ti,at,rl] of [['lead',3,.02,.45],['bass',3,.02,.45],['pad',2,.25,.6],['padNote',3,.25,.6]])if(typeof D[k]==='function')D[k]=soft(D[k],ti,at,rl);try{Object.defineProperty(D,'__calm',{value:true})}catch(e){}return D}
/* the activities play tunes on the recorded upright piano and chords on the recorded strings, once they've loaded */
const LIFT=new WeakMap(),lift=(c,out,k,v)=>{let m=LIFT.get(out);if(!m)LIFT.set(out,m={});if(!m[k]){m[k]=c.createGain();m[k].gain.value=v;m[k].connect(out)}return m[k]};
function realify(D){if(!D||D.__real||!C.real||!ACT)return D;const X=()=>window.crSamples,lead=D.lead,pad=D.pad;
 if(typeof lead==='function')D.lead=function(c,out,model,t,end,m,vel){if(model==='musicbox'&&X()&&X().has('upright')&&c&&typeof c.createGain==='function')return lead.call(this,c,lift(c,out,'pno',1.1),'rpiano',t,end,m,vel);return lead.apply(this,arguments)};
 if(typeof pad==='function')D.pad=function(c,out,t,end,ms,vel){const x=X();if(!x||!x.has('strings')||!Array.isArray(ms)||!ms.length||!c||typeof c.createGain!=='function')return pad.apply(this,arguments);
  if(!x.ready('strings')){x.load('strings').catch(()=>{});return pad.apply(this,arguments)}const gv=Math.round(1.4*(vel==null?.6:vel)/.45*20)/20,g=lift(c,out,'str'+gv,gv);
  for(const m of ms)x.voice(c,g,'strings',t,m,.5/Math.sqrt(ms.length)*1.6,{even:true,attack:Math.min(.25,Math.max(.01,(end-t)*.3)),release:.5,end})};
 try{Object.defineProperty(D,'__real',{value:true})}catch(e){}return D}
if(C.real&&ACT){const warm=()=>{for(const t of ['pointerdown','keydown'])removeEventListener(t,warm,true);const x=window.crSamples;if(x)for(const id of ['upright','strings'])if(x.has(id))x.load(id).catch(()=>{})};for(const t of ['pointerdown','keydown'])addEventListener(t,warm,true)}
if(C.calm||ACT){const prep=v=>soften(realify(v));if(window.dcSounds)prep(window.dcSounds);else{let snd;try{Object.defineProperty(window,'dcSounds',{configurable:true,get:()=>snd,set:v=>{snd=prep(v)}})}catch(e){}}}
if(C.calm){window.schoolTempoMax=110;window.crCalm=true;const TOP=110;      /* read by doodle, ensemble and make a song */
 const tame=()=>{for(const i of document.querySelectorAll('input#bpm'))if(+i.max>TOP||!i.max){i.max=TOP;if(+i.value>TOP){i.value=TOP;i.dispatchEvent(new Event('input',{bubbles:true}))}}
  for(const o of document.querySelectorAll('#scale option[value=dream]'))if(!o.selected)o.hidden=o.disabled=true;for(const b of document.querySelectorAll('#moods [data-v=mysterious]'))if(b.getAttribute('aria-pressed')!=='true')b.hidden=true};
 document.addEventListener('DOMContentLoaded',()=>{tame();setTimeout(tame,400);setTimeout(tame,1500)});
 addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&window.kids)kids.stopAll()})}

/* ---------- what leaves the device ----------
   files: everything a tool can save. link: only keep my song, as a link and a code to scan. nothing: nothing.
   the share code is patched before any tool has used it, and a file is refused whichever button asked for it */
const NOFILE=['#bbVid','#coVid','#fkVid','#thVid','#wbVid','#pcVid','#prVid','#cpVid','#ddVid','#ezVid','#fxVid','#gsVid','#tpVid','#vcVid','#pcStory','#tpCard','.cr-keeprow [data-k=video]','.cr-keeprow [data-k=wav]','.cr-keeprow [data-k=midi]','#vlen','#vlen+.note',
 'button#rec.rec:not(.sd-big)','#recBtn.rec','#midiTop','#shareTop','#saveWav','#pcWav','.seg#len','#xShare','#xMaster','#xTape','#xTracks','#xStems','#xSlices','#xLenRow','#xMsg','#xRange','#kExp','button#stems','.card[aria-label=export]:has(#credDet[hidden])','.row:has(> #xShare)'].concat(LINK?[]:['.cr-keeprow [data-k=link]'])
 /* the drum machine and the sampler inside it: its export tab, sample packs and projects as files, and the box that signs in to another website */
 .concat(PILOT?['.mw[data-id=export]','#modChips [data-id=export]','#tabs [data-t=out]','#pExport','#pkExp','#xMix','#xStems','#xSlices','#fsKeyBox','#fsSort','label:has(> #tkMix)','#dKeys :is(dt,dd).k-off','.card[aria-label=Export]','label:has(> #tkFull)','#namebox'].concat(here==='beatbox'?['#voice']:[]).concat(LINK?[]:['#pShare']):[]);
const DEAD=(FILES?[]:NOFILE).filter(x=>x!=='.seg#len'||!['drums','bass','doodle'].includes(here))      /* there it's how many bars the beat or the tune is */
 .concat('.k-off').join(','),dead=n=>{try{return !!(n&&n.closest&&n.closest(DEAD))}catch(e){return !!(n&&n.closest&&n.closest('.k-off'))}};
const live=n=>[...n.querySelectorAll('button,a[href],input,select,textarea')].some(x=>!x.hidden&&!dead(x));
const style=t=>{const s=document.createElement('style');s.textContent=t;(document.head||document.documentElement).append(s)};style(DEAD+'{display:none!important}');
/* the sampler lives behind a shadow, where the page's styles and clicks don't reach. it gets the same rules */
const roots=()=>[document].concat(window.SMPL_ROOT||[]);
if(PILOT)document.addEventListener('DOMContentLoaded',()=>{const r=window.SMPL_ROOT;if(r){const s=document.createElement('style');s.textContent=DEAD+'{display:none!important}';r.append(s);
  let pass=false;r.addEventListener('click',e=>{const n=e.target,f=n.closest&&n.closest('input[type=file]'),a=n.closest&&n.closest('a[href]');if(dead(n)||a&&away(a)){e.preventDefault();e.stopImmediatePropagation()}
   else if(f&&!pass){e.preventDefault();e.stopImmediatePropagation();window.kids.gate('this opens a file from this device.',()=>{pass=true;try{f.click()}finally{pass=false}})}},true)}
 for(const k of document.querySelectorAll('#dKeys dt'))if(k.textContent.trim()==='E'){k.classList.add('k-off');k.nextElementSibling.classList.add('k-off')}});
/* a link to another website is only its words */
function away(a){try{const u=new URL(a.getAttribute('href'),location.href);return u.protocol!=='blob:'&&u.origin!==location.origin}catch(e){return false}}
/* a school's link holds the music and no words anyone typed */
function noWords(o){try{o=JSON.parse(JSON.stringify(o))}catch(e){return o}if(here==='greysunday')o.n='';else if(typeof o.name==='string')o.name='';const st=o.s;
 if(st&&typeof st==='object'){if('name' in st)st.name='a song';if(Array.isArray(st.layers))st.layers.forEach((L,i)=>{if(!L)return;if(typeof L.name==='string')L.name=['drums','bass','keys','pad','lead'][i]||'part '+(i+1);for(const p of L.pats||[])if(p&&p.tu){delete p.t;delete p.tu}})}
 for(const k of ['d','b','m','p','g'])if(o[k]&&typeof o[k]==='object'&&typeof o[k].name==='string')o[k].name='';return o}
/* words about videos and files in things that stay: a photo, not a video; and what hues does is on the screen */
const SAY=PILOT?{postcard:[['#pick','use a photo']],hues:[['#wOn','words on the picture']],songmaker:[['#crmain h2','keep it.',/^share and export/],['p.hint','projects save the samples, chops, pads, patterns, notes, song, mix and master in this browser. it also saves as you go.',/^projects save the samples/]],
 sampler:[['p.hint','kits save the samples, chops, pads, patterns and effects in this browser. it also saves as you go.',/^kits save the samples/]],
 greysunday:!LINK?[]:[['#crmain p.note','your beat saves itself in this browser. <a href="/songmaker/">tiny song</a> and the <a href="/sampler/">sampler</a> are good places to go next.',/^the link opens this exact beat/]],
 tape:[['#crmain p','the <a href="/sampler/">sampler</a> is a good place to go next.',/^into your music/]]}[here]||[]:[];
if(PILOT)document.addEventListener('DOMContentLoaded',()=>{for(const [q,t,re] of SAY)for(const e of document.querySelectorAll(q))if(!re||re.test(e.textContent.trim()))e.innerHTML=t;
 for(const i of document.querySelectorAll('input[type=file][accept*=video]'))i.accept='image/*';
 for(const n of document.querySelectorAll('#songSet *'))for(const x of n.childNodes)if(x.nodeType===3&&/the video starts/.test(x.data))x.data=x.data.replace('the video starts','the picture starts')});
let qr=null;const loadQR=()=>qr||(qr=new Promise((ok,no)=>{if(window.qrcode)return ok(window.qrcode);const s=document.createElement('script');s.src='/school/qrcode.js';s.onload=()=>ok(window.qrcode);s.onerror=()=>{qr=null;no()};document.head.append(s)}));
/* in a school tool a teacher hands the song out: the sum first, every time */
const keepQR=url=>PILOT?new Promise(ok=>window.kids.gate('your teacher can give you this to take home.',()=>showQR(url).then(ok),{no:()=>ok(false)})):showQR(url);
async function showQR(url){const K=window.kids,el=K.el,box=el('div',{class:'k-qr',role:'img','aria-label':'a code to scan with a phone camera'}),cp=K.btn('copy the link','',async()=>{try{await navigator.clipboard.writeText(url);cp.textContent='copied'}catch(e){cp.textContent='press and hold the link to copy it'}});
 const d=K.dialog('keep my song.',[el('p',{text:'scan this with a phone to take it home. it opens there just as you left it.'}),box,el('p',{class:'k-link',text:url}),el('div',{class:'k-row k-end'},cp,K.btn('done','k-go',()=>d.kClose()))]);
 try{const q=(await loadQR())(0,'L');q.addData(url);q.make();box.innerHTML=q.createSvgTag({cellSize:4,margin:2,scalable:true})}catch(e){box.removeAttribute('role');box.className='';box.textContent='this song is too long to fit in a code. copy the link instead.'}return true}
if(!FILES){
 const no=()=>Promise.resolve(false),off=v=>{if(typeof v!=='string'||!/^[#.]/.test(v))return;const go=()=>{for(const e of document.querySelectorAll(v))e.classList.add('k-off')};go();setTimeout(go,0)};
 const patch=c=>{if(!c||c.__ctl)return c;c.__ctl=true;c.shareLink=u=>keepOn()?keepQR(u):no();c.video=c.card=c.sheet=no;c.vidLabel=()=>'';const keep0=c.keep;
  if(PILOT){const l0=c.link,on0=c.onLink;if(l0)c.link=(o,p)=>l0(noWords(o),p);if(on0)c.onLink=fn=>{window.kidsTune=fn;return on0(fn)}}      /* the way in for a link is the way in for a rhyme: children/rhymes.js */
  if(keep0)c.keep=(where,o)=>{o=Object.assign({},o);if(PILOT&&typeof o.link==='string'&&/^[#.]/.test(o.link))window.kidsControl.linkQ=o.link;[o.video,o.wav,o.midi].forEach(off);const can=keepOn()&&(typeof o.link==='function'||(typeof o.link==='string'&&/^[#.]/.test(o.link)));
   if(!can){(o.hide||[]).forEach(off);off(o.link);const e=document.createElement('div'),at=typeof where==='string'?document.querySelector(where):where;e.className='cr-keeprow k-none';if(PILOT&&at)at.after(e);return e}      /* nothing to keep here, but record into your song still goes under it */
   const row=keep0(where,Object.assign(o,{wav:null,video:null,midi:null,hide:(o.hide||[]).concat(typeof o.link==='string'?[o.link]:[])}));for(const e of row.querySelectorAll('button[data-k]:not([data-k=link]),.cr-keepwhy,.cr-keeplab'))e.remove();
   const b=row.querySelector('[data-k=link]');if(b){const n=b.cloneNode(false);n.textContent='keep my song';n.onclick=b.onclick;b.replaceWith(n);row.setAttribute('aria-label','keep my song')}return row};return c};
 if(window.crumbs)patch(window.crumbs);else{let h;try{Object.defineProperty(window,'crumbs',{configurable:true,get:()=>h,set:v=>{h=patch(v)}})}catch(e){}}
 addEventListener('click',e=>{if(dead(e.target)){e.preventDefault();e.stopImmediatePropagation();return}const a=e.target.closest&&e.target.closest('a[download]');if(a&&!cert(a)){e.preventDefault();e.stopImmediatePropagation()}},true);
 addEventListener('keydown',e=>{if((e.key==='r'||e.key==='R')&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!(e.target.matches&&e.target.matches('input[type=text],input[type=search],textarea'))&&document.querySelector('button#rec.rec:not(.sd-big),#recBtn.rec'))e.stopImmediatePropagation()},true);
 const refuse=()=>Promise.reject(new DOMException('saving files is off in the control section.','NotAllowedError')),cert=a=>a.hasAttribute('data-school-cert')&&/^\/school\/certificates\//.test(PATH);
 const click0=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.hasAttribute('download')&&!cert(this))return;return click0.call(this)};
 try{if(navigator.share){const s=navigator.share.bind(navigator);navigator.share=d=>d&&d.files&&d.files.length?refuse():s(d)}if(navigator.canShare){const s=navigator.canShare.bind(navigator);navigator.canShare=d=>!(d&&d.files&&d.files.length)&&s(d)}}catch(e){}
 try{window.showSaveFilePicker=undefined;window.VideoEncoder=undefined}catch(e){}
 if(window.MediaRecorder){const M=window.MediaRecorder,Safe=function(s,o){if(s&&s.getVideoTracks&&s.getVideoTracks().length)throw new DOMException('making videos is off in the control section.','NotSupportedError');return new M(s,o)};Safe.prototype=M.prototype;Safe.isTypeSupported=t=>!/^video/i.test(t||'')&&M.isTypeSupported(t);window.MediaRecorder=Safe}}

/* ---------- once the page is there: words and ways in to things that are switched off go too ---------- */
const OFFWORDS=/\b(videos?|wavs?|midi|story card|reels?|sound file|pro tools)\b/i;
function tidy(){const T=(window.kids||{}).T||{};
 if(PILOT)for(const r of roots()){for(const a of r.querySelectorAll('a[href]'))if(away(a))a.replaceWith(...a.childNodes);
  for(const p of r.querySelectorAll('.hint,.fds'))if(!p.classList.contains('k-off')&&/wav|\.zip|export|freesound|midi file/i.test(p.textContent)&&!p.querySelector('button,input,select'))p.classList.add('k-off')}
 if(!FILES)for(const p of document.querySelectorAll('#crmain :is(p,.note,.hint,.lab,summary)')){if(p.classList.contains('k-off')||p.closest('.k-ui'))continue;
  if(/unless you make a video/.test(p.textContent)){const w=document.createTreeWalker(p,4);while(w.nextNode())if(/ unless you make a video/.test(w.currentNode.data))w.currentNode.data=w.currentNode.data.replace(/ unless you make a video/g,'')}
  if(p.children.length<9&&OFFWORDS.test(p.textContent)&&!p.querySelector('button,input,select'))(p.tagName==='SUMMARY'?p.parentNode:p).classList.add('k-off')}
 if(C.hide.length){
  for(const a of document.querySelectorAll('a[href]')){if(a.closest('.k-off'))continue;let u;try{u=new URL(a.getAttribute('href'),location.href)}catch(e){continue}if(u.origin!==location.origin||!hidden((u.pathname.match(/^\/([a-z]+)\/?$/)||[])[1]))continue;
   if(a.dataset.route)a.closest('li').classList.add('k-off');else if(/→\s*$|^\s*←/.test(a.textContent)||a.querySelector('*'))a.classList.add('k-off');else a.replaceWith(document.createTextNode(a.textContent))}
  const N=C.hide.filter(k=>T[k]).map(k=>T[k].n);for(const b of document.querySelectorAll('#crmain button')){if(b.closest('.k-ui,.k-off'))continue;const w=b.textContent.trim().toLowerCase();if(/→|\bsend\b|\bto\b|\binto\b/.test(w)&&N.some(n=>w.includes(n)))b.classList.add('k-off')}
  for(const [q,k] of [['#sTiny,#toSong','songmaker'],['#toJam','jam'],['#fkDrums,#drumSrc','drums'],['#bassSrc','bass']])if(hidden(k))for(const e of document.querySelectorAll(q))e.classList.add('k-off')}}
if(!FILES||C.hide.length){const go=()=>{if(!document.body)return;tidy();let q=0;new MutationObserver(ms=>{if(!q&&ms.some(m=>m.addedNodes.length))q=setTimeout(()=>{q=0;tidy()},30)}).observe(document.body,{childList:true,subtree:true})};document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go()}
/* the microphone off: the record buttons go, and the ready sounds and built-in hits stay */
if(!C.mic){style('body[data-send=mysounds] :is(#rec,#micNote),#micBox,.k-nomic{display:none!important}body[data-send=mysounds] .top{grid-template-columns:1fr!important}');
 if(here==='ensemble')document.addEventListener('DOMContentLoaded',()=>{const go=()=>{for(const b of document.querySelectorAll('#voices button'))if(/^\s*your sound\s*$/.test(b.textContent))b.classList.add('k-nomic');const p=document.querySelector('#partBtns [data-part=sounds] small');if(p&&/record/.test(p.textContent))p.textContent='extra hits: a clap, a cowbell, a crash and more.'};
  go();for(const i of ['voices','partBtns']){const e=document.getElementById(i);if(e)new MutationObserver(go).observe(e,{childList:true,subtree:true})}})}
/* the everyday beat starts on real recordings, once, unless a shared beat is opening */
if(C.kit&&here==='greysunday'&&!location.hash)document.addEventListener('DOMContentLoaded',()=>{let s=1;try{s=localStorage.getItem('school-kit')}catch(e){}if(!s)setTimeout(()=>{const b=document.querySelector('[data-kit="'+C.kit+'"]');if(b){b.click();try{localStorage.setItem('school-kit',C.kit)}catch(e){}}},600)});

/* ---------- what the activities at /school/ ask for, in the words they already use ---------- */
window.schoolSettings={get:()=>({volume:C.vol/100,calm:C.still,calmSound:C.calm,gentle:C.gentle,camera:C.camera,mic:C.mic,beatKit:C.kit,keep:keepOn(),real:C.real}),set:o=>{if(o.volume)set('vol',Math.round(o.volume*100))}};
window.schoolMicOn=()=>C.mic;window.schoolKeepOn=keepOn;window.schoolKeep=u=>keepOn()?keepQR(u):Promise.resolve(false);window.schoolSetVolume=v=>{set('vol',Math.round(v*100));if(window.kids)kids.apply()};

/* ---------- the control section. always behind the sum: kids.js opens it ---------- */
function open(){const K=window.kids,el=K.el,was=JSON.stringify([C,mark]);let changed=false;
 const opts=(name,list,k,f)=>K.opts(name,list,C[k],v=>{set(k,v);changed=changed||JSON.stringify([C,mark])!==was;if(f)f(v)}),h=t=>el('h3',{text:t}),p=t=>el('p',{class:'k-note',text:t}),onoff=[[true,'on'],[false,'off']];
 const tick=(list,name)=>el('div',{class:'k-opts k-ticks',role:'group','aria-label':name},...list.map(([k,n])=>{const b=K.btn(n,'',()=>{const L=C.hide.filter(x=>x!==k);if(L.length===C.hide.length)L.push(k);set('hide',L);changed=true;b.setAttribute('aria-pressed',!hidden(k))});b.setAttribute('aria-pressed',!hidden(k));return b}));
 const go=v=>{try{sessionStorage.setItem('cr-kids',v)}catch(e){}location.href='/children/?for='+(v==='school'?'schools':'home')};
 const d=K.dialog('the control section.',[p('for parents and teachers. it all stays in this browser, on this device.'),
  h('where is this?'),K.opts('where is this?',[['1','at home'],['school','at school']],mark==='school'?'school':'1',v=>{if(v!==(SCHOOL?'school':'1'))go(v)}),p(SCHOOL?'school starts quieter and calmer, and only keep my song leaves the device. switch off any tool you don\'t want below.':'home starts with every tool on, and asks a grown-up before anything is saved or shared. school starts quieter and calmer.'),
  h('how loud it can get'),opts('how loud it can get',[20,40,50,60,80,100].map(v=>[v,v+'%']),'vol',()=>K.apply()),p('on this device\'s speaker. saved files keep their full sound.'),
  h('what can leave this device'),opts('what can leave this device',(SCHOOL?[]:[['files','links, sounds and videos']]).concat([['link','keep my song only'],['none','nothing']]),'save'),p((SCHOOL?'at school there are no videos, sound files or downloads. ':'')+'keep my song is a link and a code to scan. it holds the music only.'),
  h('ask a grown-up first'),opts('ask a grown-up first',[['ask','ask every time'],['open','always allow']],'share'),p('before saving, sharing or opening a file. rooms, deleting and links to other places always ask.'),
  h('the camera'),opts('the camera',onoff,'camera'),p('off, every tool still plays by tapping, or with a photo or a picture.'),
  h('the microphone'),opts('the microphone',onoff,'mic'),p('off, the ready-made sounds and the pads play instead.'),
  h('calm sound'),opts('calm sound',onoff,'calm'),p('softer at the top, slower to start and stop, nothing faster than 110 beats a minute. escape stops every sound.'),
  h('gentle colours, for everyone'),opts('gentle colours',onoff,'gentle'),h('less movement, for everyone'),opts('less movement',onoff,'still'),p('off, each child can still choose these in my settings.'),
  h('piano and strings in the activities'),opts('piano and strings',[[true,'real'],[false,'made in the browser']],'real'),
  h('which tools show'),tick([['song','make a song']].concat(Object.entries(K.T).filter(([k])=>k!=='song').map(([k,t])=>[k,t.n])),'which tools show'),
  h('which activities show'),tick(ACTS.map(([k,n])=>['a-'+k,n]),'which activities show'),
  ...(SCHOOL?[h('clear this device'),clearBox(K,el,p)]:[]),
  h('for teachers'),el('div',{class:'k-row'},...[['/school/teacher/','notes for the teacher'],['/school/approval/','for the school office'],['/school/certificates/','certificates'],['/school/pilot/','the pilot form']].map(([u,n])=>el('a',{class:'k-b',href:u,text:n}))),
  h('what this is'),el('p',{text:'every crumbs. tool, in a skin for children. no account, no adverts, no visit counting. the camera and microphone are read on this device and nothing is sent. in ensemble and one note in a band, a room sends the notes you tap to the other devices, and nothing else. a share link holds the music only. a video shows what the camera saw.'}),
  el('p',{text:'what a child makes is saved in this browser, in the same place as the grown-up tools, so either can carry on with it. the sum is a pause, not a check of age.'}),
  el('div',{class:'k-row k-end'},K.btn('done','k-go',()=>d.kClose()),K.btn('put it back to the start','',()=>{try{localStorage.removeItem(KEY);wr(KEY,{vol:DEF.vol,share:DEF.share,save:DEF.save,camera:true,mic:true,calm:DEF.calm,gentle:false,still:DEF.still,real:true})}catch(e){}changed=true;d.kClose()}),...(SCHOOL?[]:[K.btn('leave for the original crumbs.','',()=>K.leave('/crumbs/'))]))],
  {cls:'k-set k-control',end:()=>{if(changed)location.reload()}})}      /* the sound and the saving are set up as a page opens, so it opens again */
function clearBox(K,el,p){const box=el('div',{class:'k-clear'}),ask=K.btn('clear what was made here','',()=>{const no=K.btn('no, keep it','k-go',()=>{box.replaceChildren(p(why),ask);ask.focus()});
  box.replaceChildren(el('p',{role:'alert',text:'every song, sound and picture made here will go. this can\'t be undone.'}),el('div',{class:'k-row'},no,K.btn('yes, clear it','',()=>{try{sessionStorage.setItem('cr-clear','1')}catch(e){}location.href='/children/'})));no.focus()}),
 why='for a shared device, after a lesson. it takes away every song, sound and picture made with crumbs. in this browser, and puts my settings back to the start. what you chose in this section stays.';box.append(p(why),ask);return box}
const ACTS=[['cause','make a sound happen'],['choose','build a song by choosing'],['calm','listen to a calm loop'],['mysounds','the sounds of your classroom'],['band','one note in a band'],['faces','a face orchestra'],['story','a story in sounds'],['move','conduct the music'],['feel','feel the beat'],['copy','copy me']];
window.kidsControl={C,SCHOOL,PILOT,FULL,set,hidden,chain,dead,live,open,ACTS,ACT,still:()=>C.still};
})();
