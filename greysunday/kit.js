/* the grey sunday beat machine's kits, shared with the band. grey sunday and christmas are made from oscillators and noise as they play; the kitchen, the street and the office are real recordings.
   window.dcGrey = {kits:{sunday,xmas,...recorded}, names:{...}, pitchAt(row,step), load(kit), ready(kit), recorded(kit), kitName(kit)} ;
   each sound is fn(ctx, time, destination, pitch). the recorded kits (kitchen, street, office) need /sounds/grey/kits.js loaded first */
(function(){'use strict';
const KITN={sunday:[['skip lid','the big one'],['bus doors','hiss, thunk'],['letterbox','flap'],['toaster pop','pop'],['kettle click','click'],['rain on the bin','patter'],['mug & spoon','clink'],['tap drip','drip']],
 xmas:[['front door knock','carol singers'],['cracker pull','snap'],['sellotape','zip'],['biscuit tin lid','clank'],['foil on the turkey','crinkle'],['wrapping paper','rustle'],['bauble','tink'],['oven timer','ding']]};
/* ---------- the sounds. each one builds itself from oscillators and noise, on whatever audio context it's given ---------- */
const NZ=new WeakMap();
function noise(c){let b=NZ.get(c);if(!b){b=c.createBuffer(1,c.sampleRate*2,c.sampleRate);const d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;NZ.set(c,b)}return b}
function env(g,t,a,pk,d){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(pk,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d)}
function tone(c,o,t,dest,type,f,pk,a,d,f2){const s=c.createOscillator(),g=c.createGain();s.type=type;s.frequency.setValueAtTime(f,t);if(f2)s.frequency.exponentialRampToValueAtTime(f2,t+a+d*.6);env(g,t,a,pk,d);s.connect(g);g.connect(dest);s.start(t);s.stop(t+a+d+.05);return s}
function hiss(c,t,dest,ft,f,q,pk,a,d,f2){const s=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain();s.buffer=noise(c);fl.type=ft;fl.frequency.setValueAtTime(f,t);if(f2)fl.frequency.exponentialRampToValueAtTime(f2,t+a+d);fl.Q.value=q;env(g,t,a,pk,d);s.connect(fl);fl.connect(g);g.connect(dest);s.start(t,Math.random()*1.5);s.stop(t+a+d+.05);return g}
const SUNDAY=[
 // 1 skip lid: a heavy steel lid landing. a low thud for the weight, a clang of out-of-tune steel partials that sag as they ring, then a smaller bounce
 (c,t,d)=>{tone(c,0,t,d,'sine',78,.78,.002,.34,42);hiss(c,t,d,'lowpass',800,.7,.45,.001,.07);
  const P=[[187,.2,.95],[303,.16,.8],[441,.13,.62],[617,.1,.5],[869,.08,.4],[1163,.06,.32],[1489,.045,.24],[2011,.035,.16]];
  for(const [f,g,dd] of P)tone(c,0,t,d,'triangle',f,g,.001,dd,f*.982);hiss(c,t,d,'bandpass',2700,2,.14,.001,.22,1900);
  const b=t+.075;tone(c,0,b,d,'sine',70,.3,.002,.12,45);for(const [f,g,dd] of P.slice(1,6))tone(c,0,b,d,'triangle',f*1.01,g*.35,.001,dd*.35)},
 // 2 bus doors: the pneumatic hiss that closes down as the doors move, then the rubber edges meeting with a soft thunk
 (c,t,d)=>{const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=noise(c);f.type='bandpass';f.Q.value=.9;f.frequency.setValueAtTime(4200,t);f.frequency.exponentialRampToValueAtTime(1500,t+.42);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.34,t+.04);g.gain.linearRampToValueAtTime(.2,t+.3);g.gain.exponentialRampToValueAtTime(.0001,t+.46);s.connect(f);f.connect(g);g.connect(d);s.start(t,Math.random());s.stop(t+.5);
  hiss(c,t,d,'highpass',6500,.7,.07,.02,.28);const k=t+.4;tone(c,0,k,d,'sine',96,.55,.003,.13,58);hiss(c,k,d,'lowpass',420,.8,.32,.002,.06)},
 // 3 letterbox: the sprung flap slapping shut and chattering on its spring: a run of bright clicks, each one quieter and closer, over a little metal ring
 (c,t,d)=>{const H=[[0,1],[.024,.66],[.043,.45],[.058,.3],[.07,.18]];for(const [o,a] of H){hiss(c,t+o,d,'bandpass',4300,1.3,.36*a,.0005,.016);
   for(const [f,g] of [[2350,.05],[3710,.035],[5230,.025]])tone(c,0,t+o,d,'sine',f,g*a,.0005,.05)}
  const tw=c.createOscillator(),lf=c.createOscillator(),lg=c.createGain(),g=c.createGain();tw.type='triangle';tw.frequency.value=540;lf.frequency.value=38;lg.gain.value=30;lf.connect(lg);lg.connect(tw.frequency);env(g,t,.002,.04,.16);tw.connect(g);g.connect(d);tw.start(t);lf.start(t);tw.stop(t+.2);lf.stop(t+.2)},
 // 4 toaster pop: the catch letting go, a springy boing as the rack shoots up, and the thin steel case ringing after it
 (c,t,d)=>{tone(c,0,t,d,'sine',250,.5,.001,.07,92);hiss(c,t,d,'highpass',3200,.7,.22,.0005,.01);
  const sp=c.createOscillator(),lf=c.createOscillator(),lg=c.createGain(),g=c.createGain();sp.type='triangle';sp.frequency.setValueAtTime(320,t);sp.frequency.exponentialRampToValueAtTime(410,t+.2);lf.frequency.value=21;lg.gain.value=55;lf.connect(lg);lg.connect(sp.frequency);env(g,t,.003,.12,.24);sp.connect(g);g.connect(d);sp.start(t);lf.start(t);sp.stop(t+.3);lf.stop(t+.3);
  for(const [f,gg,dd] of [[1870,.05,.5],[2930,.035,.36],[4120,.025,.26]])tone(c,0,t+.012,d,'sine',f,gg,.001,dd)},
 // 5 kettle click: a plastic switch going down and latching: two short, dry, boxy clicks
 (c,t,d)=>{hiss(c,t,d,'bandpass',2600,1.4,1.3,.0004,.007);tone(c,0,t,d,'square',1300,.06,.0005,.012);hiss(c,t+.011,d,'bandpass',1700,1.6,.8,.0004,.011)},
 // 6 rain on the wheelie bin: a scatter of drops, each a bright tick of noise and a little plastic "tok", through the hollow ring of the bin's lid
 (c,t,d)=>{const box=c.createBiquadFilter(),air=c.createBiquadFilter();box.type='peaking';box.frequency.value=520;box.gain.value=9;box.Q.value=4;air.type='highpass';air.frequency.value=260;box.connect(air);air.connect(d);
  for(let i=0;i<11;i++){const o=Math.random()*.16,a=(.35+Math.random()*.65)*(.45+.55*Math.sin(Math.PI*Math.min(1,o/.16)));
   hiss(c,t+o,box,'bandpass',1500+Math.random()*2800,1.6,.75*a,.0004,.009+Math.random()*.012);tone(c,0,t+o,box,'sine',480+Math.random()*420,.2*a,.0006,.022,300)}},
 // 7 mug & spoon: a teaspoon tapping a china mug: a bright click and a short ceramic ring of a few stretched partials
 (c,t,d,p)=>{const f=1580*(p||1);hiss(c,t,d,'highpass',5200,.7,.14,.0003,.005);for(const [m,g,dd] of [[1,.18,.42],[2.41,.1,.24],[3.93,.065,.15],[5.6,.04,.09]])tone(c,0,t,d,'sine',f*m,g,.0008,dd)},
 // 8 tap drip: a drop hitting water: a sine that bends sharply upwards as the bubble closes, with a faint ring after
 (c,t,d,p)=>{const f=430*(p||1);tone(c,0,t,d,'sine',f,.36,.001,.085,f*2.7);tone(c,0,t+.03,d,'sine',f*2.7,.05,.002,.12);hiss(c,t,d,'bandpass',2600,3,.05,.0003,.004)}];

/* the christmas kit: the same eight jobs (a big one, two snaps, a tick, a scatter and two that play a tune), from the front room in december */
const XMAS=[
 // 1 a knock at the front door: knuckles on a heavy painted door, the low boom of the panel and the dry rap on top
 (c,t,d)=>{tone(c,0,t,d,'sine',118,.82,.002,.2,62);hiss(c,t,d,'bandpass',380,2.2,.7,.001,.05);hiss(c,t,d,'bandpass',1500,1.4,.28,.0006,.018);tone(c,0,t,d,'triangle',236,.12,.001,.06,180)},
 // 2 cracker pull: the snap strip going off: a crack, a fizz of tiny pops, and the card tearing
 (c,t,d)=>{hiss(c,t,d,'highpass',1200,.7,.95,.0003,.022);tone(c,0,t,d,'sine',180,.35,.001,.05,70);
  for(let i=0;i<7;i++){const o=.004+Math.random()*.05;hiss(c,t+o,d,'bandpass',2500+Math.random()*4000,2,.25*(1-o*12),.0003,.004)}
  hiss(c,t+.02,d,'bandpass',900,1,.22,.01,.09,2400)},
 // 3 sellotape: tape peeling off the roll: a fast buzz of noise, rising as it comes away
 (c,t,d)=>{const s=c.createBufferSource(),bp=c.createBiquadFilter(),am=c.createGain(),g=c.createGain(),lf=c.createOscillator(),lg=c.createGain();s.buffer=noise(c);bp.type='bandpass';bp.Q.value=1.6;bp.frequency.setValueAtTime(1700,t);bp.frequency.exponentialRampToValueAtTime(3800,t+.13);
  lf.type='sawtooth';lf.frequency.setValueAtTime(140,t);lf.frequency.linearRampToValueAtTime(230,t+.13);lg.gain.value=.5;am.gain.value=.5;lf.connect(lg);lg.connect(am.gain);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.5,t+.015);g.gain.setValueAtTime(.5,t+.1);g.gain.exponentialRampToValueAtTime(.0001,t+.15);s.connect(bp);bp.connect(am);am.connect(g);g.connect(d);s.start(t,Math.random());lf.start(t);s.stop(t+.17);lf.stop(t+.17)},
 // 4 biscuit tin lid: the round lid pressed back on: a tinny clank of a few bright partials and a little rattle as it seats
 (c,t,d)=>{hiss(c,t,d,'bandpass',3000,1.5,.3,.0005,.03);for(const [f,g,dd] of [[612,.14,.22],[1048,.11,.17],[1630,.08,.13],[2390,.06,.1],[3270,.04,.07]])tone(c,0,t,d,'triangle',f,g,.0008,dd,f*.99);
  tone(c,0,t,d,'sine',150,.32,.002,.07,90);for(const o of [.035,.058])hiss(c,t+o,d,'bandpass',3400,2,.12,.0005,.012)},
 // 5 foil on the turkey: a scrunch of tin foil: a handful of sharp metallic ticks
 (c,t,d)=>{for(let i=0;i<5;i++){const o=Math.random()*.03;hiss(c,t+o,d,'highpass',5000+Math.random()*3000,.9,.32*(1-i*.15),.0003,.006+Math.random()*.008)}},
 // 6 wrapping paper: a rustle of folding paper: soft crinkles over a hush
 (c,t,d)=>{hiss(c,t,d,'bandpass',2400,.6,.09,.03,.14);for(let i=0;i<9;i++){const o=Math.random()*.17,a=.4+Math.random()*.6;hiss(c,t+o,d,'bandpass',1800+Math.random()*3500,1.2,.38*a,.0005,.01+Math.random()*.02)}},
 // 7 bauble: a fingernail on a glass bauble: a thin, high, glassy ring
 (c,t,d,p)=>{const f=1980*(p||1);hiss(c,t,d,'highpass',6000,.7,.08,.0003,.004);for(const [m,g,dd] of [[1,.16,.5],[2.76,.07,.28],[5.4,.035,.14]])tone(c,0,t,d,'sine',f*m,g,.0006,dd)},
 // 8 oven timer: the clockwork bell on the cooker: a click and a bright bell that rings on
 (c,t,d,p)=>{const f=1250*(p||1);hiss(c,t,d,'bandpass',4000,1.8,.18,.0004,.006);for(const [m,g,dd] of [[1,.2,.9],[2.02,.08,.55],[2.93,.05,.35],[4.1,.025,.2]])tone(c,0,t+.004,d,'sine',f*m,g,.001,dd)}];
