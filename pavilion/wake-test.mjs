import * as T from 'three';
import {company} from './src/company.js';
import {buildTempleArt} from './src/templeArt.js';
import {incenseSmoke} from './src/temple.js';
import {incenseTips} from './src/censer.js';
const scene=new T.Scene(),temple={art:buildTempleArt(),temple:new T.Group(),shell:new T.Group(),artShadows:Array.from({length:3},()=>new T.Group())};
const team=company(scene,temple,new T.Group());
const a={i:0,x:0,n:0,dir:0,hurt:1,run:0,hp:0,swing:0,fly:0,variant:0};
const b={stage:'duel',bare:true,enemies:[a]};
const boss=scene.getObjectByName('哨棒').parent.parent.parent;
import assert from 'node:assert/strict';
import {frameWake,abbotAt,doorsAt,wakePose,callEnd,clearSmoke,echoSmoke,closeCut,sillX,onThreshold} from './src/wake.js';
import {stoppedPose} from './src/marketBeat.js';

// Sweep the rendered armour and face, including all four bare-hand stances.
let lowest=Infinity,clearance=Infinity;
for(let v=0;v<4;v++){
 a.variant=v;
 for(let i=0;i<=100;i++){
  a.down=i/100;
  team.draw(b,{x:0,n:1},1+a.down*.67);
  scene.updateMatrixWorld(true);
  let low=Infinity;
  boss.traverseVisible(m=>{
   if(m.isMesh)low=Math.min(low,new T.Box3().setFromObject(m,true).min.y-9);
  });
  lowest=Math.min(lowest,low);
  const head=new T.Box3().setFromObject(boss.getObjectByName('面部'),true);
  clearance=Math.min(clearance,head.min.y-9);
  assert(low>-.01&&low<.04&&head.min.y>9.04);
  if(i===100)assert(low<.01);
 }
}
console.log('Captain fall, 404 poses. Min ground offsets (m)',lowest.toFixed(4),'face',clearance.toFixed(4));
const urn=temple.art.children[2],stone=urn.getObjectByName('香炉石座'),bowl=urn.getObjectByName('首院 · 铜香炉');
const bounds=m=>new T.Box3().setFromObject(m,true);
urn.updateWorldMatrix(true,true);
const standing=bounds(bowl),base=bounds(stone);
const sticks=urn.getObjectByName('线香'),spill=urn.getObjectByName('散香');
assert(sticks.visible&&!spill.visible&&Math.abs(standing.min.y-base.max.y)<.001);
const tips=incenseSmoke({value:0}).children;
assert.equal(tips.length,3);
incenseTips.forEach((tip,i)=>{
  assert(tips[i].position.distanceTo(new T.Vector3(...tip).add(urn.position))<1e-6);
});
// A broad casting. Its upper roof is level with Lu's crown, below the pearl.
const size=standing.getSize(new T.Vector3());
assert(standing.max.y>2.03&&standing.max.y<2.12&&size.x<1.06&&size.x>.97&&size.y>size.x*1.90);
assert(base.max.x-base.min.x<.76&&base.max.x-base.min.x>.7);
// Look through the incense chamber and check both dragon columns.
const fromGate=x=>new T.Raycaster(new T.Vector3(urn.position.x+x,.86,urn.position.z+1),
  new T.Vector3(0,0,-1)).intersectObject(bowl);
assert(!fromGate(0).length&&fromGate(.21).length&&fromGate(-.21).length);
const roofAt=x=>new T.Raycaster(new T.Vector3(urn.position.x+x,2.5,urn.position.z),
  new T.Vector3(0,-1,0)).intersectObject(bowl)[0].point.y;
assert(roofAt(.429)>1.17&&roofAt(.429)<1.24&&roofAt(.285)>1.49&&roofAt(.285)<1.58);
assert(roofAt(.17)>1.77&&roofAt(.17)<1.89&&roofAt(0)>2.04);
// Both glancing hits must die away on their own. A foot always supports
// the casting, and the joss sticks follow the bronze, not the stone.
const pearl=new T.Vector3(0,standing.max.y,0),seated=pearl.clone().add(urn.position);
for(let i=0;i<16;i++){
  const dir=i*Math.PI/8;
  let shift=0;
  for(const t of [0,.08,.1275,.18,.255,.335,.47,.54]){
    urn.rock(Math.sin(dir),Math.cos(dir),t);
    urn.updateWorldMatrix(true,true);
    assert(sticks.visible&&!spill.visible);
    assert(bounds(stone).equals(base)&&Math.abs(bounds(bowl).min.y-base.max.y)<.0001);
    assert(sticks.matrixWorld.equals(bowl.matrixWorld));
    shift=Math.max(shift,bowl.localToWorld(pearl.clone()).distanceTo(seated));
  }
  assert(shift>.04&&shift<.055&&bounds(bowl).equals(standing));
}
urn.topple(true);
assert(!sticks.visible&&spill.visible);
assert(bounds(stone).equals(base));
const lying=bounds(bowl);
assert(lying.min.y>.005&&lying.min.y<.02&&lying.min.x>base.max.x&&lying.max.y<1.01&&lying.max.y>.94);
const vertices=bowl.geometry.attributes.position,point=new T.Vector3();
let lower=Infinity,upper=Infinity;
for(let i=0;i<vertices.count;i++){
  const y=point.fromBufferAttribute(vertices,i).applyMatrix4(bowl.matrixWorld).y;
  if(vertices.getY(i)<.8)lower=Math.min(lower,y);
  else upper=Math.min(upper,y);
}
assert(Math.abs(upper-lower)<.002);
console.log('Censer upright / fallen (m)',standing.max.y.toFixed(3),size.x.toFixed(3),lying.max.y.toFixed(3));
team.reset();
assert(bounds(bowl).equals(standing)&&!spill.visible&&sticks.visible);
assert.equal(clearSmoke(0),echoSmoke(callEnd));
assert(clearSmoke(0)>=1.3&&clearSmoke(0)<1.61);
assert.equal(clearSmoke(1.06),0);
const cam=new T.PerspectiveCamera(50,.41,.1,120);
frameWake(cam,0,true);
const fixed=cam.matrixWorld.clone();
frameWake(cam,closeCut,true);
const fixedClose=cam.matrixWorld.clone();
assert(!fixed.equals(fixedClose));
assert(onThreshold>sillX&&onThreshold-sillX<.40);
for(let i=0;i<=500;i++){
 const t=i/100;
 frameWake(cam,t,true);assert(cam.matrixWorld.equals(t<closeCut?fixed:fixedClose));
 const {x,run,gather}=abbotAt(t);
 if(x>-34.4)assert(doorsAt(t)>.59);
 if(t>=closeCut)assert(Math.abs(x-onThreshold)<1e-5&&run===0);
 if(t>=4.72)assert(run===0&&gather===1);
 const pose=wakePose(t,stoppedPose());
 assert(pose.punch<.46);
 if(t<.52)assert(!pose.relax&&!pose.pivot);
 if(t>=1.94)assert(pose.relax===1&&pose.pivot===1);
}
