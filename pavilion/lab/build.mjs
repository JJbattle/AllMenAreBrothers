// Run from pavilion/ with node lab/build.mjs. No change to dist/index.html.
import {build} from 'esbuild';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
const read=path=>readFileSync(path,'utf8');
const image=path=>'data:image/webp;base64,'+readFileSync(path).toString('base64');
const packed=await build({
  entryPoints:['lab/study.js'],format:'iife',bundle:true,write:false,
  minify:true,target:'es2020',legalComments:'inline',loader:{'.webp':'dataurl'}
});
const frames={};
for(const layout of ['','p'])for(const i of [0,1,2,3])for(const s of 'ABC'){
  const id=layout+i+s;
  frames[id]=image('lab/frames/'+id+'.webp');
}
const html=read('lab/shell.html').replace('BRUSH_DATA',readFileSync('assets/brush.woff').toString('base64'))
  .replace('REFERENCE_DATA',()=>image('lab/reference.webp'))
  .replace('FRAME_DATA',()=>JSON.stringify(frames))
  .replace('APP_CODE',()=>packed.outputFiles[0].text.replaceAll('</script','<\\/script'));
const notices=['assets/brush-OFL.txt','node_modules/three/LICENSE'].map(read).join('\n');
mkdirSync('dist',{recursive:true});
writeFileSync('dist/ink.html',html+'\n<!--\n'+notices+'\n-->\n');
console.log('dist/ink.html',Math.round(html.length/1024)+' KiB');
