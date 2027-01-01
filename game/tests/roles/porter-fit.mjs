import {createActor} from '../../src/cast.js'
import * as T from 'three'
import {Stage,dist} from '../../src/simulation.js'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const main=readFileSync(new URL('../../src/main.js',import.meta.url),'utf8')
const source=main.match(/^function demo\s*\([^)]*\)\s*\{[\s\S]*?^\}/m)?.[0]
const demo=runInNewContext('('+source+')',{dist},{filename:'main.js:demo'})
const game=new Stage(),timeline=[]
game.start()
for(let frame=0;frame<60*180;frame++){
 game.step(1/60,demo(game)||{x:0,z:0,forward:true})
 const wood=game.actors.find(a=>a.kind==='wood')
 if(wood&&game.phase==='trail'&&game.elapsed>5.2&&game.elapsed<8.68)timeline.push([game.elapsed,wood.t,wood.yielding||0])
 if(game.phase==='scouts')break
}
const actor=createActor('wood',0),mesh=actor.root.children[0],g=mesh.geometry,joints=mesh.skeleton.bones
const {position:p,skinIndex:s,skinWeight:sw,normal}=g.attributes,idx=g.index.array
const bone=name=>joints.find(b=>b.name===name)
const hat=[],hand=[],cloth=[],pants=[],vertices=new Map(),v=new T.Vector3(),q=new T.Vector3()
let near=null,bad=0,minGap=Infinity
// Approximate the hat by a conservative cylinder from the rim upwards.
for(let i=0;i<p.count;i++){
 let w=0
 for(let j=0;j<4;j++)w+=sw.getComponent(i,j)
 assert(Math.abs(w-1)<.000001&&Number.isFinite(normal.getX(i)))
 if(s.getX(i)===3&&p.getY(i)>.53)hat.push(new T.Vector3().fromBufferAttribute(p,i))
 if(s.getX(i)===9)hand.push(new T.Vector3().fromBufferAttribute(p,i))
}
for(let i=0;i<idx.length;i+=3){
 const a=idx[i],b=idx[i+1],c=idx[i+2],j=s.getX(a)
 const out=j===0&&s.getZ(a)===16?cloth:(j===10||j===13)?pants:null
 if(out){
  for(const m of [a,b,c])if(!vertices.has(m))vertices.set(m,new T.Vector3())
  out.push({a:vertices.get(a),b:vertices.get(b),c:vertices.get(c),box:new T.Box3(),id:a})
 }
}
const ray=new T.Ray()
function cross(a,b,f){
 ray.origin.copy(a);ray.direction.subVectors(b,a)
 const d=ray.direction.length();ray.direction.normalize()
 const v=ray.intersectTriangle(f.a,f.b,f.c,false,q)
 return v&&v.distanceTo(a)<d
}
let peak=0,intersections=0,worst=0,protrusions={}
// Include a second full step at the maximum passing lean.
const frames=timeline.concat(Array.from({length:63},(_,i)=>[0,i/60,1]))
if(!process.argv[2])console.log(timeline.filter((a,j)=>j%22===0))
if(process.argv[2]==='--poses')console.log(JSON.stringify(timeline))
for(const [clock,t,yielding] of frames){
 actor.update({id:'wood',action:'walk',t,duration:1,yielding},1/60)
 actor.root.updateMatrixWorld(true)
 const m=bone('head').matrix.clone().invert().multiply(bone('weapon').matrix)
 for(const point of hat){
  const {x,y,z}=v.copy(point).applyMatrix4(m)
  const r=Math.hypot(x,z)
  const gap=Math.hypot(Math.max(0,r-.303),Math.max(0,.055-y))
  if(gap<minGap){minGap=gap;near=[t,yielding,x,y,z,point.toArray()]}
  if(r<.303&&y>.055)bad++
 }

 for(const [i,v] of vertices)mesh.applyBoneTransform(i,v.fromBufferAttribute(p,i))
 for(const rec of [...cloth,...pants])rec.box.makeEmpty().expandByPoint(rec.a).expandByPoint(rec.b).expandByPoint(rec.c)
 let hits=0
 for(const f of pants){
   if(p.getY(f.id)<-.33)continue
   for(const r of cloth){
    if(!r.box.intersectsBox(f.box))continue
    if(cross(f.a,f.b,r)||cross(f.b,f.c,r)||cross(f.c,f.a,r)||cross(r.a,r.b,f)||cross(r.b,r.c,f)||cross(r.c,r.a,f)){
     hits++
     const y=p.getY(f.id).toFixed(3)
     protrusions[y]=(protrusions[y]||0)+1
    }
   }
 }
 if(hits)intersections++
 if(hits>peak){peak=hits;worst=t}
}
console.log({tris:idx.length/3,frames:frames.length,hat:hat.length,hand:hand.length,cloth:cloth.length,pants:pants.length,bad,minGap,near,intersections,peak,worst,protrusions})
assert(timeline.length>200&&bad===0&&minGap>.005&&intersections===0)
