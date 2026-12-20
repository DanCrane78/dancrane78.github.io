// unit tests for dep's dormant tiers: the block between /*@tiers-begin*/ and /*@tiers-end*/ in stage/index.html, run on its own
// run: node stage/tests/tiers.test.js stage/index.html
const fs=require('fs');const src=fs.readFileSync(process.argv[2],'utf8');const m=src.match(/\/\*@tiers-begin\*\/([\s\S]*?)\/\*@tiers-end\*\//);
const {tiersActive,TIERS}=new Function(m[1]+';return{tiersActive,TIERS}')();
const mem=()=>{const d={};return{getItem:k=>k in d?d[k]:null,setItem:(k,v)=>{d[k]=String(v)},d}};
const songs=n=>Array.from({length:n},(_,i)=>({id:'s'+i,name:'song '+i}));const sets=n=>Array.from({length:n},(_,i)=>({id:'t'+i,items:[]}));
const on=(o={})=>({active:true,tier:'free',songs:[],sets:[],live:false,...o});
const res=[];const t=(name,got,ok)=>res.push([name,JSON.stringify(got),!!ok]);
t('shipped switched off: tiersActive is false',tiersActive,tiersActive===false);
// off: everything goes, never a prompt
{const g=TIERS.gate('song',5,{...on({songs:songs(200),sets:sets(50)}),active:false}),h=TIERS.gate('set',1,{...on({sets:sets(50)}),active:false});t('off: 200 songs, adding 5 more: all go, no prompt',g,g.allow===5&&!g.ask);t('off: 50 sets, adding one more: goes, no prompt',h,h.allow===1&&!h.ask)}
// songs
{const a=TIERS.gate('song',1,on({songs:songs(14)})),b=TIERS.gate('song',1,on({songs:songs(15)}));t('the 15th song is added, no prompt',a,a.allow===1&&!a.ask);t('the 16th song asks, and is not added',b,b.allow===0&&b.ask)}
{const g=TIERS.gate('song',4,on({songs:songs(13)}));t('4 files with 13 songs: 2 go in, then it asks',g,g.allow===2&&g.ask)}
// sets
{const a=TIERS.gate('set',1,on({sets:sets(1)})),b=TIERS.gate('set',1,on({sets:sets(2)}));t('the 2nd set is made, no prompt',a,a.allow===1&&!a.ask);t('the 3rd set asks, and is not made',b,b.allow===0&&b.ask)}
// the same song in two sets counts once (the library holds it once; a list with it twice still counts one)
{const lib=songs(15);const n=TIERS.songCount([...lib,lib[3]]);t('the same song in two sets counts once (15 songs, one in two sets)',n,n===15&&TIERS.gate('song',1,on({songs:[...lib,lib[3]]})).ask)}
{const lib=songs(14);const n=TIERS.songCount([...lib,lib[0],lib[0]]);t('14 songs, one listed three times: 14, room for one more',n,n===14&&TIERS.room('song',on({songs:[...lib,lib[0],lib[0]]}))===1)}
// demo excluded
{const lib=[...songs(15),{id:'demo1',demo:true}];t('the demo song never counts (15 songs + the demo = 15)',TIERS.songCount(lib),TIERS.songCount(lib)===15);
 const lib2=[...songs(14),{id:'demo1',demo:true}],g=TIERS.gate('song',1,on({songs:lib2}));t('14 songs + the demo: the next song still goes in',g,g.allow===1&&!g.ask)}
// system / backup sets excluded
{const st=[...sets(2),{id:'b',kind:'opened',items:[]},{id:'c',kind:'system',items:[]}];t('sets opened from a backup or system sets never count (2 + 2 of those = 2)',TIERS.setCount(st),TIERS.setCount(st)===2);
 const g=TIERS.gate('set',1,on({sets:[sets(1)[0],{id:'b',kind:'opened',items:[]}]}));t('1 set + 1 opened from a backup: a 2nd set is still allowed',g,g.allow===1&&!g.ask)}
// restore over the limit: the gate is only asked on adding; a library of 40 has no other limit, and room is 0, not negative
{const st=on({songs:songs(40),sets:sets(6)});t('restored over the limit (40 songs, 6 sets): nothing else is limited; adding asks; room is 0',[TIERS.room('song',st),TIERS.room('set',st)],TIERS.room('song',st)===0&&TIERS.room('set',st)===0&&TIERS.gate('song',1,st).ask)}
// delete frees a slot
{const lib=songs(15);t('full at 15: asks',TIERS.gate('song',1,on({songs:lib})).ask,TIERS.gate('song',1,on({songs:lib})).ask);const g=TIERS.gate('song',1,on({songs:lib.slice(1)}));t('delete one: the next song goes in',g,g.allow===1&&!g.ask);
 const g2=TIERS.gate('set',1,on({sets:sets(1)}));t('delete a set (2 to 1): a new set is allowed',g2,g2.allow===1&&!g2.ask)}
// never at a gig, never when unlocked
{const g=TIERS.gate('song',1,on({songs:songs(30),live:true}));t('on stage, playing or on air: never gated',g,g.allow===1&&!g.ask);
 const u=TIERS.gate('set',3,on({sets:sets(9),tier:'unlocked'}));t('unlocked: never gated',u,u.allow===3&&!u.ask)}
// copy
t('song prompt copy',TIERS.COPY.song,TIERS.COPY.song==="that's 15 songs. dep. free covers a whole first gig. unlock once for your whole repertoire. no subscription.");
t('buttons',[TIERS.COPY.yes,TIERS.COPY.no],TIERS.COPY.yes==='unlock.'&&TIERS.COPY.no==='not now.');
t('no price, no checkout link',TIERS.UNLOCK_URL,TIERS.UNLOCK_URL===null&&!/[$£€]\s?\d|\d+\.\d\d/.test(m[1]));
// entitlement
(async()=>{const s=mem();t('nothing stored: free',TIERS.readEnt(s),TIERS.readEnt(s).tier==='free'&&!Object.keys(s.d).length);
 s.setItem(TIERS.ENT_KEY,'junk');t('junk stored: free',TIERS.readEnt(s).tier,TIERS.readEnt(s).tier==='free');
 TIERS.writeEnt(s,{tier:'unlocked'});t('unlocked kept on the device',TIERS.readEnt(s).tier,TIERS.readEnt(s).tier==='unlocked');
 const s2=mem();let r=await TIERS.verifyLicence('anything',s2);t('licence check with no verifier: not ok, nothing stored',r,!r.ok&&TIERS.readEnt(s2).tier==='free');
 TIERS.setVerifier(async k=>({ok:k==='good'}));r=await TIERS.verifyLicence('bad',s2);t('a verifier that says no: still free',r,!r.ok&&TIERS.readEnt(s2).tier==='free');
 r=await TIERS.verifyLicence('good',s2);t('a verifier that says yes: unlocked',r,r.ok&&TIERS.readEnt(s2).tier==='unlocked');
 TIERS.setVerifier(async()=>{throw new Error('x')});r=await TIERS.verifyLicence('good',mem());t('a verifier that fails: not ok',r,!r.ok);
 t('no network in the block (fetch, xhr, websocket, beacon)',null,!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource/.test(m[1]));
 let ok=0;for(const x of res){console.log((x[2]?'pass ':'FAIL ')+x[0]+': '+x[1]);if(x[2])ok++}console.log(ok+'/'+res.length+' pass')})();
