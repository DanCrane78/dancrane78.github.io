/* crumbs. access: one small settings box on every crumbs. page, kept on this device.
   - press by resting: for eye tracking (or a head mouse) through the device's own settings. rest the pointer on a
     button and a ring fills; when it's full, the button is pressed. look away before it fills and nothing happens.
     crumbs. never uses the camera for this: the device does the tracking, this only waits.
   - less movement: stills the animations, the same as the device's own reduce motion setting.
   - stronger contrast: darker lines and words, a thicker focus ring, and a mark on every button that's on.
   paper #e8e2d8, ink #231a15, brick #8a5240. lowercase, full stops, square corners. */
(function(){'use strict';
if(window.crAccess)return;
const KEY='cr-access',DEF={dwell:0,still:null,contrast:null};
let S=Object.assign({},DEF);try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
const mq=q=>{try{return matchMedia(q).matches}catch(e){return false}};
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function apply(){const h=document.documentElement;
 h.classList.toggle('cr-still',S.still===null?mq('(prefers-reduced-motion: reduce)')||!!(window.kidsControl&&kidsControl.still()):!!S.still);
 h.classList.toggle('cr-contrast',S.contrast===null?mq('(prefers-contrast: more)'):!!S.contrast);
 h.classList.toggle('cr-dwelling',S.dwell>0)}
apply();

/* ---------- the styles: the settings box, the ring, less movement, stronger contrast ---------- */
const css=`
.cr-accbtn{display:inline-flex;align-items:center;min-height:44px;padding:0 4px;background:none;border:0;color:inherit;font:inherit;cursor:pointer;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}
.cr-acc{border:1px solid #231a15;border-radius:0;padding:0;max-width:min(520px,calc(100vw - 24px));width:100%;background:#e8e2d8;color:#231a15;font:400 16px/1.45 "Jost","Futura","Century Gothic",system-ui,sans-serif;text-transform:lowercase}
.crh .cr-accbtn{margin-left:auto;color:var(--cr-dim)}.crh .cr-accbtn:hover{color:var(--cr-acc)}.crh .cr-accbtn+.crh-all{margin-left:10px}
.cr-why{flex-basis:100%;grid-column:1/-1;width:100%;margin:4px 0 8px;font-size:14px;line-height:1.35;color:var(--cr-ink);opacity:.8}.cr-why[hidden]{display:none}
.cr-accfoot{display:none;color:var(--cr-ink);font-size:inherit}
@media (max-width:600px){.crh .cr-accbtn{display:none}.crh .cr-accbtn+.crh-all{margin-left:auto}.cr-accfoot{display:inline-flex}}
.cr-acc::backdrop{background:rgba(35,26,21,.55)}
.cr-acc form{padding:20px}
.cr-acc h2{color:#231a15;text-transform:none;margin:0 0 4px;font:500 24px/1.15 "Dan Crane Display","Jost",system-ui,sans-serif;letter-spacing:-.01em}
.cr-acc p{margin:0 0 12px;color:#5f554d}
.cr-acc fieldset{border:0;border-top:1px solid rgba(35,26,21,.18);margin:14px 0 0;padding:12px 0 0}
.cr-acc legend{font-size:16px;font-weight:500;padding:0;margin-bottom:6px;color:#231a15}
.cr-acc .cr-opts{display:flex;flex-wrap:wrap;gap:6px}
.cr-acc .cr-opts label{position:relative;display:inline-flex}
.cr-acc .cr-opts input{position:absolute;opacity:0;inset:0;margin:0;cursor:pointer}
.cr-acc .cr-opts span{display:inline-flex;align-items:center;min-height:44px;min-width:44px;justify-content:center;padding:0 12px;border:1px solid #231a15;background:#e8e2d8;color:#231a15}
.cr-acc .cr-opts input:checked+span{background:#231a15;color:#e8e2d8}
.cr-acc .cr-opts input:checked+span::before{content:"✓ ";white-space:pre}
.cr-acc .cr-opts input:focus-visible+span{outline:2px solid #8a5240;outline-offset:2px}
.cr-acc .cr-note{font-size:14px;margin:8px 0 0}
.cr-acc .cr-done{margin-top:18px;min-height:48px;padding:0 20px;background:#8a5240;border:1px solid #8a5240;color:#e8e2d8;font:500 16px "Jost",system-ui,sans-serif;cursor:pointer}
.cr-acc .cr-done:focus-visible{outline:2px solid #231a15;outline-offset:2px}
.cr-ring{position:fixed;z-index:2147483000;width:44px;height:44px;margin:-22px 0 0 -22px;pointer-events:none;display:none}
.cr-ring circle{fill:none;stroke-width:5}
.cr-ring .t{stroke:rgba(232,226,216,.9)}
.cr-ring .p{stroke:#8a5240;stroke-linecap:butt;transform:rotate(-90deg);transform-origin:50% 50%}
html.cr-still *,html.cr-still *::before,html.cr-still *::after{animation-duration:.001s!important;animation-iteration-count:1!important;transition-duration:.001s!important;scroll-behavior:auto!important}
html.cr-contrast:not(#_){--cr-dim:var(--cr-ink);--cr-edge:var(--cr-ink);--dim:var(--ink,var(--cr-ink));--sub:var(--ink,var(--title,var(--cr-ink)));--mute:var(--ink,var(--cr-ink));--edge:var(--ink,var(--cr-ink));--hairline:var(--title,var(--ink,var(--cr-ink)));--rule:var(--ink,var(--cr-ink));--muted:var(--ink,var(--cr-ink))}
html.cr-contrast body :where(a,button,input,select,textarea,summary,[tabindex],[role=button]):focus-visible{outline:3px solid #8a5240!important;outline-offset:2px!important;box-shadow:0 0 0 5px var(--cr-bg,#e8e2d8)!important}
html.cr-contrast body button[aria-pressed=true]:not(:empty){text-decoration:underline 2px;text-underline-offset:4px}
html.cr-contrast body .cr-keeprow button[aria-disabled=true]{text-decoration:line-through}
@media (forced-colors:active){button[aria-pressed=true],[role=tab][aria-selected=true]{outline:3px solid Highlight;outline-offset:-3px}
 .cr-ring .p{stroke:Highlight}.cr-ring .t{stroke:Canvas}button,summary,select{border:1px solid ButtonText}}
`;
function style(){if(document.getElementById('cr-acc-css'))return;const s=document.createElement('style');s.id='cr-acc-css';s.textContent=css;document.head.append(s)}

/* ---------- press by resting (dwell) ---------- */
const ACT='button,a[href],summary,[role=button],[role=tab],[role=switch],[role=checkbox],[role=radio],[role=option],[role=gridcell],input[type=checkbox],input[type=radio],label,.pad,.key';
const HOLD='.pad,.key,.k';  /* things that sound for as long as they're held: held while the pointer rests, let go when it leaves */
let ring=null,cur=null,t0=0,raf=0,fired=false,held=null,pid=1,px=0,py=0;
function makeRing(){if(ring)return;ring=document.createElementNS('http://www.w3.org/2000/svg','svg');ring.setAttribute('class','cr-ring');ring.setAttribute('viewBox','0 0 44 44');ring.setAttribute('aria-hidden','true');
 ring.innerHTML='<circle class="t" cx="22" cy="22" r="17"/><circle class="p" cx="22" cy="22" r="17" stroke-dasharray="106.8" stroke-dashoffset="106.8"/>';document.body.append(ring)}
function target(e){const path=e.composedPath?e.composedPath():[e.target];for(const n of path){if(!n||n.nodeType!==1)continue;if(n===document.body||n===document.documentElement)return null;
  if(n.matches&&n.matches(ACT)){if(n.matches('label')&&!n.querySelector('input[type=checkbox],input[type=radio]')&&!n.htmlFor)continue;return n}}return null}
const off=el=>!el||el.disabled||el.getAttribute('aria-disabled')==='true'||el.closest('[inert]');
function stop(){cancelAnimationFrame(raf);raf=0;if(ring)ring.style.display='none';release()}
function release(){if(!held)return;const el=held;held=null;send(el,'pointerup',0);send(el,'click',0,'mouse')}
function send(el,type,buttons,kind){const o={bubbles:true,cancelable:true,composed:true,clientX:px,clientY:py,button:0,buttons,detail:1,view:window};
 if(kind==='mouse'||type==='click'){el.dispatchEvent(new MouseEvent(type,o));return}
 try{el.dispatchEvent(new PointerEvent(type,Object.assign(o,{pointerId:pid,pointerType:'mouse',isPrimary:true})))}catch(e){}}
function fire(el){fired=true;if(ring)ring.style.display='none';
 if(el.matches('input,label')){el.click();return}
 send(el,'pointerdown',1);
 if(el.matches(HOLD)){held=el;return}            /* let go when the pointer leaves */
 setTimeout(()=>{send(el,'pointerup',0);send(el,'click',0,'mouse')},60)}
function tick(){const d=performance.now()-t0,f=Math.min(1,d/S.dwell);if(ring){ring.style.left=px+'px';ring.style.top=py+'px';ring.lastChild.setAttribute('stroke-dashoffset',String(106.8*(1-f)))}
 if(f>=1){raf=0;if(cur&&!off(cur))fire(cur);return}raf=requestAnimationFrame(tick)}
function onMove(e){if(!S.dwell||e.pointerType==='touch'||!e.isTrusted)return;pid=e.pointerId;px=e.clientX;py=e.clientY;
 const t=target(e);if(t===cur){if(raf&&ring)ring.style.left=px+'px',ring.style.top=py+'px';return}
 stop();cur=t;fired=false;if(!t||off(t))return;
 const tag=t.tagName;if(tag==='INPUT'&&!/^(checkbox|radio)$/.test(t.type))return;
 makeRing();ring.style.display='block';t0=performance.now();raf=requestAnimationFrame(tick)}
function onLeave(e){if(!e.relatedTarget){stop();cur=null}}
function dwellOn(){addEventListener('pointermove',onMove,{passive:true,capture:true});document.addEventListener('pointerout',onLeave,{passive:true});addEventListener('blur',()=>{stop();cur=null})}

/* ---------- the settings box ---------- */
let dlg=null;
function box(){style();if(dlg)return dlg;dlg=document.createElement('dialog');dlg.className='cr-acc';dlg.setAttribute('aria-labelledby','cr-acc-h');
 const opt=(name,val,txt,on)=>`<label><input type="radio" name="${name}" value="${val}"${on?' checked':''}><span>${txt}</span></label>`;
 const tri=v=>v===null?'auto':v?'on':'off';
 /* a page that isn't crumbs. (dep., ident.) names itself with data-cr-name on <html> */
 const nm=document.documentElement.getAttribute('data-cr-name'),who=nm||'crumbs.',where=nm?'they stay on this device.':'they stay on this device, for every tool.';
 dlg.innerHTML=`<form method="dialog"><h2 id="cr-acc-h">access.</h2><p>ways to make ${who} easier to use. ${where}</p>
 <fieldset><legend>press by resting the pointer</legend><div class="cr-opts">${[[0,'off'],[600,'0.6 s'],[900,'0.9 s'],[1200,'1.2 s'],[1500,'1.5 s']].map(([v,t])=>opt('dwell',v,t,S.dwell===v)).join('')}</div>
 <p class="cr-note">for eye tracking or a head mouse, turned on in your device's own settings. rest on a button and a ring fills; when it's full, the button is pressed. look away first and nothing happens. ${who} never watches your eyes itself.</p></fieldset>
 <fieldset><legend>less movement</legend><div class="cr-opts">${['auto','on','off'].map(v=>opt('still',v,v==='auto'?'as my device':v,tri(S.still)===v)).join('')}</div></fieldset>
 <fieldset><legend>stronger contrast</legend><div class="cr-opts">${['auto','on','off'].map(v=>opt('contrast',v,v==='auto'?'as my device':v,tri(S.contrast)===v)).join('')}</div>
 <p class="cr-note">darker lines and words, a thicker focus ring, and buttons that are on are underlined too.</p></fieldset>
 <p class="cr-note">on a keyboard or a switch: tab moves, space or enter presses, esc closes this.</p>
 <button class="cr-done" value="done">done</button></form>`;
 dlg.addEventListener('change',e=>{const i=e.target;if(i.name==='dwell'){S.dwell=+i.value;if(!S.dwell)stop()}else{S[i.name]=i.value==='auto'?null:i.value==='on'}save();apply()});
 document.body.append(dlg);return dlg}
function open(){const d=box();try{d.showModal()}catch(e){d.setAttribute('open','')}}
function addButton(){style();if(document.querySelector('.cr-accbtn'))return;
 const mk=()=>{const b=document.createElement('button');b.type='button';b.className='cr-accbtn';b.textContent='access.';b.setAttribute('aria-haspopup','dialog');b.onclick=open;return b};
 const spot=document.querySelector('.crh .crh-all')||document.querySelector('[data-cr-access]');
 if(spot){if(spot.matches('[data-cr-access]'))spot.append(mk());else spot.before(mk())}
 /* every tool's footer has it too: on a phone the header has no room, so it's only there */
 const f=document.querySelector('footer.crf .crf-links')||document.querySelector('footer.crf');if(f&&spot&&!spot.matches('[data-cr-access]')){const b=mk();b.classList.add('cr-accfoot');f.append(b)}}
/* greyed-out controls say why in words, under the control, while they're greyed. the reason is data-why, or the title. */
const plain=t=>{t=String(t||'').trim();if(!t)return'';t=t[0].toLowerCase()+t.slice(1);return /[.!?…]$/.test(t)?t:t+'.'};
let whyT=0,WN=0;
function whyPass(){whyT=0;const seen=new Set();
 for(const el of document.querySelectorAll('button,input,select')){
  if(el.closest('.cr-keeprow,.cr-dlg,.pads,#pads')||el.matches('.pad'))continue;
  const off=el.disabled||el.getAttribute('aria-disabled')==='true';const why=plain(el.dataset.why||el.title);
  const host=(el.closest('label,.ctl,.row,.oct')||el);const par=host.parentElement;if(!par)continue;
  let line=par.querySelector(':scope>.cr-why[data-for="'+(el.id||'')+'"]');
  const show=off&&why&&el.offsetParent!==null;
  if(!show){if(line&&!seen.has(line)){line.hidden=true}if(el.getAttribute('aria-describedby')&&line&&el.getAttribute('aria-describedby')===line.id)el.removeAttribute('aria-describedby');continue}
  /* one line per reason in a group, so two sliders greyed for the same reason say it once */
  const same=[...par.querySelectorAll(':scope>.cr-why')].find(x=>x.textContent===why&&!x.hidden&&seen.has(x));
  if(same){el.setAttribute('aria-describedby',same.id);if(line&&line!==same)line.hidden=true;continue}
  if(!line){line=document.createElement('p');line.className='cr-why';line.id='crwhy'+(++WN);line.dataset.for=el.id||'';par.append(line)}
  line.textContent=why;line.hidden=false;seen.add(line);el.setAttribute('aria-describedby',line.id)}}
function whyOn(){whyPass();if(!window.MutationObserver)return;new MutationObserver(ms=>{if(ms.every(m=>m.target.classList&&m.target.classList.contains('cr-why')))return;if(!whyT)whyT=setTimeout(whyPass,120)}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['disabled','aria-disabled','hidden','title','data-why']})}
const ready=fn=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',fn):fn();
/* a page with its own words for greyed controls (dep., ident.) sets data-cr-nowhy on <html> */
ready(()=>{style();addButton();dwellOn();if(!document.documentElement.hasAttribute('data-cr-nowhy'))whyOn()});
window.crAccess={open,get:()=>Object.assign({},S)};
})();
