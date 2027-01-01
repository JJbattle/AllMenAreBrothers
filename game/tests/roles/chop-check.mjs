// The animation changes only before the contact frame. Test fixed-root
// guard and walk entries separately from the contact and released pole.
import {createActor} from '../../src/cast.js'
import {Vector3 as V,Matrix4,Line3} from 'three'
import assert from 'node:assert/strict'
const prev=process.argv[2]&&(await import(process.argv[2])).createActor
const duration=1.23
let unchanged=0,grip=0,clear=Infinity,top=0,checked=0,stretch=0,was=0,rest=0,previousRest=0
const p=new V(),q=new V(),segment=new Line3(),local=new Matrix4()
for(const variant of [0,1,2])for(const kind of ['monk','soldier'])for(const move of ['chop','sweep','thrust']){
 const a=createActor(kind,variant),b=prev?.(kind,variant)
 const mesh=a.root.children[0],bones=mesh.skeleton.bones
 const {position,skinIndex}=mesh.geometry.attributes
 const h=bones.findIndex(x=>x.name==='head'),w=bones.findIndex(x=>x.name==='weapon')
 const head=[]
 for(let i=0;i<position.count;i++)if(skinIndex.getX(i)===h)head.push(i)
 const active=kind==='monk'&&move==='chop'
 let tip,oldTip
 for(let i=0;i<=500;i++){
  const u=i/500,frame={id:'m',kind,action:'attack',move,t:duration*u,duration}
  for(const actor of [a,b])if(actor){actor.update(frame,duration/500);actor.root.updateMatrixWorld(true)}
  const other=b?.root.children[0].skeleton.bones
  if(other&&(!active||u>=.58)){
    for(let j=0;j<bones.length;j++)assert.deepEqual(bones[j].matrixWorld.elements,other[j].matrixWorld.elements)
    unchanged++
  }
  if(!active||u>.58)continue
  checked++
  for(const [j,bone] of bones.entries())if(/^(arm|wrist)/.test(bone.name)){
    stretch=Math.max(stretch,bone.scale.y)
    if(other)was=Math.max(was,other[j].scale.y)
  }
  local.copy(bones[w].matrixWorld).invert()
  const palms=['palm1','palm-1'].map(n=>a.point(n))
  for(const palm of palms){
    p.copy(palm).applyMatrix4(local)
    grip=Math.max(grip,Math.hypot(p.x,p.z))
  }
  segment.set(a.point('spearBase'),a.point('spearTip'))
  if(tip&&variant===0){
    if(segment.end.distanceTo(tip)<1e-8&&u>.22)rest++
    if(b&&b.point('spearTip').distanceTo(oldTip)<1e-8&&u>.22)previousRest++
    top=Math.max(top,segment.end.distanceTo(tip)*500/duration)
  }
  tip=segment.end.clone()
  if(b)oldTip=b.point('spearTip')
  if(u>.175)for(const v of head){
    p.fromBufferAttribute(position,v).applyMatrix4(bones[h].matrixWorld)
    segment.closestPointToPoint(p,true,q)
    clear=Math.min(clear,p.distanceTo(q)-.028,p.distanceTo(palms[0])-.074,p.distanceTo(palms[1])-.074)
  }
 }
}
let entries=0,entryStretch=0
for(const variant of [0,1,2])for(const action of ['walk','guard','idle']){
 const actor=createActor('monk',variant),bones=actor.root.children[0].skeleton.bones
 for(let j=0;j<20;j++)actor.update({id:'m',kind:'monk',action,t:j/60,pace:{x:.12,z:.73,v:.87,phase:j*.15}},1/60)
 for(let j=0;j<=43;j++){
   actor.update({id:'m',action:'attack',move:'chop',t:j/60,duration},1/60)
   for(const b of bones)if(/^(arm|wrist)/.test(b.name))entryStretch=Math.max(entryStretch,b.scale.y)
   entries++
 }
}
console.log({unchanged,checked,grip,clear,stretch,was,rest,previousRest,top,entries,entryStretch})
assert(stretch<1.001&&entryStretch<1.001&&rest===0&&clear>.01&&grip<.00001&&top<27)
