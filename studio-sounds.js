/* shared sounds and helpers for the melody doodle, the band and ooh.
   everything is made in the browser with web audio, so nothing is downloaded.
   window.dcSounds = {
     drum(c,out,k,t,vel)                     one drum hit. k is a drum machine row: bd sd cp rs ch oh lt mt ht cb cy rd
     lead(c,out,model,t,end,midi,vel)        one melody note. models are in LEADS
     pad(c,out,t,end,midis,vel,bright)       a soft chord
     bass(c,out,B,t,end,m,vel,from,leg)      the bass maker's bass voice (B holds model, cut, res, rel, drive, glide)
     padNote(c,out,P,t,end,m,vel,opt)        one note in soft chords' sound (P from readPads); padFx(c,dest) is its tone, room and echo
     recReady(...sounds)            a promise: the recordings those bass / soft chords settings (or tune voice names) use are loaded
     readDrums() readBass() readDoodle() readPads()  what the drum machine, bass maker, doodle and soft chords saved, or null
     tap(c,node,onChunk)                     listens to a node for recording; returns {on(bool)}
     wav24(Ls,Rs,len,sr) download(blob,name) save a take
   } */
(function(){
'use strict';
const NB=new WeakMap();
function noise(c){let b=NB.get(c);if(!b){const n=c.sampleRate*2;b=c.createBuffer(1,n,c.sampleRate);const d=b.getChannelData(0);let s=22222;for(let i=0;i<n;i++){s=s*16807%2147483647;d[i]=s/1073741823.5-1}NB.set(c,b)}return b}
const hz=m=>440*2**((m-69)/12);
function F(c,type,f,q){const b=c.createBiquadFilter();b.type=type;b.frequency.value=Math.min(f,c.sampleRate*.45);b.Q.value=q==null?.7:q;return b}
function env(c,t,peak,a,d){const g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.setTargetAtTime(0,t+a,d/4);return g}
/* every note gets its own little gain into the mix. once all of the note's sound sources have ended, it is unplugged:
   safari on a phone keeps finished notes running otherwise, and after a few taps the sound stops */
let CUR=null;const reg=s=>{if(CUR)CUR.push(s);return s};
function scoped(c,out,fn){const h=c.createGain();h.connect(out);const prev=CUR;CUR=[];let r;
 try{r=fn(h)}finally{const srcs=CUR;CUR=prev;let left=srcs.length;const unplug=()=>{try{h.disconnect()}catch(e){}};
  if(!left)unplug();else for(const s of srcs)s.addEventListener('ended',()=>{if(--left===0)unplug()})}return r}
function nz(c,t,len){const s=reg(c.createBufferSource());s.buffer=noise(c);s.loop=true;s.start(t,Math.random()*1.5);s.stop(t+len);return s}
function osc(c,type,f,t,len){const o=reg(c.createOscillator());o.type=type;o.frequency.setValueAtTime(f,t);o.start(t);o.stop(t+len);return o}
function shaper(c,amt){const k=amt*60,n=1024,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;cv[i]=(1+k)*x/(1+k*Math.abs(x))}const w=c.createWaveShaper();w.curve=cv;w.oversample='2x';return w}

/* ---------- drums: a warm analog-style kit ---------- */
function drum(c,out,k,t,vel){vel=vel==null?.85:vel;
 if(k==='bd'){const o=osc(c,'sine',150,t,.6);o.frequency.exponentialRampToValueAtTime(48,t+.09);const g=env(c,t,1.1*vel,.002,.42);o.connect(g).connect(out);
  const ck=osc(c,'triangle',900,t,.02),cg=env(c,t,.25*vel,.0005,.012);ck.connect(cg).connect(out);return}
 if(k==='sd'){const n=nz(c,t,.3),bp=F(c,'highpass',1400),g=env(c,t,.55*vel,.001,.17);n.connect(bp).connect(g).connect(out);
  const o=osc(c,'triangle',190,t,.15);o.frequency.exponentialRampToValueAtTime(150,t+.08);const og=env(c,t,.5*vel,.001,.09);o.connect(og).connect(out);return}
 if(k==='cp'){const n=nz(c,t,.4),bp=F(c,'bandpass',1150,1.3),g=c.createGain();g.gain.setValueAtTime(0,t);
  for(const [d,a] of [[0,1],[.011,.85],[.022,.75]]){g.gain.setValueAtTime(a*vel*.9,t+d);g.gain.setTargetAtTime(.0001,t+d+.001,.005)}
  g.gain.setValueAtTime(.6*vel,t+.033);g.gain.setTargetAtTime(0,t+.034,.06);n.connect(bp).connect(g).connect(out);return}
 if(k==='rs'){const o=osc(c,'square',1700,t,.04),g=env(c,t,.3*vel,.0005,.025),hp=F(c,'highpass',900);o.connect(hp).connect(g).connect(out);return}
 if(k==='ch'||k==='oh'){const n=nz(c,t,.5),hp=F(c,'highpass',7500),bp=F(c,'bandpass',10000,.8),g=env(c,t,(k==='ch'?.32:.3)*vel,.001,k==='ch'?.05:.32);n.connect(hp).connect(bp).connect(g).connect(out);return}
 if(k==='lt'||k==='mt'||k==='ht'){const f={lt:95,mt:135,ht:185}[k],o=osc(c,'sine',f*1.6,t,.6);o.frequency.exponentialRampToValueAtTime(f,t+.06);const g=env(c,t,.7*vel,.002,.38);o.connect(g).connect(out);return}
 if(k==='cb'){const g=env(c,t,.22*vel,.001,.25),bp=F(c,'bandpass',2640,1.2);for(const f of [587,845])osc(c,'square',f,t,.4).connect(bp);bp.connect(g).connect(out);return}
 if(k==='cy'||k==='rd'){const n=nz(c,t,2),hp=F(c,'highpass',k==='cy'?4500:6000),g=env(c,t,(k==='cy'?.28:.16)*vel,.001,k==='cy'?1.4:1);n.connect(hp).connect(g).connect(out);
  if(k==='rd'){const o=osc(c,'square',3200,t,.8),og=env(c,t,.03*vel,.001,.6),f=F(c,'highpass',3000);o.connect(f).connect(og).connect(out)}}}

/* ---------- melody voices ---------- */
const LEADS=[['musicbox','music box'],['flute','flute'],['whistle','whistle'],['marimba','marimba'],['ooh','ooh choir'],['synth','synth'],['robot','robot']];
/* recorded tune voices (/song/'s tune step): voice -> instrument in /sounds/, its level, how long it rings on, and the synth that stands in while it loads.
   kept out of LEADS so other tools' menus don't change */
const RLEADS=[['rpiano','upright piano'],['rvibes','vibraphone'],['rmarimba','real marimba'],['rharp','folk harp']];
const LSMP={rpiano:{id:'upright',g:1.4,r:.35,alt:'musicbox'},rvibes:{id:'vibes',g:1.4,r:.5,alt:'marimba'},rmarimba:{id:'marimba',g:1.5,r:.3,alt:'marimba'},rharp:{id:'harp',g:1.3,r:.6,alt:'musicbox'}};
function lead(c,out,model,t,end,m,vel){vel=vel==null?.8:vel;
 const ls=LSMP[model];if(ls){const X=window.crSamples,h=X&&X.has(ls.id)?X.voice(c,out,ls.id,t,m,vel,{gain:ls.g,release:ls.r,end:Math.max(end,t+.08)}):null;if(h){reg(h.src);return}model=ls.alt}
 const f=hz(m),len=Math.max(.06,end-t);const g=c.createGain();g.connect(out);const stop=[];
 const o=(type,mul,gain,dest)=>{const x=osc(c,type,f*mul,t,len+1.6);const gg=c.createGain();gg.gain.value=gain;x.connect(gg).connect(dest||g);stop.push(x);return x};
 const vib=(x,rate,depth,delay)=>{const l=osc(c,'sine',rate,t,len+1.6),lg=c.createGain();lg.gain.setValueAtTime(0,t);lg.gain.linearRampToValueAtTime(depth,t+delay);l.connect(lg).connect(x.detune)};
 const a=g.gain;a.setValueAtTime(0,t);
 if(model==='musicbox'){o('sine',1,.7);o('sine',3,.18);o('sine',6.2,.06);a.linearRampToValueAtTime(vel*.75,t+.003);a.setTargetAtTime(0,t+.003,.45);a.setTargetAtTime(0,end+.15,.2);return}
 if(model==='marimba'){o('sine',1,.8);o('sine',4,.12);a.linearRampToValueAtTime(vel*.8,t+.002);a.setTargetAtTime(0,t+.002,.22);return}
 if(model==='flute'||model==='whistle'){const mul=model==='whistle'?2:1,x=o('sine',mul,model==='whistle'?.6:.55);if(model==='flute')o('triangle',mul*2,.06);vib(x,5.2,model==='whistle'?14:9,.25);
  const n=nz(c,t,len+.6),bp=F(c,'bandpass',f*mul*2,2),ng=c.createGain();ng.gain.value=model==='flute'?.05:.02;n.connect(bp).connect(ng).connect(g);
  a.linearRampToValueAtTime(vel*.75,t+.05);a.setValueAtTime(vel*.75,end);a.setTargetAtTime(0,end,.06);return}
 if(model==='ooh'){const sum=c.createGain();sum.gain.value=.5;const f1=F(c,'bandpass',330,6),f2=F(c,'bandpass',880,8),fg=c.createGain();fg.gain.value=.5;
  sum.connect(f1).connect(g);sum.connect(f2).connect(fg).connect(g);for(const d of [-7,0,7]){const x=o('sawtooth',1,.55,sum);x.detune.value=d;vib(x,5,10,.3)}
  a.linearRampToValueAtTime(vel*1.6,t+.12);a.setValueAtTime(vel*1.6,end);a.setTargetAtTime(0,end,.15);return}
 if(model==='robot'){const lp=F(c,'lowpass',2200,2);lp.connect(g);o('square',1,.35,lp);o('square',.5,.2,lp);a.linearRampToValueAtTime(vel*.55,t+.005);a.setValueAtTime(vel*.55,end);a.setTargetAtTime(0,end,.02);return}
 /* synth */const lp=F(c,'lowpass',f*6,3);lp.frequency.setValueAtTime(f*10,t);lp.frequency.setTargetAtTime(f*3,t,.15);lp.connect(g);
 for(const d of [-8,8]){const x=o('sawtooth',1,.35,lp);x.detune.value=d}a.linearRampToValueAtTime(vel*.6,t+.01);a.setValueAtTime(vel*.6,end);a.setTargetAtTime(0,end,.05)}

/* ---------- a soft chord ---------- */
function pad(c,out,t,end,ms,vel,bright){vel=vel==null?.6:vel;const lp=F(c,'lowpass',500+(bright==null?.5:bright)*2600,.6),g=c.createGain();lp.connect(g).connect(out);
 const a=g.gain;a.setValueAtTime(0,t);a.linearRampToValueAtTime(vel*.42/Math.sqrt(ms.length),t+Math.min(.35,(end-t)*.4));a.setValueAtTime(vel*.42/Math.sqrt(ms.length),end);a.setTargetAtTime(0,end,.22);
 for(const m of ms)for(const d of [-9,9]){const x=osc(c,'sawtooth',hz(m),t,end-t+1.5);x.detune.value=d;x.connect(lp)}
 const s=osc(c,'sine',hz(ms[0]-12),t,end-t+1.5),sg=c.createGain();sg.gain.value=.4;s.connect(sg).connect(g)}

/* ---------- the bass maker's bass voice ---------- */
function bass(c,out,B,t,end,m,vel,from,leg){const f=hz(m),f0=from!=null?hz(from):0,gl=Math.max(.005,(B.glide||60)/1000);
 const rel=leg?.012:.02+((B.rel||40)/100)**2*1.6,oscs=[];
 const vg=c.createGain();vg.gain.value=.85;vg.connect(out);
 let tail=vg;if(B.drive>0){const w=shaper(c,B.drive/100*.8),g=c.createGain();g.gain.value=1/(1+B.drive/150);w.connect(g).connect(vg);tail=w}
 const cut=B.cut==null?40:B.cut,res=B.res||0,fc=50+(cut/100)**2*6000,q=.5+res/100*14;
 /* the two recorded models (electric bass, hollowbody guitar an octave up) play the recordings, darkened by the tone knob.
    until their files have loaded they play the nearest synth, so a note is never silent */
 let model=B.model,sv=null;const sp=BSMP[model];
 if(sp){const X=window.crSamples;if(X&&X.has(sp.id)){const tone=F(c,'lowpass',Math.min(300+(cut/100)**1.5*11000,c.sampleRate*.45),.5+res/100*5);tone.connect(tail);sv=X.voice(c,tone,sp.id,t,m+sp.up,vel,{gain:sp.g,release:Math.max(.04,rel)});if(sv)reg(sv.src)}
  if(!sv)model=sp.alt}
 const amp=c.createGain(),atk=sv?.003:f0?.003:({sub:.012,reese:.03}[model]||.004);amp.connect(tail);
 amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(vel,t+atk);
 const dec={b808:.25+((B.rel||40)/100)*1.4,pluck:.1+((B.rel||40)/100)*.5}[model];if(dec)amp.gain.setTargetAtTime(0,t+atk,dec);
 const setF=(p,mul)=>{if(f0){p.setValueAtTime(f0*mul,t);p.exponentialRampToValueAtTime(f*mul,t+gl)}else p.setValueAtTime(f*mul,t)};
 const mk=(type,mul,det,g,dest)=>{const o=reg(c.createOscillator());o.type=type;o.detune.value=det||0;setF(o.frequency,mul);const gg=c.createGain();gg.gain.value=g;o.connect(gg).connect(dest);o.start(t);oscs.push(o);return o};
 const lp=k=>{const a=[];for(let i=0;i<k;i++){const b=F(c,'lowpass',fc,i?q*.6:q);if(a.length)a[a.length-1].connect(b);a.push(b)}a[a.length-1].connect(amp);return a};
 const envF=(a,d)=>{for(const b of a){b.frequency.setValueAtTime(Math.min(fc*(vel>.9?6:3.5),16000),t);b.frequency.setTargetAtTime(fc,t+.002,d)}};
 if(sv){}
 else if(model==='b808'){const o=mk('sine',1,0,1,amp);if(!f0){o.frequency.cancelScheduledValues(t);o.frequency.setValueAtTime(f*1.8,t);o.frequency.exponentialRampToValueAtTime(f,t+.045)}}
 else if(model==='analog'){const a=lp(2);mk('sawtooth',1,-6,.33,a[0]);mk('sawtooth',1,6,.33,a[0]);mk('square',.5,0,.3,a[0]);envF(a,.18)}
 else if(model==='reese'){const a=lp(2);mk('sawtooth',1,-16,.38,a[0]);mk('sawtooth',1,16,.38,a[0]);mk('sine',.5,0,.45,amp)}
 else if(model==='pluck'){const a=lp(1);mk('triangle',1,0,.75,a[0]);mk('sawtooth',1,0,.22,a[0]);envF(a,.07)}
 else if(model==='fm'){const car=reg(c.createOscillator()),mod=reg(c.createOscillator()),ig=c.createGain();car.type=mod.type='sine';setF(car.frequency,1);setF(mod.frequency,1);
  ig.gain.setValueAtTime(f*(.5+cut/100*4),t);ig.gain.setTargetAtTime(f*.25,t,.06+res/100*.35);mod.connect(ig).connect(car.frequency);car.connect(amp);car.start(t);mod.start(t);oscs.push(car,mod)}
 else{mk('sine',1,0,1,amp);mk('sine',2,0,.15*cut/100,amp)}
 const off=e=>{e=Math.max(e,t+atk+.001);if(sv){sv.stop(e);return}amp.gain.cancelScheduledValues(e);amp.gain.setTargetAtTime(0,e,rel/3);for(const o of oscs)try{o.stop(e+rel*5+.05)}catch(x){}};
 if(end!=null)off(end);return {off}}
/* model -> recorded instrument (in /sounds/), how far up it plays, its level beside the synths, and the synth it stands in for while loading */
const BSMP={ebass:{id:'ebass',up:0,g:2.2,alt:'sub'},hollow:{id:'hollow',up:12,g:1.35,alt:'pluck'}};
/* recReady(sound, sound, ...): fetch the recordings these bass or soft chords sounds use (the synths need nothing). renders wait on it */
function recReady(...xs){const X=window.crSamples;if(!X)return Promise.resolve();const ids=new Set();
 for(const x of xs){if(!x)continue;if(typeof x==='string'){if(LSMP[x])ids.add(LSMP[x].id);continue}if(x.smp)ids.add(x.smp);if(BSMP[x.model])ids.add(BSMP[x.model].id)}
 return Promise.all([...ids].filter(i=>X.has(i)).map(i=>X.load(i).catch(()=>{})))}

/* ---------- soft chords' sound, from its saved settings (dc-pads) ---------- */
/* each recording's level beside soft chords' synth (the same table is in /pads/) */
const PADG={upright:1.5,vibes:1.2,marimba:.9,harp:1.5,strings:1.5,horns:1.2};
const PDEF={w1:'sine',w2:'triangle',lv1:.7,lv2:.5,o1:0,o2:1,det:.35,a:.55,d:.4,s:.8,r:.6,bright:.45,wig:.15,space:.7,echo:.15,sub:0,air:0,wide:.35,glide:0,bloom:0,lock:false};
function readPads(){const p=js('dc-pads');if(!p||typeof p!=='object'||!p.w1)return null;return {...PDEF,...p}}
/* one note of it. opt.atkMax and opt.relMax keep short chords short */
function padNote(c,out,P,t,end,m,vel,opt){opt=opt||{};const f=hz(m),g=c.createGain(),vf=F(c,'lowpass',20000,.7+(P.bloom||0)*2);g.gain.value=0;g.connect(vf).connect(out);
 const lv=(vel==null?.85:vel)*.4,srcs=[];
 const mk=(type,fr,det,level,pan)=>{if(level<=.001)return;const o=reg(c.createOscillator()),og=c.createGain();o.type=type;o.detune.value=det;o.frequency.setValueAtTime(fr,t);
  og.gain.value=level*lv*(type==='sawtooth'||type==='square'?.55:1);o.connect(og);
  if(pan!=null&&c.createStereoPanner){const pn=c.createStereoPanner();pn.pan.value=pan*(P.wide||0);og.connect(pn).connect(g)}else og.connect(g);o.start(t);srcs.push(o)};
 /* a real instrument from soft chords (P.smp): its recording, under the same shape; the synth until the recording has loaded */
 const X=window.crSamples,sv=P.smp&&X&&X.has(P.smp)?X.voice(c,g,P.smp,t,m,vel==null?.85:vel,{gain:PADG[P.smp]||1.3,release:10}):null;
 if(sv){reg(sv.src);srcs.push(sv.src)}
 else{mk(P.w1,f*2**P.o1,0,P.lv1,null);const sp=P.det*22;mk(P.w2,f*2**P.o2,-sp,P.lv2*.7,-1);mk(P.w2,f*2**P.o2,sp,P.lv2*.7,1)}
 mk('sine',f*2**(Math.min(P.o1,0)-1),0,(P.sub||0)*.9,null);
 if(P.air>.01){const ns=reg(c.createBufferSource());ns.buffer=noise(c);ns.loop=true;const bp=F(c,'bandpass',Math.min(12000,f*4),1.2),ng=c.createGain();ng.gain.value=P.air*lv*1.6;ns.connect(bp).connect(ng).connect(g);ns.start(t,Math.random());srcs.push(ns)}
 let a=.005+5*P.a*P.a;if(opt.atkMax)a=Math.min(a,opt.atkMax);a=Math.min(a,Math.max(.005,(end-t)*.9));
 const d=.05+3*P.d*P.d,su=Math.max(.001,P.s);let r=.06+8*P.r*P.r;if(opt.relMax)r=Math.min(r,opt.relMax);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1,t+a);g.gain.setTargetAtTime(su,t+a,d/3);g.gain.setTargetAtTime(0,end,r/4.5);
 const cut=180*2**(P.bright*6.5),open=Math.min(20000,cut*4+2000);
 if(P.bloom>.01){vf.frequency.setValueAtTime(Math.max(90,open*2**(-P.bloom*7)),t);vf.frequency.exponentialRampToValueAtTime(open,t+Math.max(.12,(a+d)*(.4+P.bloom)))}else vf.frequency.setValueAtTime(open,t);
 for(const o of srcs)o.stop(end+r+.1)}
