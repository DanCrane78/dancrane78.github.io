/* the studio key: the key of the project last open in the sampler, drum machine, song maker, bass maker, jam room or chord maker.
   those tools call dcKey.set(key, tool) whenever their project key shows; the pad maker reads it to match.
   a key is 0–11 for c major to b major and 12–23 for c minor to b minor (the sampler's numbering).
   while a tool shows its key, this also warns when the pad maker is set to a key that won't fit,
   unless the pad maker is matching the song (then it catches up by itself next time it opens). */
(function(){
 const K='dc-key',PADS='dc-pads',SEEN='dc-padwarn';
 const read=()=>{try{const v=JSON.parse(localStorage.getItem(K)||'null');return v&&v.k>=0&&v.k<24?v:null}catch(e){return null}};
 const SH=['c','c#','d','d#','e','f','f#','g','g#','a','a#','b'],FL=['c','d♭','d','e♭','e','f','g♭','g','a♭','a','b♭','b'];
 const name=k=>((k>=12?[0,2,3,5,7,10]:[1,3,5,8,10]).includes(k%12)?FL:SH)[k%12]+(k>=12?' minor':' major');
 /* a minor key and its relative major share their notes, so compare them as the same */
 const family=k=>k>=12?(k+3)%12:k;
 let here=null,tool='',box=null;
 function padsKey(){try{const p=JSON.parse(localStorage.getItem(PADS)||'null');if(!p||!(p.root>=0))return null;return{k:p.root+(/^(sad|mysterious)$/.test(p.mood)?12:0),follow:p.follow!==false}}catch(e){return null}}
 function hide(){if(box){box.remove();box=null}}
 function check(){if(here==null)return hide();const p=padsKey();
  if(!p||p.follow||family(p.k)===family(here))return hide();
  const pair=p.k+'>'+here;try{if(sessionStorage.getItem(SEEN)===pair)return hide()}catch(e){}
  if(!box){box=document.createElement('div');box.setAttribute('role','status');
   box.style.cssText='position:fixed;left:max(12px,env(safe-area-inset-left,0px));bottom:calc(var(--padwarn-b,16px) + env(safe-area-inset-bottom,0px));z-index:60;max-width:min(420px,calc(100vw - 24px));display:flex;gap:10px;align-items:flex-start;padding:12px 12px 12px 14px;font:inherit;font-size:14px;line-height:1.4;text-transform:lowercase;background:var(--bg,var(--ground,#e8e2d8));color:var(--ink,var(--title,#231a15));border:1px solid var(--edge,var(--hairline,#231a1533));border-left:4px solid var(--brick,#8a5240)';
   if(!document.getElementById('padwarn-css')){const st=document.createElement('style');st.id='padwarn-css';st.textContent='@media (max-width:600px){:root{--padwarn-b:84px}}';document.head.append(st)}
   const tx=document.createElement('p');tx.style.margin='0';tx.style.flex='1';box.append(tx);
   const x=document.createElement('button');x.type='button';x.textContent='×';x.setAttribute('aria-label','Dismiss');x.title='Dismiss';
   x.style.cssText='flex:none;min-width:36px;min-height:36px;padding:0;font:inherit;font-size:18px;line-height:1;background:transparent;color:inherit;border:1px solid var(--edge,var(--hairline,#231a1533));border-radius:0;cursor:pointer';
   x.onclick=()=>{try{sessionStorage.setItem(SEEN,box.dataset.pair)}catch(e){}hide()};box.append(x);document.body.append(box)}
  box.dataset.pair=pair;
  box.firstChild.innerHTML='<b style="font-weight:500">the pad maker isn\'t in key.</b> it\'s set to '+name(p.k)+', and this '+(tool==='drum machine'?'beat':tool==='bass maker'?'bass line':tool==='chord maker'?'set of chords':'song')+' is in '+name(here)+', so pads made there will clash. <a href="/pads/?match" style="color:inherit;text-underline-offset:3px">match it in the pad maker</a>'}
 /* the pad maker may change in another tab: look again when this page comes back into view */
 addEventListener('storage',e=>{if(e.key===PADS)check()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
 let t=0;
 window.dcKey={
  get:read,
  set(k,from){if(!(k>=0&&k<24))return;here=k;tool=from||'';clearTimeout(t);t=setTimeout(check,600);
   const v=read();if(v&&v.k===k&&v.from===from)return;try{localStorage.setItem(K,JSON.stringify({k,from:from||'',at:Date.now()}))}catch(e){}},
  /* fn(value) runs when another tab or tool changes the key, and when this page comes back into view */
  on(fn){let last=JSON.stringify(read());const chk=()=>{const v=read(),s=JSON.stringify(v);if(s!==last){last=s;fn(v)}};
   addEventListener('storage',e=>{if(e.key===K)chk()});addEventListener('focus',chk);document.addEventListener('visibilitychange',()=>{if(!document.hidden)chk()})}};
})();
