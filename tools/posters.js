// crumbs. posters: one system for every card picture and share image.
// a tool's own tint, in its category's family (just for fun: peach; make music: rust; mangle: sage and slate), a drawing of what it is,
// its words in dan crane display, and its name. ink words on peach and sage, paper words on rust: all at least 4.5:1.
// run from the site root with a local server on :8772:  node tools/posters.js   (needs playwright)
// writes img/make/<card>.jpg (800×500), img/make/<card>-480.jpg, and img/og/og-<tool>.jpg (1200×630) where a tool uses one.
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const ROOT=path.resolve(__dirname,'..'),HOST=process.env.HOST||'http://localhost:8772';
const INK='#231a15',PAPER='#e8e2d8',BRICK='#8a5240',SALMON='#d39a83';
const FAM={fun:{fg:INK,line:INK,acc:BRICK,lit:PAPER},music:{fg:PAPER,line:PAPER,acc:SALMON,lit:SALMON},mangle:{fg:INK,line:INK,acc:PAPER,lit:PAPER}};
// the drawings: a 400 × 500 panel. L line, A accent, P lit, B the tint
const D={
 greysunday:`<g fill="none" stroke="L" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
  <path d="M70 250 h110 l-8 -70 a10 10 0 0 0 -10 -9 h-74 a10 10 0 0 0 -10 9 z"/><path d="M95 171 q30 -36 60 0"/><path d="M180 205 q36 -6 40 -38"/><path d="M60 250 h130"/>
  <path d="M110 150 q-8 -18 4 -30 M130 146 q-8 -18 4 -30" stroke="A"/>
  <path d="M240 160 h90 l-8 120 h-74 z"/><path d="M232 160 h106 v-18 h-106 z"/><circle cx="256" cy="292" r="10"/><circle cx="314" cy="292" r="10"/>
  <path d="M250 70 l6 20 M282 60 l6 20 M314 70 l6 20 M266 100 l6 20 M300 100 l6 20" stroke="A"/>
  <rect x="70" y="330" width="260" height="110"/><rect x="120" y="370" width="160" height="26" fill="A" stroke="L"/><path d="M200 330 v-20"/></g>
  <g fill="A"><circle cx="95" cy="470" r="0"/></g>`,
 facekit:`<g fill="none" stroke="L" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
  <path d="M200 70 c-90 0 -130 70 -130 160 c0 110 60 200 130 200 c70 0 130 -90 130 -200 c0 -90 -40 -160 -130 -160z"/>
  <path d="M130 200 q25 -18 50 0 M220 200 q25 -18 50 0"/><path d="M200 230 v60 h-16"/><path d="M160 340 q40 30 80 0"/></g>
  <g stroke="L" stroke-width="3">${[[155,225,1],[245,225,1],[150,192,0],[180,186,1],[220,186,0],[250,192,0],[200,300,0],[165,342,1],[200,356,1],[235,342,1],[120,260,0],[280,260,0],[200,120,0]].map(([x,y,on])=>`<circle cx="${x}" cy="${y}" r="${on?13:7}" fill="${on?'P':'B'}"/>`).join('')}</g>
  <g fill="A">${[[155,225],[200,356]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="24" fill-opacity=".35"/>`).join('')}</g>`,
 voice:`<g fill="none" stroke="L" stroke-width="6" stroke-linecap="round"><rect x="160" y="70" width="80" height="150" rx="40"/><path d="M130 180 q0 80 70 80 q70 0 70 -80"/><path d="M200 260 v40 M160 300 h80"/></g>
  <g fill="L">${[0,1,2,3,4,5,6].map(i=>`<rect x="${52+i*42}" y="340" width="38" height="120" fill="${i===2||i===4?'A':'P'}" stroke="L" stroke-width="4"/>`).join('')}${[0,1,3,4,5].map(i=>`<rect x="${80+i*42}" y="340" width="24" height="72" fill="L"/>`).join('')}</g>`,
 doodle:`<g stroke="L" stroke-opacity=".25" stroke-width="2">${[0,1,2,3,4,5,6,7].map(i=>`<path d="M40 ${100+i*40} h320"/>`).join('')}</g>
  <path d="M50 330 C 90 330, 100 180, 150 200 S 210 360, 250 300 S 320 140, 350 150" fill="none" stroke="L" stroke-width="7" stroke-linecap="round"/>
  <g fill="A" stroke="L" stroke-width="4">${[[50,330],[100,250],[150,200],[200,300],[250,300],[300,200],[350,150]].map(([x,y])=>`<rect x="${x-14}" y="${y-14}" width="28" height="28"/>`).join('')}</g>
  <path d="M350 150 l26 -40" stroke="L" stroke-width="6" stroke-linecap="round"/><circle cx="380" cy="104" r="8" fill="L"/>`,
 tape:`<g fill="none" stroke="L" stroke-width="6" stroke-linejoin="round"><rect x="60" y="150" width="280" height="180"/><rect x="100" y="185" width="200" height="70"/><circle cx="145" cy="220" r="22"/><circle cx="255" cy="220" r="22"/><path d="M100 330 l30 -50 h140 l30 50"/></g>
  <g fill="A"><circle cx="145" cy="220" r="8"/><circle cx="255" cy="220" r="8"/></g>
  <g fill="none" stroke="L" stroke-width="6"><circle cx="110" cy="420" r="40"/><circle cx="110" cy="420" r="6" fill="L"/><path d="M200 460 l50 -70 q30 -50 90 -40 l-10 60 q-40 -10 -60 20 l-30 50z"/></g>`,
 theremin:`<g fill="none" stroke="L" stroke-width="6" stroke-linecap="round"><path d="M290 460 v-300"/><path d="M200 460 h170"/><path d="M60 140 q40 -30 70 0 q30 30 60 0 q30 -30 60 0" stroke="A"/>
  <circle cx="160" cy="300" r="46"/><path d="M130 268 v-50 M150 258 v-60 M170 258 v-58 M190 268 v-46"/></g><circle cx="290" cy="150" r="16" fill="A" stroke="L" stroke-width="5"/>`,
 colours:`<g stroke="L" stroke-width="6" fill="none"><path d="M50 110 v-40 h40 M310 70 h40 v40 M350 390 v40 h-40 M90 430 h-40 v-40"/></g>
  <g stroke="L" stroke-width="4">${[['#b0453a',110,150,70],['#3f7a4a',230,140,56],['#2f5a9c',140,280,60],['#d9a23a',260,290,46],['#7a4a9a',200,215,30]].map(([c,x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('')}</g>
  <g fill="L" font-family="Jost" font-size="22" font-weight="500"><text x="70" y="470">bass</text><text x="170" y="470">marimba</text><text x="300" y="470">flute</text></g>`,
 wobble:`<g transform="rotate(-18 200 250)" fill="none" stroke="L" stroke-width="6"><rect x="120" y="80" width="160" height="320" rx="20"/><path d="M180 105 h40"/>
  <path d="M135 260 q16 -50 32 0 t32 0 t32 0 t32 0 t32 0" stroke="A" stroke-width="7"/></g><path d="M60 440 q140 40 280 0" fill="none" stroke="L" stroke-width="6" stroke-linecap="round"/><path d="M330 425 l14 14 l-18 10" fill="none" stroke="L" stroke-width="6"/>`,
 beatbox:`<g fill="none" stroke="L" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M80 210 q120 -70 240 0 q-120 140 -240 0z"/><path d="M110 210 q90 24 180 0"/></g>
  <g fill="L" font-family="Dan Crane Display" font-size="46"><text x="70" y="370">boots.</text><text x="200" y="430" fill="A">cats.</text></g>
  <g stroke="L" stroke-width="5" stroke-linecap="round"><path d="M330 150 l30 -20 M340 210 h36 M330 270 l30 20"/></g>`,
 drums:`<g stroke="L" stroke-width="4">${Array.from({length:16},(_,i)=>{const r=i>>2,c=i&3,on=[0,5,10,15,2,8].includes(i);return `<rect x="${70+c*68}" y="${100+r*68}" width="56" height="56" fill="${on?(i===5?'A':'P'):'none'}"/>`}).join('')}</g><path d="M70 400 h260" stroke="L" stroke-width="6"/><path d="M70 430 h120" stroke="A" stroke-width="10"/>`,
 bass:`<g stroke="L" stroke-width="6" stroke-linecap="round" fill="none">${[0,1,2,3].map(i=>`<path d="M40 ${150+i*50} h320" stroke-width="${3+i*2}"/>`).join('')}</g>
  <g fill="A" stroke="L" stroke-width="4"><rect x="70" y="135" width="70" height="30"/><rect x="170" y="235" width="110" height="30"/><rect x="300" y="185" width="50" height="30"/></g>
  <path d="M40 400 q40 -60 80 0 t80 0 t80 0 t80 0" fill="none" stroke="L" stroke-width="6"/>`,
 pads:`<g stroke="L" stroke-width="5">${Array.from({length:7},(_,i)=>`<rect x="${40+i*46}" y="150" width="44" height="230" fill="${[0,2,4].includes(i)?'A':'P'}"/>`).join('')}${[0,1,3,4,5].map(i=>`<rect x="${70+i*46}" y="150" width="30" height="140" fill="L"/>`).join('')}</g>
  <g fill="L">${[0,2,4].map(i=>`<circle cx="${62+i*46}" cy="350" r="9"/>`).join('')}</g><path d="M40 110 q160 -60 320 0" fill="none" stroke="L" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 14"/>`,
 sampler:`<g stroke="L" stroke-width="4">${Array.from({length:16},(_,i)=>{const r=i>>2,c=i&3;return `<rect x="${70+c*68}" y="${110+r*68}" width="56" height="56" fill="${i===6?'A':'P'}"/>`}).join('')}</g>
  <g stroke="L" stroke-width="3" fill="none">${Array.from({length:16},(_,i)=>{const r=i>>2,c=i&3,x=70+c*68,y=138+r*68;return `<path d="M${x+8} ${y} l6 -${6+(i*7)%14} l6 ${12+(i*5)%16} l6 -${10+(i*3)%10} l6 ${8} l6 -4 l6 2"/>`}).join('')}</g>`,
 songmaker:`<g stroke="L" stroke-width="4">${[['drums',0,4],['bass',1,3],['melody',2,2],['texture',3,4]].map(([n,r,w],k)=>Array.from({length:w},(_,j)=>`<rect x="${130+j*60-(r===2?0:0)}" y="${110+r*80}" width="54" height="56" fill="${(r+j)%3?'P':'A'}"/>`).join('')).join('')}</g>
  <g fill="L" font-family="Jost" font-size="22" font-weight="500"><text x="40" y="145">drums</text><text x="40" y="225">bass</text><text x="40" y="305">tune</text><text x="40" y="385">pad</text></g><path d="M250 90 v330" stroke="A" stroke-width="5"/>`,
 jam:`<g fill="none" stroke="L" stroke-width="6">${[[120,170],[280,170],[120,330],[280,330]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="62" fill="${i===1?'A':'none'}"/>`).join('')}</g>
  <g fill="L" font-family="Jost" font-size="22" font-weight="500" text-anchor="middle"><text x="120" y="178">drums</text><text x="280" y="178">bass</text><text x="120" y="338">chords</text><text x="280" y="338">tune</text></g><path d="M40 450 h320" stroke="L" stroke-width="6"/><g fill="L">${[0,1,2,3].map(i=>`<rect x="${40+i*80}" y="436" width="8" height="28"/>`).join('')}</g>`,
 chop:`<path d="M30 250 ${Array.from({length:68},(_,i)=>`L${30+i*5} ${250+((i*37)%23-11)*(i%3?4:7)*(1-Math.abs(i-34)/40)}`).join(' ')}" fill="none" stroke="L" stroke-width="4"/>
  <g stroke="A" stroke-width="6">${[80,150,210,290].map(x=>`<path d="M${x} 110 v280"/>`).join('')}</g><g stroke="L" stroke-width="4" fill="P">${[0,1,2,3].map(i=>`<rect x="${50+i*80}" y="420" width="64" height="44" fill="${i===2?'A':'P'}"/>`).join('')}</g>`,
 fx:`<rect x="60" y="80" width="280" height="280" fill="none" stroke="L" stroke-width="6"/><path d="M60 220 h280 M200 80 v280" stroke="L" stroke-opacity=".3" stroke-width="3"/>
  <path d="M110 300 C 150 160, 230 330, 270 140" fill="none" stroke="L" stroke-width="5" stroke-dasharray="3 12" stroke-linecap="round"/><circle cx="270" cy="140" r="26" fill="A" stroke="L" stroke-width="5"/>
  <g fill="L" font-family="Jost" font-size="22" font-weight="500"><text x="60" y="410">bad signal</text><text x="60" y="450">scratched cd</text></g>`,
 hues:`${Array.from({length:8},(_,r)=>Array.from({length:8},(_,c)=>{const h=(r*24+c*9+((r*c)%5)*14)%360,l=35+((r+c)%4)*9;return `<rect x="${40+c*40}" y="${90+r*40}" width="40" height="40" fill="hsl(${h} 45% ${l}%)"/>`}).join('')).join('')}
  <rect x="40" y="90" width="320" height="320" fill="none" stroke="L" stroke-width="6"/><path d="M200 70 v360" stroke="P" stroke-width="6"/><path d="M40 460 h320" stroke="L" stroke-width="6"/><path d="M40 460 h160" stroke="A" stroke-width="10"/>`,
 song:`<g font-family="Dan Crane Display" font-size="40" fill="L">${['the beat.','the bass.','the chords.','the tune.','the song.'].map((s,i)=>`<text x="60" y="${120+i*72}" fill="${i===4?'A':'L'}">${s}</text>`).join('')}</g><path d="M40 90 v320" stroke="L" stroke-width="6"/>`};
// the cards: file, tool, category, tint, words, name (card names as on /crumbs/), and the share image name where a tool has its own
const P=[
 ['grey-sunday','greysunday','fun','#e6c1ad','the kettle. the bin. the letterbox.','grey sunday.'],
 ['facekit','facekit','fun','#e0b096','wink. kick. open. hi-hat.','facekit.'],
 ['voice-maker','voice','fun','#ebcab5','record anything. play it in key.','ooh.'],
 ['melody-doodle','doodle','fun','#e5b9a3','draw a line. hear a tune.','melody doodle.'],
 ['postcard','postcard','fun','#ddb59b','golden. sparse. wide open.','postcard.'],
 ['tape-machine','tape','fun','#dcad94','cassette. vinyl. wax.','1925.'],
 ['theremin','theremin','fun','#e9bea7','higher. louder. pinch to hold.','hand theremin.','og-theremin'],
 ['colours','colours','fun','#e3b49e','reds. bass. greens. marimba.','colours.','og-colours'],
 ['wobble','wobble','fun','#ecd0bd','tip it. tilt it. shake it.','wobble.','og-wobble'],
 ['beatbox','beatbox','fun','#dea990','boots. kick. cats. snare.','beatbox.','og-beatbox'],
 ['drum-machine','drums','music','#7f3b27','tap the squares. press play.','drum machine.'],
 ['bass-maker','bass','music','#8c4630','warm. round. low.','bass maker.'],
 ['pad-maker','pads','music','#844131','big, soft chords under your fingers.','soft chords.'],
 ['sampler','sampler','music','#77382a','your sounds. sixteen pads.','sampler.'],
 ['song-maker','songmaker','music','#8a4a36','a whole song in a minute.','tiny song.'],
 ['jam-room','jam','music','#7a4130','your crumbs, playing together.','the band.'],
 ['chop','chop','mangle','#9aa694','chop it. flip it.','flip.'],
 ['effects-pad','fx','mangle','#8f9ea4','the bad signal. the power cut.','next door\'s party.'],
 ['hues','hues','mangle','#a7b2a6','a song, painted.','hues.','og-hues'],
 [null,'song','song','#231a15','five steps. a whole song.','make a song.','og-song']];
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
function page(p,w,h){const [file,tool,cat,tint,words,name]=p;const f=cat==='song'?{fg:PAPER,line:PAPER,acc:SALMON,lit:SALMON}:FAM[cat];
 let svg=(D[tool]||"").replace(/"L"/g,`"${f.line}"`).replace(/"A"/g,`"${f.acc}"`).replace(/"P"/g,`"${f.lit}"`).replace(/"B"/g,`"${tint}"`);
 const photo=tool==='postcard'?`<div class="ph" style="background-image:url(${HOST}/postcard/places/field.jpg)"></div>`:'';
 const pw=Math.round(w*.5),u=h/500;
 return `<!doctype html><html><head><style>
@font-face{font-family:"Dan Crane Display";src:url(${HOST}/fonts/dan-crane-display.woff2) format("woff2");unicode-range:U+0020-0021,U+0027,U+002C-002E,U+003A-003B,U+0041-005A,U+0061-007A}
@font-face{font-family:Jost;src:url(${HOST}/ident/fonts/jost.woff2) format("woff2");font-weight:100 900}
html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${tint};color:${f.fg};font-family:Jost}
.pan{position:absolute;left:0;top:0;width:${pw}px;height:${h}px;border-right:${Math.max(2,2*u)}px solid ${f.fg}}
.pan svg{width:100%;height:100%;display:block}.ph{position:absolute;inset:0;background-size:cover;background-position:center}
.tx{position:absolute;left:${pw+40*u}px;right:${36*u}px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center}
.w{font-family:"Dan Crane Display",Jost;font-size:${(words.length>28?36:44)*u}px;line-height:1.04;letter-spacing:-.01em;margin:0}
.n{font-family:"Dan Crane Display",Jost;font-size:${26*u}px;margin:${22*u}px 0 0;color:${f.fg}}
.mark{position:absolute;right:${32*u}px;bottom:${22*u}px;font:500 ${Math.max(12,16*u)}px Jost;letter-spacing:.02em;opacity:.9}
.chip{position:absolute;left:${pw+40*u}px;top:${32*u}px;width:${16*u}px;height:${16*u}px;background:${f.acc==PAPER?INK:f.acc}}
</style></head><body><div class="pan">${photo}${tool==='postcard'?'':`<svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid meet">${svg}</svg>`}</div>
<div class="chip"></div><div class="tx"><p class="w">${esc(words)}</p><p class="n">${esc(name)}</p></div><div class="mark">crumbs. by dan crane</div></body></html>`}
(async()=>{const b=await chromium.launch();const pg=await b.newPage();await pg.goto(HOST+'/robots.txt');// same origin as the fonts
 const only=process.argv.slice(2);
 for(const p of P){if(only.length&&!only.includes(p[1]))continue;
  const outs=[];if(p[0])outs.push([800,500,'img/make/'+p[0]+'.jpg'],[480,300,'img/make/'+p[0]+'-480.jpg']);if(p[6])outs.push([1200,630,'img/og/'+p[6]+'.jpg']);
  for(const [w,h,f] of outs){await pg.setViewportSize({width:w,height:h});await pg.setContent(page(p,w,h));await pg.evaluate(async()=>{await document.fonts.load('40px "Dan Crane Display"');await document.fonts.load('500 20px Jost');await document.fonts.ready});await pg.waitForTimeout(60);
   await pg.screenshot({path:path.join(ROOT,f),type:'jpeg',quality:86});console.log('wrote',f)}}
 await b.close()})();
module.exports={P};
