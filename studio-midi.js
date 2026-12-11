/* shared midi input for the drum machine, sampler and song maker.
   a tool calls dcMidi.attach(onNote, {buttons, toast, cc, bend, clock}); onNote(note, velocity 0–1, on, channel).
   optional: cc(number, value 0–1, channel), bend(-1…1, channel), clock('tick'|'start'|'continue'|'stop', time in ms),
   pc(program 0–127, channel) for program change, and any(data) for every message but clock ticks (an activity light).
   the first connect needs a tap on the midi button; after that it reconnects by itself when the browser already allows it. */
(function(){
 const K='dc-midi';let acc=null,onNote=null,opt={},btns=[],say=()=>{},names=[];
 const store=v=>{try{v?localStorage.setItem(K,'1'):localStorage.removeItem(K)}catch(e){}};
 const RT={248:'tick',250:'start',251:'continue',252:'stop'};
 function msg(e){const d=e.data;if(!d||!d.length||!onNote)return;if(opt.any&&d[0]!==248&&d[0]!==254)opt.any(d);
  if(d[0]>=248){if(opt.clock&&RT[d[0]])opt.clock(RT[d[0]],e.timeStamp||performance.now());return}
  if((d[0]&0xf0)===0xC0){if(opt.pc&&d.length>1)opt.pc(d[1],d[0]&15);return}
  if(d.length<3)return;const t=d[0]&0xf0,ch=d[0]&15;
  if(t===0x90&&d[2]>0)onNote(d[1],d[2]/127,true,ch);else if(t===0x80||t===0x90)onNote(d[1],0,false,ch);
  else if(t===0xB0&&opt.cc)opt.cc(d[1],d[2]/127,ch);
  else if(t===0xE0&&opt.bend)opt.bend(Math.max(-1,((d[2]<<7|d[1])-8192)/8192),ch)}
 function wire(){names=[];if(!acc)return paint();for(const i of acc.inputs.values()){i.onmidimessage=msg;if(i.state!=='disconnected')names.push(i.name)}paint()}
 function paint(){for(const b of btns){b.setAttribute('aria-pressed',String(!!acc));b.classList.toggle('on',!!acc);
  b.title=acc?(names.length?'midi from '+names.join(', ')+'. tap to stop listening.':'listening for midi: plug in a controller. tap to stop.'):'play with a midi keyboard or pad controller'}}
 async function connect(quiet){if(!navigator.requestMIDIAccess){if(!quiet)say('this browser has no midi. chrome, edge or firefox on a computer have it.');return false}
  try{acc=await navigator.requestMIDIAccess();acc.onstatechange=wire;wire();store(true);if(!quiet)say(names.length?'midi on: '+names.join(', ')+'.':'midi on. plug in a controller and it is picked up.');return true}
  catch(e){acc=null;paint();if(!quiet)say("midi wasn't allowed. check the site permissions in your browser.");return false}}
 function stop(){if(acc){for(const i of acc.inputs.values())i.onmidimessage=null;acc.onstatechange=null}acc=null;store(false);paint();say('midi off.')}
 window.dcMidi={attach(h,o){onNote=h;opt=o||{};btns=(o&&o.buttons||[]).filter(Boolean);if(o&&o.toast)say=o.toast;
   for(const b of btns)b.addEventListener('click',()=>acc?stop():connect(false));paint();
   let want=false;try{want=localStorage.getItem(K)==='1'}catch(e){}
   if(want&&navigator.permissions&&navigator.requestMIDIAccess)navigator.permissions.query({name:'midi'}).then(p=>{if(p.state==='granted')connect(true)}).catch(()=>{})},
  get on(){return!!acc}};
})();
