/* crumbs. for children: six nursery rhymes, played by crumbs itself. they stand in for girl and clown in the children's version, and open from a shared flip in either.
   the tunes are traditional and out of copyright. there is no recording here: every note is written below and made on the device. credit: traditional tune, played by crumbs.
   all at 90 bpm in c, on the bar, so the tools cut and loop them just as they do the song. twelve bars (32 seconds) or eight (21.3).
   a tune is notes and beats: c4 is middle c, a number after : is its length in beats (1 if left out), - is a rest. chords are one a bar, or two with a slash. */
(function(){'use strict';if(window.rhymes)return;
const A='c4 c4 g4 g4 a4 a4 g4:2 f4 f4 e4 e4 d4 d4 c4:2 ',M='c4 c4 c4 g3 a3 a3 g3:2 e4 e4 d4 d4 ',B='e4 d4 c4:2 e4 d4 c4:2 c4:.5 c4:.5 c4:.5 c4:.5 d4:.5 d4:.5 d4:.5 d4:.5 e4 d4 c4:2 ';
const TUNES={
 twinkle:{n:'twinkle twinkle',s:'twinkle',t:A+'g4 g4 f4 f4 e4 e4 d4:2 g4 g4 f4 f4 e4 e4 d4:2 '+A,c:'c f/c f/c g/c c/f c/g c/f c/g c f/c f/c g/c'},
 mary:{n:'mary had a little lamb',s:'little lamb',t:'e4 d4 c4 d4 e4 e4 e4:2 d4 d4 d4:2 e4 g4 g4:2 e4 d4 c4 d4 e4 e4 e4 e4 d4 d4 e4 d4 c4:4',c:'c c g c c c g c'},
 macdonald:{n:'old macdonald',s:'old macdonald',t:M+'c4:3 g3:.5 g3:.5 c4 c4 c4 g3:.5 g3:.5 c4 c4 c4:2 c4:.5 c4:.5 c4 c4:.5 c4:.5 c4 c4:.5 c4:.5 c4:.5 c4:.5 c4 c4 '+M+'c4:4',c:'c f/c c/g c c c c c c f/c c/g c'},
 london:{n:'london bridge',s:'london bridge',t:'g4:1.5 a4:.5 g4 f4 e4 f4 g4:2 d4 e4 f4:2 e4 f4 g4:2 g4:1.5 a4:.5 g4 f4 e4 f4 g4:2 d4:2 g4:2 e4 c4:3',c:'c c g c c c g c'},
 jacques:{n:'frère jacques',s:'frère jacques',t:'c4 d4 e4 c4 c4 d4 e4 c4 e4 f4 g4:2 e4 f4 g4:2 g4:.5 a4:.5 g4:.5 f4:.5 e4 c4 g4:.5 a4:.5 g4:.5 f4:.5 e4 c4 c4 g3 c4:2 c4 g3 c4:2',c:'c c c c c c c c'},
 buns:{n:'hot cross buns',s:'hot cross buns',t:B+B,c:'c c c/g c c c c/g c'}};
const BPM=90,SR=44100,BEAT=60/BPM,SEMI={c:0,d:2,e:4,f:5,g:7,a:9,b:11},hz=m=>440*Math.pow(2,(m-69)/12),midi=x=>12*(+x[1]+1)+SEMI[x[0]];
const notes=id=>{let b=0;return TUNES[id].t.trim().split(/\s+/).map(x=>{const[p,l]=x.split(':'),o={b,len:+(l||1),m:p==='-'?null:midi(p)};b+=o.len;return o})};
const bars=id=>TUNES[id].c.split(' ').length;
const CH={c:[48,52,55],f:[53,57,60],g:[55,59,62]};
/* each different sound is worked out once and laid in wherever it's needed: quick on an old phone, and the same samples on every one */
const W={sine:x=>Math.sin(x),triangle:x=>.81*(Math.sin(x)-Math.sin(3*x)/9+Math.sin(5*x)/25)};
function tone(d,f,type,v,at,dec,from,f2){const n=Math.min(d.length-from,Math.round((at+dec)*SR)),w=W[type],A=at*SR,k=Math.log(.0004/v)/(dec*SR);let ph=0;
 for(let i=0;i<n;i++){ph+=2*Math.PI*(f2?Math.max(f2,f*Math.pow(f2/f,i/SR/.09)):f)/SR;d[from+i]+=w(ph)*(i<A?v*i/A:v*Math.exp(k*(i-A)))}}
let NZ=null;function hiss(f,v,dec){if(!NZ){let s=7;NZ=new Float32Array(SR/4);for(let i=0;i<NZ.length;i++){s=(s*16807)%2147483647;NZ[i]=s/1073741823.5-1}}      /* the same noise every time */
 const n=Math.round(dec*SR),d=new Float32Array(n),w=2*Math.PI*f/SR,al=Math.sin(w)/1.6,a0=1+al,b0=al/a0,a1=-2*Math.cos(w)/a0,a2=(1-al)/a0,k=Math.log(.0004/v)/n;let x1=0,x2=0,y1=0,y2=0;
 for(let i=0;i<n;i++){const x=NZ[i],y=b0*(x-x2)-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;d[i]=y*v*Math.exp(k*i)}return d}
const KEPT={},kept=(k,sec,f)=>KEPT[k]=KEPT[k]||(()=>{const d=new Float32Array(Math.round(sec*SR));return f(d)||d})();
const box=(m,d)=>kept('n'+m+'/'+d,d+.01,x=>{tone(x,hz(m+12),'sine',.5,.003,d,0);tone(x,hz(m+24),'sine',.13,.002,d*.5,0);tone(x,hz(m+12)*5.4,'sine',.05,.001,.09,0);tone(x,hz(m),'triangle',.16,.004,d*.7,0)});      /* a music box, with a little wood on the front of each note */
const low=k=>kept('b'+k,.65,x=>{tone(x,hz(CH[k][0]-12),'sine',.42,.006,.62,0);tone(x,hz(CH[k][0]),'triangle',.1,.006,.4,0);tone(x,120,'sine',.6,.002,.2,0,46)});
const strum=k=>kept('s'+k,.4,x=>{CH[k].forEach((m,j)=>tone(x,hz(m+12),'triangle',.085,.003,.34,Math.round(j*.012*SR)))});
const clap=()=>kept('clap',0,()=>hiss(1700,.45,.11)),tick=()=>kept('tick',0,()=>hiss(7800,.1,.04)),tock=()=>kept('tock',0,()=>hiss(7800,.15,.05));
async function make(id){const N=bars(id)*4,n=Math.round(N*BEAT*SR),L=new Float32Array(n),R=new Float32Array(n);
 const lay=(d,t,l,r)=>{const a=Math.round(t*SR),e=Math.min(d.length,n-a);for(let i=0;i<e;i++){L[a+i]+=d[i]*l;R[a+i]+=d[i]*r}};
 for(const x of notes(id))if(x.m!=null)lay(box(x.m,Math.min(1.6,x.len*BEAT+.45)),x.b*BEAT,1,1);
 TUNES[id].c.split(' ').forEach((k,b)=>{const h=k.split('/');for(let i=0;i<4;i++){const q=h[h.length>1&&i>1?1:0],t=(b*4+i)*BEAT;if(i%2===0)lay(low(q),t,1,1);else{lay(strum(q),t,1.2,.75);lay(clap(),t,.75,1.2)}lay(tick(),t,.75,1.2);lay(tock(),t+BEAT/2,.75,1.2)}});
 const f=Math.round(.006*SR);for(const d of [L,R]){for(let i=0;i<n;i++)d[i]=Math.tanh(d[i]*.72)*.95;for(let i=0;i<f;i++)d[n-1-i]*=i/f}
 return crumbs.wav([L,R],SR)}
const DONE={};
const R={list:Object.keys(TUNES).map(k=>[k,TUNES[k].n]),has:k=>Object.prototype.hasOwnProperty.call(TUNES,k),name:k=>TUNES[k].n,short:k=>TUNES[k].s,notes,bars,chords:id=>TUNES[id].c.split(' ').map(b=>b.split('/')),bpm:BPM,
 on:!!window.kids,                                        /* only the children's version plays these instead of the song */
 now:null,heard:null,                                     /* the one that's in, and who to tell */
 pick:()=>{const k=window.kids&&kids.S.rhyme;return R.has(k)?k:'twinkle'},
 async wav(k){if(!R.has(k))throw new Error('no such rhyme');const u=await(DONE[k]=DONE[k]||make(k).catch(e=>{delete DONE[k];throw e}));R.now=k;if(R.heard)R.heard(k);return u.buffer.slice(0)}};
window.rhymes=R})();
