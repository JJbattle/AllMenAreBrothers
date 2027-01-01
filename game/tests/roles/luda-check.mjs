// Optional argument: path to the previous cast module for a body and socket comparison.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import {createActor} from '../../src/cast.js'
import {Stage,dist,clamp} from '../../src/simulation.js'
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const file=p=>readFileSync(new URL(p,import.meta.url))
const b=file('../../private/GreyRobe.glb')
const source=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
const hero={root:source.scene}
let src
hero.root.traverse(item=>{if(item.material?.name==='clay')src=item})
const before=process.argv[2]?(await import(process.argv[2])).createActor:createActor
const actor=createActor('luda',0,hero),old=before('luda',0),portrait=actor.root.getObjectByName('LuDaPortrait')
assert(portrait?.isSkinnedMesh)
assert.equal(portrait.material.map,src.material.map)
for(const key of ['position','normal','color','uv','skinWeight'])assert.equal(portrait.geometry.attributes[key],src.geometry.attributes[key])
const parts=['Head','Eyes','Brow','Jaw']
const groups=src.skeleton.bones.map(b=>parts.indexOf(b.name))
const {skinIndex:si,skinWeight:sw}=src.geometry.attributes
const included=new Set(),excluded=new Set(),ids=new Set(portrait.geometry.index.array)
for(let i=0;i<si.count;i++){
 const at=ids.has(i)?included:excluded
 for(let k=0;k<4;k++)if(sw.getComponent(i,k)>0){
   const n=groups[si.getComponent(i,k)]
   if(at===included){
     assert(n>=0)
     assert.equal(portrait.geometry.attributes.skinIndex.getComponent(i,k),n)
   }
   at.add(n)
 }
}
assert.equal(included.size,4)
for(const p of parts)assert.notEqual(hero.root.getObjectByName(p),portrait.getObjectByName('LuDa'+p))
const mesh=actor.root.children[0],ref=old.root.children[0]
function checkBody(left,right,head=false){
 const offset=g=>head?g.attributes.skinIndex.array.findIndex((j,i)=>i%4===0&&j!==2)/4:0
 const a=offset(left),b=offset(right)
 for(const key of Object.keys(left.attributes)){
   const x=left.attributes[key],y=right.attributes[key]
   assert.deepEqual(x.array.subarray(a*x.itemSize),y.array.subarray(b*y.itemSize),key)
 }
 const triangles=(geo,k)=>{const ix=geo.index.array;return Array.from(ix.subarray(ix.findIndex(i=>i>=k)),i=>i-k)}
 assert.deepEqual(triangles(left,a),triangles(right,b))
}
checkBody(mesh.geometry,ref.geometry,true)
for(const [k,n] of [['monk',0],['monk',1],['monk',2],['zheng',0],['elder',0],['attendant',0],['soldier',0],['red',0],['blue',0],['wood',0]]){
 const model=createActor(k,n,hero)
 assert(!model.root.getObjectByName('LuDaPortrait'))
 checkBody(model.root.children[0].geometry,before(k,n).root.children[0].geometry)
}
const srcDemo=file('../../src/main.js').toString().match(/^function demo\s*\([^)]*\)\s*\{[\s\S]*?^\}/m)[0]
const demo=runInNewContext('('+srcDemo+')',{dist})
let samples=0,boneCount=0,holds=0,eyeError=0,vertexError=0
const phases=new Set()
for(const hz of [30,60,120]){
 const dt=1/hz,s=new Stage()
 s.start()
 for(let i=0;i<hz*300;i++){
  const step=demo(s),clock=s.time
  s.step(dt,step||{x:0,z:0,forward:true})
  const delta=clamp(s.time-clock,0,dt)
  s.events.length=0
  if(s.phase==='recognize')break
  const a=s.actors.find(t=>t.kind==='luda')
  if(!a)continue
  phases.add(s.phase+' '+a.action+(a.unarmed?' bare':' staff'))
  for(const rig of [actor,old]){rig.update(a,delta);rig.root.updateMatrixWorld(true)}
  for(const [j,bone] of mesh.skeleton.bones.entries()){
    assert(bone.matrixWorld.equals(ref.skeleton.bones[j].matrixWorld),s.phase+': '+bone.name)
    boneCount++
  }
  for(const key of ['eyes','face','lapel','palm-1','palm1','staffBase','staffTip']){
    assert(actor.point(key).distanceTo(old.point(key))<1e-9,key)
  }
  const eye=portrait.skeleton.bones[1].getWorldPosition(new T.Vector3())
  eyeError=Math.max(eyeError,eye.distanceTo(actor.point('eyes')))
  if(i%10===0||!delta){
    const saved=portrait.skeleton.bones.map(o=>o.matrix.clone())
    actor.update(a,0)
    actor.root.updateMatrixWorld(true)
    assert(portrait.skeleton.bones.every((o,j)=>o.matrix.equals(saved[j])))
    holds++
  }
  samples++
 }
 assert.equal(s.phase,'recognize')
}
assert(eyeError<1e-6)
actor.update({action:'idle',t:0,x:0,y:0,z:0},0)
actor.root.updateMatrixWorld(true)
for(const i of ids){
 const pos=new T.Vector3().fromBufferAttribute(src.geometry.attributes.position,i)
 const posed=portrait.applyBoneTransform(i,pos.clone())
 vertexError=Math.max(vertexError,pos.distanceTo(posed))
}
assert(vertexError<1e-5)
console.log({samples,boneCount,holds,eyeError,vertexError,vertices:ids.size,triangles:portrait.geometry.index.count/3,bodyTriangles:mesh.geometry.index.count/3,previous:ref.geometry.index.count/3,phases:[...phases]})
