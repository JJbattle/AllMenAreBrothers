import {build} from 'esbuild';
import {writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:process.env.SYSTEM_CHROME?'chrome':undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage();
 await page.setContent('<body></body>');
 const code=(await build({stdin:{contents:`
 import * as T from 'three';
 import {makeMonk} from './src/monk.js';
 const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 r.setSize(224,256);
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1.28,1.28,1.463,-1.463,.01,10);
 scene.background=new T.Color(0xe6e2d7);
 const key=new T.DirectionalLight(0xffecd4,2.1);key.position.set(-2,4,3);
 scene.add(key,new T.HemisphereLight(0xfffaff,0xcbb18e,1.89));
 const m=makeMonk();scene.add(m.root);
 const grid=new T.GridHelper(8,32,0x999999,0xcecbc2);scene.add(grid);
 window.trace=(action,seq)=>{
   const out=document.createElement('canvas');out.width=seq.length*224;out.height=768;
   const c=out.getContext('2d');
   seq.forEach((t,i)=>{
     const walk=action==='walk',sit=action==='drink';
     m.root.position.set(0,0,walk?t*2.5:0);
     m.update(t,walk?1:0,sit?1:0,null,0,walk||sit?null:{ready:true,combo:action==='hook'?1:action==='heavy'?2:0,punch:t,heavy:action==='heavy',stamp:action==='stamp'?t:0});
     for(let j=0;j<3;j++){
       const k=j*Math.PI/2;
       cam.position.set(4*Math.sin(k),1.38,m.root.position.z+4*Math.cos(k));
       cam.lookAt(0,.94,m.root.position.z);r.render(scene,cam);
       c.drawImage(r.domElement,i*224,j*256);
     }
   });
   return out.toDataURL('image/jpeg',.82).split(',')[1];
 };
 `,resolveDir:process.cwd()},write:false,bundle:true,format:'iife'})).outputFiles[0].text;
 await page.addScriptTag({content:code});
 for(const action of ['heavy','hook','walk','jab','stamp','drink']){
  const seq=action==='walk'?[0,.08,.16,.24,.32,.40]:action==='drink'?[0,.5,1,1.5,2,2.5]:[0,.2,.34,.46,.62,.81];
  const data=await page.evaluate(([a,s])=>trace(a,s),[action,seq]);
  writeFileSync('review/'+action+'.jpg',Buffer.from(data,'base64'));
  for(const part of data.match(/.{1,6000}/g))console.log('PLATE '+action+' '+part);
 }
}finally{await browser.close()}
