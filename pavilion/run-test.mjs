// Integration: build the actual scene graph and run the simulation with a null renderer.
// Rendering, CSS and audio playback still require separate browser review.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const code=(await build({stdin:{contents:readFileSync('src/app.js','utf8')
.replace('async function init(){','T.TextureLoader.prototype.loadAsync=async()=>new T.Texture(); async function init(){')
.replace(/renderer=new T.WebGLRenderer.*;/,'renderer=window.nullRenderer;')
.replace('init().catch(err=>','window.boot=init().catch(err=>'),resolveDir:process.cwd()+'/src'},bundle:true,write:false,format:'iife',define:{__INSPECT__:'true'},loader:{'.webp':'empty','.mp3':'empty'}})).outputFiles[0].text;
const noop=()=>{},listener={},nodes={};
const brush=new Proxy({},{get:(_,k)=>k==='data'?[]:()=>brush});
function element(){return {classList:{toggle:noop,remove:noop,add:noop},style:{},setPointerCapture:noop,addEventListener:noop,
 querySelector:()=>element(),getContext:()=>brush}}
const get=id=>nodes[id]??=element();
Object.assign(globalThis,{window:globalThis,innerWidth:980,innerHeight:550,devicePixelRatio:1,Path2D:class{constructor(){return brush}},
 location:{hash:'',search:'?step'},document:{body:element(),getElementById:get,querySelectorAll:()=>[],createElement:element,addEventListener:noop},
 matchMedia:()=>({matches:false}),Audio:class{pause(){}play(){return Promise.resolve()}},
 nullRenderer:{setSize:noop,setPixelRatio:noop,shadowMap:{},info:{},domElement:element(),render(scene,cam){
 scene.updateMatrixWorld(true);
 scene.traverseVisible(m=>assert(m.matrixWorld.elements.every(Number.isFinite),'nonfinite '+[m.name,m.parent?.name,m.parent?.parent?.name,m.geometry?.type,JSON.stringify(m.position),JSON.stringify(m.rotation)]));
 assert(cam.matrixWorld.elements.every(Number.isFinite));
 }},
 addEventListener:(k,f)=>(listener[k]??=[]).push(f)});
new Function(code)();await window.boot;
function key(k,d=true){for(const f of listener[d?'keydown':'keyup'])f({code:'Key'+k,preventDefault:noop})}
function press(k){key(k);key(k,false)}
const run=n=>{let r=stepGame(n);console.log([r.x.toFixed(1),r.n.toFixed(1),r.auto?'walk':'-',r.boxing,r.hp,r.foes?.join(','),r.phase,r.stage,r.bare,r.ending].join(' '));return r};
get('act').onclick();run(50);for(let i=0;i<5;i++){press('J');stepGame(15)}run(18);press('Q');run(3);press('U');run(68);
for(let i=0;i<40;i++){
 const r=readScene();
 if(r.stage!=='off')break;
 if(!r.boxing&&!r.auto&&r.phase==='waiting')get('guide').onclick();
 if(r.boxing){if(!r.hp)get('guide').onclick();for(let j=0;j<25&&readScene().boxing===r.boxing;j++){press(r.boxing==='duel' ? (Math.floor(j/4)%3!==2?'U':'J') : j%5===0?'U':'J');stepGame(11)}run(5)}
 else run(174)
}
if(readScene().stage==="wind")run(70);assert.equal(readScene().stage,"street");
for(let i=0;i<4;i++){press('J');run(142)}
assert(readScene().ending>0)
location.hash='#duel';listener.hashchange[0]();run(900);
assert.equal(readScene().hp,0);get('guide').onclick();run(1);
assert.equal(readScene().hp,12);assert.equal(readScene().foes[0],24);
for(let i=0;i<5;i++){
 const e={pointerId:81,button:0};get('heavy').onpointerdown(e);get('heavy').onlostpointercapture(e);stepGame(45)
}
assert(readScene().foes[0]<24);
console.log('Direct duel, defeat, full retry and touch input verified.');