const KITS={sunday:SUNDAY,xmas:XMAS};
/* the mug and the tap play a little tune: their pitch depends on the step they fall on */
const SC=[1,1.122,1.335,1.498,1.782,2];const pitchAt=(r,st)=>r===6?SC[[0,2,4,1,3,5,2,0][st%8]]:r===7?SC[[2,4,0,3,1,4,5,2][(st>>1)%8]]:1;

/* ---------- the recorded kits: the kitchen, the street, the office (listed in /sounds/grey/kits.js, files in /sounds/grey/).
   real recordings, a few takes of each sound played in turn so a run of hits doesn't machine-gun. until a kit's files have
   loaded (once: the offline cache keeps them), the grey sunday sound in the same row stands in, so a hit is never silent ---------- */
const RK=window.crGreyKits||{},GB=new Map(),GP=new Map();let GDC=null;
const gurl=(k,f)=>'/sounds/grey/'+k+'/'+f;
function gdec(ab){if(!GDC){const O=window.OfflineAudioContext||window.webkitOfflineAudioContext;GDC=new O(1,1,44100)}
 return new Promise((res,rej)=>{const q=GDC.decodeAudioData(ab,res,rej);if(q&&q.then)q.then(res,rej)})}
/* mp3s can start with a little encoder silence; the hits were cut 4 ms before the attack, so anything before that is skipped */
function glead(b){const d=b.getChannelData(0),n=Math.min(d.length,8192);let pk=0;for(let i=0;i<n;i++)pk=Math.max(pk,Math.abs(d[i]));let i=0;while(i<n&&Math.abs(d[i])<pk*.03)i++;return Math.max(0,i/b.sampleRate-.004)}
function gload(k){const K=RK[k];if(!K)return Promise.resolve(true);if(GP.has(k))return GP.get(k);
 const p=Promise.all(K.rows.flatMap(R=>R.f).map(async f=>{const u=gurl(k,f);if(GB.has(u))return;const r=await fetch(u+'?v=2');if(!r.ok)throw new Error(f+' '+r.status);const b=await gdec(await r.arrayBuffer());GB.set(u,[b,glead(b)])})).then(()=>true);
 p.catch(()=>GP.delete(k));GP.set(k,p);return p}
