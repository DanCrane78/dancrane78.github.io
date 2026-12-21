// unit and static tests for draft. in dep. run from the site's folder: bun stage/tests/draft.test.js
// (bun, because it reads the TypeScript source in stage/draft-src directly)
const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..');
const {planWords,bodyFromSong,isSectionMarker}=require(ROOT+'/stage/draft-src/src/dep.ts');
const {oldBody}=require(ROOT+'/stage/draft-src/src/localApi.ts');
const res=[];const t=(n,ok,got)=>{res.push(!!ok);console.log((ok?'pass ':'FAIL ')+n+(ok||got===undefined?'':': '+JSON.stringify(got)))};
const J=JSON.stringify;

// the pad into dep.'s lines
const old=[{t:1,x:'first line',w:'a',wt:[1,1.4]},{t:3,x:'second line',w:'b',wt:null},{t:5,x:'',w:'',wt:null},{t:6,x:'[breath] third',w:'',wt:[6.2]}];
let p=planWords('[verse 8 bars]\n1: first line\n2: second line\n\n[breath] third',old);
t('the same words: nothing changes, times and word times kept',p.same&&p.kept===3&&p.fresh===0&&J(p.lines.map(l=>[l.t,l.x,l.w,l.wt]))===J([[1,'first line','a',[1,1.4]],[3,'second line','b',null],[null,'','',null],[6,'[breath] third','',[6.2]]]),p);
p=planWords('1: first line\n2: second line changed\n\nnew one',old);
t('a changed line goes on untimed; a line not in the pad comes off',p.kept===1&&p.fresh===2&&J(p.added)===J(['2: second line changed','new one'])&&J(p.gone)===J(['2: second line','[breath] third'])&&p.lines[1].t===null,p);
p=planWords('2: first line',old);t('who says it counts: 2: is not 1:',p.kept===0&&p.fresh===1,p);
p=planWords('first line',[{t:1,x:'first line',w:'',wt:[1,2,3]}]);t('word times that no longer fit the words are dropped',p.lines[0].t===1&&p.lines[0].wt===null,p.lines);
p=planWords('\n\n[chorus]\n\nhello\n\n\nthere\n\n',[]);t('blank lines: no gap at the start or end, one between',J(p.lines.map(l=>l.x))===J(['hello','','there']),p.lines);
t('section markers are structure; stage notes on their own line are words',isSectionMarker('[verse]')&&isSectionMarker('[chorus 8 bars]')&&isSectionMarker('[instrumental 4 bars]')&&isSectionMarker('[ Bridge ]')&&!isSectionMarker('[breath]')&&!isSectionMarker('[hands up]')&&!isSectionMarker('[verse] go'));
p=planWords('[hands up]\nhi',[]);t('[hands up] alone goes on the song as a line',J(p.lines.map(l=>l.x))===J(['[hands up]','hi']));

// a dep. song into the pad
const sg={id:'s',name:'s',lines:[{t:0.5,x:'one',w:'a'},{t:2,x:'two',w:'ab'},{t:4,x:'',w:''},{t:9,x:'three',w:''},{t:null,x:'four',w:'b'}],sections:[{t:0,n:'Verse'},{t:8,n:'chorus'},{t:20,n:'outro'}]};
const b=bodyFromSong(sg);
t('a song as a pad: sections as markers, who says it, gaps',b==='[verse]\n1: one\n1+2: two\n\n[chorus]\nthree\n2: four',b);
t('and back again it is the same song',planWords(b,sg.lines).same,planWords(b,sg.lines));
t('a song with no words is an empty pad',bodyFromSong({id:'x',name:'x'})==='');

// carrying over the earlier draft. page
t('an old draft: the chosen version of each line, who says it, one gap',oldBody({id:'o',lines:[{vs:['a','a2'],cur:1,w:'a'},{vs:['']},{vs:['']},{vs:['b'],cur:0,w:'ab'},{vs:['c'],cur:7}]})==='1: a2\n\n1+2: b\nc');

// static: no tiers, no network, nothing gated
const src=['App.tsx','dep.ts','localApi.ts','DepWords.tsx','main.tsx','tempo.ts'].map(f=>fs.readFileSync(ROOT+'/stage/draft-src/src/'+f,'utf8')).join('\n');
t('draft. has no tiers, unlock or prices',!/tier|unlock|upgrade(?!needed)|£\d|€\d|\$\d+\.\d\d/i.test(src));
t('draft. sends nothing: no fetch, xhr, beacon or socket',!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/.test(src));
t('the merge pack builder did not travel',!/mergePack/.test(src));
const dep=fs.readFileSync(ROOT+'/stage/index.html','utf8');
const fn=n=>{const i=dep.indexOf('function '+n+'(');return i<0?'':dep.slice(i,dep.indexOf('\n',i))};
t('dep.: the ways into draft. are not gated, and wait for a playing song',/draftHome/.test(dep)&&/draftSet/.test(dep)&&/id="draftBtn"/.test(dep)&&/id=\\"pgWrite\\"|id="pgWrite"/.test(dep)&&!/tier/.test(fn('toDraft')+fn('draftDemo'))&&/at\.play/.test(fn('toDraft')));
t('dep.: words from draft. are taken ungated, and never under a playing song',!/tier/.test(fn('draftWords'))&&/at\.play&&at\.id===id/.test(fn('draftWords')));
t('dep.: the old hand-off still goes through the dormant gate',/tiersActive&&!tierTake\('song'/.test(dep.slice(dep.indexOf('async function takeDraft'),dep.indexOf('async function takeDraft')+2000)));
const built=fs.readFileSync(ROOT+'/stage/draft.js','utf8');
t('the built page is current with its source (has the dep. bridge in it)',/dep-draft-pad/.test(built)&&/draft-words/.test(built)&&!/merge pack/.test(built));
const bad=res.filter(x=>!x).length;console.log('\n'+(res.length-bad)+'/'+res.length+' pass');process.exit(bad?1:0);
