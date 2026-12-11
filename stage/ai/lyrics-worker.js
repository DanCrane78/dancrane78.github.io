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
self.onmessage=async e=>{const{audio,model,lang}=e.data;try{
 const run=await load(model);postMessage({t:'progress',what:'listen',pct:0});
 const total=audio.length/16000;let done=0;const tick=setInterval(()=>{done=Math.min(.95,done+1/Math.max(8,total/3));postMessage({t:'progress',what:'listen',pct:done})},1000);
 const out=await run(audio,{return_timestamps:'word',chunk_length_s:30,stride_length_s:5,...(lang?{language:lang,task:'transcribe'}:{})});
 clearInterval(tick);
 const words=(out.chunks||[]).map(c=>({w:String(c.text).trim(),s:c.timestamp[0],e:c.timestamp[1]==null?c.timestamp[0]+.3:c.timestamp[1]})).filter(x=>x.w);
 postMessage({t:'done',words,text:out.text})}catch(err){postMessage({t:'error',msg:String(err&&err.message||err)})}};