const gready=k=>!RK[k]||RK[k].rows.every(R=>R.f.every(f=>GB.has(gurl(k,f))));
const GL=.12; /* the level each recorded sound is brought to, beside the made ones */
const GROW=[5,-3,-8,-3,-9,-8,-5,-4]; /* then each row in db, balanced like the made kits: the big one on top, the clicks and flaps under */
function recKit(k){const K=RK[k];return K.rows.map((R,r)=>{let n=0;const gain=Math.min(6,GL/(R.rms||GL)*Math.pow(10,GROW[r]/20));
 return (c,t,d,p)=>{const x=GB.get(gurl(k,R.f[n++%R.f.length]));if(!x){gload(k).catch(()=>{});return SUNDAY[r](c,t,d,p)}
  const s=c.createBufferSource(),g=c.createGain();s.buffer=x[0];s.playbackRate.value=p||1;g.gain.value=gain;s.connect(g);g.connect(d);s.start(t,x[1]);s.onended=()=>{try{g.disconnect()}catch(e){}}}})}
for(const k in RK){KITS[k]=recKit(k);KITN[k]=RK[k].names}

window.dcGrey={kits:KITS,names:KITN,pitchAt,load:gload,ready:gready,recorded:k=>!!RK[k],kitName:k=>RK[k]?RK[k].n:k==='xmas'?'christmas':'grey sunday'};
})();
