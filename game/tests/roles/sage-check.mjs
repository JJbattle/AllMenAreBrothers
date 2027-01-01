// Rehearse the doorway on the scene clock without changing the scene.
import assert from 'node:assert/strict'
import {Vector3 as V} from 'three'
import {createActor} from '../../src/cast.js'
import {abbotAt} from '../../../pavilion/src/wake.js'
const prev=process.argv[2]&&(await import(process.argv[2])).createActor
const sage=createActor('elder',0),old=prev?.('elder',0)
const mesh=sage.root.children[0],geo=mesh.geometry,other=old?.root.children[0]
const {position,skinIndex,normal}=geo.attributes
const start=g=>g.attributes.skinIndex.array.findIndex((k,j)=>j%4===0&&k!==2)/4
const count=start(geo)
const [lid,beard]=geo.morphAttributes.position
let eyes=0,hair=0,tris=0,minArea=Infinity,otherMesh=0
const v=new V(),p=new V(),q=new V()
for(let i=0;i<position.count;i++){
 const l=lid.getY(i),tip=beard.getZ(i)
 if(l!==0)eyes++
 if(tip!==0)hair++
 if(i>=count){assert(l===0&&tip===0);continue}
 assert.equal(skinIndex.getX(i),2)
 assert(v.fromBufferAttribute(normal,i).lengthSq()>.99)
}
for(let j=0;j<geo.index.count&&geo.index.array[j]<count;j+=3){
 tris++
 for(const k of [0,.5,1]){
   const get=(point,n)=>{
     const a=geo.index.array[j+n]
     return point.fromBufferAttribute(position,a).addScaledVector(new V().fromBufferAttribute(lid,a),k).addScaledVector(new V().fromBufferAttribute(beard,a),1-k)
   }
   get(v,0);get(p,1);get(q,2)
   minArea=Math.min(minArea,p.sub(v).cross(q.sub(v)).length()*.5)
 }
}
if(prev){
 const g=other.geometry,base=start(g)
 for(const [key,att] of Object.entries(geo.attributes))assert.deepEqual(att.array.slice(count*att.itemSize),g.attributes[key].array.slice(base*att.itemSize))
 const tail=(g,n)=>Array.from(g.index.array.slice(g.index.array.findIndex(i=>i>=n)),j=>j-n)
 assert.deepEqual(tail(geo,count),tail(g,base))
 for(const [kind,variant] of [['attendant',0],['monk',0],['monk',1],['monk',2],['blue',0],['red',0],['soldier',1],['zheng',0],['wood',0],['luda',0]]){
    const m=createActor(kind,variant).root.children[0].geometry,n=prev(kind,variant).root.children[0].geometry
    for(const [key,att] of Object.entries(m.attributes))assert.deepEqual(att.array,n.attributes[key].array)
    assert.deepEqual(m.index.array,n.index.array)
    otherMesh++
 }
}
let samples=0,holds=0
const angles=[]
for(const rate of [30,60,120]){
 let peak=0,blinks=0,closed=false,startV=null,endV=null
 for(let i=0;i<=rate*5;i++){
   const time=i/rate,walk=time>=1.46&&time<3.22
   const frame={id:'elder'+rate,x:abbotAt(time).x,y:9.015,z:-44,yaw:Math.PI/2,action:walk?'walk':'idle',t:time-(walk?1.46:time>=3.22?3.22:0)}
   for(const a of [sage,old])if(a){a.update(frame,1/rate);a.root.updateMatrixWorld(true)}
   for(const [j,b] of mesh.skeleton.bones.entries()){
     if(b.name==='head'){
       if(time>=3.34&&!startV)startV=b.getWorldDirection(new V())
       if(time>=4.24&&!endV)endV=b.getWorldDirection(new V())
       if(other)assert(b.getWorldPosition(p).distanceTo(other.skeleton.bones[j].getWorldPosition(q))<1e-6)
     }else if(other)assert.deepEqual(b.matrixWorld.elements,other.skeleton.bones[j].matrixWorld.elements)
   }
   const blink=mesh.morphTargetInfluences[0]
   if(time<3.22||time>3.64)assert.equal(blink,0)
   if(!closed&&blink>.5)blinks++
   closed=blink>.5;peak=Math.max(blink,peak)
   assert(mesh.morphTargetInfluences.every(k=>k>=0&&k<=1))
   if(i%7===0){
     const before=mesh.morphTargetInfluences.slice(),face=sage.point('eyes')
     sage.update(frame,0)
     assert.deepEqual(mesh.morphTargetInfluences,before)
     assert(sage.point('eyes').distanceTo(face)<1e-7)
     holds++
   }
   samples++
 }
 angles.push([rate,blinks,peak,startV.angleTo(endV)*180/Math.PI])
 assert(blinks===1&&peak>.98)
}
console.log({count,tris,minArea,eyes,hair,samples,holds,angles,otherMesh,added:other?(geo.index.count-other.geometry.index.count)/3:null})
assert(minArea>1e-14&&eyes>400&&hair>300)
