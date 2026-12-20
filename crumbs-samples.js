/* crumbs. sampled instruments: real recordings that sit beside the synth sounds.
   the instruments and their files are listed in /sounds/lib.js (made by sounds/make_sounds.py); where each file came from,
   and its licence, is in /sounds/MANIFEST.csv. every one is CC0 (public domain).
   window.crSamples = {
     (voice's opt: gain, attack, release, end, and even: true to even out recordings that sit louder or quieter than their neighbours)
     list()                         [[id, name], ...]
     has(id) ready(id)              is it an instrument; are its files loaded
     load(id,ctx)                   fetches and decodes it once (a promise). the offline cache keeps it after that
     voice(c,out,id,t,m,vel,opt)    starts one note: midi m at time t, vel 0..1. returns {stop(at)}, or null while it loads
     credits(ids)                   the credit lines any export using these must carry (none needed today: all cc0)
   }
   a note uses the recording nearest its pitch and plays it faster or slower to fit (no more than a tone and a half away),
   and the loudness layer nearest how hard it's played. sustained sounds loop inside the recording, so a chord can be held. */
(function(){
'use strict';
const LIB=window.crSampleLib||{},V='1',BUF=new Map(),LEAD=new Map(),PEND=new Map();
let DC=null;
function decoder(c){if(c)return c;if(!DC){const O=window.OfflineAudioContext||window.webkitOfflineAudioContext;DC=O?new O(1,1,44100):null}return DC}
function decode(c,ab){return new Promise((res,rej)=>{const p=c.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)})}
/* mp3 files can start with a few milliseconds of encoder silence, more in some browsers than others. the recordings were
   trimmed to 4 ms before the attack, so whatever silence comes before that is the decoder's, and is skipped */
function leadOf(b){const d=b.getChannelData(0),n=Math.min(d.length,16384);let pk=0;for(let i=0;i<n;i++)pk=Math.max(pk,Math.abs(d[i]));
 let i=0;while(i<n&&Math.abs(d[i])<pk*.03)i++;return Math.max(0,i/b.sampleRate-.004)}
const files=id=>{const I=LIB[id];const s=new Set();for(const [,lay] of I.z)for(const f of lay)s.add(f);return [...s]};
function load(id,c){const I=LIB[id];if(!I)return Promise.reject(new Error('no such sound: '+id));if(ready(id))return Promise.resolve(true);
 if(PEND.has(id))return PEND.get(id);
 let ctx;try{ctx=decoder(c)}catch(e){ctx=c}
 const p=Promise.all(files(id).map(async f=>{const k=id+'/'+f;if(BUF.has(k))return;const r=await fetch('/sounds/'+id+'/'+f+'?v='+V);if(!r.ok)throw new Error(f+' '+r.status);
   const b=await decode(ctx,await r.arrayBuffer());BUF.set(k,b);LEAD.set(k,leadOf(b))})).then(()=>true).finally(()=>PEND.delete(id));
 PEND.set(id,p);return p}
function ready(id){const I=LIB[id];return !!I&&files(id).every(f=>BUF.has(id+'/'+f))}
function pick(I,m,vel){let best=I.z[0];for(const z of I.z)if(Math.abs(z[0]-m)<Math.abs(best[0]-m)||(Math.abs(z[0]-m)===Math.abs(best[0]-m)&&z[0]<best[0]))best=z;
 const L=best[1].length,v=vel==null?.8:vel,li=Math.min(L-1,L===1?0:L===2?(v<.7?0:1):(v<.45?0:v<.82?1:2));return [best[0],best[1][li],(I.lg&&I.lg[li])||1,li]}
function voice(c,out,id,t,m,vel,opt){const I=LIB[id];if(!I||!ready(id)){if(I)load(id).catch(()=>{});return null}opt=opt||{};
 const [root,f,lg,li]=pick(I,m,vel),ev=opt.even&&EVEN[id]&&EVEN[id][root],k=id+'/'+f,b=BUF.get(k),lead=LEAD.get(k)||0,s=c.createBufferSource(),g=c.createGain();
 s.buffer=b;s.playbackRate.value=Math.pow(2,(m-root)/12);
 const lp=I.loops&&I.loops[f];if(lp){s.loop=true;s.loopStart=lp[0]+lead;s.loopEnd=lp[1]+lead}
 const v=vel==null?.8:vel,amp=(opt.gain==null?1:opt.gain)*I.gain*lg*(ev?ev[li]:1)*(.55+.45*v),atk=opt.attack||.003;
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp,t+atk);s.connect(g).connect(out);s.start(t,lead);
 let done=false;const rel=opt.release==null?I.rel:opt.release;
 const h={id,t,src:s,done:false,stop(at){if(done)return;done=h.done=true;at=Math.max(at==null?c.currentTime:at,t+atk);const p=g.gain;
  if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(at);else{p.cancelScheduledValues(at);p.setValueAtTime(amp,at)}p.setTargetAtTime(0,at,rel/3);try{s.stop(at+rel*3+.05)}catch(e){}}};
 if(!lp)s.onended=()=>{done=h.done=true};
 if(opt.end!=null)h.stop(opt.end);return h}
/* opt.even: some recordings sit much louder or quieter than their neighbours (the string section's soft layer jumps about five times
   between g3 and f#4). measured once in the browser, these even it out: [soft, loud] per recording, so the soft layer plays near a
   steady level and the loud one near another. only the tools that ask for it get it, so songs already made sound as they did */
const EVEN={strings:{"36":[0.99,0.99],"40":[1.87,0.99],"43":[0.86,1.03],"47":[0.94,1.04],"50":[1.74,1.22],"55":[2.54,1.4],"59":[2.26,1.05],"62":[2.49,0.94],"66":[0.44,0.96],"69":[0.44,0.78],"72":[0.44,0.8],"76":[0.66,0.93],"79":[0.52,0.71],"83":[0.91,0.8],"86":[0.38,0.54]}};
function credits(ids){const out=[];for(const id of ids||[]){const c=LIB[id]&&LIB[id].credit;if(c&&!out.includes(c))out.push(c)}return out}
window.crSamples={list:()=>Object.entries(LIB).map(([k,v])=>[k,v.n]),has:id=>!!LIB[id],ready,load,voice,credits,name:id=>LIB[id]&&LIB[id].n};
})();
