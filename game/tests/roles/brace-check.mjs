import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createActor} from '../../src/cast.js'

for(const kind of ['red','luda']){
 const actor=createActor(kind),giant=kind==='red'
 const bar=actor.root.getObjectByName('weapon')
 const direction=new Vector3()
 const floor=giant?.081*1.97:.091
 const horizontal=()=>{
   direction.normalize()
   if(!giant)return direction.x>.9999
   // The canopy leads towards the attacker so both hands read across
   // the side-on view. Keep the height difference smaller than a fist.
   return direction.x>.86&&direction.z>.36&&direction.y>0&&direction.y<.12&&
     Math.abs(actor.point('palm1').y-actor.point('palm-1').y)<.09
 }
 const sample=(action,u,advance=0)=>{
   const duration=action==='shove'?.68:action==='guard'?.98:1.72
   actor.update({action,t:u*duration,duration,pushGuard:action==='guard',advance,
     moment:.5,guardBroken:action==='stagger',deflected:giant&&action==='stagger'},1/120)
   actor.root.updateMatrixWorld(true)
   const grip=actor.point('weapon')
   direction.setFromMatrixColumn(bar.matrixWorld,1)
   assert(grip.y+direction.y*(giant?1.25:1.122)>0)
   assert(grip.y-direction.y*(giant?.36:1.04)>0)
   for(const s of [-1,1]){
     const p=bar.worldToLocal(actor.point('palm'+s))
     assert(Math.hypot(p.x,p.z)<1e-6&&s*p.y>0,'loose grip')
     assert(actor.root.getObjectByName('arm'+s).scale.y<1.001,'stretched arm')
     const height=actor.point('foot'+s).y-floor
     assert(height>=-1e-5&&height<=(advance?.116:1e-5),'unplanted boot')
   }
   return grip
 }
 for(const action of ['shove','stagger']){
   for(const interrupted of [.07,.53]){
     const start=sample('guard',interrupted)
     assert(start.distanceTo(sample(action,0))<1e-6,'jump on contact')
   }
   for(let i=0;i<=60;i++)sample('guard',i/120)
   const ready=sample('guard',.5)
   assert(horizontal()&&ready.y>1.2&&ready.y<1.46)
   if(giant)assert(actor.root.children[0].morphTargetInfluences[0]<0)
   for(let i=0;i<=120;i++){
     const grip=sample(action,i/120,action==='shove'?(giant?.62:.54):0)
     if(action==='shove'){
       if(i===29)assert(grip.z<ready.z-.1,'no compression')
       if(i===60){
         assert(horizontal()&&grip.z>ready.z+.49,'short push')
         if(giant)assert(grip.distanceTo(new Vector3(0,.717,.727).multiplyScalar(1.97))<1e-6)
       }
     }else{
       if(i===11)assert(direction.normalize().y>.4,'tip did not recoil')
       if(i===50)assert(direction.normalize().y<-.34&&grip.y<ready.y-.09,'guard stayed up')
     }
   }
 }
}

const officer=createActor('luda')
function cover(t,blockAt){
 officer.update({action:'guard',unarmed:true,t,duration:.8,blockAt},1/120)
 assert(officer.point('palm-1').y>1.6&&officer.point('palm1').y>1.44)
 return officer.point('palm1')
}
const held=cover(.3)
assert(cover(.392,.3).z<held.z-.06)
assert(cover(.5,.3).distanceTo(held)<1e-6)
