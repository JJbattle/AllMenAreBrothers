import {build} from "esbuild";
import {readFileSync as read,writeFileSync as write,mkdirSync} from "node:fs";
const inspect=process.argv.includes("--inspect");
const result=await build({entryPoints:['src/app.js'],bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2020',define:{__INSPECT__:String(inspect)},loader:{'.webp':'dataurl','.mp3':'dataurl'}});
const notices=['assets/brush-OFL.txt','node_modules/three/LICENSE'].map(f=>read(f,'utf8')).join('\n');
let page=read("shell.html","utf8").replace("BRUSH_DATA",read('assets/brush.woff').toString('base64')).replace('APP_CODE',()=>result.outputFiles[0].text.replaceAll('</script','<\\/script'));
mkdirSync('dist',{recursive:true});
write('dist/index.html',page+'\n<!--\n'+notices+'\n-->\n');
console.log('dist/index.html', Math.round(page.length/1024)+' KB');

