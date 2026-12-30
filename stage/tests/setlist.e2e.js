// the set list: the song names big, nothing cut or off the side, a song moved by its number, and on a laptop the order you tab in is the order you see.
// node stage/tests/setlist.e2e.js
const{run,wav,until,sleep}=require('../../stitch/tests/lib.js'),fs=require('fs'),path=require('path');
const LONG='a name so long it can only ever go over more than one line on a phone';
const names=p=>p.evaluate(()=>[...document.querySelectorAll('#setList li[data-i] .info b')].map(b=>b.textContent.slice(0,6)).join());
const wrong=p=>p.evaluate(()=>{const o=[],W=innerWidth;if(document.documentElement.scrollWidth>W)o.push('slides sideways');for(const e of document.querySelectorAll('#tSet :is(button,select,input,b,small,h2),.top button')){if(!e.checkVisibility()||e.closest('.sets'))continue;const r=e.getBoundingClientRect(),k=(e.id||e.textContent).slice(0,24);if(r.left<-1||r.right>W+1)o.push(k+' off the side');if(/BUTTON|SELECT|INPUT/.test(e.tagName)&&(r.width<43.5||r.height<43.5))o.push(k+' small '+Math.round(r.width)+'x'+Math.round(r.height));if(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+1)o.push(k+' cut')}return o});
const eye=p=>p.evaluate(()=>['List','Go','Lede','Copy','Sets','Drop','Lib'].map(k=>{const r=document.getElementById('sb'+k).getBoundingClientRect();return[k,Math.round(r.left),Math.round(r.top)]}));
const dom=p=>p.evaluate(()=>[...document.querySelectorAll('#tSet .sb')].map(e=>e.id.slice(2)).join());
async function drag(p,from,to){await p.evaluate(()=>{document.querySelector('#setList').scrollIntoView();scrollBy(0,-130)});await sleep(120);const a=await p.locator('#setList li[data-i] .n').nth(from).boundingBox(),b=await p.locator('#setList li[data-i]').nth(to).boundingBox();
 await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();await p.mouse.move(a.x+20,a.y+40,{steps:3});await p.mouse.move(a.x+20,to>from?b.y+b.height*.7:b.y+b.height*.2,{steps:6});await p.mouse.up();await sleep(120)}
run('set list',async({t,base,phone,tmp,shot})=>{const f=[['alpha',1],['bravo',2],[LONG,3]].map(([n,k])=>{const x=path.join(tmp,n+'.wav');fs.writeFileSync(x,wav(6,220*k));return x});
 await Promise.all([[320,568],[390,844],[820,1180],[844,390],[1000,700],[1280,1400]].map(async([w,h])=>{const p=await phone({viewport:{width:w,height:h}}),at=w+' by '+h+': ';
  p.on('dialog',d=>d.type()==='prompt'?d.accept('a second set with a long name'):d.accept());
  await p.goto(base+'/stage/');await until(p,()=>!document.querySelector('#welcome').hidden,20000);await p.click('#wSkip');await until(p,()=>/demo song \(/.test(document.querySelector('#setList').textContent)&&!document.querySelector('#demoBusy'),60000);
  await p.setInputFiles('#file',f);await until(p,()=>[...document.querySelectorAll('#setList li[data-i]')].length>=3&&/a name so/.test(document.querySelector('#setList').textContent),50000);
  await until(p,()=>!document.querySelector('.acts [data-a=rm][disabled]'),2000);
  let n=await names(p);const k=n.split(',').length,big=await p.evaluate(()=>{const e=[...document.querySelectorAll('#setList .hd')],z=e.map(x=>parseFloat(getComputedStyle(x).fontSize)),l=e.find(x=>/so long/.test(x.textContent));return{min:Math.min(...z),max:Math.max(...z),full:l.scrollHeight<=l.clientHeight+4&&l.textContent.includes('on a phone'),n:e.map(x=>x.querySelector('.n').textContent).join()}});
  t(at+'the names are the biggest thing, numbered, and a long one is all there',big.max>=(w>=1000?60:w<361?38:44)&&big.min>=27&&big.full&&big.n===Array.from({length:k},(_,i)=>i+1).join(),big);
  await p.locator('#setList [data-a=sk]').nth(1).click();await p.locator('#setList .after>select').first().selectOption('mix');await sleep(100);let x=await wrong(p);t(at+'one skipped, one mixing in: nothing cut, small or off the side',!x.length,x);await shot(p,w);
  await p.locator('#setList [data-a=sk]').nth(1).click();
  n=await names(p);await drag(p,0,1);const a=n.split(',');[a[0],a[1]]=[a[1],a[0]];t(at+'drag the first by its number and it goes second',await names(p)===a.join(),[n,await names(p)]);
  await p.locator('#setList [data-a=up]').nth(1).click();t(at+'and up. puts it back',await names(p)===n,await names(p));
  for(let i=0;i<3;i++){await p.locator('#setCards .add').click();await sleep(80)}x=await wrong(p);const c=await p.evaluate(()=>{const s=document.querySelector('#setCards'),b=[...s.children];return{slides:s.scrollWidth>s.clientWidth,min:Math.min(...b.map(e=>e.offsetWidth)),empty:/no songs in this set/.test(document.querySelector('#setList').textContent)}});
  t(at+'four sets, this one empty: they slide in their row and nothing else moves',!x.length&&c.min>=88&&c.empty,[x,c]);
  const e=await eye(p),d=await dom(p);
  if(w>=1000){const L=e.filter(q=>['List','Go'].includes(q[0])),R=e.filter(q=>['Sets','Drop','Lib'].includes(q[0]));t(at+'the set on the left, what goes in it on the right, both from the top, and tab goes that way',d==='List,Go,Lede,Copy,Sets,Drop,Lib'&&L.every(q=>R.every(r=>q[1]+300<r[1]))&&Math.abs(L[0][2]-R[0][2])<30,[d,e]);
   await p.focus('#talkS');await p.setViewportSize({width:700,height:900});await sleep(150);t(at+'made narrow it is one column, in order, and you are still in the box you were in',await dom(p)==='Lede,Drop,Sets,List,Lib,Go,Copy'&&await p.evaluate(()=>document.activeElement.id)==='talkS',[await dom(p),await p.evaluate(()=>document.activeElement.id)])}
  else{const y=Object.fromEntries(e.map(q=>[q[0],q[2]]));t(at+'one column, and tab goes down it',d==='Lede,Drop,Sets,List,Lib,Go,Copy'&&d.split(',').every((q,i,l)=>!i||y[q]>y[l[i-1]]),[d,e])}
 }))});
