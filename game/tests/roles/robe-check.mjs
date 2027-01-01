// Supply the path to the last cast module (relative to this file) for a
// side-by-side check. Without one, inspect the current skin and handholds.
import {createActor} from '../../src/cast.js'
import {Vector3,Matrix4} from 'three'
import assert from 'node:assert/strict'
const before=process.argv[2]&&(await import(process.argv[2])).createActor
const props=['position','normal','skinIndex','skinWeight','color','uv']
const other=['red','blue','soldier','luda','wood','zheng','elder','attendant']
if(before) for(const k of other) {
  const a=before(k).root.children[0].geometry,b=createActor(k).root.children[0].geometry
  for(const key of props)assert.deepEqual(a.attributes[key].array,b.attributes[key].array,k+' '+key)
  assert.deepEqual(a.index.array,b.index.array,k+' index')
}
let count=0,held=0,change=0,delta=0,error=0
for(let v=0;v<3;v++){
  const now=createActor('monk',v),old=before?.('monk',v),mesh=now.root.children[0]
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes
  if(old)console.log('cut',v,'triangle change',(mesh.geometry.index.count-old.root.children[0].geometry.index.count)/3)
  let blends=0
  for(let i=0;i<position.count;i++){
    let w=0,n=0
    for(let j=0;j<4;j++){
      const x=skinWeight.getComponent(i,j)
      assert(x>=0 && x<=1)
      assert(skinIndex.getComponent(i,j)<mesh.skeleton.bones.length)
      w+=x
      if(x>0)n++
    }
    if(n>1)blends++
    error=Math.max(error,Math.abs(w-1))
  }
  assert(error<1e-6 && blends>800)
  console.log('blended vertices',blends)
  const local=new Matrix4(),p=new Vector3()
  for(const move of ['chop','thrust','sweep']){
    const duration=move==='chop'?1.23:move==='sweep'?1.42:1.18
    for(let i=-2;i<=180;i++){
      const a={id:'m'+v,action:i<0?'idle':'attack',move,t:i<0?0:i/180*duration,duration}
      for(const actor of [old,now])if(actor){actor.update(a,1/120);actor.root.updateMatrixWorld(true)}
      if(i<0)continue
      count++
      const bones=mesh.skeleton.bones
      for(const [j,b] of bones.entries()){
        const mat=b.matrixWorld.elements
        assert(mat.every(Number.isFinite))
        if(old){
          const prev=old.root.children[0].skeleton.bones[j].matrixWorld.elements
          for(let k=0;k<16;k++)change=Math.max(change,Math.abs(mat[k]-prev[k]))
        }
      }
      local.copy(bones.find(b=>b.name==='weapon').matrixWorld).invert()
      for(const hand of ['palm1','palm-1']){
        p.copy(now.point(hand)).applyMatrix4(local)
        held=Math.max(held,Math.hypot(p.x,p.z))
      }
      if(old) for(const k of ['spearBase','spearTip','face'])delta=Math.max(delta,now.point(k).distanceTo(old.point(k)))
    }
  }
}
console.log({count,held,change,delta,error,other:before?other.length:0})
assert(change<1e-6 && held<1e-6 && delta<1e-6)


// In the final tableau the old pose solver queries the garment itself to
// settle on the floor. Measure that visual offset separately from attacks.
let settle=0,rolls=0,peak=0
for(let i=0;i<6;i++) {
  const current=createActor('monk',i),previous=before?.('monk',i)
  const mesh=current.root.children[0],p=mesh.geometry.attributes.position
  const v=new Vector3()
  for(const side of [-1,1])for(let k=0;k<=12;k++){
    const u=k/12
    const a={id:'m'+i,action:'roll',rollSide:side,rest:i,wince:Math.sin(Math.PI*u),painPhase:u,t:1.7*u}
    for(const actor of [current,previous])if(actor){actor.update(a,1/60);actor.root.updateMatrixWorld(true)}
    if(previous)peak=Math.max(peak,Math.abs(current.point('hip').y-previous.point('hip').y))
    let min=Infinity
    for(let j=0;j<p.count;j++){
      mesh.applyBoneTransform(j,v.fromBufferAttribute(p,j)).applyMatrix4(mesh.matrixWorld)
      min=Math.min(min,v.y)
    }
    settle=Math.max(settle,Math.abs(.002-min))
    rolls++
  }
}
console.log({rolls,settle,peak})
assert(settle<.00001)
