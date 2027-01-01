// Test the abbot at the threshold with the same clock as the game.
import assert from 'node:assert/strict'
import {Vector3 as V} from 'three'
import {createActor} from '../../src/cast.js'
import {abbotAt} from '../../../pavilion/src/wake.js'
const prev=process.argv[2]&&(await import(process.argv[2])).createActor
const actor=createActor('elder',0),old=prev?.('elder',0)
const mesh=actor.root.children[0],geo=mesh.geometry,other=old?.root.children[0]
const {position,skinIndex,normal}=geo.attributes,bones=mesh.skeleton.bones
const joint=Object.fromEntries(bones.map(b=>[b.name,b]))
const fold=geo.morphAttributes.position[2],rise=geo.morphAttributes.normal[2]
const hand=[[],[]],v=new V(),p=new V(),q=new V(),n=new V(),d=new V()
let cloth=0,faces=0,minArea=Infinity,others=0
const moving=new Set()
for(let i=0;i<position.count;i++){
  const name=bones[skinIndex.getX(i)].name
  if(name.startsWith('palm'))hand[name==='palm1'?1:0].push(new V().fromBufferAttribute(position,i))
  if(v.fromBufferAttribute(fold,i).lengthSq()>0){
    assert.equal(name,'body')
    cloth++
    moving.add(i)
    for(const k of [0,.25,.5,.75,1]){
      n.fromBufferAttribute(normal,i).addScaledVector(d.fromBufferAttribute(rise,i),k)
      assert(n.lengthSq()>.01)
    }
  }
}
assert.equal(hand[0].length,hand[1].length)
assert(hand[0].length>950&&cloth>1000)
for(let j=0;j<geo.index.count;j+=3){
  const ids=geo.index.array.subarray(j,j+3)
  if(!ids.some(id=>moving.has(id)))continue
  faces++
  for(const k of [0,.25,.5,.75,1]){
    const get=(point,i)=>point.fromBufferAttribute(position,i).addScaledVector(d.fromBufferAttribute(fold,i),k)
    get(v,ids[0]);get(p,ids[1]);get(q,ids[2])
    minArea=Math.min(minArea,p.sub(v).cross(q.sub(v)).length()*.5)
  }
}
assert(minArea>1e-12)
if(prev){
  const count=geo.attributes.skinIndex.array.findIndex((k,j)=>j%4===0&&k!==2)/4
  for(const [key,att] of Object.entries(geo.attributes))assert.deepEqual(att.array.slice(0,count*att.itemSize),other.geometry.attributes[key].array.slice(0,count*att.itemSize))
  for(const [kind,variant] of [['attendant',0],['monk',0],['monk',1],['monk',2],['blue',0],['red',0],['soldier',1],['zheng',0],['wood',0],['luda',0]]){
    const m=createActor(kind,variant).root.children[0].geometry,n=prev(kind,variant).root.children[0].geometry
    for(const [key,att] of Object.entries(m.attributes))assert.deepEqual(att.array,n.attributes[key].array)
    assert.deepEqual(m.index.array,n.index.array)
    others++
  }
}
let samples=0,holds=0,maxSlip=0,minGap=Infinity,maxStopGap=0,checks=0
const final=[]
for(const rate of [30,60,120]){
  let lift=0
  for(let i=0;i<=rate*5;i++){
    const time=i/rate,walk=time>=1.46&&time<3.22
    const frame={id:'elder'+rate,x:abbotAt(time).x,y:9.015,z:-44,yaw:Math.PI/2,action:walk?'walk':'idle',t:time-(walk?1.46:time>=3.22?3.22:0)}
    for(const a of [actor,old])if(a){a.update(frame,1/rate);a.root.updateMatrixWorld(true)}
    for(const [j,b] of bones.entries()){
      if(other&&!/^(arm|wrist|palm)-?1$/.test(b.name)){
        assert.deepEqual(b.matrixWorld.elements,other.skeleton.bones[j].matrixWorld.elements)
        checks++
      }
    }
    const w=mesh.morphTargetInfluences
    if(other)assert.deepEqual(w.slice(0,2),other.morphTargetInfluences.slice(0,2))
    if(time<3.4)assert.equal(w[2],0)
    if(time>4.18)assert.equal(w[2],1)
    if(time>3.22)assert(w[2]>=lift)
    lift=w[2]
    const gaps=[0,0,0,0]
    for(const s of [-1,1]){
      const palm=joint['palm'+s],wrist=joint['wrist'+s],side=(s+1)/2
      maxSlip=Math.max(maxSlip,v.set(0,-.303,0).applyMatrix4(wrist.matrixWorld).distanceTo(palm.getWorldPosition(q)))
      const near=[1,1,1,1]
      for(const pt of hand[side]){
        v.copy(pt).applyQuaternion(palm.quaternion).add(palm.position)
        minGap=Math.min(minGap,s*v.x)
        if(pt.y<.128)continue
        const k=Math.round(pt.z/.0215+1.5)
        if(k<0||k>=4)continue
        near[k]=Math.min(near[k],s*v.x)
      }
      for(let j=0;j<4;j++)gaps[j]+=near[j]
    }
    if(time>4.18)maxStopGap=Math.max(maxStopGap,...gaps)
    if(i===rate*5)final.push(gaps.map(a=>+(a*1000).toFixed(3)))
    if(i%7===0){
      const before=w.slice(),pose=bones.map(b=>b.matrixWorld.clone())
      actor.update(frame,0)
      actor.root.updateMatrixWorld(true)
      assert.deepEqual(mesh.morphTargetInfluences,before)
      assert(bones.every((b,j)=>b.matrixWorld.equals(pose[j])))
      holds++
    }
    samples++
  }
}
console.log({cloth,faces,minArea,samples,holds,minGap,maxSlip,maxStopGap,final,checks,others,added:other?(geo.index.count-other.geometry.index.count)/3:null})
assert(minGap>=0&&maxStopGap<.001&&maxSlip<1e-6)