/* its effects: tone and wiggle, room and echo. set() takes new settings and the tempo */
function padFx(c,dest){const inp=c.createGain(),filt=F(c,'lowpass',2000,.8),lfo=c.createOscillator(),lg=c.createGain();lfo.connect(lg).connect(filt.detune);lfo.start();inp.connect(filt);
 const dry=c.createGain();filt.connect(dry).connect(dest);const cv=room(c,4.5),wet=c.createGain();filt.connect(cv).connect(wet).connect(dest);
 const dl=c.createDelay(2),fb=c.createGain(),dg=c.createGain(),dlf=F(c,'lowpass',3200,.7);filt.connect(dg).connect(dl).connect(dlf);dlf.connect(fb).connect(dl);dlf.connect(wet);dlf.connect(dest);
 function set(P,bpm){const t=c.currentTime,k=.05;filt.frequency.setTargetAtTime(180*2**(P.bright*6.5),t,k);lg.gain.setTargetAtTime(P.wig*2400,t,k);
  lfo.frequency.setTargetAtTime(P.lock?(bpm/60)/[16,8,4,2,1][Math.round(P.wig*4)]:.08+P.wig*.9,t,k);dl.delayTime.setTargetAtTime(P.lock?Math.min(1.9,.75*60/bpm):.42,t,k);
  wet.gain.setTargetAtTime(P.space*1.1,t,k);dry.gain.setTargetAtTime(1-P.space*.35,t,k);dg.gain.setTargetAtTime(P.echo*.55,t,k);fb.gain.setTargetAtTime(P.echo*.55,t,k)}
 return {in:inp,set}}

