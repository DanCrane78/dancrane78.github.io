// functions/flux.js, sleeve.'s pass-through for the artist's own key. node --test stitch/tests/flux.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const load=()=>import('data:text/javascript,'+encodeURIComponent(fs.readFileSync(path.join(__dirname,'../../functions/flux.js'),'utf8')));
const ask=(b,o='https://x.dev')=>new Request('https://x.dev/flux',{method:'POST',headers:{origin:o},body:JSON.stringify(b)}),ok={accountId:'abcdef0123456789',token:'not-a-real-token',prompt:'a house',steps:4,seed:1};
test('flux route',async()=>{const m=await load(),was=globalThis.fetch,sent=[];try{assert.deepEqual(await m.onRequestGet().json(),{flux:1});
 globalThis.fetch=async(u,o)=>{sent.push([u,o]);return new Response(JSON.stringify({result:{image:'A'.repeat(200)}}))};
 const r=await(await m.onRequestPost({request:ask(ok)})).text();assert.ok(JSON.parse(r).ok);assert.ok(!r.includes(ok.token)&&!r.includes(ok.accountId));assert.equal(sent[0][0],'https://api.cloudflare.com/client/v4/accounts/abcdef0123456789/ai/run/@cf/black-forest-labs/flux-1-schnell');
 assert.equal((await m.onRequestPost({request:ask(ok,'https://elsewhere.dev')})).status,403);for(const bad of[{accountId:'../../user/tokens'},{token:'a b'},{prompt:''},{prompt:'x'.repeat(2049)}])assert.equal((await(await m.onRequestPost({request:ask({...ok,...bad})})).json()).ok,false);assert.equal(sent.length,1);
 globalThis.fetch=async()=>new Response('{}',{status:403});assert.match((await(await m.onRequestPost({request:ask(ok)})).json()).error,/refused the key/);globalThis.fetch=async()=>{throw new Error('x')};assert.match((await(await m.onRequestPost({request:ask(ok)})).json()).error,/could not reach/)}finally{globalThis.fetch=was}});
