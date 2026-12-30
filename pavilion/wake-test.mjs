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
// Compare to a 1.70 m monk, allowing a little extra height for the finial.
const size=standing.getSize(new T.Vector3());
assert(standing.max.y>1.75&&standing.max.y<1.90&&size.x<.80&&size.x>.69&&size.y>size.x*2.2);
assert(base.max.x-base.min.x<.60);
// Look through the incense chamber and check both dragon columns.
const fromGate=x=>new T.Raycaster(new T.Vector3(urn.position.x+x,.76,urn.position.z+1),
  new T.Vector3(0,0,-1)).intersectObject(bowl);
assert(!fromGate(0).length&&fromGate(.16).length&&fromGate(-.16).length);
const roofAt=x=>new T.Raycaster(new T.Vector3(urn.position.x+x,2,urn.position.z),
  new T.Vector3(0,-1,0)).intersectObject(bowl)[0].point.y;
assert(roofAt(.338)>1.04&&roofAt(.338)<1.15&&roofAt(.22)>1.33&&roofAt(.22)<1.47);
assert(roofAt(.14)>1.59&&roofAt(.14)<1.69&&roofAt(0)>1.8);
urn.topple(true);
assert(!sticks.visible&&spill.visible);
assert(bounds(stone).equals(base));
const lying=bounds(bowl);
assert(lying.min.y>.005&&lying.min.y<.02&&lying.min.x>base.max.x&&lying.max.y<.8);
const vertices=bowl.geometry.attributes.position,point=new T.Vector3();
let lower=Infinity,upper=Infinity;
for(let i=0;i<vertices.count;i++){
  const y=point.fromBufferAttribute(vertices,i).applyMatrix4(bowl.matrixWorld).y;
  if(vertices.getY(i)<.8)lower=Math.min(lower,y);
  else upper=Math.min(upper,y);
}
assert(Math.abs(upper-lower)<.002);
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
