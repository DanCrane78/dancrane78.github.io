// the built tools are the source as it is now, they are kept for offline use, and none of them carries a key, an outside font or a merge pack. node --test stitch/tests/build.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),os=require('os'),path=require('path'),{execFileSync}=require('child_process');
const ROOT=path.resolve(__dirname,'../..'),R=f=>fs.readFileSync(path.join(ROOT,f),'utf8'),SRC=path.join(ROOT,'stitch-src'),tools=['draft','take','press','sleeve','next'].filter(t=>fs.existsSync(path.join(SRC,t,'main.tsx')));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'built-'));let ready=fs.existsSync(path.join(SRC,'node_modules'));if(ready)execFileSync('node',['build.js',...tools],{cwd:SRC,env:{...process.env,OUT:tmp},stdio:'ignore'});
const sw=R('studio-sw.js');
for(const t of tools){
 test(t+': built files match the source',{skip:!ready&&'npm ci in stitch-src first'},()=>{for(const x of ['js','css'])assert.ok(fs.readFileSync(path.join(tmp,t,t+'.'+x),'utf8')===R(`${t}/${t}.${x}`),`${t}.${x} is behind its source: npm run build -- ${t}`)});
 test(t+': works offline',()=>{for(const f of [`/${t}/`,`/${t}/${t}.js`,`/${t}/${t}.css`,`/${t}/${t}.webmanifest`])assert.ok(sw.includes(`'${f}'`),f)});
 test(t+': no merge pack, no outside font, nothing kept quiet',()=>{const all=R(`${t}/${t}.js`)+R(`${t}/${t}.css`)+R(`${t}/index.html`);/* press. and sleeve. offer google's typefaces to pick from, by design. nothing is fetched until one is */ assert.ok(!/fonts\.g(oogleapis|static)/.test(['press','sleeve'].includes(t)?R(`${t}/${t}.css`)+R(`${t}/index.html`):all));assert.ok(!/merge pack/i.test(all));assert.ok(!/kept set\.|kept quiet/i.test(all));assert.ok(!/hatch\/space|\bsk-[a-z0-9]{12}/i.test(all))});
}
test('every page in the offline list exists',()=>{const list=eval(sw.match(/const CORE=(\[[^\]]*\])/)[1]);for(const f of list){if(f.startsWith('/epk/'))continue; /* lives in another repository, same site */ const p=path.join(ROOT,f.split('?')[0].endsWith('/')?f+'index.html':f.split('?')[0]);assert.ok(fs.existsSync(p),f)}});
