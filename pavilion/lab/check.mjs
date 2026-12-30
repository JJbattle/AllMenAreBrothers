// From pavilion/: node lab/build.mjs && node lab/check.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
const html=readFileSync('dist/ink.html','utf8');
const frames=JSON.parse(html.match(/id="frames">(.+?)<\/script>/s)[1]);
const script=html.match(/<script>(.+)<\/script>/s)[1];
new Script(script);
assert(!html.includes('BRUSH_DATA')&&!html.includes('REFERENCE_DATA'));
assert(!/<(?:link|img|script) [^>]*(?:src|href)="https?:/i.test(html));
const seen=new Set();
assert.equal(Object.keys(frames).length,24);
for(const prefix of ['','p'])for(let n=0;n<4;n++)for(const letter of 'ABC'){
  const key=prefix+n+letter;
  const b=readFileSync('lab/frames/'+key+'.webp');
  assert.equal(b.toString('ascii',8,16),'WEBPVP8 ');
  const size=[b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];
  assert.deepEqual(size,prefix?[684,1480]:[1600,900],key);
  assert.equal(frames[key],'data:image/webp;base64,'+b.toString('base64'),key);
  seen.add(createHash('sha256').update(b).digest('hex'));
}
assert.equal(seen.size,24,'Repeated frame');
assert(html.includes(readFileSync('lab/reference.webp').toString('base64')));
console.log('24 distinct embedded frames, view dimensions, reference and standalone script OK.');
