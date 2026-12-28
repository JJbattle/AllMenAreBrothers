// Compile the same actor implementation into a standalone diagnostic player.
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs';
import {build} from 'esbuild';
import {chromium} from 'playwright';
mkdirSync('review',{recursive:true});
const scene=String.raw`
import * as T from 'three';
import {makeMonk} from './src/monk.js';
const scene=new T.Scene(),m=makeMonk(),cam=new T.OrthographicCamera(-1.36,1.36,1.28,-1.28,.1,12);
const stage=document.querySelector('canvas'),r=new T.WebGLRenderer({canvas:stage,antialias:true});
r.setSize(960,300,false);r.setScissorTest(true);
const sun=new T.DirectionalLight(0xffeed6,2.2);
sun.position.set(-2,4,3);
scene.add(m.root,new T.GridHelper(10,40,0xa99981,0xcbbda9),sun,new T.HemisphereLight(0xfffaff,0xcbb18e,1.89));
scene.background=new T.Color(0xe9e3d8);
const form=document.querySelector('form'),action=form.elements.actionName;
let clock=0,started=0,last=0;
const lengths=[.34,.38,.44,.52,.68,1.26,4];
function draw(t){
 const i=action.selectedIndex,duration=lengths[i],p=Math.min(1,t/duration);
 m.root.position.z=i===5?t*2.5:0;
 m.update(clock,i===5?1:0,i===6?1:0,null,0,i>4?null:{
  ready:true,combo:[0,1,0,2,2][i],punch:p===1?0:p,stamp:i===2?p:0,heavy:i===4
 });
 for(let j=0;j<3;j++){
   const angle=j*Math.PI/2;
   const z=m.root.position.z;
   cam.position.set(5*Math.sin(angle),1.42,z+5*Math.cos(angle));
   cam.lookAt(0,.94,z);
   r.setViewport(j*320,0,320,300);r.setScissor(j*320,0,320,300);r.render(scene,cam);
 }
 form.elements.frame.value=p*100;
 document.querySelector('output').value=Math.round(p*duration*1000)+' ms';
}
function tick(now){
 const dt=last?Math.min(.1,(now-last)/1000):0;
 last=now;
 if(!form.elements.pause.checked){
  clock+=dt*+form.elements.rate.value;
  const t=clock-started;
  draw(t);
  if(t>lengths[action.selectedIndex]+.24)started=clock;
 }
 requestAnimationFrame(tick);
}
form.elements.frame.oninput=e=>{
 form.elements.pause.checked=true;
 const t=lengths[action.selectedIndex]*e.target.value/100;
 started=clock-t;draw(t);
};
action.onchange=()=>{started=clock;draw(0)};
window.sample=(i,p)=>{action.selectedIndex=i;form.elements.pause.checked=true;draw(p*lengths[i])};
requestAnimationFrame(tick);
`;
const js=(await build({stdin:{contents:scene,resolveDir:process.cwd()},write:false,bundle:true,minify:true,format:'iife'})).outputFiles[0].text;
const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>醉打山门 · 鲁智深动作试镜</title>
<style>body{color:#3b312a;background:#f5f0e5;margin:5vw auto;width:min(96vw,1080px);font-family:serif}canvas{width:100%;display:block}form,footer{display:flex;gap:1em;align-items:center;flex-wrap:wrap;margin:1.2em 0}footer{justify-content:space-around;color:#755942}input[type=range]{flex:1;accent-color:#853a23}select{font:inherit;color:inherit;background:#fff9ec;border:1px solid #cebfa5;padding:.4em}output{font-variant-numeric:tabular-nums;min-width:6em}</style>
<h2>鲁智深 · 动作试镜</h2><form><select name="actionName" aria-label="动作"><option>右直拳<option>左摆拳<option>震踏<option>右冲拳<option selected>重拳<option>行走<option>饮酒</select>
<select name="rate" aria-label="速度"><option value="1">原速<option value=".25">四分之一速</select>
<label><input type="checkbox" name="pause">暂停</label><input aria-label="进度" name="frame" type="range" min="0" max="100" step=".25"><output></output></form>
<canvas></canvas><footer><span>正面</span><span>侧面</span><span>背面</span></footer>
<p>拖动进度条停在任意姿势。此页只看动作轮廓，命中停顿、地形、目标和镜头请在游戏内检查。</p><script>${js.replaceAll('</script','<\\/script')}</script><!--${readFileSync('node_modules/three/LICENSE','utf8')}-->`;
writeFileSync('review/motion.html',html);
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1000,height:590}});
 page.on('pageerror',e=>console.error(e));
 await page.setContent(html);
 for(const speed of ['1','.25']){
  await page.selectOption('select[name=rate]',speed);
  await page.selectOption('select[name=actionName]',{index:4});
  for(let i=0;i<5;i++){
   await page.waitForTimeout(110/+speed);
   const name='replay'+speed.replace('.','')+'-'+i;
   await page.screenshot({path:'review/'+name+'.jpg',quality:72});
   const counts=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
     const gl=document.querySelector('canvas').getContext('webgl2');
     const data=new Uint8Array(320*190*4);
     resolve([0,1,2].map(i=>{
       gl.readPixels(i*320,75,320,190,gl.RGBA,gl.UNSIGNED_BYTE,data);
       let n=0;for(let j=0;j<data.length;j+=4)if(data[j+1]<135)n++;
       return n;
     }));
   })));
   if(counts.some(n=>n<1000))throw Error('Missing camera '+counts);
   console.log(name,counts);
  }
 }
}finally{await browser.close()}
