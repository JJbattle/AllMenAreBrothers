// Soldier's prepared overhead spear and the subsequent attack from a moving guard.
// The other pole moves and every frame at or after contact must be identical.
import {createActor} from '../../src/cast.js'
import {Vector3 as V,Line3,Matrix4} from 'three'
import assert from 'node:assert/strict'
const previous=process.argv[2]&&(await import(process.argv[2])).createActor
const p=new V(),q=new V(),line=new Line3(),inverse=new Matrix4()
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
const summary=()=>({reach:1,span:0,tipStep:0,tipSpeed:0,clear:10,grip:0})
const high=summary(),before={reach:1,span:0,tipStep:0,tipSpeed:0},loose=summary()
let tested=0,same=0,lock=0,still=0,contacts=0,off=0
const duration=1.35
for(const variant of [0,1,2])for(const kind of ['monk','soldier']){
 const a=createActor(kind,variant),b=previous?.(kind,variant)
 const mesh=a.root.children[0],bones=mesh.skeleton.bones,other=b?.root.children[0].skeleton.bones
 const h=bones.findIndex(o=>o.name==='head'),head=[],pos=mesh.geometry.attributes.position
 for(let i=0;i<pos.count;i++)if(mesh.geometry.attributes.skinIndex.getX(i)===h)head.push(new V().fromBufferAttribute(pos,i))
 function update(frame,dt,keep){
   for(const item of [a,b])if(item){item.update(frame,dt);item.root.updateMatrixWorld(true)}
   if(keep&&other){
     for(const [j,bone] of other.entries()){assert.equal(bones[j].name,bone.name);assert.deepEqual(bones[j].matrixWorld.elements,bone.matrixWorld.elements)}
     for(const extra of bones.slice(other.length))assert.match(extra.name,/^silk\d+$/)
     same++
   }
 }
 for(const move of kind==='monk'?['thrust','sweep','chop']:['thrust','chop']){
   const changed=kind==='soldier'&&move==='chop'
   const cases=changed?['march','guard','walk']:['march']
   for(const route of cases)for(const rate of changed?[30,60,120,500/duration]:[60])for(const advance of changed?[0,.91,1.48]:[1.29]){
    const highStart=route==='march'
    const base={kind,id:'a',move,chop:move==='chop',x:-17,y:9,yaw:-Math.PI/2,z:-42}
    for(let j=0;j<76;j++){
     const t=j/60
     update({...base,action:route==='walk'?'walk':'ready',pace:{phase:5*t,v:1,x:.52,z:-.74},
       duration:1.19,t,lift:highStart&&base.chop?smooth((t-.62)/.57):0},1/60,!changed||j>32)
    }
    let prior=null,prev=null
    const frames=Math.round(rate*duration)
    for(let i=0;i<=frames;i++){
     const u=Math.min(1,i/(rate*duration)),t=u*duration
     const distance=advance*(smooth((u-.24)/.34)-.48*smooth((u-.68)/.32))
     const frame={...base,x:base.x-distance,t,action:'attack',lunge:{advance},lift:highStart&&base.chop?1:0,duration}
     update(frame,1/rate,!changed||u>=.58)
     if(!changed)continue
     if(u>=.58){
       if(u<.608){
         const tip=a.point('spearTip')
         off=Math.max(off,tip.distanceTo(new V(frame.x-2.24,9.69,frame.z)))
         contacts++
       }
       continue
     }
     tested++
     const tip=a.point('spearTip'),old=b?.point('spearTip'),stats=highStart?high:loose
     for(const [actor,group,last,end] of [[a,stats,prior,tip],[b,before,prev,old]]){
      if(!actor||actor===b&&!highStart)continue
      const rig=actor.root.children[0].skeleton.bones
      for(const bone of rig)if(/^(arm|wrist)/.test(bone.name))group.reach=Math.max(group.reach,bone.scale.y)
      for(const side of [1,-1]){
        const elbow=actor.point('wrist'+side)
        group.span=Math.max(group.span,elbow.distanceTo(actor.point('arm'+side))+elbow.distanceTo(actor.point('palm'+side)))
      }
      if(last&&advance===1.48){
        if(rate===60)group.tipStep=Math.max(group.tipStep,end.distanceTo(last))
        if(rate>200)group.tipSpeed=Math.max(group.tipSpeed,end.distanceTo(last)*rate)
      }
     }
     prior=tip;prev=old
     const palms=['palm-1','palm1'].map(k=>a.point(k))
     inverse.copy(bones.find(j=>j.name==='weapon').matrixWorld).invert()
     for(const palm of palms){
       p.copy(palm).applyMatrix4(inverse)
       stats.grip=Math.max(stats.grip,Math.hypot(p.x,p.z))
     }
     if(advance===1.48&&rate>200){
       line.set(a.point('spearBase'),tip)
       for(const v of head){
         p.copy(v).applyMatrix4(bones[h].matrixWorld)
         line.closestPointToPoint(p,true,q)
         stats.clear=Math.min(stats.clear,p.distanceTo(q)-.028,p.distanceTo(palms[0])-.074,p.distanceTo(palms[1])-.074)
       }
     }
     if(i%9===0){
       a.update(frame,0)
       still=Math.max(still,a.point('spearTip').distanceTo(tip))
       lock++
     }
    }
   }
 }
}
console.log({tested,same,contacts,off,lock,still,before:previous?before:undefined,high,loose})
for(const s of [high,loose])assert(s.grip<1e-6&&s.reach<=1.00001&&s.clear>.018&&s.tipSpeed<31)
assert(off<.005&&still<1e-6)
