import assert from 'node:assert';import{createRequire}from'node:module';
const M=createRequire(import.meta.url)('../lab/ai-metadata-remover/metadata.js');
// PNG with tEXt parameters + caBX
function chunk(type,data){const d=Buffer.from(data);const b=Buffer.alloc(12+d.length);b.writeUInt32BE(d.length,0);b.write(type,4);d.copy(b,8);return b;}
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',Buffer.alloc(13)),chunk('tEXt','parameters\0a cat Steps: 20, Seed: 1'),chunk('caBX','c2pa.claim'),chunk('IDAT','x'),chunk('IEND','')]);
let r=M.clean(png,'ai');assert.ok(!r.after.includes('tEXt')&&!r.after.includes('caBX')&&r.after.includes('IDAT'));
r=M.clean(png,'all');assert.deepEqual(r.after,['IHDR','IDAT','IEND']);
// JPEG APP1 XMP AI + APP0
function seg(m,data){const d=Buffer.from(data);const b=Buffer.alloc(4+d.length);b[0]=255;b[1]=m;b.writeUInt16BE(d.length+2,2);d.copy(b,4);return b;}
const jpg=Buffer.concat([Buffer.from([255,216]),seg(0xE0,'JFIF\0'),seg(0xE1,'http://ns.adobe.com/xap/1.0/\0trainedAlgorithmicMedia'),seg(0xEB,'JPc2pa'),Buffer.from([255,218,0,8,1,1,0,0,63,0,255,217])]);
r=M.clean(jpg,'ai');assert.ok(r.after.includes('APP0')&&!r.after.includes('APP1')&&!r.after.includes('APP11'));
console.log('AI METADATA PASS');
