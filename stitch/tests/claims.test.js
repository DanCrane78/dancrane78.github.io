// nobody says it's the best until people have proved it: docs/stitch-song/proof-gates.md
const {test}=require('node:test'),assert=require('assert'),fs=require('fs'),path=require('path'),ROOT=path.join(__dirname,'../..');
const PAGES=['stitch/index.html','stitch/evaluators/index.html','stitch/library/index.html','draft/index.html','stage/index.html','next/index.html','draft/draft.webmanifest','stage/dep.webmanifest','stitch/stitch.webmanifest','stitch-src/next/App.tsx','stitch-src/draft/App.tsx'];
const CLAIM=/\b(?:the |world'?s |uk'?s )best\b(?=[^.\n<]{0,40}\b(?:tool|app|song ?writ|live|market|way to (?:write|gig|play)))|best[- ]in[- ](?:class|market|the world)|\bnumber one\b|(?:^|[\s>])#1\b|market[- ]leading|better than (?:any|every) /i;
test('no best claim while a proof gate is open',()=>{
  const gates=fs.readFileSync(path.join(ROOT,'docs/stitch-song/proof-gates.md'),'utf8').match(/^- \[[ x]\] .+$/gm);assert.ok(gates.length>=16,'the gates are gone');
  if(gates.every(g=>g.startsWith('- [x]')))return;
  for(const f of PAGES){const m=fs.readFileSync(path.join(ROOT,f),'utf8').match(CLAIM);assert.ok(!m,f+' says "'+(m&&m[0])+'"')}});
test('the check knows a claim when it sees one',()=>{for(const s of['the best songwriting tool','the best live app','best-in-class','market leading','better than any app'])assert.match(s,CLAIM);for(const s of['a cable is best.','keep the best one','pick the best take','the best verse'])assert.doesNotMatch(s,CLAIM)});
test('the rhyming dictionary travels with its licences',()=>{const l=fs.readFileSync(path.join(ROOT,'draft/rhymes-licence.txt'),'utf8');assert.match(l,/Carnegie Mellon University\. All rights reserved/);assert.match(l,/Redistributions in binary form must reproduce/);assert.match(l,/Kevin Atkinson/);const r=fs.readFileSync(path.join(ROOT,'draft/rhymes.txt'),'utf8');assert.ok(r.split('\n').length>20000);assert.match(r,/^AY T\t.*\bbright:1:R/m)});
