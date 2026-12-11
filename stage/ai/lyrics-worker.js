/* backline: pull the words out of a recording with whisper, running in this browser.
   the model downloads once from hugging face (about 80 mb for "quick", 250 mb for "better") and is kept by the browser, so after that it works with no signal.
   in:  {audio: Float32Array at 16 khz mono, model: 'quick'|'better', lang: 'en'|'' }
   out: {t:'progress', what, pct} … then {t:'done', words:[{w, s, e}]} or {t:'error', msg} */
import {pipeline,env} from './transformers.min.js';
env.allowLocalModels=false;
env.backends.onnx.wasm.wasmPaths=new URL('./',import.meta.url).href;
const MODELS={quick:'onnx-community/whisper-base_timestamped',better:'onnx-community/whisper-small_timestamped'};
let asr=null,have='';
async function load(model){if(asr&&have===model)return asr;
 const files={};
 asr=await pipeline('automatic-speech-recognition',MODELS[model]||MODELS.quick,{
  device:'wasm',dtype:'q8',
  progress_callback:p=>{if(p.status==='progress'&&p.total){files[p.file]=[p.loaded,p.total];let a=0,b=0;for(const k in files){a+=files[k][0];b+=files[k][1]}postMessage({t:'progress',what:'download',pct:a/b,mb:Math.round(b/1e6)})}}});
 have=model;postMessage({t:'progress',what:'ready'});return asr}
/* is this piece's result one of whisper's bad ones? words repeating over and over, more words than anyone could rap, or timings piled up in one spot */
const key=w=>w.toLowerCase().replace(/[^a-z0-9']/g,'');
function bad(ch,dur){const n=ch.length;if(!n)return false;if(n>8*dur+6)return true;
 let same=0;for(const c of ch)if(c.timestamp[1]!=null&&c.timestamp[1]-c.timestamp[0]<.001)same++;if(n>=6&&same>n*.4)return true;
 for(let L=1;L<=8;L++){let reps=1,most=1;for(let i=L;i+L<=n;i+=L){let eq=true;for(let j=0;j<L;j++)if(key(ch[i+j].text)!==key(ch[i-L+j].text)){eq=false;break}reps=eq?reps+1:1;if(reps>most)most=reps}
  if(most>=(L<=2?6:4))return true}
 return false}
/* the quietest moment in the middle of a piece, to split it there */
function mid(a,from,to){const F=800,lo=from+(to-from)/3,hi=from+(to-from)*2/3;let best=(from+to)/2,bv=Infinity;
 for(let t=lo;t<=hi;t+=.05){let s=0;const st=Math.round((t-.25)*16000);for(let j=0;j<F*10;j+=4){const v=a[st+j]||0;s+=v*v}if(s<bv){bv=s;best=t}}return best}
const PAD=1;
async function listen(run,audio,q0,s1,opt,depth){
 const raw=audio.subarray(Math.round(q0*16000),Math.min(audio.length,Math.round(s1*16000)));if(raw.length<4800)return[];
 /* a second of quiet before each piece: whisper times its words badly when someone is already talking at the very start */
 const a=new Float32Array(raw.length+PAD*16000);a.set(raw,PAD*16000);const dur=s1-q0;
 const out=await run(a,opt),ch=(out.chunks||[]).filter(c=>String(c.text).trim());
 if(bad(ch,dur)&&depth<3&&dur>5){const m=mid(audio,q0,s1);return[...await listen(run,audio,q0,m,opt,depth+1),...await listen(run,audio,m,s1,opt,depth+1)]}
 if(bad(ch,dur))return[];
 const s0=q0-PAD,ws=[];
 for(const c of ch){const s=c.timestamp[0],en=c.timestamp[1]==null?s+.3:c.timestamp[1];if(s+s0>s1+.5)continue;
  ws.push({w:String(c.text).trim(),s:Math.max(q0,s+s0),e:Math.max(q0,Math.min(en+s0,s1))})}
 /* the first word can get stretched back into the added quiet: start it just before it ends instead */
 if(ws.length&&ws[0].s<q0+.1&&ws[0].e-ws[0].s>.5)ws[0].s=Math.max(q0,ws[0].e-.4);
 return ws}
self.onmessage=async e=>{const{audio,model,lang}=e.data;const segs=e.data.segs||[[0,audio.length/16000]];try{
 const run=await load(model);const words=[];const opt={return_timestamps:'word',...(lang?{language:lang,task:'transcribe'}:{})};
 for(let i=0;i<segs.length;i++){postMessage({t:'progress',what:'listen',pct:i/segs.length,n:i+1,of:segs.length});
  /* each piece on its own, so a stuck phrase can't run on into the next */
  words.push(...await listen(run,audio,segs[i][0],segs[i][1],opt,0))}
 postMessage({t:'progress',what:'listen',pct:1,n:segs.length,of:segs.length});
 postMessage({t:'done',words,text:words.map(w=>w.w).join(' ')})}catch(err){postMessage({t:'error',msg:String(err&&err.message||err)})}};
