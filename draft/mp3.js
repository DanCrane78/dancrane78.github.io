// turns a finished mix into an mp3, on this device. the encoder is lame (lame.js, lgpl, see LICENSE-lame.txt), kept as its own file
importScripts('/draft/lame.js');
onmessage=e=>{const{L,R,sr}=e.data,enc=new lamejs.Mp3Encoder(2,sr,160),out=[],N=1152*40;for(let i=0;i<L.length;i+=N){const b=enc.encodeBuffer(L.subarray(i,i+N),R.subarray(i,i+N));if(b.length)out.push(new Uint8Array(b));postMessage({part:Math.min(1,(i+N)/L.length)})}const z=enc.flush();if(z.length)out.push(new Uint8Array(z));postMessage({done:out})};
