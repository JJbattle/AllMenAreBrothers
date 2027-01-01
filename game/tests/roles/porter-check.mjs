// Measure the firewood in chest space, not on the downhill slope.
import assert from 'node:assert/strict'
import {Vector3 as V} from 'three'
import {createActor} from '../../src/cast.js'

const prev=process.argv[2]&&(await import(process.argv[2])).createActor
const others=[['elder',0],['attendant',0],['monk',0],['monk',1],['monk',2],
  ['blue',0],['red',0],['soldier',1],['zheng',0],['luda',0]]
let unchanged=0
if(prev)for(const [kind,variant] of others){
  const geometry=make=>make(kind,variant).root.children[0].geometry
  const a=geometry(createActor),b=geometry(prev)
  const same=(u,v)=>{
    assert.equal(u.itemSize,v.itemSize)
    assert.equal(u.normalized,v.normalized)
    assert.deepEqual(u.array,v.array,kind+variant+' geometry changed')
  }
  same(a.index,b.index)
  assert.deepEqual(Object.keys(a.attributes),Object.keys(b.attributes))
  for(const key in a.attributes)same(a.attributes[key],b.attributes[key])
  assert.equal(a.morphTargetsRelative,b.morphTargetsRelative)
  assert.deepEqual(Object.keys(a.morphAttributes),Object.keys(b.morphAttributes))
  for(const key in a.morphAttributes){
    const aa=a.morphAttributes[key],bb=b.morphAttributes[key]
    assert.equal(aa.length,bb.length)
    aa.forEach((att,j)=>same(att,bb[j]))
  }
  unchanged++
}

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const handNames=['arm-1','wrist-1','palm-1','arm1','wrist1','palm1']
const anchor=new V(.132,.35,.198),centre=new V(0,.31,-.245),p=new V(),q=new V()
const mm=x=>+(x*1000).toFixed(6)
const reports=[]
let samples=0,holds=0,checks=0,wristSlip=0,ropeSlip=0,ropeAngle=0,maxLength=0
for(const hz of [30,60,120]){
  const porter=createActor('wood',0),before=prev?.('wood',0)
  const mesh=porter.root.children[0],bones=mesh.skeleton.bones
  const joint=Object.fromEntries(bones.map(b=>[b.name,b]))
  const {weapon,palm1}=joint
  const bound=mesh.geometry.attributes.skinIndex
  assert(bound.array.some((index,j)=>j%4===0&&bones[index]===weapon),'missing bundle vertices')
  let low=Infinity,high=-Infinity,speed=0,turn=0,drift=0
  const pose=handNames.map(name=>({bone:joint[name],pos:new V(),rot:joint[name].quaternion.clone()}))
  for(const action of ['idle','walk']){
    const walking=action==='walk'
    for(let i=0;i<=(walking?6:2)*hz;i++){
      const t=i/hz,travel=walking?t*1.96:0
      const frame={id:'porter'+hz,action,t,x:5.38-travel*.36,z:-20.06+travel*.93,
        y:1.5-.06*travel,yaw:-.48+.15*Math.sin(travel),duration:1,
        yielding:walking?smooth((t-1.3)/1.2)*(1-smooth((t-3.5)/1.2)):0}
      for(const actor of [porter,before])if(actor){
        actor.update(frame,1/hz)
        actor.root.updateMatrixWorld(true)
      }
      if(before){
        assert(porter.root.matrixWorld.equals(before.root.matrixWorld))
        const old=before.root.children[0].skeleton.bones
        for(const [j,b] of bones.entries()){
          if(b===weapon||handNames.includes(b.name))continue
          assert.equal(b.name,old[j].name)
          assert(b.matrixWorld.equals(old[j].matrixWorld),b.name+' moved at '+action+' '+t)
          checks++
        }
      }
      for(const s of [-1,1]){
        const wrist=joint['wrist'+s],palm=joint['palm'+s]
        wristSlip=Math.max(wristSlip,p.set(0,-.303,0).applyMatrix4(wrist.matrixWorld)
          .distanceTo(q.setFromMatrixPosition(palm.matrixWorld)))
        maxLength=Math.max(maxLength,wrist.scale.y*.303)
      }
      ropeSlip=Math.max(ropeSlip,p.copy(anchor).applyMatrix4(weapon.matrixWorld)
        .distanceTo(q.setFromMatrixPosition(palm1.matrixWorld)))
      ropeAngle=Math.max(ropeAngle,palm1.quaternion.angleTo(weapon.quaternion))
      p.copy(centre).applyMatrix4(weapon.matrix).sub(centre)
      if(walking){
        low=Math.min(low,p.y);high=Math.max(high,p.y)
        drift=Math.max(drift,p.length())
      }
      // Check joint motion in body coordinates so root travel and turns
      // cannot mask a pop. A fresh action has its own starting pose.
      for(const {bone,pos,rot} of pose){
        if(i){
          speed=Math.max(speed,hz*pos.distanceTo(bone.position))
          turn=Math.max(turn,hz*rot.angleTo(bone.quaternion))
        }
        pos.copy(bone.position);rot.copy(bone.quaternion)
      }
      if(i%7===0){
        const frozen=bones.map(b=>b.matrixWorld.clone())
        const weights=mesh.morphTargetInfluences?.slice()
        porter.update(frame,0)
        porter.root.updateMatrixWorld(true)
        assert(bones.every((b,j)=>b.matrixWorld.equals(frozen[j])),'held pose moved')
        assert.deepEqual(mesh.morphTargetInfluences,weights)
        holds++
      }
      samples++
    }
  }
  reports.push({hz,bobMm:mm(high-low),driftMm:mm(drift),peakMetresPerSec:+speed.toFixed(4),
    peakRadiansPerSec:+turn.toFixed(4)})
}
console.log({samples,holds,checks,unchanged,wristSlipMm:mm(wristSlip),ropeSlipMm:mm(ropeSlip),
  ropeAngleRad:ropeAngle,maxForearmMm:mm(maxLength),reports})
assert(wristSlip<1e-6&&ropeSlip<1e-6&&ropeAngle<1e-6,'hand or rope alignment')
assert(maxLength<=.303001,'forearm overextension')
for(const report of reports){
  assert(report.bobMm>.25&&report.driftMm<60,'bundle motion outside a small sway')
  assert(report.peakMetresPerSec<4&&report.peakRadiansPerSec<14,'discontinuous arm motion')
}