/* ---------- what the other tools saved ---------- */
const DK=['bd','sd','cp','rs','ch','oh','lt','mt','ht','cb','cy','rd'];
const js=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
function readDrums(){const s=js('dm-v1');if(!s||!s.pat)return null;const steps=s.steps===32?32:16,pat={},solo=DK.some(k=>s.vox&&s.vox[k]&&s.vox[k].solo);
 for(const k of DK){const v=s.vox&&s.vox[k]||{},on=solo?v.solo:!v.mute;if(on&&!s.dmute&&Array.isArray(s.pat[k]))pat[k]=s.pat[k].slice(0,steps).map(x=>x|0)}
 if(!Object.values(pat).some(r=>r.some(Boolean)))return null;return{steps,pat,bpm:+s.bpm||120,swing:+s.swing||50,name:s.name||''}}
function readBass(){const b=js('dc-bass');if(!b||!Array.isArray(b.bl)||!b.bl.some(Boolean))return null;return b}
function readDoodle(){const d=js('dc-doodle');if(!d||!Array.isArray(d.cols)||!d.cols.some(Boolean))return null;return d}

/* ---------- recording ---------- */
const TAP=`registerProcessor('dc-tap',class extends AudioWorkletProcessor{constructor(){super();this.on=false;this.L=new Float32Array(4096);this.R=new Float32Array(4096);this.n=0;this.port.onmessage=e=>{this.on=e.data;this.n=0}}
 process(i){const c=i[0];if(!this.on||!c||!c.length)return true;const l=c[0],r=c[1]||l;
  for(let k=0;k<l.length;k++){this.L[this.n]=l[k];this.R[this.n]=r[k];if(++this.n===4096){this.port.postMessage([this.L.slice(),this.R.slice()]);this.n=0}}return true}})`;
