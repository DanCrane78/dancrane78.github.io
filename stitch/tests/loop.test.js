// where a part sits in the beat when it goes round on its own. draft.'s own function, with only its types taken off
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../../stitch-src/draft/playback.ts'),'utf8'),at=src.indexOf('export function partOfBeat'),fn=src.slice(at,src.indexOf('\n}',at)+2).replace('export ','').replace(/: number\b/g,'').replace(/\): \{[^}]*\} \{/,') {');
const partOfBeat=new Function(fn+';return partOfBeat')(),is=(a,b)=>assert.deepEqual(a,b);
// 120 bpm: a bar is 2 seconds
test('a part that fits is exactly its bars',()=>is(partOfBeat(.5,60.5,8,16,2),{start:8.5,end:24.5,at:8.5}));
test('a song longer than its beat comes round to the same place',()=>is(partOfBeat(0,16,24,8,2),{start:8,end:16,at:8}));
test('a part longer than the beat is all of the beat, from where the part starts',()=>is(partOfBeat(0,16,8,32,2),{start:0,end:16,at:8}));
test('the end of the beat cuts it to whole bars',()=>is(partOfBeat(.5,16,8,8,2),{start:8.5,end:14.5,at:8.5}));
test('less than a bar left is the first bars of the beat',()=>is(partOfBeat(0,17,16,8,2),{start:0,end:8,at:0}));
test('a rounding hair before the end is the start',()=>is(partOfBeat(0,16,15.999,8,2),{start:0,end:8,at:0}));
test('no beat length yet, no region to break on',()=>is(partOfBeat(3,3,0,8,2),{start:3,end:3,at:3}));
