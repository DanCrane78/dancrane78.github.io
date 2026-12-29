/* crumbs. for children: the same tools in a friendlier skin. nothing here changes how a tool works, what it saves or what a link holds.
   how it gets in: /children/ sets sessionStorage cr-kids=1 for this tab, and crumbs-share.js (on every tool page) then loads this file.
   without that mark this file is never fetched and the originals are exactly as they were.
   what it adds on a tool page: the colours and sizes (kids.css), a how-to card, three layers (play / more choices / keep it),
   a grown-up gate on anything that leaves the tool, a plain question before the camera or microphone, and switch scanning.
   settings: localStorage cr-kids. dwell, contrast and less movement stay in crumbs-access.js, shared with every tool. */
(function(){'use strict';
if(window.kids||!window.kidsControl)return;
const H=document.documentElement,ready=fn=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',fn):fn();
const CT=window.kidsControl,C=CT.C;      /* the control section's settings: children/control.js, loaded just before this */
const path=location.pathname,TOOL=(path.match(/^\/([a-z]+)\//)||[])[1]||'';

/* ---------- every tool: category, name, one line, how to start, and which parts wait under "more choices" ----------
   more: selectors. anything a tool shows that isn't named here is on the play layer, so a new control can never go missing.
   gate: extra button ids that make a file or open a room. the usual ones are found by their words. */
const SECT='#crmain .right>section.step';
const T={
 greysunday:{t:'peach',c:'fun',n:'grey sunday',s:'a drum machine made of kettles and bins',h:['press play.','tap squares to add sounds.','try another beat.'],more:['#crmain .wrap>section:nth-of-type(2)'],gate:['rec']},
 ensemble:{t:'sky',u:'needs the internet',c:'fun',n:'ensemble',s:'lots of phones, one band',h:['type the room code, or play on your own.','pick a part.','tap to play. it all fits.'],gate:['goCond','cNew']},
 facekit:{t:'sun',u:'camera, or tap',c:'fun',n:'facekit',s:'play the drums with your face',h:['open the camera.','wink, open your mouth, lift your eyebrows.','or tap the pads.'],more:[SECT]},
 voice:{t:'berry',u:'microphone, if you want',c:'fun',n:'ooh',s:'turn any sound into notes',h:['pick a sound, or record one.','tap the keys to play it.','try chipmunk or giant.'],more:['#crmain .grid>.card','#crmain .wrap>section:nth-of-type(3)'],gate:['rec']},
 doodle:{t:'leaf',c:'fun',n:'melody doodle',s:'draw a line, hear a tune',h:['draw a line with your finger.','press play.','high up is a high note.'],more:['#crmain .grid>.card'],gate:['rec']},
 postcard:{t:'sky',u:'camera, if you want',c:'fun',n:'postcard',s:'hear what a place sounds like',h:['pick a picture, or point the camera.','listen.','pick another place.'],more:[SECT]},
 tape:{t:'peach',c:'fun',n:'1925',s:'make music sound very, very old',h:['press play.','pick an old machine.','hear it change.'],more:['#crmain .wrap>section:nth-of-type(3)','#crmain .help']},
 theremin:{t:'grape',u:'camera, or a finger',c:'fun',n:'hand theremin',s:'play music in thin air',h:['open the camera and wave, or use a finger.','up is a higher note.','pinch to hold a note.'],more:[SECT]},
 colours:{t:'berry',u:'camera, or a photo',c:'fun',n:'colours',s:'every colour is an instrument',h:['point the camera at something bright.','or pick a photo.','listen to the colours.'],more:[SECT]},
 wobble:{t:'leaf',u:'tips with the phone',c:'fun',n:'wobble',s:'tip the phone, wobble the bass',h:['press start and say yes.','tip the phone slowly.','hold your thumb on the pad to pick a note.'],more:[SECT]},
 beatbox:{t:'sun',u:'microphone, or tap',c:'fun',n:'beatbox',s:'say boots and cats, hear drums',h:['turn the microphone on.','say boots, cats, boots, cats.','or tap the pads.'],more:[SECT]},
 drums:{t:'leaf',c:'music',n:'drum machine',s:'tap squares, make a beat',h:['press play.','tap a square to add a drum.','tap it again to take it away.'],more:['.top #dcTheme','#ez .ez-tempo','#ez .ez-feel','#ezGroove','#ez .ez-more'],head:[['#ezGroove']]},
 bass:{t:'sky',c:'music',n:'bass maker',s:'low, round, rumbly notes',h:['pick a sound.','press play.','tap the grid to add notes.'],more:['#crmain .grid>.card','#daw'],gate:['rec']},
 pads:{t:'peach',c:'music',n:'soft chords',s:'big, soft sounds under your fingers',h:['hold a key down.','slide to another one.','pick a new sound.'],more:['#crmain .grid>.card','#daw'],gate:['rec']},
 sampler:{t:'sun',u:'microphone, if you want',c:'music',n:'sampler',s:'any sound, on sixteen pads',h:['tap the pads.','press play to hear the demo.','record your own sound.'],more:['#crmain .find','#crmain .cols','#crmain .wrap>.card','#crmain .two']},
 songmaker:{t:'berry',c:'music',n:'tiny song',s:'put a whole song together',h:['press play to hear the song.','tap a space to add a part.','change the pads.'],more:['#crmain .wave','#crmain .find','#crmain .cols','#crmain .wrap>.card:not(.song)','#crmain .two']},
 jam:{t:'grape',c:'music',n:'the band',s:'four players, and you\'re in charge',h:['press play.','switch players on and off.','try fill and breakdown.'],more:['#crmain .grid>.card'],gate:['rec']},
 chop:{t:'grape',c:'mangle',n:'flip',s:'cut a song up and play the bits',h:['tap the pads.','press flip it.','press it again.'],gate:['saveWav']},
 fx:{t:'berry',c:'mangle',n:'next door\'s party',s:'bend a song with your finger',h:['press play.','slide around the square.','try scratched cd.'],more:['#crmain .help'],gate:['recBtn']},
 hues:{t:'sky',c:'mangle',n:'hues',s:'see a song as colours',h:['pick a rhyme.','watch the colours.','put your finger on them.'],more:[SECT]},
 song:{t:'sun',c:'song',n:'make a song',s:'six steps to a whole song',h:['listen to the bit you\'ve got.','keep it, change it or press surprise me.','press that\'ll do for the next step.']}
};
const CATS=[['fun','just for fun'],['music','make music'],['mangle','mangle a song']];
const WORDS=[['beat','the pattern the drums play, again and again.'],['bpm or tempo','how fast the music goes.'],['bar','one count of four: 1, 2, 3, 4.'],['key','the family of notes that sound right together.'],['swing','makes the beat bouncy instead of straight.'],['kick','the deep boom drum.'],['snare','the sharp crack drum.'],['hats','the tiny cymbals that go tss.'],['bass','the low notes you can feel.'],['chord','a few notes played at the same time.'],['pad','a long, soft sound. or a square you tap.'],['loop','music that goes round and round.'],['sample','a little recording of a sound.'],['filter','makes a sound darker or brighter.'],['echo','the sound comes back, quieter.'],['mix','how loud each part is.'],['midi','notes for another music app or keyboard.'],['wav','a sound file you can keep.']];
/* a few headings say what they mean, next to the real word */
const GLOSS={tempo:'how fast it goes',key:'notes that fit together','key and mood':'notes that fit, happy or sad',space:'how big the room sounds',colour:'dark or bright',length:'long or short notes',wobble:'wub wub wub','the shape: drag the dots':'how the sound starts and ends','sound one':'the first sound','sound two':'mix in another',extras:'little added sounds','the room':'echo and rain','how high':'up high or down low','how low':'deep or deeper','wear it in':'make it older','mix.':'how loud each part is','master.':'the whole song at once','notes.':'draw the notes','keep time.':'a click to help you','your hum.':'hum a tune, get a bass','nudge it.':'change how it feels','the chords.':'the notes it plays','2. play it':'tap the keys','3. chop it':'cut it into bits'};

/* ---------- settings ---------- */
const KEY='cr-kids',DEF={size:'middle',look:'',big:false,scan:0,scanMs:1600,speak:false,wait:0,rhyme:'twinkle',voice:'',pace:1};
let S=Object.assign({},DEF);try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
/* nothing chosen yet: dark if the device is, as the tools themselves do */
const look=()=>C.gentle?'calm':S.look||(matchMedia('(prefers-color-scheme: dark)').matches?'night':'bright');
function apply(){H.classList.add('kids');H.dataset.size=S.size;H.dataset.look=look();H.toggleAttribute('data-bigb',!!S.big);H.dataset.cat=T[TOOL]?T[TOOL].c:/^\/children\/play\//.test(path)?'play':'song';if(T[TOOL])H.dataset.tool=TOOL;level();scanSet()}
const el=(t,a,...k)=>{const e=document.createElement(t);for(const i in a||{}){if(i==='text')e.textContent=a[i];else if(i==='html')e.innerHTML=a[i];else if(i.startsWith('on'))e[i]=a[i];else if(a[i]!==false&&a[i]!=null)e.setAttribute(i,a[i])}e.append(...k);return e};
const pic=(k,cls)=>'<svg class="k-pic '+(cls||'')+'" viewBox="0 0 100 100" aria-hidden="true" focusable="false">'+((window.kidsPics||{})[k]||'')+'</svg>';
const go=(url)=>{location.href=url};

/* ---------- volume: a ceiling a grown-up can set. it sits after the tool, so files, videos and links are never quieter ---------- */
const CAPS=new Map();let muted=false;
if(window.AudioNode&&window.AudioDestinationNode){const oc=AudioNode.prototype.connect,od=AudioNode.prototype.disconnect;
 const live=d=>d instanceof AudioDestinationNode&&!(window.OfflineAudioContext&&d.context instanceof OfflineAudioContext);
 const cap=d=>{let g=CAPS.get(d.context);if(!g){g=d.context.createGain();g.gain.value=hush||muted?0:C.vol/100;oc.call(g,d);g.kIn=CT.chain(d.context,g,(a,b)=>oc.call(a,b));CAPS.set(d.context,g)}return g.kIn};
 AudioNode.prototype.connect=function(d,...r){if(d&&live(d)){oc.call(this,cap(d),r[0]||0);return d}return oc.call(this,d,...r)};
 AudioNode.prototype.disconnect=function(...a){if(a[0]&&live(a[0])&&CAPS.has(a[0].context)){try{return od.call(this,CAPS.get(a[0].context).kIn)}catch(e){}}return od.apply(this,a)}}

/* ---------- the players: hues, wobble, the finger theremin and make a song draw in the original's brown and salmon. here the same pictures come out in this
   skin's colours. with the camera on, the drawing sits on the camera picture and stays as it is ---------- */
if(/^(hues|wobble|theremin|song)$/.test(TOOL)&&window.CanvasRenderingContext2D){const P=CanvasRenderingContext2D.prototype,memo=new Map();let key='',C={};
 const rgb=v=>{const m=/^#(..)(..)(..)$/.exec(v);return m?m.slice(1).map(x=>parseInt(x,16)).join(','):'32,23,19'},
 cols=()=>{const k=H.dataset.look+'|'+(H.dataset.theme||'')+H.className.includes('cr-contrast');if(k===key)return;const g=getComputedStyle(H),v=n=>g.getPropertyValue(n).trim();if(!v('--k-ink'))return;key=k;memo.clear();
  C={dark:v('--k-ink')==='#fff3e2',bg:v(v('--k-ink')==='#fff3e2'?'--k-paper':'--k-a2'),acc:v('--k-a'),ink:v('--k-ink'),dim:v('--k-dim'),card:v('--k-card')}},
 to=s=>{const l=s.toLowerCase();let m;const base={'231a15':'bg','16100c':'bg','332a25':'card','d39a83':'acc','e8e2d8':'ink','b5aca0':'dim'};
  if(m=/^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(l))return base[m[1]]?C[base[m[1]]]+(m[2]||''):s;
  if(m=/^rgba\((232, ?226, ?216|211, ?154, ?131|35, ?26, ?21), ?([^)]+)\)$/.exec(l))return'rgba('+rgb(C[m[1][0]==='3'?'bg':m[1][0]==='2'&&m[1][1]==='3'?'ink':'acc'])+','+m[2]+')';
  if(TOOL==='hues'&&!C.dark&&(m=/^hsl\(([^,]+),([\d.]+)%,([\d.]+)%\)$/.exec(l)))return'hsl('+m[1]+','+Math.min(95,+m[2]+25)+'%,'+Math.max(38,97-(+m[3]-5)*.95).toFixed(1)+'%)';return s},
 cam=()=>TOOL==='theremin'&&[...LIVE].some(s=>s.getVideoTracks().some(t=>t.readyState==='live'));
 for(const k of ['fillStyle','strokeStyle']){const d=Object.getOwnPropertyDescriptor(P,k);Object.defineProperty(P,k,{configurable:true,enumerable:true,get:d.get,set(v){
  if(typeof v==='string'&&!cam()){cols();if(key){let r=memo.get(v);if(r===undefined){r=to(v);if(memo.size>4000)memo.clear();memo.set(v,r)}v=r}}d.set.call(this,v)}})}}

/* ---------- shared by the drawings: a colour for each step of the scale (the same ones the grids, keys and pads use in kids.css), dotted paper, and the cookie ---------- */
const COL=n=>getComputedStyle(H).getPropertyValue(n).trim(),NOTES=()=>[1,2,3,4,5,6,7].map(i=>COL('--n'+i)),COOKIE=new Path2D('M58.0 21.2A12 12 0 0 0 74.3 31.1A11 11 0 0 0 78.7 48.1A33 33 0 1 1 58.0 21.2Z');
function cookie(c,x,y,s,sing){c.save();c.translate(x,y);c.scale(s/70,s/70);c.translate(-46,-52);c.fillStyle='#fffcf4';c.strokeStyle='#201713';c.lineWidth=7;c.lineJoin=c.lineCap='round';c.fill(COOKIE);c.stroke(COOKIE);c.fillStyle='#201713';for(const e of [35,57]){c.beginPath();c.arc(e,46,5,0,7);c.fill()}
  c.beginPath();if(sing){c.ellipse(46,63,7,8,0,0,7);c.fillStyle='#ec7490';c.fill()}else{c.moveTo(34,60);c.quadraticCurveTo(46,72,58,60)}c.lineWidth=5.5;c.stroke();c.restore()}
const dots=(c,W,Hh,g,r)=>{c.fillStyle=COL('--k-soft');c.globalAlpha=.4;for(let y=g/2;y<Hh;y+=g)for(let x=g/2;x<W;x+=g){c.beginPath();c.arc(x,y,r,0,7);c.fill()}c.globalAlpha=1};
/* next door's party: the finger is the cookie, with a trail of coloured blobs. the beat, the grid and the words on it are the tool's */
if(TOOL==='fx')window.kidsPad=o=>{const{g:c,W,H:h,d,P}=o,N=NOTES(),edge=COL('--k-edge'),ink=COL('--k-ink'),n=P.xs?P.xs.length:4,F=(z,w)=>{c.font=(w||700)+' '+z*d+'px Nunito,sans-serif'};
 for(let i=0;i<n;i++){c.fillStyle=N[i%7];c.globalAlpha=.3;c.fillRect(i*W/n,0,W/n+1,h)}c.globalAlpha=1;dots(c,W,h,h/12,1.8*d);
 c.fillStyle=COL('--k-a');c.globalAlpha=.28;if(P.mid)c.fillRect(W*.46,0,W*.08,h);if(P.ymid)c.fillRect(0,h*.44,W,h*.12);if(P.freeze)c.fillRect(W*.92,0,W*.08,h);c.globalAlpha=1;
 if(o.song)for(let i=0;i<16;i++){const on=i===o.step&&o.playing;c.beginPath();c.arc((i+.5)*W/16,11*d,(on?6.5:i%4?2.5:4)*d,0,7);c.fillStyle=on?N[(i>>2)%7]:edge;c.fill();if(on){c.lineWidth=2*d;c.strokeStyle=edge;c.stroke()}}
 c.fillStyle=ink;F(14);c.textAlign='left';c.textBaseline='top';c.fillText('↑ '+P.y,10*d,24*d);c.textAlign='right';c.textBaseline='bottom';c.fillText(P.x+(P.xs?' →':''),W-10*d,h-(P.xs?28:8)*d);
 if(P.xs){c.textAlign='center';for(let i=0;i<n;i++)c.fillText(P.xs[i],(i+.5)*W/n,h-7*d)}
 const now=performance.now();o.trail.forEach((t,i)=>{const a=Math.max(0,1-(now-t.t)/500);c.globalAlpha=a;c.fillStyle=N[i%7];c.beginPath();c.arc(t.x*W,(1-t.y)*h,(5+13*a)*d,0,7);c.fill()});c.globalAlpha=1;
 const x=o.on?o.fx*W:W/2,y=o.on?(1-o.fy)*h:h*.44;if(o.on){c.fillStyle=edge;c.globalAlpha=.3;c.fillRect(x-d,0,2*d,h);c.fillRect(0,y-d,W,2*d);c.globalAlpha=1}
 if(o.on||!o.touched)cookie(c,x,y,(o.on?66:58)*d,o.on&&o.eng);
 if(!o.touched){c.fillStyle=ink;F(19);c.textAlign='center';c.textBaseline='middle';c.fillText(o.song?'touch and slide':o.wait?'getting it ready…':'open a song first',W/2,h*.44+54*d)}};
/* hand theremin: a coloured stripe for each note, and the cookie goes where the hand is. over the camera the stripes are thin, so the picture shows */
if(TOOL==='theremin')window.kidsAir=o=>{const{x:c,W,H:h,u,P,notes:L}=o,N=NOTES(),edge=COL('--k-edge'),cam=[...LIVE].some(s=>s.getVideoTracks().some(t=>t.readyState==='live')),Y=L.map(n=>o.yOf(n[0])*h);let k=(7-Math.max(0,L.findIndex(n=>n[1])))%7;
 L.forEach(([m,root],i)=>{k=root?0:k+(i?1:0);const y=Y[i],lo=i?(Y[i-1]+y)/2:h,hi=i<L.length-1?(Y[i+1]+y)/2:0,on=P.on&&P.m!=null&&P.m<=m+.5&&P.m>m-.5;c.fillStyle=N[k%7];c.globalAlpha=cam?(on?.5:.16):on?.95:.42;c.fillRect(0,hi,W,lo-hi+1);c.globalAlpha=1;
  if(y>62*u||cam){c.beginPath();c.arc(20*u,y,Math.min(11*u,(lo-hi)*.46),0,7);c.fillStyle=N[k%7];c.fill();c.lineWidth=2*u;c.strokeStyle=edge;c.stroke();if(lo-hi>13*u){c.fillStyle='#201713';c.font='700 '+11*u+'px Nunito,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(o.name(m),20*u,y+.5*u)}}});
 const now=performance.now();P.trail=P.trail.filter(p=>now-p.t<700);P.trail.forEach((p,i)=>{const a=1-(now-p.t)/700;c.fillStyle=N[i%7];c.globalAlpha=a*.9;c.beginPath();c.arc(p.x*W,p.y*h,(4+P.vol*10)*u*a,0,7);c.fill()});c.globalAlpha=1;
 for(const H1 of P.hands)for(const p of H1.pts){c.fillStyle='#fffcf4';c.strokeStyle='#201713';c.lineWidth=1.5*u;c.beginPath();c.arc(p.x*W,p.y*h,3.4*u,0,7);c.fill();c.stroke()}
 if(P.volHand){const q=P.volHand.palm;c.strokeStyle='#201713';c.lineWidth=6*u;c.beginPath();c.arc(q.x*W,q.y*h,(8+P.vol*22)*u,0,7);c.stroke();c.strokeStyle=N[1];c.lineWidth=3*u;c.stroke()}
 if(P.on&&P.m!=null){const y=o.yOf(P.m)*h,X=P.x*W;c.strokeStyle=edge;c.lineCap='round';c.lineWidth=3*u;c.beginPath();const w=P.wobble>.05?P.wobble*8*u:0;for(let i=0;i<=60;i++){const a=i/60*W,b=y+Math.sin(i*.9+now/60)*w;i?c.lineTo(a,b):c.moveTo(a,b)}c.stroke();
  if(P.hold){c.beginPath();c.arc(X,y,(30+P.vol*12)*u,0,7);c.lineWidth=4*u;c.stroke()}cookie(c,X,y,(34+P.vol*34)*u,true)}};
/* wobble: six bright lanes, a fat worm that wriggles with the sound, and the cookie rolls with the tilt */
if(TOOL==='wobble')window.kidsWobble=o=>{const{x:c,W,H:h,u,P,PADS,on,l}=o,N=NOTES(),edge=COL('--k-edge'),now=performance.now(),lw=W/PADS,open=P.open,go=on!=null,fl=Math.max(0,Math.min(1,1-(now-P.drop)/700));
 c.fillStyle=COL('--k-card');c.fillRect(0,0,W,h);for(let i=0;i<PADS;i++){c.fillStyle=N[i%7];c.globalAlpha=i===on?.95:.42;c.fillRect(i*lw,0,lw+1,h)}c.globalAlpha=1;
 const amp=go?(.25+.75*(l*.5+.5))*(.35+open*.65):.05,f=(2.5+open*6)*(1+((l+1)/2)*1.2),t=go?now/90:0;c.lineJoin=c.lineCap='round';c.beginPath();
 for(let i=0;i<=320;i++){const s=Math.sin(i/320*f*Math.PI*2+t),q=Math.sign(s)*Math.pow(Math.abs(s),1-open*.7),y=h*.45+q*amp*h*.18*(1+fl*1.5);i?c.lineTo(i/320*W,y):c.moveTo(0,y)}
 const w=Math.min(12+open*8+fl*10,95/f)*u;c.strokeStyle='#201713';c.lineWidth=w+Math.min(6,60/f)*u;c.stroke();c.strokeStyle=fl>0?N[1]:'#fffcf4';c.lineWidth=w;c.stroke();
 for(let i=0;i<o.speeds;i++){c.beginPath();c.arc(W*(.1+.8*i/(o.speeds-1)),h*.95,(i===o.speed?8:4.5)*u,0,7);c.fillStyle=i===o.speed?N[1]:edge;c.fill();if(i===o.speed){c.lineWidth=2.5*u;c.strokeStyle=edge;c.stroke()}}
 cookie(c,W*(.1+.8*(o.tilt?P.tiltX:o.speed/(o.speeds-1))),h*(.86-.12*open),52*u,go);
 if(fl>0){c.globalAlpha=fl;c.strokeStyle=N[0];c.lineWidth=14*u;c.strokeRect(7*u,7*u,W-14*u,h-14*u);c.globalAlpha=1}};

/* ---------- melody doodle: the same squares, drawn for a child. a xylophone down the side, a fat line of beads in the colours of its bars, and the cookie rides along as it plays.
   which square is which note, what is kept and what a link holds are all the tool's own ---------- */
if(TOOL==='doodle'){
 let O=null,xy=null,last=-1,at=0,raf=0,hy=null,sig='';
 const v=n=>getComputedStyle(H).getPropertyValue(n).trim(),still=()=>H.classList.contains('cr-still')||CT.still()||matchMedia('(prefers-reduced-motion:reduce)').matches,PAL=NOTES;
 /* the bars: long is low. touch one, or slide along them, to hear it */
 function bars(o){if(!xy){const box=o.cv.parentElement,sec=o.cv.closest('.board'),bar=sec.querySelector('.bar2'),row=el('div',{class:'k-dd'});xy=el('div',{class:'k-xy k-ui','aria-hidden':'true'});box.before(row);row.append(xy,box);row.after(bar);
   const top=document.querySelector('#sounds').previousElementSibling;top.before(sec);let on=null;
   const hit=e=>{const r=xy.getBoundingClientRect(),d=Math.max(0,Math.min(O.ROWS-1,O.ROWS-1-Math.floor((e.clientY-r.top)/r.height*O.ROWS)));if(d===on)return;on=d;O.hear(d);const b=xy.children[O.ROWS-1-d];b.classList.add('on');setTimeout(()=>b.classList.remove('on'),220)};
   xy.addEventListener('pointerdown',e=>{e.preventDefault();xy.setPointerCapture(e.pointerId);on=null;hit(e)});xy.addEventListener('pointermove',e=>{if(xy.hasPointerCapture(e.pointerId))hit(e)});
   new ResizeObserver(()=>O.draw()).observe(o.cv);new MutationObserver(()=>O.draw()).observe(H,{attributes:true,attributeFilter:['data-look','data-theme','class']})}
  const P=PAL(),k=P[0]+Array.from({length:o.ROWS},(_,d)=>o.name(d)).join();if(k===sig)return;sig=k;xy.replaceChildren(...Array.from({length:o.ROWS},(_,i)=>{const d=o.ROWS-1-i;return el('i',{style:'background:'+P[d%5]+';width:'+(100-d*4.6)+'%',text:o.name(d)})}))}
 /* drawing comes first, then the rhymes */
 ready(()=>setTimeout(()=>{const r=document.querySelector('.k-rhymes'),b=document.querySelector('.board');if(r&&b&&r.compareDocumentPosition(b)&4)b.after(r)}));
 window.kidsDoodle=o=>{O=o;bars(o);const{cx:c,W,H:h,S:s,ROWS,ns}=o,cw=W/s.len,rh=h/ROWS,P=PAL(),ink=v('--k-edge'),dim=v('--k-dim'),X=i=>i*cw,Y=d=>(ROWS-1-d+.5)*rh,calm=still();
  /* the paper: every other bar tinted, and a dot where each note could go */
  for(let b=0;b*8<s.len;b++)if(b%2){c.fillStyle=v('--k-a');c.globalAlpha=.09;c.fillRect(X(b*8),0,cw*8,h)}
  c.fillStyle=v('--k-soft');c.globalAlpha=.45;for(let i=0;i<s.len;i++)for(let d=0;d<ROWS;d++){c.beginPath();c.arc(X(i+.5),Y(d),i%2?1.1:1.9,0,7);c.fill()}c.globalAlpha=1;
  const now=o.playing&&o.ph>=0?ns.find(n=>o.ph>=n.i&&o.ph<n.i+n.len):null,R=Math.max(5,Math.min(cw*.46,rh*.4,17)),L=R*1.15;
  if(o.playing&&o.ph>=0){c.fillStyle=v('--k-a');c.globalAlpha=.25;c.beginPath();c.roundRect(X(o.ph)+1,2,cw-2,h-4,Math.min(10,cw/2));c.fill();c.globalAlpha=1}
  /* the line, twice: a dark one a little fatter, then the colours on top */
  c.lineCap=c.lineJoin='round';const bead=n=>[X(n.i)+cw/2,Y(n.d)],end=n=>X(n.i+n.len)-cw/2;
  for(const edge of [1,0]){for(let i=0;i<ns.length;i++){const a=ns[i],b=ns[i+1],[ax,ay]=bead(a),ex=end(a);c.lineWidth=L+(edge?5:0);c.strokeStyle=edge?ink:P[a.d%5];c.beginPath();c.moveTo(ax,ay);c.lineTo(ex+.01,ay);c.stroke();
    if(b&&b.i===a.i+a.len){const[bx,by]=bead(b);if(!edge){const g=c.createLinearGradient(ex,0,Math.max(bx,ex+1),0);g.addColorStop(0,P[a.d%5]);g.addColorStop(1,P[b.d%5]);c.strokeStyle=g}c.beginPath();c.moveTo(ex,ay);c.bezierCurveTo((ex+bx)/2,ay,(ex+bx)/2,by,bx,by);c.stroke()}}}
  for(const n of ns){const[x,y]=bead(n),big=n===now?1.35:1;c.beginPath();c.arc(x,y,R*big,0,7);c.fillStyle=P[n.d%5];c.fill();c.lineWidth=2.5;c.strokeStyle=ink;c.stroke()}
  if(o.pen&&o.pen.last&&s.tool==='erase'){const[i,d]=o.pen.last;c.beginPath();c.arc(X(i+.5),Y(d),Math.max(16,R*1.6),0,7);c.fillStyle='#fffcf4';c.globalAlpha=.85;c.fill();c.globalAlpha=1;c.lineWidth=3;c.strokeStyle=ink;c.stroke()}
  if(!ns.length){/* a clean page shows what to do */c.setLineDash([2,16]);c.lineWidth=8;c.strokeStyle=v('--k-soft');c.beginPath();for(let k=0;k<=40;k++){const x=W*(.12+.76*k/40),y=h*(.5-.2*Math.sin(k/40*Math.PI*2));k?c.lineTo(x,y):c.moveTo(x,y)}c.stroke();c.setLineDash([]);cookie(c,W*.12,h*.5,Math.min(54,rh*1.7));
   c.fillStyle=v('--k-ink');c.font='600 '+(W<420?20:26)+'px '+(v('--k-body')||'sans-serif');c.textAlign='center';c.fillText('draw a line here',W/2,h*.86);c.textAlign='left'}
  /* the cookie sits on the note that's playing, and hops to the next one */
  if(o.playing&&o.ph>=0){const t=performance.now(),step=30000/s.bpm;if(o.ph!==last){last=o.ph;at=t}const f=calm?0:Math.min(1,(t-at)/step),nx=ns.find(n=>o.ph+1>=n.i&&o.ph+1<n.i+n.len),y0=now?Y(now.d):hy??h/2,y1=nx?Y(nx.d):y0,size=Math.max(30,Math.min(54,rh*1.35)),lift=size*.62+R;hy=y0;
   const hop=calm||now&&nx===now?0:Math.sin(f*Math.PI)*rh*.7,y=Math.max(size*.55,y0+(y1-y0)*f-lift-hop);cookie(c,Math.max(size*.55,Math.min(W-size*.55,X(o.ph+.5+(o.ph+1<s.len?f:0)))),y,size,!!now);
   if(!calm&&!raf)raf=requestAnimationFrame(()=>{raf=0;if(O.playing)O.draw()})}else{last=-1;hy=null}}}

/* ---------- stop: always in view, in every tool. it presses the tool's own stop, so its buttons stay right, then hushes what's still ringing ---------- */
let hush=false,hushT=0;
const level=()=>{for(const g of CAPS.values()){const t=g.context.currentTime;g.gain.cancelScheduledValues(t);g.gain.setTargetAtTime(hush||muted?0:C.vol/100,t,.03)}};
/* sound off keeps the picture going, for anyone who watches or feels the beat instead */
const mute=v=>{muted=v;window.__schoolMuted=v;level();return v};
function unhush(){if(!hush)return;hush=false;clearTimeout(hushT);level()}
const isOn=b=>{const w=b.textContent.trim();if(CT.ACT)return/^stop\b(?! the camera)|press (anything )?to stop/.test(w)&&!!b.offsetParent;return/^(■ ?)?stop$/i.test(w)||w==='■'||/^(go|\w*play\w*)$/i.test(b.id)&&b.getAttribute('aria-pressed')==='true'};
function stopAll(){hush=true;level();clearTimeout(hushT);quiet();
 for(const m of document.querySelectorAll('audio,video'))if(!m.srcObject&&!m.paused&&!m.muted)m.pause();
 const all=TOOL==='pads'&&document.getElementById('stop');let own=!!all,n=0;if(all){pass=true;try{all.click()}finally{pass=false}}
 /* one at a time, with a breath between: some tools have a second play button along the bottom that follows the first, and pressing both would start it again */
 const one=()=>{const b=[...document.querySelectorAll('button')].find(x=>!x.disabled&&!x.closest('.k-ui,.k-dlg,.cr-acc')&&isOn(x));if(b&&n++<4){own=true;pass=true;try{b.click()}finally{pass=false}setTimeout(one,350);return}
  if(own)hushT=setTimeout(unhush,TOOL==='pads'?7000:CT.ACT?5000:2000)};one()}      /* nothing of the tool's own to stop (an ensemble room plays on): quiet until the next press. soft chords ring for a long time */
for(const t of ['pointerdown','keydown','click'])addEventListener(t,e=>{if(hush&&!pass&&!(e.target.closest&&e.target.closest('.k-stop')))unhush()},true);

/* ---------- extra presses: for a hand that shakes or lands twice. off unless it's turned on ---------- */
let lastDown=0,extra=false;
const early=()=>S.wait&&performance.now()-lastDown<S.wait;
for(const t of ['pointerdown','touchstart','mousedown','pointerup','touchend','mouseup','click'])addEventListener(t,e=>{if(!S.wait||!e.isTrusted||!e.target.closest||e.target.closest('input[type=range]'))return;
 if(t==='pointerdown'){extra=early();if(!extra)lastDown=performance.now()}
 else if(t==='click'&&e.detail===0){extra=early();if(!extra)lastDown=performance.now()}      /* from the keyboard */
 if(extra){e.preventDefault();e.stopImmediatePropagation()}},{capture:true,passive:false});

/* ---------- reading aloud: only voices that live on the device, so no words are sent anywhere ---------- */
const canSay=()=>'speechSynthesis' in window;
/* only voices that live on this device (nothing is sent off to be read). a phone lists its joke and robot voices beside the good ones, so the best is picked, not the first */
const ROBOT=/\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|eddy|flo|fred|good news|grandma|grandpa|hysterical|jester|junior|kathy|organ|ralph|reed|rocko|sandy|shelley|superstar|trinoids|whisper|wobble|zarvox)\b|espeak|eloquence/i;
const vname=v=>v.name.replace(/^(microsoft|google|apple)\s+|\s+(-|desktop).*$|\s*\([^)]*\)/gi,'').trim().toLowerCase();
const vscore=v=>{const a=v.name+' '+v.voiceURI;return(ROBOT.test(a)?-900:0)+(/premium/i.test(a)?90:/enhanced|natural|neural|siri/i.test(a)?70:/super-compact/i.test(a)?-15:0)+(/GB/i.test(v.lang)?40:/IE|AU|NZ/i.test(v.lang)?15:0)+(/serena|kate|stephanie|jamie|sonia|libby|hazel/i.test(a)?12:/martha|daniel|arthur|susan/i.test(a)?8:0)};
const voices=()=>canSay()?speechSynthesis.getVoices().filter(v=>v.localService&&/^en/i.test(v.lang)).sort((a,b)=>vscore(b)-vscore(a)):[];
/* one sentence, a breath, then the next, so there's time to do each thing */
let sayN=0,sayT=0,sayU=null;
function quiet(){sayN++;clearTimeout(sayT);if(canSay())speechSynthesis.cancel()}
function say(t){const V=voices();if(!V.length)return false;quiet();const n=sayN,v=V.find(x=>x.voiceURI===S.voice)||V[0],L=[].concat(t).join(' ').match(/[^.!?]+[.!?]*/g)||[];let i=0;
 const next=()=>{if(n!==sayN||i>=L.length)return;const u=sayU=new SpeechSynthesisUtterance(L[i++].trim());u.voice=v;u.lang=v.lang;u.rate=S.pace;u.volume=C.vol/100;u.onend=()=>{if(n===sayN)sayT=setTimeout(next,i===1?600:450/S.pace)};speechSynthesis.speak(u)};next();return true}
if(canSay())speechSynthesis.getVoices();

/* ---------- dialogs ---------- */
function dialog(title,body,o){o=o||{};const d=el('dialog',{class:'k-dlg '+(o.cls||''),'aria-labelledby':'k-dh'},el('h2',{id:'k-dh',text:title}),...body);document.body.append(d);let done=false;
 const close=v=>{if(done)return;done=true;try{d.close()}catch(e){}d.remove();if(back&&back.isConnected)back.focus({preventScroll:true});o.end&&o.end(v)};const back=document.activeElement;
 d.addEventListener('cancel',e=>{e.preventDefault();close(null)});d.addEventListener('click',e=>{if(e.target===d&&!o.hold)close(null)});d.kClose=close;try{d.showModal()}catch(e){d.setAttribute('open','')}return d}
const btn=(text,cls,fn)=>el('button',{type:'button',class:'k-b '+(cls||''),text,onclick:fn});

/* ---------- the grown-up gate: a sum, on big keys, asked every time. it's not a proof of age, only a pause for a grown-up ---------- */
const N=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
function gate(why,then,o){o=o||{};const a=13+Math.floor(Math.random()*7),b=3+Math.floor(Math.random()*6),ans=String(a*b);let got='';
 const out=el('output',{class:'k-ans','aria-live':'polite',text:'_ _'}),msg=el('p',{class:'k-msg','aria-live':'polite',text:''});
 const show=()=>{out.textContent=got||'_ _'};
 const key=n=>{if(got.length<3)got+=n;show();msg.textContent=''};
 const ok=()=>{if(got===ans){d.kClose('ok');then()}else{got='';show();msg.textContent='not that one. try again, or go back to playing.'}};
 const pad=el('div',{class:'k-keys'},...'123456789'.split('').map(n=>btn(n,'',()=>key(n))),btn('rub out','k-sm',()=>{got='';show()}),btn('0','',()=>key('0')),btn('ok','k-go',ok));
 const d=dialog('ask a grown-up.',[el('p',{text:why}),el('p',{class:'k-sum',text:'grown-ups: what is '+N[a]+' times '+N[b]+'?'}),out,pad,msg,btn('back to playing','k-wide',()=>d.kClose(null))],{cls:'k-gate',end:v=>{if(v!=='ok'&&o.no)o.no()}});
 d.addEventListener('keydown',e=>{if(/^\d$/.test(e.key)){key(e.key);e.preventDefault()}else if(e.key==='Backspace'){got=got.slice(0,-1);show()}else if(e.key==='Enter'&&got){ok();e.preventDefault()}e.stopPropagation()})}

/* what needs a grown-up: links and files out, files in, videos, rooms, deleting. playing, saving on the device and sending from tool to tool never do */
const OUT=/\b(share|export|delete|9:16)\b|\bwavs?\b|^save midi$|^midi$|save key|story card|as a (link|file)|^save the (flip|sound)$|remove yours|^stems/i;
const NOTOUT=/^[▾▸]|^(hide|move|show) |into your song|^send |^→|in the video|on the video/i;
/* a right answer is for the one button it was asked about, once. a file box that button opens gets a moment longer */
let pass=false,file=0;const passing=()=>pass;
function reason(b){if(CT.ACT||b.closest('.k-dlg,.k-ui,.cr-acc'))return'';
 if(b.getAttribute('aria-disabled')==='true'||b.getAttribute('aria-pressed')==='true')return'';                       /* pressed = recording now: a child can always stop it */
 if(CT.PILOT&&(b.id==='pShare'||b.id==='ezShare'||(CT.linkQ&&b.matches(CT.linkQ))||b.closest('.cr-keeprow')))return'';      /* keep my song asks for the teacher itself: children/control.js */
 const t=T[TOOL]||{};if(b.id&&(t.gate||[]).includes(b.id))return b.id==='goCond'||b.id==='cNew'?'a grown-up opens the room. then everyone can join.':'this makes a file on this device.';
 if(b.closest('.cr-keeprow')&&!NOTOUT.test(b.textContent.trim())&&b.matches('button'))return'this takes your music out of crumbs.';
 if(b.id==='midiBtn'||b.id==='dcTheme')return'';
 const w=(b.textContent.trim()||b.getAttribute('aria-label')||'').replace(/^●\s*/,'');if(OUT.test(w)&&!NOTOUT.test(w)&&!/\d+\s*(s|bars?)$/.test(w))return/delete|remove/i.test(w)?'this can\'t be undone.':'this takes your music out of crumbs.';return''}
const allow=()=>C.share==='open'&&!CT.PILOT;      /* in a school tool a file in, or a song out, always asks for the teacher */
function again(b){pass=true;file=b.matches('input')?0:Date.now()+1500;try{if(b.isConnected)b.click()}finally{pass=false}}
function outside(a){let u;try{u=new URL(a.href,location.href)}catch(e){return''}if(!/^https?:$/.test(u.protocol)||a.hasAttribute('download'))return'';
 if(u.origin!==location.origin)return'this goes to another website.';const m=u.pathname.match(/^\/([a-z]*)\/?$/),w=m?m[1]:null;
 if(w==='crumbs')return'kids';if(w==='children'||/^\/(children|school)\//.test(u.pathname)||T[w])return'';if(u.pathname===location.pathname&&u.hash)return'';return'this leaves crumbs for children.'}
/* the same tool as it was made, with the same work in it */
const original=()=>gate('this opens the original tool, for grown-ups.',()=>leave(location.pathname));
function leave(url){try{sessionStorage.removeItem('cr-kids')}catch(e){}go(url)}
addEventListener('click',e=>{const n=e.target;if(!n||!n.closest)return;
 const f=n.closest('input[type=file]');if(f){if(passing()||(allow()&&(C.camera||!/image/.test(f.accept))))return;      /* with the camera off, a photo box could open it, so it asks */if(Date.now()<file){file=0;return}e.preventDefault();e.stopImmediatePropagation();gate('this opens a file from this device.',()=>again(f));return}
 const a=n.closest('a[href]');if(a){const w=outside(a);if(!w)return;e.preventDefault();e.stopImmediatePropagation();if(w==='kids')go('/children/#tools');else gate(w,()=>leave(a.href));return}
 const b=n.closest('button,[role=button]');if(!b||passing())return;
 const w=reason(b);if(w&&!(allow()&&!/room|undone/.test(w))){e.preventDefault();e.stopImmediatePropagation();gate(w+(/camera|facekit|beatbox/.test(TOOL+w)&&/9:16/.test(b.textContent)?' a video can show who is in the room.':''),()=>again(b));return}
 if(/^(clear|empty)\b/i.test(b.textContent.trim())&&!b.closest('.k-ui,.k-dlg')&&![...document.querySelectorAll('#undo')].some(x=>x.offsetParent)){e.preventDefault();e.stopImmediatePropagation();
  const d=dialog('clear it all?',[el('div',{class:'k-row'},btn('no, keep it','k-go',()=>d.kClose()),btn('yes, clear it','',()=>{d.kClose();again(b)}))])}
},true);
/* a file dropped on the page is a file opened */
addEventListener('drop',e=>{if(e.kDone||allow()||!e.dataTransfer||!e.dataTransfer.files.length)return;const F=[...e.dataTransfer.files],to=e.target;e.preventDefault();e.stopImmediatePropagation();
 gate('this opens a file from this device.',()=>{const dt=new DataTransfer();F.forEach(f=>dt.items.add(f));const x=new DragEvent('drop',{bubbles:true,cancelable:true,composed:true,dataTransfer:dt});x.kDone=true;to.dispatchEvent(x)})},true);

/* ---------- the camera and the microphone: said in plain words first, a light while they're on, one tap to stop ---------- */
const WHYCAM={facekit:'it watches your face so you can play the drums.',theremin:'it watches your hands so you can play notes.',colours:'it looks for colours and plays them.',postcard:'it looks at a place and plays how it feels.'};
const NOCAM={facekit:'you can tap the pads instead.',beatbox:'you can tap the pads instead.',theremin:'you can play with a finger instead.',colours:'you can pick a photo instead.',postcard:'you can pick one of the pictures instead.',voice:'you can pick a sound instead.'};
const LIVE=new Set();let camOk='';
const md=navigator.mediaDevices;
if(md&&md.getUserMedia){const g=md.getUserMedia.bind(md);
 md.getUserMedia=c=>new Promise((ok,no)=>{const v=!!(c&&c.video),k=v?(c.audio?'both':'cam'):'mic';
  if((v&&!C.camera)||(c&&c.audio&&!C.mic)){const w=v&&!C.camera?'camera':'microphone';const d=dialog('the '+w+' is off.',[el('p',{class:'k-big',text:NOCAM[TOOL]||'you can still play by tapping.'}),el('p',{text:'a grown-up can turn it on in the control section.'}),btn('ok','k-go k-wide',()=>d.kClose())]);no(new DOMException('the '+w+' is off','NotAllowedError'));return}
  const run=()=>g(c).then(s=>{LIVE.add(s);light();ok(s)},no);
  if(camOk==='both'||camOk===k){run();return}      /* already said yes on this page: flipping the camera doesn't ask again */
  const what=k==='cam'?'camera':k==='mic'?'microphone':'microphone and camera';
  const d=dialog('turn the '+what+' on?',[el('div',{class:'k-dpic',html:eye(k)}),
   el('p',{class:'k-big',text:v&&WHYCAM[TOOL]||(k==='cam'?'it looks, so you can play.':'it listens, so your sounds make music.')}),
   el('p',{text:'it all stays on this device. nobody else can see or hear it.'+(NOCAM[TOOL]?' '+NOCAM[TOOL]:'')}),
   el('div',{class:'k-row'},btn('yes, turn it on','k-go',()=>{camOk=k;d.kClose('ok');run()}),btn('not now','',()=>d.kClose(null)))],
   {hold:true,end:v2=>{if(v2!=='ok')no(new DOMException('not now','NotAllowedError'))}})})}
const eye=k=>k==='mic'?'<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="36" y="10" width="28" height="50" rx="14"/><path d="M22 46q0 28 28 28t28-28M50 74v16M34 90h32" fill="none"/></svg>':'<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="10" y="28" width="80" height="54" rx="10"/><path d="M36 28l6-12h16l6 12"/><circle cx="50" cy="55" r="16"/></svg>';
/* tilt: ios shows its own question, so say why first. it has to be asked straight from the tap */
for(const E of ['DeviceOrientationEvent','DeviceMotionEvent']){const X=window[E];if(X&&typeof X.requestPermission==='function'){const r=X.requestPermission.bind(X);let said=E==='DeviceMotionEvent';
 X.requestPermission=()=>said?r():new Promise((ok,no)=>{const d=dialog('can it feel you tip the phone?',[el('p',{class:'k-big',text:'tip the phone and the sound wobbles. sitting down is fine, and so is moving slowly.'}),el('div',{class:'k-row'},btn('yes','k-go',()=>{said=true;d.kClose('ok');r().then(ok,no)}),btn('not now','',()=>d.kClose(null)))],{hold:true,end:v=>{if(v!=='ok')ok('denied')}})})}}
const tracks=()=>[...LIVE].flatMap(s=>s.getTracks()).filter(t=>t.readyState==='live');
let lit=0;
function light(){const box=document.querySelector('.k-on');if(!box)return;const t=tracks(),v=t.some(x=>x.kind==='video'),a=t.some(x=>x.kind==='audio');box.hidden=!t.length;
 const w=(v&&a?'camera and microphone':v?'camera':'microphone')+' on';const s=box.querySelector('span');if(s.textContent!==w)s.textContent=w;
 clearTimeout(lit);if(t.length)lit=setTimeout(light,500);else LIVE.clear()}
function allOff(){const c=['close','bbClose'].map(i=>document.getElementById(i)).find(x=>x&&x.offsetParent);if(c){pass=true;try{c.click()}finally{pass=false}}
 for(const t of tracks()){t.stop();try{t.dispatchEvent(new Event('ended'))}catch(e){}}light()}

/* ---------- scanning, for one or two switches. a switch is a key press to the device: space, enter, or a tap on the screen ----------
   one switch: the light moves on by itself, any switch presses. two: space moves the light, enter presses.
   rows first, then the things in the row, so a grid of 128 squares is never 128 waits. */
let sc={on:0,at:-1,row:null,t:0,ring:null,last:0,idle:0};
const seen=e=>{if(e.disabled||e.getAttribute('aria-disabled')==='true'||e.closest('[inert],[aria-hidden=true]'))return false;const r=e.getBoundingClientRect();return r.width>3&&r.height>3&&getComputedStyle(e).visibility!=='hidden'};
const ACT='button,a[href],summary,select,input:not([type=hidden]):not([type=file]),[role=button],[role=slider][tabindex]';
function items(){const D=[...document.querySelectorAll('dialog[open]')].pop();return[...(D||document.body).querySelectorAll(ACT)].filter(seen)}
function groups(){const G=new Map();for(const e of items()){const p=e.closest('.cells,.ez-bar,.pads,.keys,.k-keys,.k-tabs,.k-top,.k-how,.presets,.seg,.ez-chips,.shelf,.starters,.cr-keeprow,.row,.bar,.knobs,.sends,.lay,.part,.wrap,section,ul,dialog,header,footer,nav')||document.body;
  /* a grid row that wraps is scanned line by line */const k=/cells|ez-bar|pads|keys/.test(p.className)?p:p;if(!G.has(k))G.set(k,[]);G.get(k).push(e)}
 const out=[];for(const L of G.values()){if(L.length<=8){out.push(L);continue}for(let i=0;i<L.length;i+=8)out.push(L.slice(i,i+8))}return out}
function box(L){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const e of L){const r=e.getBoundingClientRect();a=Math.min(a,r.left);b=Math.min(b,r.top);c=Math.max(c,r.right);d=Math.max(d,r.bottom)}return[a,b,c-a,d-b]}
function ringTo(L){if(!sc.ring){sc.ring=el('div',{class:'k-scan','aria-hidden':'true'})}const D=[...document.querySelectorAll('dialog[open]')].pop()||document.body;if(sc.ring.parentNode!==D)D.append(sc.ring);
 const f=L[0].getBoundingClientRect(),g=L[L.length-1].getBoundingClientRect();if(f.top<140||g.bottom>innerHeight-90)L[0].scrollIntoView({block:'center',behavior:'instant'});const[x,y,w,h]=box(L);Object.assign(sc.ring.style,{left:x-6+'px',top:y-6+'px',width:w+12+'px',height:h+12+'px',display:'block'})}
const label=e=>(e.getAttribute('aria-label')||e.textContent||(e.labels&&e.labels[0]&&e.labels[0].textContent)||e.title||'').trim().slice(0,60);
function next(){if(!sc.on)return;let L=sc.row?sc.row.filter(e=>e.isConnected&&seen(e)):groups();if(!L.length){sc.row=null;sc.at=-1;return}
 sc.at++;if(sc.at>=L.length){sc.at=0;if(sc.row&&++sc.idle>=2){sc.row=null;sc.idle=0;sc.at=-1;return next()}}       /* twice round a row with no press: back out to the rows */
 const x=L[sc.at];sc.cur=x;ringTo(sc.row?[x]:x);if(S.speak){if(sc.row)say(label(x));else say(x.length===1?label(x[0]):label(x[0])+', and '+(x.length-1)+' more')}}
function press(){if(performance.now()-sc.last<350)return;sc.last=performance.now();const x=sc.cur;if(!x)return next();sc.idle=0;
 if(Array.isArray(x)){if(x.length===1)hit(x[0]);else{sc.row=x;sc.at=-1;next()}}else{hit(x)}tickOn()}
function hit(e){if(e.matches('input[type=range],[role=slider]')||e.matches('select')||e.matches('input[type=number]')){turner(e);return}
 e.focus({preventScroll:true});const r=e.getBoundingClientRect(),o={bubbles:true,cancelable:true,composed:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2,button:0,buttons:1,pointerId:1,pointerType:'mouse',isPrimary:true,detail:1,view:window};
 e.dispatchEvent(new PointerEvent('pointerdown',o));setTimeout(()=>{e.dispatchEvent(new PointerEvent('pointerup',Object.assign({},o,{buttons:0})));e.dispatchEvent(new MouseEvent('click',Object.assign({},o,{buttons:0})))},e.matches('.pad,.key')?320:40)}
/* a slider or a list, as two big buttons */
function turner(e){const val=el('p',{class:'k-big','aria-live':'polite'}),sel=e.tagName==='SELECT';const show=()=>{val.textContent=sel?e.options[e.selectedIndex].textContent:(e.value!==undefined?e.value:e.getAttribute('aria-valuenow'))};
 const step=d=>{if(sel){let i=e.selectedIndex;do{i=(i+d+e.options.length)%e.options.length}while(e.options[i].disabled&&i!==e.selectedIndex);e.selectedIndex=i}
  else if(e.value===undefined)e.dispatchEvent(new KeyboardEvent('keydown',{key:d>0?'ArrowUp':'ArrowDown',bubbles:true}));
  else{const a=+(e.min||0),b=+(e.max||100),st=(b-a)/10,s=+e.step||0;let v=Math.min(b,Math.max(a,+e.value+d*st));if(s)v=a+Math.round((v-a)/s)*s;e.value=v}
  e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));show()};show();
 const d=dialog(label(e)||'change it',[val,el('div',{class:'k-row'},btn('− less','',()=>step(-1)),btn('+ more','',()=>step(1))),btn('done','k-go k-wide',()=>d.kClose())],{cls:'k-turn'})}
function tickOn(){clearInterval(sc.t);if(sc.on===1)sc.t=setInterval(next,S.scanMs)}
function scanSet(){sc.on=CT.ACT&&+S.scan===1?0:+S.scan||0;      /* with one switch, an activity lights up its own big buttons */sc.row=null;sc.at=-1;sc.cur=null;clearInterval(sc.t);if(sc.ring&&!sc.on)sc.ring.style.display='none';if(sc.on)ready(()=>{tickOn();next()})}
addEventListener('keydown',e=>{if(!sc.on||(e.key!==' '&&e.key!=='Enter')||e.target.matches&&e.target.matches('input[type=text],input[type=search],textarea'))return;e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;if(sc.on===2&&e.key===' '){sc.row&&(sc.idle=sc.idle);next()}else press()},true);
addEventListener('keyup',e=>{if(sc.on&&(e.key===' '||e.key==='Enter')){e.preventDefault();e.stopImmediatePropagation()}},true);
addEventListener('scroll',()=>{if(sc.on&&sc.cur&&sc.ring){const L=Array.isArray(sc.cur)?sc.cur:[sc.cur],[x,y]=box(L);sc.ring.style.left=x-6+'px';sc.ring.style.top=y-6+'px'}},{passive:true});

/* ---------- my settings (a child can change these) and grown-ups (behind the gate) ---------- */
const opts=(name,list,cur,fn)=>el('div',{class:'k-opts',role:'group','aria-label':name},...list.map(([v,t])=>{const b=btn(t,'',()=>{for(const x of b.parentNode.children)x.setAttribute('aria-pressed',x===b);fn(v)});b.setAttribute('aria-pressed',v===cur);return b}));
const set=k=>v=>{S[k]=v;save();apply()};
function settings(){const d=dialog('my settings.',[
 el('h3',{text:'how old?'}),opts('how old',[['little','3 to 5'],['middle','6 to 8'],['big','9 to 12']],S.size,v=>{set('size')(v);if(T[TOOL])layers(v==='big')}),
 el('p',{class:'k-note',text:'nothing is ever taken away. it changes how big things are and how much shows first. it stays on this device.'}),
 el('h3',{text:'big buttons'}),opts('big buttons',[[true,'on'],[false,'off']],!!S.big,set('big')),
 el('h3',{text:'which colours?'}),opts('which colours',[['bright','bright'],['calm','calm'],['night','dark']],look(),set('look')),
 el('h3',{text:'switches'}),opts('switches',[[0,'off'],[1,'one switch'],[2,'two switches']],S.scan,set('scan')),
 el('p',{class:'k-note',text:'one switch: the light moves, you press. two: space moves the light, enter presses.'}),
 opts('how fast the light moves',[[2800,'slow'],[1600,'middle'],[900,'quick']],S.scanMs,set('scanMs')),
 el('h3',{text:'extra presses'}),el('p',{class:'k-note',text:'if a finger lands twice, only the first one counts.'}),opts('extra presses',[[0,'count them all'],[300,'skip quick ones'],[700,'skip slower ones too']],S.wait,set('wait')),
 el('h3',{text:'say the button names'}),opts('say the button names',[[true,'on'],[false,'off']],S.speak,set('speak')),
 ...(voices().length?[el('h3',{text:'the reading voice'}),opts('the reading voice',voices().filter((v,i,A)=>vscore(v)>-500&&A.findIndex(x=>vname(x)===vname(v))===i).slice(0,5).map((v,i)=>[i?v.voiceURI:'',vname(v)]),S.voice,v=>{set('voice')(v);say('hello. this is how i sound.')}),
  opts('how fast it reads',[[.8,'slow'],[1,'middle'],[1.15,'quick']],S.pace,v=>{set('pace')(v);say('press play. tap a square.')}),el('p',{class:'k-note',text:'the voices are your device\'s own. on an iphone you can add better ones in settings, accessibility, spoken content (or read and speak), voices.'})]:[]),
 el('h3',{text:'eye gaze, contrast and movement'}),btn('open access','k-wide',()=>{d.kClose();if(window.crAccess)crAccess.open()}),
 T[TOOL]&&!CT.SCHOOL?btn('the original '+T[TOOL].n+'.','k-wide',()=>{d.kClose();original()}):'',
 el('div',{class:'k-row k-end'},btn('done','k-go',()=>d.kClose()),btn('parents and teachers','',()=>{d.kClose();gate('the control section is for parents and teachers.',grown)}))],{cls:'k-set'})}
const grown=()=>CT.open();
function words(){const d=dialog('music words.',[el('dl',{class:'k-words'},...WORDS.map(([w,m])=>el('div',{},el('dt',{},btn(w,'',()=>say(w+'. '+m))),el('dd',{text:m})))),btn('done','k-go k-wide',()=>d.kClose())],{cls:'k-set'})}

/* ---------- a tool page ---------- */
let openMore=false,openKeep=false;
/* pictures beside the words. the grids, the keys and the numbers are left alone: they're pictures already */
function pictures(){const K=window.kidsIcons;if(!K)return;for(const e of document.querySelectorAll('#crmain :is(button,.lab,.ez-l),.stage button,.dock button'))if(!e.closest('.k-ui,.k-dlg,.cr-keeprow,.cells,.k-tabs')&&!e.matches('.st,.ez-c,.cell,.c,.key,.ln,.loop'))K.put(e)}
function mark(t){pictures();const m=(n,l)=>{if(n&&!n.dataset.kl&&!n.closest('[data-kl]'))n.dataset.kl=l};
 if(TOOL==='song')return;
 for(const r of document.querySelectorAll('.cr-keeprow')){const s=r.closest('section.step,section.card,#sendSec');m(s||r,'keep');if(!s){const x=r.nextElementSibling;if(x&&x.matches('.sends'))m(x,'keep')}}
 m(document.querySelector('#h-keep')&&document.querySelector('#h-keep').closest('section'),'keep');
 /* files out wait under keep it, files in and other gear under more: the first screen has the play button and the instrument */
 for(const x of ['midiTop','ddLink','ddVid']){const n=document.getElementById(x);if(n)m(n.closest('.sends')||n,'keep')}
 for(const q of ['.top #saveBtn','.top #saveWav','.top #shareTop'].concat((t.gate||[]).filter(i=>/^rec/.test(i)).map(i=>'.top #'+i)))m(document.querySelector(q),'keep');
 for(const q of ['.top #openBtn','.top #midiBtn'].concat(/sampler|songmaker/.test(TOOL)?['.top .wrap>:not(.dock):not(#undo)']:[]))for(const n of document.querySelectorAll(q))if(!n.querySelector||!n.querySelector('#undo'))m(n,'more');
 for(const q of t.more||[])for(const n of document.querySelectorAll(q))if(!n.querySelector('.cr-keeprow'))m(n,'more');
 /* the long introduction is reading for later: the card above says how to start. it's kept when it holds links to other tools */
 for(const n of document.querySelectorAll('#crmain .lede,#crmain .wrap>p.lbl'))if(n.querySelector('a,button'))m(n,'more');
 /* a heading goes with the thing under it */
 for(const [q] of t.head||[]){const n=document.querySelector(q),p=n&&n.previousElementSibling;if(p&&/^H\d$/.test(p.tagName))m(p,'more')}
 const has=l=>[...document.querySelectorAll('[data-kl='+l+']')].some(n=>!n.hidden&&!CT.dead(n)&&CT.live(n)||n.matches('button:not([hidden])')&&!CT.dead(n));
 for(const l of ['more','keep']){const b=document.querySelector('.k-tabs [data-l='+l+']');if(b)b.hidden=CT.FULL||!has(l)}
 if(CT.FULL)document.querySelector('.k-tabs [data-l=play]').hidden=true}
function layers(more,keep,to){if(CT.FULL)more=keep=true;if(more!=null)openMore=more;if(keep!=null)openKeep=keep;H.classList.toggle('k-more',openMore);H.classList.toggle('k-keep',openKeep);
 for(const [l,o] of [['more',openMore],['keep',openKeep]]){const b=document.querySelector('.k-tabs [data-l='+l+']');if(b)b.setAttribute('aria-expanded',o)}
 dispatchEvent(new Event('resize'));       /* pictures drawn while hidden get their size now */
 if(to)requestAnimationFrame(()=>{const n=to==='play'?document.querySelector('.crh'):[...document.querySelectorAll('[data-kl='+to+']')].find(x=>x.offsetParent);if(n)scrollTo({top:Math.max(0,n.getBoundingClientRect().top+scrollY-84),behavior:H.classList.contains('cr-still')?'auto':'smooth'})})}
/* a tool that jumps to a part of itself opens the layer it's in */
const siv=Element.prototype.scrollIntoView;Element.prototype.scrollIntoView=function(o){const k=this.closest&&this.closest('[data-kl]');if(k&&!this.offsetParent)k.dataset.kl==='more'?layers(true):layers(null,true);return siv.call(this,o)};
function chrome(t){const h=document.querySelector('.crh');if(!h)return;h.classList.add('k-top');
 const home=h.querySelector('.crh-home');home.href='/children/';home.setAttribute('aria-label','home');home.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M12 50L50 16l38 34M24 44v40h52V44" /><path d="M42 84V60h16v24"/></svg><span>home</span>';
 const all=h.querySelector('.crh-all');if(all)all.remove();h.append(el('button',{type:'button',class:'k-b k-ui',text:'my settings',onclick:settings}));
 const list=el('ol',{},...t.h.map(x=>el('li',{text:x})));
 const read=btn('read it to me','k-ui',()=>{if(!say(t.n+'. '+t.s+'. '+t.h.join(' ')))read.replaceWith(el('span',{class:'k-note',text:'this device has no voice to read with.'}))});
 /* the steps show in full the first time; after that the card is one line, and opens again when it's pressed */
 let met=false;try{met=(localStorage.getItem('cr-kids-met')||'').split(',').includes(TOOL);if(!met)localStorage.setItem('cr-kids-met',((localStorage.getItem('cr-kids-met')||'')+','+TOOL).replace(/^,/,''))}catch(e){}
 const more=btn('show me how','k-ui',()=>{how.classList.remove('k-slim');more.remove()});
 const how=el('section',{class:'k-how k-ui'+(met?' k-slim':''),'aria-label':'how to start'},el('div',{class:'k-howp',html:pic(TOOL)}),el('div',{},el('p',{class:'k-sub',text:t.s+'.'}),list,met?more:''),el('div',{class:'k-row'},canSay()?read:'',btn('music words','k-ui',words)));
 h.after(how);
 const tab=(l,txt,fn)=>{const b=btn(txt,'k-ui',fn);b.dataset.l=l;if(l!=='play')b.setAttribute('aria-expanded','false');return b};
 const nav=el('nav',{class:'k-tabs k-ui','aria-label':'parts of this tool'},el('div',{class:'k-tabr'},tab('play','♪ play',()=>layers(S.size==='big'?null:false,false,'play')),tab('more','+ more choices',()=>layers(!openMore,null,openMore?'':'more')),tab('keep','★ keep it',()=>layers(null,!openKeep,openKeep?'':'keep')),el('button',{type:'button',class:'k-b k-ui k-stop',text:'■ stop',onclick:stopAll})),
  el('p',{class:'k-on',hidden:''},el('i',{'aria-hidden':'true'}),el('span',{role:'status'}),btn('stop it','k-ui',allOff)));
 if(TOOL==='song')nav.querySelector('.k-tabr').hidden=true;      /* its own stop is always along the bottom */
 if(TOOL==='ensemble')for(const b of nav.querySelectorAll('.k-tabr [data-l]'))b.hidden=true;how.after(nav);
 for(const x of document.querySelectorAll('.crf a[href="/crumbs/"],.crf a[href="/crumbs/#tools"]')){x.href='/children/';x.textContent='all the tools'}
 for(const x of document.querySelectorAll('.crf a[href="/crumbs/about/"]'))x.textContent='about, for grown-ups'
 const f=document.querySelector('.crf');if(f&&!CT.SCHOOL)f.append(btn('the original, for grown-ups','k-ui k-orig',original))}
function gloss(){for(const h of document.querySelectorAll('#crmain h2')){if(h.dataset.kg||h.closest('.k-dlg'))continue;const g=GLOSS[h.textContent.trim().toLowerCase()];if(g){h.dataset.kg=g}}}
/* nursery rhymes: these five open with a song, and here it's a rhyme (children/rhymes.js). picking one presses the tool's own button for its song */
const RHYMES={tape:'#demo',fx:'#demo',chop:'#demo',hues:'#prDemo',sampler:null,...(CT.PILOT?{drums:null,songmaker:null,bass:null,doodle:null,jam:null}:{})},PIC={twinkle:'star',mary:'lamb',macdonald:'cow',london:'bridge',jacques:'bell',buns:'bun'};
function rhymeCard(){if(!(TOOL in RHYMES)||!window.rhymes)return;const m=document.getElementById('crmain'),g=el('div',{class:'k-opts',role:'group','aria-label':'pick a rhyme'});let want=0;
 const show=k=>{for(const b of g.children)b.setAttribute('aria-pressed',b.dataset.r===k)};
 const pick=k=>{S.rhyme=k;save();show(k);const n=++want;
  if(window.dmRhyme){dmRhyme(k);return}if(TOOL in rhymes.fits){rhymes.into(TOOL,k);return}
  if(TOOL==='sampler'){Promise.resolve(window.smpRhyme&&smpRhyme(k)).catch(()=>{});return}
  const b=document.querySelector(RHYMES[TOOL]);let i=0;const go=()=>{if(n!==want)return;if(b.disabled&&i++<80)setTimeout(go,150);else b.click()};go()};      /* still loading the last one: wait for it */
 for(const [k,n] of rhymes.list.filter(([k])=>!rhymes.fits[TOOL]||rhymes.fits[TOOL].includes(k))){const b=btn(n,'k-ui',()=>pick(k));b.dataset.r=k;if(window.kidsIcons)kidsIcons.as(b,PIC[k]);g.append(b)}
 show(rhymes.pick());rhymes.heard=show;const top=TOOL==='drums'&&document.querySelector('#ez .ez-top');      /* the drum machine's simple view only shows what's inside it */
 if(TOOL in rhymes.fits)rhymes.first(TOOL);
 (top?x=>top.after(x):x=>m.prepend(x))(el('section',{class:'k-rhymes k-ui','aria-label':'nursery rhymes'},el('h2',{text:'pick a rhyme'}),g,el('p',{class:'k-note',text:'traditional tune, played by crumbs.'})))}
/* the tools' own words name the song they open with in the original. here they say rhyme */
const SWAP=[[/one bar of massive cranes, girl and clown,/gi,'one bar of the rhyme'],[/massive cranes, girl and clown,/gi,'the rhyme'],[/massive cranes · girl and clown/gi,'the rhyme'],[/girl and clown/gi,'the rhyme'],[/(try|flip) a massive cranes (song|loop)/gi,'$1 the rhyme'],[/\ba massive cranes (song|loop)/gi,'the rhyme'],[/the massive cranes one/gi,'the rhyme']];
if(TOOL==='greysunday'||TOOL==='jam')SWAP.push([/\bthe office\b/gi,'the school'],[/\boffice\b/gi,'school']);
const OLD=/girl and clown|a massive cranes (song|loop)|the massive cranes one|\boffice\b/i,reword=t=>SWAP.reduce((x,[a,b])=>x.replace(a,b),t);
function rewords(n){if(n.nodeType===3){if(OLD.test(n.data)&&!/^(SCRIPT|STYLE)$/.test((n.parentNode||{}).nodeName))n.data=reword(n.data);return}
 if(n.nodeType!==1||/^(SCRIPT|STYLE)$/.test(n.nodeName))return;for(const e of [n,...n.querySelectorAll('[title],[aria-label]')])for(const a of ['title','aria-label']){const v=e.getAttribute(a);if(v&&OLD.test(v))e.setAttribute(a,reword(v))}
 const w=document.createTreeWalker(n,4);while(w.nextNode())rewords(w.currentNode)}
function rhymeWords(){if(!(TOOL in RHYMES)&&!/^(greysunday|jam)$/.test(TOOL))return;if(TOOL==='greysunday'&&window.crumbs){const v=crumbs.video;crumbs.video=o=>v(o&&o.tool?Object.assign({},o,{tool:reword(o.tool)}):o)}rewords(document.body);new MutationObserver(ms=>{for(const m of ms)if(m.type==='characterData')rewords(m.target);else for(const n of m.addedNodes)rewords(n)}).observe(document.body,{childList:true,subtree:true,characterData:true})}
/* flip: the picture of the song, the steps and the pads belong together, so here they're one block with nothing in between */
function flipBlock(){const q=s=>document.querySelector(s),pads=q('#pads'),steps=q('#steps'),wave=q('#wave'),bar=q('#play')&&q('#play').closest('.bar'),area=q('.play-area');if(!pads||!steps||!wave||!bar||!area)return;
 area.before(el('div',{class:'k-flip'},wave,steps,bar,pads))}
/* wobble: with the phone allowed to feel the tip, the tool's own riff starts too, so tipping makes a sound straight away */
function tipRiff(){const r=document.getElementById('riff'),tl=document.getElementById('tl'),st=document.getElementById('stage');if(!r||!tl)return;let was=false;
 new MutationObserver(()=>{const on=!tl.hidden;if(on===was)return;was=on;if(!on)return;const go=()=>{if(tl.hidden)return;if(document.querySelector('.k-dlg'))return setTimeout(go,200);if(r.getAttribute('aria-pressed')!=='true')r.click()};setTimeout(go,150)}).observe(st,{subtree:true,attributes:true,attributeFilter:['hidden']})}
function tool(t){rhymeWords();if(TOOL==='chop')flipBlock();if(TOOL==='wobble')tipRiff();rhymeCard();chrome(t);mark(t);gloss();layers(S.size==='big',false);document.title=t.n+' · crumbs. for '+(CT.SCHOOL?'schools':'children');
 let q=0;new MutationObserver(ms=>{if(q||!ms.some(m=>m.addedNodes.length))return;q=setTimeout(()=>{q=0;mark(t);gloss()},40)}).observe(document.getElementById('crmain')||document.body,{childList:true,subtree:true});
 document.addEventListener('change',e=>{if(e.target.matches&&e.target.matches('.dock select'))layers(true,true)},true)}

/* ---------- full screen, for everything with a camera picture. the picture and its own buttons fill the screen, nothing else can be reached until it's small again.
   an iphone has no real full screen for a page, so there it fills the browser's window. escape, the phone's own back, or the camera going off all make it small ---------- */
const FULLS={facekit:1,beatbox:1,postcard:1,theremin:1,colours:1},FACT=(path.match(/^\/school\/(faces|move)\//)||[])[1];
const ARROWS=['M36 12H12v24M64 12h24v24M36 88H12V64M64 88h24V64','M12 36h24V12M88 36H64V12M12 64h24v24M88 64H64v24'];
function fullScreen(){if(!FULLS[TOOL]&&!FACT)return;const q=s=>document.querySelector(s),box=q(FACT?'#cam':'#stage'),tl=FACT?null:q('#tl'),under=q(FACT==='faces'?'#bars':FACT==='move'?'.ctl':'#under');if(!box||!FACT&&!tl)return;
 let on=false,shut=[],ups=[],real=false,y=0;const D=document,fe=()=>D.fullscreenElement||D.webkitFullscreenElement;
 const b=el('button',{type:'button',class:'k-ui k-fs'+(FACT?' k-b':' chip'),onclick:()=>on?small():big()}),face=()=>{b.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><path d="'+ARROWS[on?1:0]+'"/></svg>';const w=on?'make it small again':'full screen';b.setAttribute('aria-label',w);b.title=w};
 face();if(TOOL==='colours'||FACT==='move')H.classList.add('k-side');
 if(FACT)box.append(el('div',{class:'k-fbar'},btn('stop the camera','k-fstop k-ui',()=>{small();q('#camBtn').click()}),b));else{const r=tl.querySelector('.tr')||tl;r.insertBefore(b,r.querySelector('#close'))}
 const up=()=>!(FACT?box.hidden:tl.hidden),fit=()=>{if(on)H.style.setProperty('--k-fu',(under&&!under.hidden?under.offsetHeight:0)+'px')};
 function big(){if(on||!up())return;on=true;y=scrollY;const keep=[box,under].filter(Boolean);
  for(const k of keep)for(let x=k;x!==D.body&&x.parentElement;x=x.parentElement){const p=x.parentElement;if(p!==D.body&&!ups.includes(p)){ups.push(p);p.classList.add('k-fup')}
   for(const s of p.children)if(!s.inert&&!keep.some(z=>s.contains(z))&&!s.matches('dialog,script,style,link,.k-scan,.cr-ring,[aria-live],[role=status],[role=alert],.toast')){s.inert=true;shut.push(s)}}
  H.classList.add('k-full');box.classList.add('k-fbox');if(under)under.classList.add('k-fund');face();fit();
  const f=H.requestFullscreen||H.webkitRequestFullscreen;if(f&&!fe())try{const r=f.call(H,{navigationUI:'hide'});if(r&&r.catch)r.catch(()=>{})}catch(e){}
  dispatchEvent(new Event('resize'));b.focus({preventScroll:true})}
 function small(){if(!on)return;on=false;for(const s of shut)s.inert=false;for(const p of ups)p.classList.remove('k-fup');shut=[];ups=[];
  H.classList.remove('k-full');box.classList.remove('k-fbox');if(under)under.classList.remove('k-fund');face();
  if(real&&fe())try{const r=(D.exitFullscreen||D.webkitExitFullscreen).call(D);if(r&&r.catch)r.catch(()=>{})}catch(e){}real=false;
  scrollTo({top:y,behavior:'instant'});dispatchEvent(new Event('resize'));if(up())b.focus({preventScroll:true})}
 for(const e of ['fullscreenchange','webkitfullscreenchange'])D.addEventListener(e,()=>{if(fe()){if(on)real=true;else try{(D.exitFullscreen||D.webkitExitFullscreen).call(D)}catch(x){}}else if(real)small();fit()});
 addEventListener('keydown',e=>{if(on&&e.key==='Escape'&&!D.querySelector('dialog[open]')){e.preventDefault();small()}},true);
 new MutationObserver(()=>{if(on&&!up())small();else fit()}).observe(FACT?box:tl,{attributes:true,attributeFilter:['hidden']});
 if(under&&window.ResizeObserver)new ResizeObserver(fit).observe(under)}
ready(fullScreen);
/* a record button that only says so in words (a second of your sound, bars into a song, a postcard's sound as it plays) is marked too, so it is red while it records like all the others */
ready(()=>{if(window.SMPL_ROOT)SMPL_ROOT.append(el('style',{text:'#rec.on,#vRec.on,#micBtn.on,[data-d=rec].on{background:#c8102e!important;border-color:#c8102e!important;color:#fff!important}'}));/* the drum machine's own sampler is sealed off from the page's styles */
 const look=b=>{const t=b.textContent.trim(),on=/^(● ?)?recording\b/.test(t)||b.id==='pcWav'&&/finish/.test(t);if(b.classList.contains('k-recnow')!==on)b.classList.toggle('k-recnow',on)};
 new MutationObserver(ms=>{for(const m of ms){const e=m.target.nodeType===1?m.target:m.target.parentElement,b=e&&e.closest('button');if(b)look(b)}}).observe(document.body,{childList:true,subtree:true,characterData:true})});

/* dwell, contrast and less movement belong to crumbs-access.js: read and set where it keeps them */
const AK='cr-access',acc=()=>{try{return JSON.parse(localStorage.getItem(AK)||'{}')||{}}catch(e){return{}}};
function access(k,v){const o=acc();o[k]=v;try{localStorage.setItem(AK,JSON.stringify(o))}catch(e){}location.reload()}
window.kids={mute,opts,scan:()=>+S.scan===1?S.scanMs:0,stopAll,acc,access,look,layers,S,T,CATS,pic,say,gate,dialog,btn,el,settings,grown,words,apply,save,leave};
apply();
if(T[TOOL]){
 /* no visit counting on a child's page: only this site's own scripts may run. (the parser is still in <head>, so this lands in time) */
 if(document.readyState==='loading')document.write('<script src="/children/icons.js"><\/script>'+(TOOL in RHYMES?'<script src="/children/rhymes.js"><\/script>':'')+'<meta http-equiv="Content-Security-Policy" content="script-src \'self\' \'unsafe-inline\' \'unsafe-eval\' blob: data:; worker-src \'self\' blob: data:">');
 /* the child icon in the tab and on the home screen, not the original's */
 ready(()=>{for(const l of document.querySelectorAll('link[rel=icon],link[rel=apple-touch-icon],link[rel=manifest]'))l.href='/children/'+(l.rel==='manifest'?'app.webmanifest':l.rel!=='icon'?'icon-180.png':/svg/.test(l.type)?'icon-small.svg':'icon-32.png');tool(T[TOOL])})}
})();