const LOADED=new WeakMap();
async function tap(c,node,onChunk){const sink=c.createGain();sink.gain.value=0;sink.connect(c.destination);
 if(c.audioWorklet&&window.AudioWorkletNode){try{if(!LOADED.get(c)){LOADED.set(c,c.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP],{type:'text/javascript'}))))}await LOADED.get(c);
  const n=new AudioWorkletNode(c,'dc-tap',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});
  n.port.onmessage=e=>onChunk(e.data[0],e.data[1]);node.connect(n);n.connect(sink);return {on:v=>n.port.postMessage(v),off(){try{node.disconnect(n)}catch(e){}}}}catch(e){}}
 const sp=c.createScriptProcessor(4096,2,2);let on=false;sp.onaudioprocess=e=>{if(on)onChunk(e.inputBuffer.getChannelData(0).slice(),e.inputBuffer.getChannelData(1).slice())};
 node.connect(sp);sp.connect(sink);return {on:v=>{on=v},off(){try{node.disconnect(sp)}catch(e){}}}}
function wav24(Ls,Rs,len,sr){const b=new ArrayBuffer(44+len*6),v=new DataView(b),w=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};
 w(0,'RIFF');v.setUint32(4,36+len*6,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);
 v.setUint32(24,sr,true);v.setUint32(28,sr*6,true);v.setUint16(32,6,true);v.setUint16(34,24,true);w(36,'data');v.setUint32(40,len*6,true);
 let o=44,k=0;const put=x=>{let q=Math.round(Math.max(-1,Math.min(1,x))*8388607);if(q<0)q+=16777216;v.setUint8(o,q&255);v.setUint8(o+1,(q>>8)&255);v.setUint8(o+2,q>>16);o+=3};
 for(let c=0;c<Ls.length&&k<len;c++){const L=Ls[c],R=Rs[c];for(let i=0;i<L.length&&k<len;i++,k++){put(L[i]);put(R[i])}}
 return new Blob([b],{type:'audio/wav'})}
