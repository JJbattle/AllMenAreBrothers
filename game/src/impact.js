import * as T from 'three'
import {chain} from 'app/hero.js'

// Keep the authored arc and the original elbow plane. Only fold the
// striking limb in the last part of the approach, where the step can be
// blocked by an opponent. A miss, a stamp or a second target in an arc
// must never pull the attacking arm out of its swing.
export function fitStrike(hero){
 const bone=name=>hero.root.getObjectByName(name)
 function limb(side,point,kick=false){
   const top=bone((kick?'Thigh':'UpperArm')+side)
   const mid=bone((kick?'Shin':'Forearm')+side)
   const end=bone((kick?'Foot':'Hand')+side)
   const solve=chain(top,mid,end,kick?[0,0,0]:[side==='R'?-.012:.012,-.104,.044])
   return (goal,weight)=>{
     const pos=top.getWorldPosition(new T.Vector3())
     const tip=hero.point(point)
     const axis=tip.clone().sub(pos).normalize()
     const pole=mid.getWorldPosition(new T.Vector3()).sub(pos)
     pole.addScaledVector(axis,-axis.dot(pole))
     if(pole.lengthSq()<1e-7)return
     const target=new T.Vector3(goal.x,goal.y,goal.z)
     const correction=target.sub(tip).clampLength(0,kick?.38:.51)
     const orientation=kick?end.getWorldQuaternion(new T.Quaternion()):null
     // Preserve the ankle angle, so the heel keeps leading the toes.
     const delta=kick?end.getWorldPosition(new T.Vector3()):tip
     delta.add(correction).sub(pos)
     const joints=[top,mid,end],before=joints.map(b=>b.quaternion.clone())
     solve(top.parent.getWorldQuaternion(new T.Quaternion()),delta,pole,orientation,.018)
     joints.forEach((b,i)=>b.quaternion.slerp(before[i],1-weight))
     top.updateMatrixWorld(true)
   }
 }
 const left=limb('L','left'),right=limb('R','right'),foot=limb('R','foot',true)
 return h=>{
   const aim=h.aim
   if(!aim?.point||aim.kind!==h.action||h.finish)return
   const hit=aim.timing*h.duration
   const age=h.t-(aim.at??hit)
   const mix=age<0?T.MathUtils.smoothstep(h.t/hit,.46,1):1-T.MathUtils.smoothstep(age,0,.115)
   if(mix<=0)return
   const fit=aim.kind==='kick'?foot:aim.kind==='swing'||aim.kind==='hook'?left:right
   fit(aim.point,mix)
 }
}
