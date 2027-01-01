import {createActor} from '../../src/cast.js'
import {Vector3,Matrix4} from 'three'
import assert from 'node:assert/strict'
for(const kind of ['blue','red']){
  const a=createActor(kind)
  const obj=a.root.children[0],geo=obj.geometry,{skinIndex,position}=geo.attributes
  const joint=obj.skeleton.bones.findIndex(b=>b.name==='weapon'),w=obj.skeleton.bones[joint]
  const morph=geo.morphAttributes.position?.[0]
  const indices=[]
  for(let j=0;j<position.count;j++)if(skinIndex.getX(j)===joint)indices.push(j)
  assert(indices.length>200)
  const m=new Matrix4(),v=new Vector3(),d=new Vector3(),v2=new Vector3()
  for(const action of ['attack','wakeStone']){
    const duration=action==='attack'?(kind==='blue'?1.44:1.68):1.25
    let lowest=10,until=0,worst=0
    for(let i=0;i<=240;i++){
      a.update({id:kind,x:0,y:0,z:0,yaw:0,action,duration,t:i/240*duration},1/120)
      a.root.updateMatrixWorld(true)
      m.copy(w.matrixWorld).invert()
      for(const s of ['palm1','palm-1']){
        const p=a.point(s).applyMatrix4(m)
        worst=Math.max(worst,Math.hypot(p.x,p.z)*1.97)
      }
      for(const j of indices){
        v.fromBufferAttribute(position,j)
        if(morph)v.addScaledVector(d.fromBufferAttribute(morph,j),obj.morphTargetInfluences[0])
        const y=v.applyMatrix4(w.matrixWorld).y
        if(y<lowest){lowest=y;until=i/240}
      }
      for(const b of obj.skeleton.bones)assert(b.matrixWorld.elements.every(Number.isFinite))
    }
    console.log({kind,action,lowest,until,worst})
    if(action==='attack'){assert(lowest>-.001);assert(worst<.001)}
  }
}
