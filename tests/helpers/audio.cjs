// analyse rendered/exported audio in node: parse wav, rms, peak, duration, first transient.
const fs = require('fs');
function parseWav(path){ const b=fs.readFileSync(path); const sr=b.readUInt32LE(24); const bits=b.readUInt16LE(34); const ch=b.readUInt16LE(22);
  let off=12, data=null; while(off<b.length-8){ const id=b.toString('ascii',off,off+4), size=b.readUInt32LE(off+4); if(id==='data'){data=b.subarray(off+8,off+8+size);break;} off+=8+size+(size%2); }
  const n=data.length/(bits/8); let peak=0,sum=0,first=-1; for(let i=0;i<n;i++){ const v=bits===16?data.readInt16LE(i*2)/32768:data.readFloatLE(i*4); peak=Math.max(peak,Math.abs(v)); sum+=v*v; if(first<0&&Math.abs(v)>0.01)first=i/ch; }
  return { sampleRate:sr,bits,channels:ch,frames:n/ch,duration:(n/ch)/sr,peak,rms:Math.sqrt(sum/n),firstTransientSec:first<0?null:first/sr }; }
module.exports={parseWav};