function download(blob,name){const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
/* tiny song reads a handoff from indexeddb dc-handoff, key beat */
function handoff(beat){return new Promise((res,rej)=>{const r=indexedDB.open('dc-handoff',1);r.onupgradeneeded=()=>r.result.createObjectStore('x');r.onerror=()=>rej(r.error);
 r.onsuccess=()=>{const t=r.result.transaction('x','readwrite');t.objectStore('x').put(beat,'beat');t.oncomplete=()=>res();t.onerror=()=>rej(t.error)}})}
/* iphones play web audio only with the ring switch on, unless a silent media element is playing */
let silentEl=null;
function unmuteIOS(){try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
 if(silentEl||!/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent)||!('ontouchend' in document))return;
 const n=4410,b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
 w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,44100,true);v.setUint32(28,88200,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
 silentEl=new Audio(URL.createObjectURL(new Blob([b],{type:'audio/wav'})));silentEl.loop=true;silentEl.setAttribute('playsinline','');silentEl.play().catch(()=>{silentEl=null})}
/* a room for the tools that want one: a short, soft reverb impulse */
function room(c,sec){const n=Math.round(c.sampleRate*sec),b=c.createBuffer(2,n,c.sampleRate);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let s=7+ch*99;for(let i=0;i<n;i++){s=s*16807%2147483647;d[i]=(s/1073741823.5-1)*Math.pow(1-i/n,3)}}const cv=c.createConvolver();cv.buffer=b;return cv}
/* the finishing chain used by all three: squeeze, then a limiter, then a little headroom so sharp drum hits that slip past it still stay under 0 db */
function finish(c,dest){const comp=c.createDynamicsCompressor();comp.threshold.value=-18;comp.ratio.value=3;comp.knee.value=10;comp.attack.value=.01;comp.release.value=.2;
 const lim=c.createDynamicsCompressor();lim.threshold.value=-3;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=.002;lim.release.value=.1;const trim=c.createGain();trim.gain.value=.72;comp.connect(lim);lim.connect(trim);trim.connect(dest);return comp}
