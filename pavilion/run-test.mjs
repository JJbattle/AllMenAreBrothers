// Integration: build the actual scene graph and run the simulation with a null renderer.
// Rendering, CSS and audio playback still require separate browser review.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {closeCut} from './src/wake.js';
import {ShaderLib} from 'three';
const code=(await build({stdin:{contents:readFileSync('src/app.js','utf8')
.replace('async function init(){','T.TextureLoader.prototype.loadAsync=async()=>new T.Texture(); async function init(){')
.replace(/renderer=new T.WebGLRenderer.*;/,'renderer=window.nullRenderer;')
.replace('init().catch(err=>','window.boot=init().catch(err=>'),resolveDir:process.cwd()+'/src'},bundle:true,write:false,format:'iife',define:{__INSPECT__:'true'},loader:{'.webp':'empty','.mp3':'empty'}})).outputFiles[0].text;
let inspectFrame,plays=0,liveScene;
const noop=()=>{},listener={},nodes={},docEvents={},canvasEvents={};
const brush=new Proxy({},{get:(_,k)=>k==='data'?[]:()=>brush});
function element(){return {classList:{toggle:noop,remove:noop,add:noop},style:{},getBoundingClientRect:()=>({x:0,y:0,width:94,height:94}),setPointerCapture:noop,addEventListener:noop,
 showModal(){this.open=true},close(){this.open=false;this.onclose?.()},
 querySelector:()=>element(),getContext:()=>brush}}
