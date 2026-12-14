const {chromium}=require('playwright'),fs=require('fs'),{spawn}=require('child_process');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.route('http://localhost:8765/__reel.html',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(__dirname+'/reel.html','utf8')}));
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:8765/__reel.html');await p.evaluate(()=>R.ready);
console.log('font',await p.evaluate(()=>document.fonts.check('500 60px Jost')));
const a=await p.evaluate(()=>R.renderAudio());fs.writeFileSync(__dirname+'/xmas.wav',Buffer.from(a.b64,'base64'));console.log('peak',a.peak,'gain',a.gain);
const only=process.argv[2];
if(only){for(const t of only.split(',')){await p.evaluate(t=>R.frame(+t),t);fs.writeFileSync(__dirname+'/f_'+t+'.png',Buffer.from((await p.evaluate(()=>document.getElementById('cv').toDataURL('image/png'))).split(',')[1],'base64'))}await b.close();return}
const ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate','30','-i','-','-i',__dirname+'/xmas.wav','-c:v','libx264','-preset','slow','-crf','18','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart','-shortest',__dirname+'/grey-sunday-christmas-reel.mp4'],{stdio:['pipe','inherit','inherit']});
const N=30*28;for(let i=0;i<N;i++){const d=await p.evaluate(t=>{R.frame(t);return document.getElementById('cv').toDataURL('image/jpeg',.95)},i/30);if(!ff.stdin.write(Buffer.from(d.split(',')[1],'base64')))await new Promise(r=>ff.stdin.once('drain',r))}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();console.log('done')})();
