// how dep. and ident. treat a take. no browser needed: node stage/tests/take.test.js. take. itself is tested in stitch/tests/take.e2e.js
const fs=require('fs'),path=require('path');
const R=p=>fs.readFileSync(path.join(__dirname,'..','..',p),'utf8');
const res=[];const t=(n,ok,got)=>{res.push(!!ok);console.log((ok?'pass ':'FAIL ')+n+(got!==undefined&&!ok?': '+JSON.stringify(got).slice(0,300):''))};
const dep=R('stage/index.html'),ident=R('ident/index.html');
t('ident.: end card, caption, alt text and print credits from the take',/function endCard\(t\)\{if\(!endOn\(\)/.test(ident)&&/tkStr\('caption'\)/.test(ident)&&/tkStr\('altText'\)/.test(ident)&&/id="takePrint"/.test(ident)&&/@page\{size:A4;margin:18mm\}/.test(ident));
t('ident.: the worked hook starts the chorus of the next make five',/const wh=workedHook\(\);if\(wh!=null\)sug\.chorus=wh;/.test(ident));
const userCopy=ident.replace(/\/\*[\s\S]*?\*\//g,'');
t('ident.: no instagram, tiktok or youtube in what it shows',!/instagram|tiktok|youtube lyric|> ?youtube</i.test(userCopy)&&/keep clear of the buttons\./.test(ident)&&/social media safe area\./.test(ident));
t('dep. opens a song from a link, never over a show picking up mid-song',/get\('song'\);if\(hs\)\{try\{history\.replaceState.{0,80}if\(songs\.has\(hs\)&&!\(r&&r\.play/.test(dep));
// dep.: ways in, never while a song plays, not gated
const toTake=(dep.match(/function toTake\(h\)\{[^}]*\}/)||[''])[0];
t('dep. opens take. from home and from the song, waiting while a song plays',/id="takeBtn"/.test(dep)&&/if\(at\.play\)return toast/.test(toTake));
t('no tier gate on the way in',!/upgrade(?!needed)|unlock|\bpro\b/i.test(toTake+(dep.match(/<div class="bar" id="takeIn">.*<\/div>/)||[''])[0]));
t('dep. keeps the take reference if a dep. tab is open',/t==='take-sent'\)takeSent/.test(dep)&&/dep-take-sent/.test(dep));
// ident.: a take is its own entry; the look and footage are not touched
t('ident. reads takes and opens one from the link',/indexedDB\.open\('dep-take',1\)/.test(ident)&&/take=\(\[\^&\]\+\)/.test(ident)&&/takeLoad/.test(ident));
t('ident. never writes dep.\'s store',!/depDb\(\)[\s\S]{0,200}readwrite/.test(ident)&&!/transaction\('songs','readwrite'\)/.test(ident));
t('ident.: the take\'s video is the picture only while it is open',/if\(TKON\(\)\)\{const src=vidFrame\|\|TK\.el/.test(ident)&&/const vidAud=\(\)=>!TKON\(\)&&/.test(ident));
t('ident.: chosen sound from anchor + nudge, the live take with its own sound',/off:-n,gain:1,norm:true/.test(ident)&&/off:CT\.cs,gain:1,norm:true/.test(ident));
const bad=res.filter(x=>!x).length;console.log('\n'+(res.length-bad)+'/'+res.length+' pass');process.exit(bad?1:0);
