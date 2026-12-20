/* crumbs. recorded drum kits: real kits, for tools that play the twelve drum machine drums (bd sd cp rs ch oh lt mt ht cb cy rd).
   every recording is public domain (cc0), already on the site: the jazz kit in /sounds/vdrums/ (three loudness layers, two takes
   of each), the rest from the free packs in /drums/packs/ (credited in /drums/packs/CREDITS.md and /sounds/README.md).
   window.crKits = {
     list()                    [[id, name, words], ...]. 'synth' is the kit made in the browser (dcSounds.drum)
     ready(id) load(id,ctx)    are its files in; fetch and decode them once (a promise). the offline cache keeps them after that
     hit(c,out,id,k,t,vel)     one drum. until the kit's files are in, the synth kit plays, so a hit is never silent
   }
   a hard hit plays the loud layer, a soft one the soft layer (the jazz kit), takes alternate so a roll doesn't sound like a machine gun,
   and a closed hat cuts off a ringing open one, as on a real kit. */
(function(){
'use strict';
const P='/drums/packs/',J='/sounds/vdrums/';
/* each kit: a file (or for the jazz kit, layers of takes) per drum, the level of each beside the synth kit, and a few words */
const ROWS=['bd','sd','cp','rs','ch','oh','lt','mt','ht','cb','cy','rd'];
const pack=(dir,swap)=>Object.fromEntries(ROWS.map(k=>[k,dir+'/'+((swap&&swap[k])||k)]));
const KITS=[
 {id:'synth',n:'made in the browser',w:'the usual crumbs. kit: warm and soft'},
 {id:'jazz',n:'jazz kit',w:'a real kit, played soft to loud: the harder you hit, the harder it plays',jazz:true,f:{cp:'virtuosity/cp',cb:'virtuosity/cb'},v:1.25},
 {id:'room',n:'big room',w:'a big, boomy vintage kit with a 24 inch kick',f:pack('bigrusty'),v:1.4},
 {id:'garage',n:'garage',w:'a loose kit, close up, with snares for toms',f:pack('unruly'),v:1.35},
 {id:'dry',n:'dry',w:'a dry kit with a marching kick',f:pack('swirly'),v:1.35},
 {id:'studio',n:'studio',w:'a tight kit, close mics',f:pack('spacoustic'),v:1.3}];
const LVL={bd:1,sd:.9,cp:.8,rs:.75,ch:.7,oh:.7,lt:.85,mt:.85,ht:.85,cb:.6,cy:.6,rd:.6};
const BUF=new Map(),PEND=new Map(),RR={};let DEC=null;
const kitOf=id=>KITS.find(k=>k.id===id)||KITS[0];
function decoder(c){if(c)return c;if(!DEC){const O=window.OfflineAudioContext||window.webkitOfflineAudioContext;DEC=O?new O(1,1,44100):null}return DEC}
function decode(c,ab){return new Promise((res,rej)=>{const p=c.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)})}
function urls(K){const u=new Set();if(K.f)for(const f of Object.values(K.f))u.add(P+f+'.wav');
 if(K.jazz){const D=window.crDrumKit;if(D)for(const L of Object.values(D.hits))for(const T of L)for(const f of T)u.add(D.dir+f)}return [...u]}
function jazzIndex(){if(window.crDrumKit)return Promise.resolve();return new Promise((res,rej)=>{const s=document.createElement('script');s.src=J+'kit.js?v=1';s.onload=()=>res();s.onerror=rej;document.head.appendChild(s)})}
function ready(id){const K=kitOf(id);if(!K.f&&!K.jazz)return true;if(K.jazz&&!window.crDrumKit)return false;return urls(K).every(u=>BUF.has(u))}
function load(id,c){const K=kitOf(id);if(ready(K.id))return Promise.resolve(true);if(PEND.has(K.id))return PEND.get(K.id);
 const p=(K.jazz?jazzIndex():Promise.resolve()).then(()=>{let ctx;try{ctx=decoder(c)}catch(e){ctx=c}
  return Promise.all(urls(K).map(async u=>{if(BUF.has(u))return;const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);BUF.set(u,await decode(ctx,await r.arrayBuffer()))}))})
  .then(()=>true).finally(()=>PEND.delete(K.id));PEND.set(K.id,p);return p}
/* the recording for one hit: [buffer, playback rate] */
function pick(K,k,vel){
 if(K.jazz){const D=window.crDrumKit,L=D&&D.hits[k==='mt'?'lt':k];
  if(L){const T=L[vel<.5?0:vel<.85?1:2]||L[0],n=RR[K.id+k]=((RR[K.id+k]||0)+1)%T.length,b=BUF.get(D.dir+T[n]);return b?[b,k==='mt'?1.19:1]:null}}
 const f=K.f&&K.f[k],b=f&&BUF.get(P+f+'.wav');return b?[b,1]:null}
const OPEN=new WeakMap();
function hit(c,out,id,k,t,vel){vel=vel==null?.85:vel;const K=kitOf(id),DS=window.dcSounds;
 if(k==='ch'||k==='oh'){const o=OPEN.get(c);if(o&&o.t<t){o.g.gain.setTargetAtTime(0,t,.012);OPEN.delete(c)}}
 const x=(K.f||K.jazz)?pick(K,k,vel):null;
 if(!x){if(K.f||K.jazz)load(K.id).catch(()=>{});if(DS)DS.drum(c,out,k,t,vel);return}
 const s=c.createBufferSource(),g=c.createGain();s.buffer=x[0];s.playbackRate.value=x[1]*(1+(Math.random()-.5)*.012);
 /* the jazz kit's layers already get louder as they get harder; the one-take kits get it from the level */
 const shape=K.jazz?Math.pow(vel,.6):Math.pow(vel,1.3);
 g.gain.value=(LVL[k]||.8)*(K.v||1)*shape*(.95+Math.random()*.1);s.connect(g).connect(out);s.start(t);
 s.onended=()=>{try{g.disconnect()}catch(e){}};if(k==='oh')OPEN.set(c,{g,t})}
window.crKits={list:()=>KITS.map(k=>[k.id,k.n,k.w]),has:id=>KITS.some(k=>k.id===id),ready,load,hit};
})();
