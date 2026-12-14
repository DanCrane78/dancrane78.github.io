/* beatbox. listens to the microphone for the start of each sound (a sudden jump in level), then sends the
   first twelve milliseconds or so of it, and a little before, to the page, which works out whether it was a
   boots, a k or a ts. it runs on the audio thread, so it hears every sound as it happens */
class Onset extends AudioWorkletProcessor{
 constructor(){super();this.r=new Float32Array(4096);this.w=0;this.avg=.002;this.hold=0;this.col=-1;this.pk=0;this.th=.02;this.win=[];this.n=0;this.lv=0;this.t0=0;this.h=[0,0,0];
  this.port.onmessage=e=>{const d=e.data;if(d.th!=null)this.th=d.th;if(d.deaf)this.win.push(d.deaf)}}
 process(ins,outs){const ch=ins[0]&&ins[0][0];if(!ch)return true;const L=ch.length;let e=0;
  for(let i=0;i<L;i++){const v=ch[i];this.r[this.w]=v;this.w=(this.w+1)&4095;e+=v*v}
  const rms=Math.sqrt(e/L);this.lv=Math.max(this.lv*.92,rms);
  if(++this.n%6===0)this.port.postMessage({lv:this.lv});
  if(this.col>=0){// collecting the sound that just started
   this.col+=L;this.pk=Math.max(this.pk,rms);
   if(this.col>=512){const out=new Float32Array(640);for(let i=0;i<640;i++)out[i]=this.r[(this.w-640+i+4096)&4095];this.port.postMessage({hit:out,t:this.t0,pk:this.pk});this.col=-1}}
  else if(this.hold>0)this.hold-=L;
  else{const now=currentTime;this.win=this.win.filter(w=>w[1]>now);
   // while the page's own drums are sounding out of a speaker, it takes a much louder sound to count
   const deaf=this.win.some(w=>w[0]<=now),thr=Math.max(this.th,this.avg*3.5)*(deaf?3.5:1);
   // and it has to be a sudden jump, not the tail of the last sound or a vowel swelling up
   const before=Math.max(this.h[0],this.h[1],this.h[2]);
   if(rms>thr&&rms>before*2.2){this.col=L;this.pk=rms;this.t0=now;this.hold=sampleRate*.085}}
  // the room's own level, followed slowly and not pulled up by the sounds themselves
  this.avg+=(Math.min(rms,this.avg*3)-this.avg)*.02;this.h.unshift(rms);this.h.pop();return true}}
registerProcessor('onset',Onset);
