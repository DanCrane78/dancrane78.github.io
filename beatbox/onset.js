/* beatbox. listens to the microphone for the start of each sound (a sudden jump in level), then sends the
   first twelve milliseconds or so of it, and a little before (and while you hum, the hum just before it, so the
   page can take it away), to the page, which works out whether it was a
   boots, a k or a ts. it runs on the audio thread, so it hears every sound as it happens */
class Onset extends AudioWorkletProcessor{
 constructor(){super();this.r=new Float32Array(4096);this.w=0;this.avg=.002;this.hold=0;this.col=-1;this.pk=0;this.th=.02;this.win=[];this.n=0;this.lv=0;this.t0=0;this.h=[0,0,0];this.hum=false;this.px=0;this.g=[0,0,0];
  this.port.onmessage=e=>{const d=e.data;if(d.th!=null)this.th=d.th;if(d.deaf)this.win.push(d.deaf);if(d.hum!=null)this.hum=d.hum}}
 process(ins,outs){const ch=ins[0]&&ins[0][0];if(!ch)return true;const L=ch.length;let e=0,eh=0;
  for(let i=0;i<L;i++){const v=ch[i];this.r[this.w]=v;this.w=(this.w+1)&4095;e+=v*v;const d=v-this.px;this.px=v;eh+=d*d}
  // the same block with the low end taken out (each sample minus the last): a hum hardly shows in it, a ts or a k does
  const rms=Math.sqrt(e/L),hp=Math.sqrt(eh/L);this.lv=Math.max(this.lv*.92,rms);
  if(++this.n%6===0)this.port.postMessage({lv:this.lv});
  if(this.col>=0){// collecting the sound that just started
   this.col+=L;this.pk=Math.max(this.pk,rms);
   if(this.col>=512){const out=new Float32Array(640);for(let i=0;i<640;i++)out[i]=this.r[(this.w-640+i+4096)&4095];let pre=null;if(this.hum){pre=new Float32Array(2048);for(let i=0;i<2048;i++)pre[i]=this.r[(this.w-2688+i+4096)&4095]}
    this.port.postMessage({hit:out,pre,t:this.t0,pk:this.pk});this.col=-1}}
  else if(this.hold>0)this.hold-=L;
  else{const now=currentTime;this.win=this.win.filter(w=>w[1]>now);
   // it has to be a sudden jump over whatever was already sounding (the room, a held hum), not the tail of
   // the last sound or a vowel or a hum swelling up. while the page's own drums are sounding out of a speaker,
   // it takes a much bigger jump to count
   const deaf=this.win.some(w=>w[0]<=now),before=Math.max(this.h[0],this.h[1],this.h[2]),need=Math.max(this.th*2,this.avg*2.5)*(deaf?3.5:1);
   const hb=Math.max(this.g[0],this.g[1],this.g[2]);
   if((rms-before>need&&rms>before*(this.hum?1.6:2.2))||(hp-hb>need&&hp>hb*2.2)){this.col=L;this.pk=rms;this.t0=now;this.hold=sampleRate*.085}}
  // the room's own level, followed slowly and not pulled up by the sounds themselves, or by a hum
  if(!this.hum)this.avg+=(Math.min(rms,this.avg*3)-this.avg)*.02;this.h.unshift(rms);this.h.pop();this.g.unshift(hp);this.g.pop();return true}}
registerProcessor('onset',Onset);