const get=id=>nodes[id]??=element();
Object.assign(globalThis,{window:globalThis,innerWidth:980,innerHeight:550,devicePixelRatio:1,Path2D:class{constructor(){return brush}},
 location:{hash:'',search:'?step'},document:{body:element(),getElementById:get,querySelectorAll:()=>[],createElement:element,addEventListener:(k,f)=>docEvents[k]=f},
 matchMedia:q=>({matches:q.includes('coarse')}),Audio:class{paused=true;pause(){this.paused=true}play(){plays++;this.paused=false;return Promise.resolve()}},
 nullRenderer:{setSize:noop,setPixelRatio:noop,shadowMap:{},info:{},domElement:{...element(),addEventListener:(k,f)=>canvasEvents[k]=f},render(scene,cam){
 liveScene=scene;
 scene.updateMatrixWorld(true);
 inspectFrame?.(scene,cam);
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
// The street is lazy-loaded. At this point all four sets of material hooks
// should be live, including the hand-written dust fragment shader.
{
 const shaders=new Set(),papers=new Set(),seen=new Set();
 const names={'wutai-ink-':'brushPaper','court-wash-v1-':'courtPaper','field-ink-':'fieldBrush','street-ink-':'streetBrush'};
 liveScene.traverse(mesh=>{
  const mat=mesh.material;
  if(!mesh.isMesh||seen.has(mat)||Array.isArray(mat))return;
  seen.add(mat);
  const key=mat.customProgramCacheKey(),group=Object.keys(names).find(prefix=>key.startsWith(prefix));
  if(!group)return;
  const lib=mat.isShaderMaterial?mat:mat.isMeshLambertMaterial?ShaderLib.lambert:ShaderLib.basic;
  const shader={uniforms:{},vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader};
  mat.onBeforeCompile(shader,window.nullRenderer);
  const paper=names[group];
  assert(shader.uniforms[paper]?.value?.isCanvasTexture,key);
  assert(shader.fragmentShader.includes('texture2D('+paper+','),key+' did not inject its wash');
  if(group==='wutai-ink-')assert.equal(shader.uniforms.study.value,2);
  papers.add(shader.uniforms[paper].value);
  shaders.add(key);
 });
 assert.equal(papers.size,1,'The whole route must share one brush texture');
 for(const key of ['wutai-ink-cliff','wutai-ink-soil','wutai-ink-paving','wutai-ink-timber',
  'court-wash-v1-wood','court-wash-v1-tile','court-wash-v1-stone','court-wash-v1-bronze',
  'court-wash-v1-shrine','field-ink-ranks','field-ink-sand','field-ink-dust'])assert(shaders.has(key),key);
 assert.equal([...shaders].filter(key=>key.startsWith('street-ink-')).length,6);
 console.log(shaders.size,'ink treatments, one shared atlas, including the market.');
}
for(let i=0;i<3;i++){press('J');assert.equal(run(142).hits,i)}
press('J');const echo=run(14);
assert.equal(echo.stage,'echo');assert.equal(echo.hits,2);assert.equal(echo.ending,0);
const silent=plays;
assert(silent>0);
press('J');get('guidebook').onclose();assert.equal(plays,silent);
run(128);
assert(readScene().ending>0)
location.hash='#duel';listener.hashchange[0]();run(900);
assert.equal(readScene().hp,0);get('guide').onclick();run(1);
assert.equal(readScene().hp,12);assert.equal(readScene().foes[0],24);
for(let i=0;i<5;i++){
 const e={pointerId:81,button:0};get('heavy').onpointerdown(e);get('heavy').onlostpointercapture(e);stepGame(45)
}
assert(readScene().foes[0]<24);
console.log('Direct duel, defeat, full retry and touch input verified.');

// Simultaneous fingers, stale capture loss, keyboard release and cancellation.
function pointer(id,kind,pointerId,clientX=47){
 get(id)['on'+kind]({pointerId,button:0,clientX,clientY:47});
}
function duel(){
 location.hash='#duel';listener.hashchange[0]();stepGame(1);
}
duel();
pointer('guard','pointerdown',1);pointer('guard','pointerdown',2);
pointer('guard','lostpointercapture',2);press('L');
assert(stepGame(2).guard);
pointer('guard','pointercancel',1);assert(!stepGame(1).guard);
pointer('joy','pointerdown',3,89);pointer('joy','pointerdown',4,6);
pointer('joy','lostpointercapture',4);
assert(get('knob').style.transform.startsWith('translate(38px'));
pointer('joy','pointercancel',3);assert.equal(get('knob').style.transform,'');
console.log('Touch ownership, cancellation and keyboard independence verified.');

// Project the two live rigs and measure each wrist against the rendered
// staff axis, including the transition to the unarmed phase.
for(const [w,h] of [[360,840],[390,844],[844,390],[1280,720]]){
 globalThis.innerWidth=w;globalThis.innerHeight=h;listener.resize[0]();duel();
 let frames=0,contact=0,worst=0,edge=0,last,flight=false;
 inspectFrame=(scene,cam)=>{
  const r=readScene();
  const staff=scene.getObjectByName('哨棒');
  if(r.bare){assert(!staff.visible);return}
  if(!r.clash)return;
  frames++;
  assert.equal(r.foes[0],12);assert(staff.visible);
  const center=staff.position.clone().setFromMatrixPosition(staff.matrixWorld);
  const axis=center.clone().set(0,1,0).transformDirection(staff.matrixWorld);
  const rigs=[];
  scene.traverseVisible(m=>{if(m.name==='Lu Zhishen')rigs.push(m)});
  assert.equal(rigs.length,2);
  const hands=[];
  const pos=rigs.map(rig=>{
   const point=rig.position.clone().setFromMatrixPosition(rig.matrixWorld);
   for(const height of [.12,1.55,1.91]){
    const screen=point.clone();screen.y+=height;screen.project(cam);
    edge=Math.max(edge,Math.abs(screen.x),Math.abs(screen.y));
    assert(Math.abs(screen.x)<.94&&Math.abs(screen.y)<.94&&screen.z<1,
     JSON.stringify({w,h,t:r.clash,screen}));
   }
   for(const name of ['左手','右手']){
    const delta=center.clone().setFromMatrixPosition(rig.getObjectByName(name).matrixWorld).sub(center);
    hands.push(delta.dot(axis));
    if(r.clash>=.28&&r.clash<=1.56)worst=Math.max(worst,delta.cross(axis).length());
   }
   return point;
  });
  if(last)pos.forEach((p,i)=>assert(p.distanceTo(last[i])<.21,'abrupt displacement'));
  last=pos;
  if(r.clash>=.28&&r.clash<=1.56){
   hands.sort((a,b)=>a-b);
   assert(hands.every((x,i)=>!i||x-hands[i-1]>.16));
   contact++;
  }
  if(r.clash>1.56&&center.y>11.5)flight=true;
 };
 for(let j=0;j<65&&!readScene().clash;j++){
  press(Math.floor(j/4)%3!==2?'U':'J');stepGame(11);
 }
 assert(readScene().clash);
 for(let i=0;i<60&&!readScene().bare;i++){
  press('J');press('K');stepGame(1);
 }
 inspectFrame=null;
 assert(readScene().bare&&readScene().foes[0]===12&&flight&&contact>=15&&worst<.001);
 console.log(w+'x'+h,frames,'contest frames,',contact,'grip samples, max wrist offset (mm)',
  (worst*1000).toFixed(3),'max |NDC|',edge.toFixed(3));
}

// Exercise the actual camera, collision hulls and idle-to-leap poses on
// narrow screens. The silhouettes are sampled before and after the blink.
for(const [w,h] of [[360,840],[390,844]]){
 globalThis.innerWidth=w;globalThis.innerHeight=h;listener.resize[0]();
 location.hash='#guardians';listener.hashchange[0]();
 let sample=0,edge=0;
 inspectFrame=(scene,cam)=>{
  assert.equal(readScene().boxing,'giants');
  for(const name of ['山门 · 张口','山门 · 亮拳']){
   const m=scene.getObjectByName(name);
   assert(m.visible&&m.base.visible);
   const face=m.head.localToWorld(m.position.clone().set(0,.46,.26)).project(cam);
   edge=Math.max(edge,Math.abs(face.x),Math.abs(face.y));
   assert(face.z<1&&edge<.95,JSON.stringify({w,face,sample}));
  }
  sample++;
 };
 for(let i=0;i<27;i++)stepGame(2);
 inspectFrame=null;
 console.log(w+'x'+h,'guardian entrance',sample,'frames, max |NDC|',edge.toFixed(3));
}
let clayFrames=0,inkFrames=0;
inspectFrame=scene=>{
 if(scene.getObjectByName('碎泥').visible)clayFrames++;
 if(get('game').style.filter?.includes('grayscale'))inkFrames++;
};
for(let j=0;j<100&&readScene().boxing;j++){
 if(!readScene().hp)get('guide').onclick();
 press(j%5?'J':'U');stepGame(11);
}
inspectFrame=null;
assert(clayFrames&&inkFrames&&!readScene().boxing&&!get('game').style.filter);
console.log('Gate finish, clay, ink and return to walking verified.');

// Touch-sized entry from the book: monitor projected red spearheads during
// the actual line and flank encounters, then verify reset clears all paint.
for(const [w,h] of [[360,840],[844,390]]){
 globalThis.innerWidth=w;globalThis.innerHeight=h;listener.resize[0]();
 location.hash='#battlefield';listener.hashchange[0]();
 const sample={line:0,flank:0},max={line:0,flank:0};
 inspectFrame=(scene,cam)=>{
  const stage=readScene().boxing;
  const marks=scene.children.filter(m=>m.name==='枪路'&&m.visible);
  if(!['line','flank'].includes(stage)){assert.equal(marks.length,0);return}
  for(const m of marks){
   if(m.material.opacity<.9)continue;
   const tip=m.localToWorld(m.position.clone().set(0,0,1)).project(cam);
   sample[stage]++;
   max[stage]=Math.max(max[stage],Math.abs(tip.x),Math.abs(tip.y));
   assert(tip.z<1);
  }
 };
 stepGame(1);
 for(const stage of ['line','flank']){
  assert.equal(readScene().boxing,stage);
  for(let i=0;i<(stage==='line'?23:33);i++)stepGame(3);
  if(stage==='line'){
   for(let j=0;j<70&&readScene().boxing===stage;j++){
    if(!readScene().hp)get('guide').onclick();
    press(j%5?'J':'U');stepGame(11);
   }
  }
 }
 get('reset').onclick();stepGame(1);inspectFrame=null;
 console.log(w+'x'+h,'red samples',sample,'max |NDC|',max);
 assert(sample.line&&sample.flank&&max.line<.95&&max.flank<.95);
}

// Real two-finger input through the battlefield HUD. Step until the front
// rank is within reach, grab, sweep the stick and throw to either side.
for(const [w,h] of [[360,840],[390,844],[844,390]])for(const direction of [1,-1]){
 globalThis.innerWidth=w;globalThis.innerHeight=h;listener.resize[0]();
 location.hash='#battlefield';listener.hashchange[0]();
 stepGame(1);key('W');stepGame(31);key('W',false);
 pointer('grab','pointerdown',90);
 const held=stepGame(16);
 assert(held.grapple,JSON.stringify(held));
 let edge=0,sign=0,samples=0,heldRoot,startZ;
 inspectFrame=(scene,cam)=>{
  const m=scene.getObjectByName('投向');
  if(!sign){assert(!m.visible);return}
  assert(m.visible);
  scene.traverseVisible(o=>{
   if(o.name!=='长枪')return;
   const root=o.parent.parent;
   if(Math.hypot(root.position.x-m.position.x,root.position.z-m.position.z)<.01){
    heldRoot=root;startZ=m.position.z;
   }
  });
  const tip=m.localToWorld(m.position.clone().set(0,0,1)).project(cam);
  const origin=m.position.clone().project(cam);
  edge=Math.max(edge,Math.abs(tip.x),Math.abs(tip.y));
  assert(tip.z<1&&sign*(tip.x-origin.x)>.04,JSON.stringify({w,tip,origin,sign}));
  samples++;
 };
 for(sign of [-direction,direction]){
  pointer('joy',sign===-1?'pointerdown':'pointermove',91,47+sign*38);
  for(let j=0;j<4;j++){
   const r=stepGame(1);
   assert(r.grapple&&held.x===r.x&&held.n===r.n);
  }
 }
 sign=0;
 assert(heldRoot);
 pointer('grab','pointerup',90);
 pointer('joy','pointerup',91);
 const released=stepGame(1);
 assert(!released.grapple&&released.foes.includes(1));
 stepGame(7);
 assert(direction*(startZ-heldRoot.position.z)>1&&heldRoot.position.y>9.5);
 let extent=0,landed=false;
 inspectFrame=(scene,cam)=>{
  const point=heldRoot.position.clone().project(cam);
  extent=Math.max(extent,Math.abs(point.x),Math.abs(point.y));
  if(heldRoot.position.y===9)landed=true;
  assert(point.z<1);
 };
 for(let j=0;j<8;j++)stepGame(2);
 inspectFrame=null;
 assert(landed&&extent<.95,JSON.stringify({w,h,direction,extent,landed}));
 get('reset').onclick();stepGame(1);inspectFrame=null;
 console.log(w+'x'+h,'throw direction samples',samples,'max |NDC|',edge.toFixed(3),'throw',direction,extent.toFixed(3));
 assert(samples===8&&edge<.95);
}

// Lift the grab finger while a second finger commits the follow-up.
// The actual player and soldier rigs must complete both animations.
for(const action of ['punch','heavy']){
 location.hash='#battlefield';listener.hashchange[0]();
 stepGame(1);key('W');stepGame(31);key('W',false);
 pointer('grab','pointerdown',110);
 assert(stepGame(16).grapple);
 pointer(action,'pointerdown',111);pointer('grab','pointerup',110);
 const windup=stepGame(2);
 assert(windup.grapple&&windup.foes.every(hp=>hp===3));
 pointer(action,'pointerup',111);
 let frames=2;
 while(readScene().grapple&&frames<15){stepGame(1);frames++}
 const result=readScene();
 assert(!result.grapple&&result.foes.filter(hp=>hp===0).length===1);
 // Each stepGame call also renders a final 16 ms update.
 const elapsed=frames/30+.016*(frames-1);
 const delay=action==='heavy'?.28:.16;
 assert(elapsed>=delay-.00001&&elapsed<=delay+1/30+.01601);
 stepGame(13);
 get('reset').onclick();stepGame(1);
 console.log(action,'touch follow-up, first sampled hit (s)',elapsed.toFixed(3));
}

// The same punch key offers two different actions after blocking. Exercise
// the touch handlers, including a release and a new press between frames.
for(const [w,h] of [[360,840],[390,844],[844,390]]){
 globalThis.innerWidth=w;globalThis.innerHeight=h;listener.resize[0]();
 for(const follow of ['burst','hook','wait']){
  duel();
  pointer('guard','pointerdown',121);
  for(let j=0;j<48&&get('reply').textContent!=='迸发';j++)stepGame(1);
  assert.equal(get('reply').textContent,'迸发');
  assert.equal(readScene().hp,12);
  assert(get('tally').textContent.includes('松架'));
  if(follow!=='burst')pointer('guard','pointerup',121);
  if(follow==='wait'){
   stepGame(4);assert.equal(get('reply').textContent,'左摆');
   stepGame(21);assert.equal(get('reply').textContent,'出拳');
  }else{
   pointer('punch','pointerdown',122);
   pointer('punch','pointerup',122);
   const counter=stepGame(8);
   if(follow==='burst'){
    assert(counter.burst>0);
    pointer('guard','pointerup',121);
   }else assert(!counter.burst&&counter.beat===1);
   assert.deepEqual(counter.foes,[23]);
   assert.equal(get('reply').textContent,'出拳');
   assert.equal(counter.hp,12);
  }
  get('reset').onclick();stepGame(1);
  assert.equal(get('reply').textContent,'出拳');
 }
 console.log(w+'x'+h,'touch guard to burst, immediate release to hook, expiry and reset verified.');
}

for(const sign of [-1,1]){
 duel();
 const start=readScene();
 pointer('joy','pointerdown',142,47+38*sign);
 pointer('step','pointerdown',143);
 pointer('step','pointerup',143);
 stepGame(1);pointer('joy','pointerup',142);
 const end=stepGame(10);
 const d=Math.hypot(end.x-start.x,end.n-start.n);
 console.log('Joystick sidestep (m)',d.toFixed(4));
 assert(Math.abs(d-1.192)<.0001);
}

// Replay the two cuts through the actual input and render loop. A hidden
// shadow or invisible camera hull must not count as an obstruction.
import * as T from 'three';
const point=(m,x=0,y=0,z=0)=>m.localToWorld(new T.Vector3(x,y,z));
function inFrame(cam,p){
 const q=p.clone().project(cam);
 assert(q.z>-1&&q.z<1);
 return Math.max(Math.abs(q.x),Math.abs(q.y));
}
globalThis.innerWidth=360;globalThis.innerHeight=840;listener.resize[0]();
location.hash='#duel';listener.hashchange[0]();stepGame(1);
let fallSamples=0,fallEdge=0,retained=0,changed=0,heldHand;
inspectFrame=(scene,cam)=>{
 const r=readScene(),hero=scene.getObjectByName('Lu Zhishen');
 const officer=scene.getObjectByName('哨棒').parent.parent.parent;
 if(r.finish){
  assert(r.bare&&officer.visible);
  for(const model of [hero,officer]){
   const face=point(model.getObjectByName('面部'),0,.14,0);
   fallEdge=Math.max(fallEdge,inFrame(cam,face));
  }
  fallSamples++;
 }
 if(r.stage==='wind'){
  if(officer.visible){assert(!changed);retained++}
  else changed++;
 }
 if(r.stage==='echo')heldHand=hero.worldToLocal(point(hero.getObjectByName('右手')));
 if(r.ending&&r.ending<.5){
  const hand=hero.worldToLocal(point(hero.getObjectByName('右手')));
  // Allow the small breathing cycle after the initial match.
  assert(heldHand.distanceTo(hand)<(r.ending<.04 ? .001 : .009));
 }
};
for(let j=0;j<90&&readScene().boxing==='duel'&&!readScene().finish;j++){
 press(Math.floor(j/4)%3!==2?'U':'J');stepGame(9);
}
for(let j=0;j<90&&readScene().stage!=='street';j++)stepGame(2);
assert(readScene().stage==='street'&&retained>5&&changed>6&&fallSamples>8&&fallEdge<.95);
for(const [j,label] of ['泼肉末','第一拳','第二拳','第三拳'].entries()){
 assert(!get('guide').hidden&&get('guide').textContent===label);
 get('guide').onclick();assert(get('guide').hidden);
 if(j<3)assert.equal(stepGame(85).hits,j);
}
stepGame(16);assert(heldHand&&readScene().hits===2);
for(let j=0;j<25&&!readScene().ending;j++)stepGame(1);
assert(readScene().ending>0&&!get('call').hidden);
listener.keydown.at(-1)({code:'Space',target:{tagName:'BODY'},preventDefault:noop});
assert(stepGame(5).ending>0);inspectFrame=null;
console.log('Duel fall',fallSamples,'frames, max |NDC|',fallEdge.toFixed(3),'sand frames',retained,changed,'stopped wrist matched.');

for(const [w,h] of [[320,900],[360,840],[390,844],[844,390],[1280,720]]){
 globalThis.innerWidth=w;globalThis.innerHeight=h;listener.resize[0]();
 location.hash='#wake';listener.hashchange[0]();
 let edge=0,visible=0,door=0,oldHand,finalGap,cleared=false;
 inspectFrame=(scene,cam)=>{
  const t=readScene().ending,hero=scene.getObjectByName('Lu Zhishen');
  const elder=scene.getObjectByName('智真长老'),bronze=scene.getObjectByName('首院 · 铜香炉');
  const gate=scene.getObjectByName('前殿');
  const shrine=scene.getObjectByName('前殿内龛'),statue=scene.getObjectByName('前殿 · 铜坐佛');
  if(!t){
   assert(!elder.visible&&!shrine.visible&&!scene.getObjectByName('散香').visible);
   assert(scene.getObjectByName('线香').visible&&bronze.rotation.x===0);
   cleared=true;return;
  }
  assert(elder.visible&&scene.getObjectByName('散香').visible&&!scene.getObjectByName('线香').visible);
  const swing=Math.abs(gate.children[0].rotation.y);
  assert(swing>=door);door=swing;
  const face=point(elder.getObjectByName('智真眉间'),0,0,.134);
  const brow=point(statue,0,1.87,.321);
  const close=t>=closeCut;
  const hand=point(hero.getObjectByName('右手'));
  if(oldHand)assert(oldHand.distanceTo(hand)<.42);
  oldHand=hand;
  const refs=close?[face,brow,point(elder,0,.01,0),point(elder,-.38,1,0),point(elder,.38,1,0)]
    :[hand,point(hero.getObjectByName('面部'),0,.14,0),point(bronze,0,.85,0),face];
  for(const v of refs){
   edge=Math.max(edge,inFrame(cam,v));
  }
  if(t>=1.46){
   const ray=new T.Raycaster(cam.position,face.clone().sub(cam.position).normalize(),0,face.distanceTo(cam.position)-.025);
   const candidates=[];let monks=0,elders=0;
   scene.traverseVisible(m=>{
    if(m.name==='智真眉间')elders++;
    if(m.isSkinnedMesh){
     monks++;
     assert(point(m.skeleton.bones[0]).y<9.65,'A courtyard monk is standing');
    }
    if(!m.isMesh||!m.material?.visible||!m.material.depthWrite||m.material.transparent)return;
    for(let a=m;a;a=a.parent)if(a===elder)return;
    candidates.push(m);
   });
   assert.equal(monks,12);assert.equal(elders,1);
   const hit=ray.intersectObjects(candidates,false)[0];
   assert(!hit,JSON.stringify({w,t,obstruction:hit?.object.name,parent:hit?.object.parent.name}));
   if(close){
    const local=gate.worldToLocal(elder.position.clone());
    assert(Math.abs(local.x)<.25&&local.z>0&&local.z<.40);
    assert(shrine.visible&&brow.y>face.y);
    // Compare the two projected silhouettes, not a fixed pixel offset.
    const right=point(elder.getObjectByName('智真眉间'),.16,0,.02).project(cam);
    const left=point(statue,-.31,1.78,.08).project(cam);
    assert(left.x>right.x,'The two faces coincide');
    ray.set(cam.position,brow.clone().sub(cam.position).normalize());
    ray.far=cam.position.distanceTo(brow)+.16;
    const first=ray.intersectObjects([...candidates,elder],true)[0];
    assert(first?.object===statue,'Buddha blocked by '+first?.object.name);
   }
   visible++;
  }
  if(t>4.8){
   const toward=elder.position.clone().sub(hero.position).setY(0).normalize();
   assert(hero.getWorldDirection(new T.Vector3()).dot(toward)>.99);
   const palms=['右掌','左掌'].map(n=>point(elder.getObjectByName(n)));
   finalGap=palms[0].distanceTo(palms[1]);
  }
 };
 for(let i=0;i<36;i++)stepGame(4);
 console.log(w+'x'+h,'wake max |NDC|',edge.toFixed(3),'unobstructed samples',visible,'palm spacing',finalGap?.toFixed(3));
 assert(edge<.94&&visible>=25&&door>1.5&&finalGap>.045&&finalGap<.05);
 assert(!get('guide').hidden&&get('guide').textContent==='重回半山');
 get('guide').onclick();stepGame(1);inspectFrame=null;
 assert(cleared);
}

// Check both fresh mobile inputs and framing during the market beats.
for(const [w,h] of [[320,900],[360,840],[390,844],[844,390],[1280,720]]){
 globalThis.innerWidth=w;globalThis.innerHeight=h;listener.resize[0]();
 location.hash='#bazaar';listener.hashchange[0]();stepGame(1);
 get('guide').onclick();stepGame(73);
 let edge=0,gap=Infinity;
 const samples=[0,0,0],seen=[0,0];
 inspectFrame=(scene,cam)=>{
  const r=readScene(),hero=scene.getObjectByName('Lu Zhishen'),butcher=scene.getObjectByName('郑屠');
  const oil=scene.getObjectByName('油酱铺'),silk=scene.getObjectByName('彩帛铺');
  assert(!(oil.visible&&silk.visible));
  const target=point(butcher.getObjectByName('郑屠头部'),0,.12,.14);
  for(const p of [target,point(butcher.getObjectByName('郑屠头部'),0,.34,0),
   point(hero.getObjectByName('面部'),0,.25,0),point(butcher.getObjectByName('郑屠尖刀'),0,.46,0)]){
    edge=Math.max(edge,inFrame(cam,p));
  }
  if(r.stage==='echo'){
   assert(!oil.visible&&!silk.visible&&r.hits===2&&!get('call').hidden);
   samples[2]++;
   const hand=point(hero.getObjectByName('右手')).project(cam);
   const face=target.clone().project(cam);
   gap=Math.min(gap,Math.hypot((hand.x-face.x)*w/2,(hand.y-face.y)*h/2));
  }
  for(const [i,m] of [oil,silk].entries()){
   if(!m.visible)continue;
   if(!samples[i])seen[i]=r.hits;
   assert.equal(r.hits,i+1);
   assert(inFrame(cam,point(m))<.85);
   samples[i]++;
  }
 };
 for(let i=0;i<3;i++){
  assert.equal(get('guide').textContent,['第一拳','第二拳','第三拳'][i]);
  get('guide').onclick();
  for(let j=0;j<19&&get('guide').hidden&&readScene().stage!=='echo';j++)stepGame(1);
 }
 for(let j=0;j<10;j++)stepGame(1);
 console.log(w+'x'+h,'market frames',samples,'max |NDC|',edge.toFixed(3),'wrist to face px',gap.toFixed(1));
 assert(edge<.93&&gap>14);assert.deepEqual(seen,[1,2]);assert(samples.every(n=>n>=6));
 inspectFrame=null;
}

// Visibility, the guidebook, page cache and GL loss are independent.
// A single resume must not start market sound behind a modal or deliver
// a buffered punch. Exercise both orders during the first wind-up.
{
 const hidden=v=>{document.hidden=v;docEvents.visibilitychange()};
 const lose=()=>canvasEvents.webglcontextlost({preventDefault:noop});
 const restore=()=>canvasEvents.webglcontextrestored();
 location.hash='#bazaar';listener.hashchange[0]();stepGame(1);
 pointer('joy','pointerdown',302,86);lose();
 assert.equal(get('knob').style.transform,'');
 hidden(true);restore();const silent=plays;
 press('J');get('guide').onclick();
 assert.equal(stepGame(95).stage,'street');
 hidden(false);assert.equal(plays,silent+2);
 get('guide').onclick();stepGame(77);
 assert.equal(readScene().stage,'guard');
 get('guide').onclick();stepGame(2);
 get('book').onclick();
 const before=plays;
 lose();hidden(true);restore();hidden(false);
 assert.equal(stepGame(50).hits,0);assert.equal(plays,before);
 lose();get('close').onclick();
 assert.equal(stepGame(50).hits,0);assert.equal(plays,before);
 listener.pagehide[0]();restore();
 assert.equal(stepGame(50).hits,0);assert.equal(plays,before);
 listener.pageshow[0]();assert.equal(plays,before+2);
 assert.equal(stepGame(31).hits,1);
 get('guide').onclick();stepGame(29);get('guide').onclick();stepGame(14);
 assert.equal(readScene().stage,'echo');
 const quiet=plays;
 hidden(true);lose();hidden(false);restore();
 assert.equal(plays,quiet);assert(stepGame(28).ending>0);
 console.log('Market visibility, guidebook, GL loss, page cache, input and silence verified.');
}

// Record Web Audio scheduling separately from the two street recordings.
// The interrupted strike may start neither a thump nor an accent.
{
 const starts=[],tones=[];
 const node=()=>({connect:noop,start(){starts.push(this)},stop:noop});
 const param={setValueAtTime:noop,linearRampToValueAtTime:noop,exponentialRampToValueAtTime:noop};
 globalThis.AudioContext=class{
  state='running';sampleRate=48000;currentTime=0;
  createBuffer(channels,n){return {getChannelData:()=>new Float32Array(n)}}
  createGain(){return {...node(),gain:param}}
  createBufferSource(){return node()}
  createOscillator(){return {...node(),frequency:param}}
  createBiquadFilter(){
   const f={...node(),Q:{},frequency:{...param,setValueAtTime(v){if(f.type==='bandpass')tones.push(v)}}};
   return f;
  }
 };
 location.hash='#bazaar';listener.hashchange[0]();stepGame(1);
 press('J');stepGame(75);starts.length=0;
 for(const [i,n] of [30,30,14].entries()){
  press('J');stepGame(n);
  assert.equal(starts.length,i<2?3:0);starts.length=0;
 }
 assert.deepEqual(tones,[2300,5900]);assert.equal(readScene().stage,'echo');
 console.log('Two audio accents, no third impact scheduled.');
}
