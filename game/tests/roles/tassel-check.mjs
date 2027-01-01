import {createActor} from '../../src/cast.js'
import {Vector3 as V,Matrix4} from 'three'
import assert from 'node:assert/strict'
const prior=process.argv[2]&&(await import(process.argv[2])).createActor
const actor=createActor('soldier',1),old=prior?.('soldier',1)
const mesh=actor.root.children[0],rig=mesh.skeleton.bones,weapon=rig.find(b=>b.name==='weapon')
const baseline=old?.root.children[0],bones=baseline?.skeleton.bones
const hair=rig.filter(b=>b.name.startsWith('silk'))
const {position,skinIndex,skinWeight,normal}=mesh.geometry.attributes
const matrices=rig.map(()=>new Matrix4()),pts=[],v=new V(),p=new V(),w=new V(),t=new V()
for(let i=0;i<position.count;i++)if(skinIndex.getY(i)>=rig.length-hair.length){
 const first=skinIndex.getY(i),second=skinIndex.getZ(i)
 const weights=[skinWeight.getX(i),skinWeight.getY(i),skinWeight.getZ(i)]
 assert(Math.abs(weights[0]+weights[1]+weights[2]-1)<1e-6&&Math.min(...weights)>=0)
 assert(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<1e-5)
 pts.push({first,second,weights,bind:new V().fromBufferAttribute(position,i)})
}
assert(pts.length===8*8*(4*4+5*3))
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
let minimum=10,ground=10,hinge=0,delta=0,held=0,samples=0,ang=0,span=0,root=0
const records=[]
function update(frame,dt,check=false){
 for(const a of [actor,old])if(a){a.update(frame,dt);a.root.updateMatrixWorld(true)}
 if(bones){
  for(let j=0;j<bones.length;j++)assert.deepEqual(rig[j].matrixWorld.elements,bones[j].matrixWorld.elements)
  for(const point of ['spearTip','spearBase','palm1','palm-1'])delta=Math.max(delta,actor.point(point).distanceTo(old.point(point)))
 }
 samples++
 if(!check)return
 const wm=weapon.matrixWorld
 for(let j=0;j<hair.length;j+=2){
   const k=rig.length-hair.length+j
   matrices[k].copy(hair[j].matrix)
   matrices[k+1].multiplyMatrices(matrices[k],hair[j+1].matrix)
   ang=Math.max(ang,hair[j].quaternion.angleTo(hair[j+1].quaternion))
   const a=Math.PI*j/8,x=Math.sin(a),z=Math.cos(a)
   p.set(.034*x,1.342,.034*z)
   root=Math.max(root,v.copy(p).applyMatrix4(matrices[k]).distanceTo(p))
   p.set(.042*x,1.257,.042*z)
   hinge=Math.max(hinge,v.copy(p).applyMatrix4(matrices[k]).distanceTo(t.copy(p).applyMatrix4(matrices[k+1])))
 }
 let shift=0,count=0
 w.set(0,0,0)
 for(let i=0;i<pts.length;i++){
   const {first,second,weights,bind}=pts[i]
   v.copy(bind).multiplyScalar(weights[0])
   v.addScaledVector(p.copy(bind).applyMatrix4(matrices[first]),weights[1])
   v.addScaledVector(p.copy(bind).applyMatrix4(matrices[second]),weights[2])
   const dist=Math.hypot(v.x,v.z)
   minimum=Math.min(minimum,dist-.021)
   span=Math.max(span,dist)
   if(bind.y<1.195){w.add(v);shift+=v.distanceTo(bind);count++}
   ground=Math.min(ground,v.applyMatrix4(wm).y)
 }
 w.multiplyScalar(1/count)
 records.push({t:frame.t,shift:shift/count,x:w.x,z:w.z,y:w.y})
}
for(const rate of [30,60,120])for(const chop of [true,false])for(const advance of [0,chop?1.48:1.29]){
 const info={id:'test',kind:'soldier',chop,move:chop?'chop':'thrust',y:0,yaw:0}
 for(let i=0;i<rate*1.2;i++)update({...info,t:i/rate,duration:1.19,action:'ready',lift:chop?smooth((i/rate-.62)/.57):0},1/rate)
 const duration=chop?1.35:1.16
 records.length=0
 for(let i=0;i<=Math.floor(rate*duration);i++){
   const t=i/rate,u=t/duration,z=advance*(smooth((u-.24)/.34)-.48*smooth((u-.68)/.32))
   const frame={...info,t,z,duration,action:'attack',lift:chop?1:0,lunge:{advance}}
   update(frame,1/rate,true)
   if(i%8===0){
     const prev=hair.map(b=>b.matrixWorld.toArray())
     update(frame,0)
     for(let j=0;j<prev.length;j++)assert.deepEqual(hair[j].matrixWorld.toArray(),prev[j])
     held++
   }
 }
 if(rate===60&&advance&&process.argv[3])console.table(records.filter((r,i)=>i%4===0).map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,+v.toFixed(3)]))))
}
console.log({samples,held,hair:hair.length,points:pts.length,triangles:baseline?(mesh.geometry.index.count-baseline.geometry.index.count)/3:null,minimum,ground,span,root,hinge,delta,ang})
assert(minimum>0&&ground>-.001&&root<1e-6&&hinge<1e-6&&delta<1e-6&&span>.09&&span<.24)
