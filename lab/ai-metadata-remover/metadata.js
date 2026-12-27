"use strict";
const MetadataTool=(()=>{
const AI=/trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia|stable diffusion|comfyui|midjourney|dall-?e|openai|firefly|imagen|gemini|novelai|parameters|prompt|workflow|seed:|sampler:|c2pa|content credentials|generative/i;
const txt=b=>new TextDecoder('latin1').decode(b);
const hasAI=b=>AI.test(txt(b));
function listPNG(b){const out=[];let o=8;while(o+8<=b.length){const len=new DataView(b.buffer,b.byteOffset+o,4).getUint32(0);const type=txt(b.slice(o+4,o+8));out.push({type,offset:o,length:len+12,data:b.slice(o+8,o+8+len)});o+=len+12;if(type==='IEND')break;}return out;}
function cleanPNG(b,mode){const chunks=listPNG(b);const before=chunks.map(c=>c.type);const keep=chunks.filter(c=>{
 if(['IHDR','PLTE','IDAT','IEND','tRNS','gAMA','cHRM','sRGB','iCCP','sBIT','pHYs'].includes(c.type))return true;
 if(mode==='all')return !['tEXt','zTXt','iTXt','eXIf','caBX','tIME'].includes(c.type);
 if(c.type==='caBX')return false;
 if(['tEXt','zTXt','iTXt','eXIf'].includes(c.type)&&hasAI(c.data))return false;
 return true;});
 const out=new Uint8Array(8+keep.reduce((a,c)=>a+c.length,0));out.set(b.slice(0,8));let o=8;
 for(const c of keep){out.set(b.slice(c.offset,c.offset+c.length),o);o+=c.length;}
 return{bytes:out,before,after:keep.map(c=>c.type)};}
function listJPEG(b){const out=[];let o=2;while(o+4<=b.length&&b[o]===0xFF){const m=b[o+1];if(m===0xDA){out.push({type:'SOS',offset:o,length:b.length-o});break;}
 const len=(b[o+2]<<8)|b[o+3];out.push({type:'APP'+(m-0xE0),marker:m,offset:o,length:len+2,data:b.slice(o+4,o+2+len)});o+=len+2;}return out;}
function cleanJPEG(b,mode){const segs=listJPEG(b);const before=segs.map(s=>s.type);
 const keep=segs.filter(s=>{if(s.type==='SOS')return true;
  if(mode==='all')return ['APP0','APP2','APP14'].includes(s.type)||!/^APP/.test(s.type)&&s.marker!==0xFE;
  if(s.type==='APP11'&&hasAI(s.data))return false;
  if(['APP1','APP12','APP13'].includes(s.type)&&hasAI(s.data))return false;
  if(s.marker===0xFE&&hasAI(s.data))return false;
  return true;});
 const total=2+keep.reduce((a,s)=>a+s.length,0);const out=new Uint8Array(total);out.set(b.slice(0,2));let o=2;
 for(const s of keep){out.set(b.slice(s.offset,s.offset+s.length),o);o+=s.length;}
 return{bytes:out,before,after:keep.map(s=>s.type)};}
function listWebP(b){const out=[];let o=12;while(o+8<=b.length){const type=txt(b.slice(o,o+4));const len=new DataView(b.buffer,b.byteOffset+o+4,4).getUint32(0,true);const total=8+len+(len%2);out.push({type,offset:o,length:total,data:b.slice(o+8,o+8+len)});o+=total;}return out;}
function cleanWebP(b,mode){const chunks=listWebP(b);const before=chunks.map(c=>c.type.trim());
 const keep=chunks.filter(c=>{const t=c.type.trim();
  if(mode==='all')return !['EXIF','XMP','C2PA'].includes(t);
  if(t==='C2PA')return false;
  if(['EXIF','XMP'].includes(t)&&hasAI(c.data))return false;
  return true;});
 const body=keep.reduce((a,c)=>a+c.length,0);const out=new Uint8Array(12+body);out.set(b.slice(0,12));let o=12;
 for(const c of keep){out.set(b.slice(c.offset,c.offset+c.length),o);o+=c.length;
  if(c.type==='VP8X'){const removed=before.filter(x=>!keep.map(k=>k.type.trim()).includes(x));
   if(removed.includes('EXIF'))out[o-c.length+8]&=~0x08;
   if(removed.includes('XMP'))out[o-c.length+8]&=~0x04;}}
 new DataView(out.buffer).setUint32(4,out.length-8,true);
 return{bytes:out,before,after:keep.map(c=>c.type.trim())};}
function listMP4(b){const out=[];let o=0;while(o+8<=b.length){let len=new DataView(b.buffer,b.byteOffset+o,4).getUint32(0);const type=txt(b.slice(o+4,o+8));if(len===1)len=Number(new DataView(b.buffer,b.byteOffset+o+8,8).getBigUint64(0));if(len===0)len=b.length-o;out.push({type,offset:o,length:len,data:b.slice(o+8,o+Math.min(len,4096))});o+=len;}return out;}
function cleanMP4(b,mode){const atoms=listMP4(b);const before=atoms.map(a=>a.type);
 const keep=atoms.filter(a=>{if(a.type==='udta')return mode==='all'||hasAI(a.data)?false:true;
  if(a.type==='uuid'&&hasAI(a.data))return false;return true;});
 const out=new Uint8Array(keep.reduce((x,a)=>x+a.length,0));let o=0;
 for(const a of keep){out.set(b.slice(a.offset,a.offset+a.length),o);o+=a.length;}
 return{bytes:out,before,after:keep.map(a=>a.type)};}
function detect(b){if(b[0]===0x89&&b[1]===0x50)return'png';if(b[0]===0xFF&&b[1]===0xD8)return'jpeg';
 if(txt(b.slice(0,4))==='RIFF'&&txt(b.slice(8,12))==='WEBP')return'webp';
 if(['ftyp','moov','mdat'].includes(txt(b.slice(4,8))))return'mp4';return'unknown';}
function clean(bytes,mode){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);const f=detect(b);
 if(f==='png')return{format:f,...cleanPNG(b,mode)};
 if(f==='jpeg')return{format:f,...cleanJPEG(b,mode)};
 if(f==='webp')return{format:f,...cleanWebP(b,mode)};
 if(f==='mp4')return{format:f,...cleanMP4(b,mode)};
 throw new Error('Unsupported file type');}
return{clean,detect,hasAI};
})();
if(typeof module!=='undefined')module.exports=MetadataTool;
