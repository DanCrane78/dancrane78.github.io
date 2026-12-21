// unit tests for draft. (stage/draft.html): the block between /*@draft-begin*/ and /*@draft-end*/, run on its own,
// checked against dep's own word parsing (taken from stage/index.html) so what draft sends is what dep reads.
// run: node stage/tests/draft.test.js stage/draft.html stage/index.html
const fs=require('fs');const src=fs.readFileSync(process.argv[2]||'stage/draft.html','utf8'),depSrc=fs.readFileSync(process.argv[3]||'stage/index.html','utf8');
const m=src.match(/\/\*@draft-begin\*\/([\s\S]*?)\/\*@draft-end\*\//);const D=new Function(m[1]+';return DRAFT')();
// dep's words code, as dep runs it: WHO, whoOf, parseWords, wordsText, tokens, nWords, toLrc, fromLrc
const dw=depSrc.slice(depSrc.indexOf('const WHO=/^'),depSrc.indexOf('/* subtitles (.srt, .vtt)'));
const DEP=new Function(dw+';return{parseWords,wordsText,toLrc,fromLrc,nWords}')();
const res=[];const t=(name,got,ok)=>res.push([name,JSON.stringify(got),!!ok]);const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// syllables
{const c=D.sylLine('lights down low and the room goes quiet');t('syllables: "lights down low and the room goes quiet" is 9',c,c===9)}
{const w={beautiful:3,table:2,wanted:2,piano:3,fire:1,the:1,microphone:3,everything:3,crowd:1,'2':1,'7':2,"don't":1,rhythm:1};const got={};let ok=true;for(const k in w){got[k]=D.syl(k);if(got[k]!==w[k])ok=false}t('syllables of single words',got,ok)}
t('stage notes in brackets are not counted',D.sylLine('[breath] one two'),D.sylLine('[breath] one two')===2);
t('an empty line counts 0',D.sylLine('   '),D.sylLine('   ')===0);
// rhyme keys
{const groups=[['night','light','bite','write','tonight'],['day','say','they','weigh','play'],['loud','crowd','proud'],['go','flow','show','know','slow'],['bars','stars','cars'],['beat','street','feet','heat']];
 const bad=[];for(const g of groups){const k=D.rhymeKey(g[0]);for(const w of g)if(D.rhymeKey(w)!==k)bad.push(w+':'+D.rhymeKey(w)+'≠'+k)}t('rhyme keys group the obvious rhymes',bad,!bad.length)}
{const pairs=[['night','day'],['loud','go'],['cat','night'],['beat','bars']];const bad=pairs.filter(([a,b])=>D.rhymeKey(a)===D.rhymeKey(b));t('and keep apart words that don\'t rhyme',bad,!bad.length)}
{const s=D.scheme(['out in the night','under the light','every day','watch me play','no rhyme here']);t('rhyme scheme letters: a a b b and none',s,eq(s,['a','a','b','b','']))}
{const own=['light','grey','fight'];const copy=own.slice();const r=D.ideas('night',own);t('rhyme ideas: your own words first, the list after, nothing changed',r.mine,eq(r.mine,['light','fight'])&&r.more.includes('bright')&&!r.more.includes('night')&&eq(own,copy))}
t('rhyme ideas for an empty word: none',D.ideas('',[]).more,!D.ideas('',[]).more.length);
// the bar grid
{const d={bpm:120,off:.5,beats:4};const got=[D.barLen(d),D.barOf(d,.4),D.barOf(d,.5),D.barOf(d,2.49),D.barOf(d,2.5),D.barStart(d,3)];t('bars at 120 bpm, first beat at 0.5 s',got,eq(got,[2,0,1,1,2,4.5]))}
{const d={bpm:90,off:0,beats:3};t('three beats in a bar at 90 bpm: 2 s a bar',D.barLen(d),D.barLen(d)===2)}
{const d={bpm:120,off:0,beats:4};const a=D.loopTimes(d,2,3,100),b=D.loopTimes(d,5,9,15);t('loop bars 2–3 is 2 s to 6 s; a loop past the end stops at the end',[a,b],eq(a,[2,6])&&eq(b,[8,15]))}
{const d={bpm:120,off:0,beats:4};const b=D.beatPos(d,5.1);t('where we are: 5.1 s is bar 3 beat 3',b,b.bar===3&&b.beat===3)}
{const d={bpm:120,off:0,beats:4,sections:[]};const ps=D.parts(d,20);t('no parts of its own: blocks of 4 bars',ps.map(p=>p.n),eq(ps.map(p=>p.n),['bars 1–4','bars 5–8','bars 9–10'])&&ps[2].e===20)}
{const d={bpm:120,off:0,beats:4,sections:[{t:8,n:'hook'},{t:2,n:'verse'}]};const ps=D.parts(d,20);t('its own parts, in order, with the top before the first',ps.map(p=>p.n+'@'+p.t),eq(ps.map(p=>p.n),['top','verse','hook'])&&D.partAt(ps,9)===2&&D.partAt(ps,1)===0)}
// words in
{const ls=D.parseText('1: first line\n2: second\n\n\n1+2: [hands up] both\n\n');t('pasted words: who says it, one gap however many blank lines, none at the end',ls.map(l=>[l.w,D.text(l)]),eq(ls.map(l=>[l.w,D.text(l)]),[['a','first line'],['b','second'],['',''],['ab','[hands up] both']]))}
{const r=D.fromLrc('[ti:x]\n[00:01.50]1: one <00:01.50>two\n[00:03.00]2: three');t('a .lrc opens with its times and who',r,r.length===2&&r[0].t===1.5&&r[0].w==='a'&&r[0].x==='one two'&&r[1].w==='b')}
t('text that isn\'t a .lrc: null',D.fromLrc('just words'),D.fromLrc('just words')===null);
{const r=D.fromSrt('1\n00:00:01,000 --> 00:00:02,000\nhello\n\n2\n00:00:05,000 --> 00:00:06,000\nagain');t('subtitles: a pause of 2 s or more is a gap',r.map(x=>x.x),eq(r.map(x=>x.x),['hello','','again']))}
// words out: into dep's lines
const grid={bpm:120,off:0,beats:4};
{const d=D.newDoc({...grid,lines:[{x:'tapped one',t:1.234},{x:'only a bar',bar:3},{x:'nothing yet'},{x:''},{x:''},{x:'   '},{x:'after the gap',w:'b',t:9}]});
 const r=D.toDepLines(d,[]);t('tapped, from its bar, untimed; blank lines make one gap',[r.tapped,r.fromBar,r.untimed,r.lines.map(l=>[l.t,l.x])],r.tapped===2&&r.fromBar===1&&r.untimed===1&&eq(r.lines.map(l=>[l.t,l.x]),[[1.234,'tapped one'],[4,'only a bar'],[null,'nothing yet'],[null,''],[9,'after the gap']]));
 t('a line with no bar and no tap gets no made-up time',r.lines[2].t,r.lines[2].t===null);
 t('not ident-ready while a line has no time',r.ident,r.ident===false);
 const r2=D.toDepLines(d,[],{fill:false});t('without filling from bars, a bar-only line stays untimed',r2.fromBar,r2.fromBar===0&&r2.untimed===2);
 t('each line has only the fields dep keeps: t, x, w, wt',Object.keys(r.lines[0]),r.lines.every(l=>eq(Object.keys(l),['t','x','w','wt'])))}
{const d=D.newDoc({...grid,lines:[{x:'tapped late in bar 2',t:3.5},{x:'only bar 2',bar:2},{x:'only bar 3',bar:3}]});const r=D.toDepLines(d,[]);t('a bar-only line whose bar starts before the line above stays untimed, so nothing shows out of order',r.lines.map(l=>l.t),eq(r.lines.map(l=>l.t),[3.5,null,4])&&r.back===0)}
{const d=D.newDoc({...grid,lines:[{x:''},{x:'  '},{x:''}]});const r=D.toDepLines(d,[]);t('a draft of only blank lines sends nothing',r,r.said===0&&r.lines.length===0)}
{const old=[{t:2,x:'same words',w:'a',wt:[2,2.5]},{t:5,x:'changed words',w:'a',wt:[5,5.4]}];const d=D.newDoc({...grid,lines:[{x:'same words',w:'a'},{x:'new words now',w:'a'}]});
 const r=D.toDepLines(d,old);t('a line dep already has, word for word, keeps dep\'s time and word times',r.lines[0],r.lines[0].t===2&&eq(r.lines[0].wt,[2,2.5])&&r.kept===1)}
{const old=[{t:2,x:'same words',w:'a',wt:[2,2.5]}];const d=D.newDoc({...grid,lines:[{x:'same words',w:'b'}]});const r=D.toDepLines(d,old);t('the same words said by the other vocalist are a new line',r.kept,r.kept===0)}
{const d=D.newDoc({...grid,lines:[{x:'one two three',t:1,wt:[1,1.2,1.4]},{x:'four five',t:2,wt:[2,2.2,2.4]}]});const r=D.toDepLines(d,[]);t('word times go only where they still fit the words',r.lines.map(l=>l.wt),eq(r.lines[0].wt,[1,1.2,1.4])&&r.lines[1].wt===null)}
{const d=D.newDoc({...grid,lines:[{x:'later',t:5},{x:'earlier',t:2}]});const r=D.toDepLines(d,[]);t('lines out of time order are counted, so the page can say',r.back,r.back===1)}
{const d=D.newDoc({...grid,lines:[{vs:['first go','second go'],cur:1,t:1}]});const r=D.toDepLines(d,[]);t('versions: the one you\'re on is the one that goes',r.lines[0].x,r.lines[0].x==='second go')}
// round trips with dep's own code
const demoLike=[{t:5.333,x:'lights down low and the room goes quiet',w:'a',wt:[5.333,5.6,5.9,6.1,6.3,6.5,6.8,7.1]},{t:8,x:'one, two',w:'b',wt:null},{t:10.667,x:'',w:'',wt:null},{t:13.333,x:'[hands up] press play',w:'ab',wt:[13.333,13.7]}];
{const d=D.newDoc({...grid,bpm:90});d.lines=D.fromDepLines(demoLike,d);const r=D.toDepLines(d,demoLike);t('dep\'s words into draft and back, untouched: same times, words, who and word times',r.lines,eq(r.lines,demoLike))}
{const d=D.newDoc({...grid,bpm:90});d.lines=D.fromDepLines(demoLike,d);t('each of dep\'s lines lands in the bar it\'s said in',d.lines.map(l=>l.bar),eq(d.lines.map(l=>l.bar),[3,4,5,6]))}
{const d=D.newDoc({...grid,lines:[{x:'one two',w:'a',t:1,wt:[1,1.5]},{x:'three',w:'b',t:3},{x:'',t:4},{x:'[breath] four',w:'ab',t:5}]});const r=D.toDepLines(d,[]);
 const back=DEP.fromLrc(D.toLrc(r.lines,'x'));t('draft\'s .lrc, read by dep\'s own .lrc reader, gives the same lines',back,eq(back.filter(l=>l.x).map(l=>[l.t,l.x,l.w,l.wt]),r.lines.filter(l=>l.x).map(l=>[l.t,l.x,l.w,l.wt])))}
{const d=D.newDoc({...grid,lines:[{x:'one',w:'a'},{x:''},{x:'two',w:'b'},{x:'both',w:'ab'}]});const txt=D.toText(d);const back=DEP.parseWords(txt);t('draft\'s text, read by dep\'s own word reader, gives the same lines and who',DEP.wordsText(back),DEP.wordsText(back)==='1: one\n\n2: two\n1+2: both')}
// learn
{const h=D.hide('one two three [hey] four',1).filter(p=>p.s.trim()).map(p=>p.h);t('some gone: every other word, stage notes always shown',h,eq(h,[false,true,false,false,false])||eq(h,[false,true,false,true,false]))}
{const h=D.hide('one two',2);t('first letters keep the first letter',h.filter(p=>p.s.trim()).map(p=>p.first),eq(h.filter(p=>p.s.trim()).map(p=>p.first),['o','t']))}
{const h=D.hide('one two three',4).filter(p=>p.s.trim());t('from memory: all hidden',h.every(p=>p.h),h.every(p=>p.h))}
// undo
{const h=D.history(3);h.push('a');h.push('b');h.push('c');h.push('d');let u=[];let cur='e';for(let i=0;i<4;i++){const s=h.undo(cur);if(s==null)break;u.push(s);cur=s}t('undo goes back newest first, and keeps the last 3',u,eq(u,['d','c','b']))}
{const h=D.history();h.push('a');const s=h.undo('b');const r=h.redo(s);h.push('x');t('redo brings it back; a new change clears redo',[s,r,h.canRedo],s==='a'&&r==='b'&&!h.canRedo)}
{const h=D.history();h.push('a');h.push('a');const u1=h.undo('z'),u2=h.undo('a');t('the same snapshot twice is one undo',[u1,u2],u1==='a'&&u2===null)}
// a draft is always whole
{const d=D.normalize({bpm:'x',beats:9,lines:[{vs:['a','b'],cur:7,w:'zz',t:'no'},null],loop:{a:-3,b:-9}});t('a damaged draft is mended, not thrown away',d,d.bpm===90&&d.beats===4&&d.lines.length===2&&d.lines[0].cur===1&&d.lines[0].w===''&&d.lines[0].t===null&&d.loop.a===1&&d.loop.b===1)}
{const d=D.newDoc({});const s1=D.snap(d);d.lines.push(D.newLine({x:'hi'}));t('a snapshot changes with the lines',null,D.snap(d)!==s1)}
// the block and the page stay quiet and ungated
t('no network, storage or page in the pure block',null,!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|localStorage|indexedDB|document\.|window\./.test(m[1]));
t('draft. has no tiers, prompts to unlock, prices or checkout',null,!/tier|unlock|checkout|[£€]\s?\d|\$\s?\d+\.\d\d/i.test(src));
t('draft. uploads nothing: its only requests are its own page files',null,!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource/.test(src.replace(/<script src="[^"]+"[^>]*><\/script>/g,'')));
{const body=depSrc.slice(depSrc.indexOf('async function draftWords'),depSrc.indexOf('function draftCheck'));t('dep. takes words from draft. with no gate',null,body.length>50&&!/tier/i.test(body))}
{const body=depSrc.slice(depSrc.indexOf('async function takeDraft'),depSrc.indexOf('edId=sg.id;showTab(\'song\');paintSong();toast(sg.name'));t('a new song from draft. goes through the same dormant gate as any new song',null,/if\(tiersActive&&!tierTake\('song',\[1\]\)\.length\)return;/.test(body))}
{const body=depSrc.slice(depSrc.indexOf('async function draftWords'),depSrc.indexOf('function draftCheck'));t('dep. never changes the words of the song that\'s playing',null,/if\(at\.play&&at\.id===id\)\{draftWait\.add\(id\);return\}/.test(body))}
let ok=0;for(const x of res){console.log((x[2]?'pass ':'FAIL ')+x[0]+': '+x[1]);if(x[2])ok++}console.log(ok+'/'+res.length+' pass');process.exitCode=ok===res.length?0:1;
