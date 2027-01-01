// Motion in each actor's own frame. Optional previous cast module to
// verify the exact samples retained, including the 30 Hz impact hold.
import {createActor} from '../../src/cast.js'
import {Vector3 as V, Matrix4} from 'three'
import assert from 'node:assert/strict'
const previous=process.argv[2]&&(await import(process.argv[2])).createActor
const dt=1.23/360
let identical=0,grip=0,arm=0,angle=0,tip=0,flagged=0
for(const kind of ['monk','soldier'])for(const id of [0,1,2])for(const move of ['sweep','chop','thrust']){
 const now=createActor(kind,id),old=previous?.(kind,id),current=now.root.children[0].skeleton.bones
 let prior,baseline
 for(let i=0;i<=360;i++){
  const u=i/360,a={id:kind+id,kind,action:'attack',move,duration:1.23,t:u*1.23}
  for(const actor of [now,old])if(actor){actor.update(a,dt);actor.root.updateMatrixWorld(true)}
  const active=kind==='monk'&&move==='sweep'
  if(old&&(!active||u<=.386||u>=.58)){
    for(const [j,bone] of current.entries())assert.deepEqual(bone.matrixWorld.elements,old.root.children[0].skeleton.bones[j].matrixWorld.elements)
    identical++
  }
  if(!active)continue
  const local=new Matrix4().copy(current.find(b=>b.name==='weapon').matrixWorld).invert()
  for(const side of [-1,1]){
    const p=now.point('palm'+side).applyMatrix4(local)
    grip=Math.max(grip,Math.hypot(p.x,p.z))
    for(const name of ['arm','wrist'])arm=Math.max(arm,current.find(b=>b.name===name+side).scale.y)
  }
  const end=now.point('spearTip'),dir=end.clone().sub(now.point('spearBase')).normalize()
  if(prior){
    tip=Math.max(tip,prior.end.distanceTo(end)/dt)
    angle=Math.max(angle,prior.dir.angleTo(dir)/dt)
    if(u>=.39&&u<=.58&&Math.atan2(dir.z,dir.x)<Math.atan2(prior.dir.z,prior.dir.x)-.000001)flagged++
  }
  prior={end,dir}
 }
}
console.log({identical,grip,arm,angle,tip,flagged})
assert(grip<1e-6&&arm<1.001&&angle<13&&tip<15&&flagged===0)
if(previous)for(const fps of [30,60,120]){
 const peak=[]
 for(const make of [previous,createActor]){
  const actor=make('monk',1)
  let last=null,max=0
  for(let i=0;i<=1.23*fps;i++){
   actor.update({id:'m',action:'attack',move:'sweep',duration:1.23,t:i/fps},1/fps)
   actor.root.updateMatrixWorld(true)
   const p=actor.point('spearTip')
   if(last)max=Math.max(max,p.distanceTo(last))
   last=p
  }
  peak.push(max)
 }
 assert(peak[1]<peak[0])
 console.log(fps,peak)
}
