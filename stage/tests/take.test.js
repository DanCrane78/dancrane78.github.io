// checks for take. in dep. that need no browser. run from the site's folder: bun stage/tests/take.test.js
const fs=require('fs'),path=require('path'),{execSync}=require('child_process');
const R=p=>fs.readFileSync(path.join(__dirname,'..','..',p),'utf8');
const res=[];const t=(n,ok,got)=>{res.push(!!ok);console.log((ok?'pass ':'FAIL ')+n+(got!==undefined&&!ok?': '+JSON.stringify(got).slice(0,300):''))};
const app=R('stage/take-src/src/App.tsx'),proto=R('stage/take-src/prototype/client/src/App.tsx'),keep=R('stage/take-src/src/keep.ts'),built=R('stage/take.js'),dep=R('stage/index.html'),ident=R('ident/index.html'),sw=R('studio-sw.js'),page=R('stage/take.html');
// the prototype is kept exactly as it came, beside the merged copy
t('the prototype source is kept as it came',/\nimport \{ SafeAreaTopScrim \} from "@hatch\/space-sdk\/client";/.test(proto)&&/buildMergePack/.test(proto)&&proto.trimEnd().split('\n').length===2673&&/the little extras\./.test(proto),proto.trimEnd().split('\n').length);
// the merged copy: only the allowed changes
t('the shell import is swapped for the site\'s safe-area strip, nothing else from the shell',/from "\.\/safeArea"/.test(app)&&!/@hatch/.test(app)&&!/@hatch/.test(built));
t('the merge pack export seam is out (the one allowed deletion)',!/mergePack|share merge pack|take it with you/i.test(app)&&!/merge pack/.test(built));
t('the dep. file/paste pull is replaced by the song record',!/onDepFile|pasteDepWords|add dep\. song file/.test(app)&&/pullFromDep/.test(app)&&/depSong\(/.test(app));
const keepTerms=['parseDepWords','applyDepWords','lineAtSongTime','buildHandoff','take-ident-handoff','buildLrc','buildPack','syncPreviewAudio','overrideRef','startCamera','beginRecording','echoCancellation: false','video/webm;codecs=vp9,opus','record take.','counting in… ','next line.','share / save video.','save ident pack.','save .lrc.','save ident handoff.','copy pack.','keep words, drop dep. timings.','start song 2s before this line.','autocue · dep. · ','first line in ','live take.','original song.','no nudge.','tap lines in.','clear timings.','back to last take.','or add a video you already filmed.'];
const miss=keepTerms.filter(x=>!app.includes(x));t('everything else in the prototype is still there',miss.length===0,miss);
const takeV1=/localStorage\.setItem\(\s*STORE_KEY/.test(app)&&/const STORE_KEY = "take-v1";/.test(app);t('take-v1 is still the key, written as before, with one field added',takeV1&&/depSong: depSongId/.test(app));
t('timed words are never replaced without a look and a yes, and the old words are kept',/setPendingPull\(pull\)/.test(app)&&/keepBefore\(wordsNow\(\)\)/.test(app)&&/take-v1-before/.test(app)&&/put the previous words back\./.test(app));
// the little extras, kept; print credits. is the one label/handler swap
const extras=['the little extras.','written by.','produced by.','featuring.','release link.','share credits.','copy credits.','make caption.','copy caption.','make alt text.','copy alt text.','save captions (.srt).','this one worked.','save song pack.','restore song pack.','kept-set-song-pack','buildSrt','endCard'];
const missX=extras.filter(x=>!app.includes(x));t('the little extras are all there',missX.length===0,missX);
t('print credits. prints on Dan\'s site',/print credits\./.test(app)&&!/>\s*credits sheet\.\s*</.test(app)&&/setExtrasOpen\(true\);\s*window\.setTimeout\(\(\) => window\.print\(\)/.test(app)&&/@page \{\s*size: A4;\s*margin: 18mm;/.test(R('stage/take-src/src/theme.css')));
t('a song pack restore keeps the words before it',/keepBefore\(wordsNow\(\)\);\s*applyDepWords\(dep\);/.test(app));
t('credits and the release link ride on the song record, an empty field never wiping one',/credits\[k\]\.trim\(\) \|\| \(typeof was\[k\]/.test(keep)&&/sg\.credits=f\.credits/.test(dep)&&/\}, credits, releaseLink\);/.test(app));
t('ident.: end card, caption, alt text and print credits from the take',/function endCard\(t\)\{if\(!endOn\(\)/.test(ident)&&/tkStr\('caption'\)/.test(ident)&&/tkStr\('altText'\)/.test(ident)&&/id="takePrint"/.test(ident)&&/@page\{size:A4;margin:18mm\}/.test(ident));
t('ident.: the worked hook starts the chorus of the next make five',/const wh=workedHook\(\);if\(wh!=null\)sug\.chorus=wh;/.test(ident));
// kept set. alignment: wording, open in ident., the hub
const hub=R('stage/kept-set.html');
const userCopy=ident.replace(/\/\*[\s\S]*?\*\//g,'');
t('ident.: no instagram, tiktok or youtube in what it shows',!/instagram|tiktok|youtube lyric|> ?youtube</i.test(userCopy)&&/keep clear of the buttons\./.test(ident)&&/social media safe area\./.test(ident));
t('take.: open in ident. before and after the take',(app.match(/open in ident\./g)||[]).length>=2&&/const openInIdent = async/.test(app)&&/"\/ident\/#song=" \+ encodeURIComponent\(depSongId\)/.test(app));
t('hub: direct link only, noindex, four rooms, no visit counter, offline',/<meta name="robots" content="noindex, nofollow">/.test(hub)&&(hub.match(/class="rooms"[\s\S]*?<\/nav>/)||[''])[0].split('<a ').length===5&&!/stats\.js/.test(hub)&&/'\/stage\/kept-set\.html'/.test(sw));
t('hub: reads dep.\'s songs with dep.\'s own store setup and writes nothing',/indexedDB\.open\('dc-stage',1\)/.test(hub)&&!/readwrite|\.put\(|\.delete\(/.test(hub));
t('dep. opens a song from a link, never over a show picking up mid-song',/get\('song'\);if\(hs\)\{try\{history\.replaceState.{0,80}if\(songs\.has\(hs\)&&!\(r&&r\.play/.test(dep));
// nothing leaves the device
const net=/\bfetch\(|XMLHttpRequest|sendBeacon|new WebSocket|EventSource\(/;t('no network calls in take.',!net.test(app)&&!net.test(keep)&&!net.test(built.replace(/https:\/\/react\.dev\/errors\/[^"' ]*/g,'')));
// dep.'s song record: the take reference only
t('the only writes to a dep. song are the take reference and the credits with the release link',(keep.match(/\.put\(/g)||[]).length===2&&/const next: DepSong = ref \? \{ \.\.\.sg, take: ref \} : \{ \.\.\.sg \};/.test(keep)&&/if \(!ref && !adds\) return;/.test(keep)&&/s\.put\(next\)/.test(keep)&&!/next\.(lines|name|bpm|dur|sections)\b/.test(keep)&&!/"audio", ?"readwrite"|"sets", ?"readwrite"/.test(keep));
t('ident.\'s finished song is read, never written',!/"dep-clips"[\s\S]{0,400}readwrite/.test(keep.slice(keep.indexOf('identOriginal'))));
// dep.: ways in, never while a song plays, not gated
const toTake=(dep.match(/function toTake\(h\)\{[^}]*\}/)||[''])[0];
t('dep. opens take. from home and from the song, waiting while a song plays',/id="takeHome"/.test(dep)&&/id="takeBtn"/.test(dep)&&/if\(at\.play\)return toast/.test(toTake));
t('no tier gate on the way in',!/upgrade(?!needed)|unlock|\bpro\b/i.test(toTake+(dep.match(/<div class="bar" id="takeIn">.*<\/div>/)||[''])[0]));
t('dep. keeps the take reference if a dep. tab is open',/t==='take-sent'\)takeSent/.test(dep)&&/dep-take-sent/.test(dep));
// ident.: a take is its own entry; the look and footage are not touched
t('ident. reads takes and opens one from the link',/indexedDB\.open\('dep-take',1\)/.test(ident)&&/take=\(\[\^&\]\+\)/.test(ident)&&/takeLoad/.test(ident));
t('ident. never writes dep.\'s store',!/depDb\(\)[\s\S]{0,200}readwrite/.test(ident)&&!/transaction\('songs','readwrite'\)/.test(ident));
t('ident.: the take\'s video is the picture only while it is open',/if\(TKON\(\)\)\{const src=vidFrame\|\|TK\.el/.test(ident)&&/const vidAud=\(\)=>!TKON\(\)&&/.test(ident));
t('ident.: chosen sound from anchor + nudge, the live take with its own sound',/off:-n,gain:1,norm:true/.test(ident)&&/off:CT\.cs,gain:1,norm:true/.test(ident));
// the page, offline
t('take.html loads the built files, titled take. in dep.',/<title>take\. in dep\.<\/title>/.test(page)&&/\/stage\/take\.js/.test(page)&&/\/stage\/take\.css/.test(page));
t('take. is in the offline cache, and the cache is bumped',/'\/stage\/take\.html','\/stage\/take\.js','\/stage\/take\.css'/.test(sw)&&/dc-studio-v101/.test(sw));
// the built files are the source as it is now
const tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'take-'));const src=path.join(__dirname,'..','take-src');
try{execSync(`bun build src/main.tsx --outfile ${tmp}/take.js --minify --target browser --define process.env.NODE_ENV='"production"' && npx tailwindcss -i src/theme.css -o ${tmp}/take.css --minify`,{cwd:src,stdio:'pipe'});
 t('the built take.js and take.css are current with the source',fs.readFileSync(path.join(tmp,'take.js'),'utf8')===built&&fs.readFileSync(path.join(tmp,'take.css'),'utf8')===R('stage/take.css'))}catch(e){t('the built files could be rebuilt to compare',false,String(e.stderr||e).slice(0,200))}
const bad=res.filter(x=>!x).length;console.log('\n'+(res.length-bad)+'/'+res.length+' pass');process.exit(bad?1:0);