/* a midi file of notes: [{t (in 16ths), len, m, v}] */
function midiFile(notes,bpm,name){const T=24,ev=[];for(const n of notes){const on=Math.round(n.t*T),off=Math.round((n.t+n.len)*T)-2;ev.push([on,1,0x90,n.m,Math.round((n.v||.8)*110)]);ev.push([Math.max(on+1,off),0,0x80,n.m,0])}
 ev.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const vlq=x=>{const o=[x&127];while(x>>=7)o.unshift((x&127)|128);return o};
 const us=Math.round(60000000/bpm),nm=[...new TextEncoder().encode(name||'notes')];
 const tr=[0,0xFF,0x51,3,us>>16&255,us>>8&255,us&255,0,0xFF,0x58,4,4,2,24,8,0,0xFF,0x03,nm.length,...nm];let last=0;
 for(const [t,,st,m,v] of ev){tr.push(...vlq(t-last),st,m,v);last=t}tr.push(0,0xFF,0x2F,0);
 const len=tr.length;return new Blob([new Uint8Array([0x4D,0x54,0x68,0x64,0,0,0,6,0,0,0,1,0,96,0x4D,0x54,0x72,0x6B,len>>>24&255,len>>16&255,len>>8&255,len&255,...tr])],{type:'audio/midi'})}

const wrap=f=>(c,out,...a)=>scoped(c,out,h=>f(c,h,...a));
window.dcSounds={recReady,RLEADS,drum:wrap(drum),lead:wrap(lead),pad:wrap(pad),bass:wrap(bass),padNote:wrap(padNote),padFx,readPads,LEADS,DK,readDrums,readBass,readDoodle,tap,wav24,download,handoff,unmuteIOS,room,finish,midiFile,hz,noise};
})();
