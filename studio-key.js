/* the studio key: the key of the project last open in the sampler, drum machine or song maker.
   those tools call dcKey.set(key, tool) whenever their project key shows; the pad maker reads it to match.
   a key is 0–11 for c major to b major and 12–23 for c minor to b minor (the sampler's numbering). */
(function(){
 const K='dc-key';
 const read=()=>{try{const v=JSON.parse(localStorage.getItem(K)||'null');return v&&v.k>=0&&v.k<24?v:null}catch(e){return null}};
 window.dcKey={
  get:read,
  set(k,from){if(!(k>=0&&k<24))return;const v=read();if(v&&v.k===k&&v.from===from)return;try{localStorage.setItem(K,JSON.stringify({k,from:from||'',at:Date.now()}))}catch(e){}},
  /* fn(value) runs when another tab or tool changes the key, and when this page comes back into view */
  on(fn){let last=JSON.stringify(read());const check=()=>{const v=read(),s=JSON.stringify(v);if(s!==last){last=s;fn(v)}};
   addEventListener('storage',e=>{if(e.key===K)check()});addEventListener('focus',check);document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})}};
})();
