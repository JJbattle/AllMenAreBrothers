// Exercise the actual knockdown and get-up clips in the shipped grey robe.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createHero} from '../../src/hero.js'

globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const bytes=fs.readFileSync(new URL('../../private/GreyRobe.glb',import.meta.url))
const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
gltf.scene.traverse(o=>{if(o.material)o.material.name='check'})
const hero=createHero(gltf),root=hero.root
const duration=1.27,base={x:0,y:9,z:0,yaw:0,war:true,duration}
const body=[],sample=new T.Vector3()
root.traverse(o=>{
 if(!o.isSkinnedMesh)return
 const indices=[],skin=o.geometry.attributes.skinIndex
 for(let i=0;i<skin.count;i++){
   const bone=o.skeleton.bones[skin.getX(i)]
   if(!['Jar','Seat','Staff'].includes(bone.name))indices.push(i)
 }
 body.push({o,indices})
})
function clearance(){
 let low=Infinity
 for(const {o,indices} of body)for(const i of indices){
   low=Math.min(low,o.getVertexPosition(i,sample).applyMatrix4(o.matrixWorld).y-base.y)
 }
 return low
}
const sockets=['head','left','right','foot','stamp']
const pose=()=>sockets.map(k=>hero.point(k))
const difference=(a,b)=>Math.max(...a.map((p,i)=>p.distanceTo(b[i])))
for(const rate of [30,60,120]){
 const dt=1/rate
 for(let i=0;i<=rate/3;i++)hero.update({...base,action:'idle',t:i*dt},dt)
 const guard=pose()
 for(let i=0;i<=rate*.23;i++)hero.update({...base,action:'punch',duration:.44,t:i*dt},dt)
 let low=Infinity,prone=0
 for(let i=0;i<=Math.ceil(duration*rate);i++){
   const t=Math.min(i*dt,duration),u=t/duration
   const h={...base,action:'topple',t,z:-1.4*T.MathUtils.smoothstep(u,0,.38),
     impactT:t,impactSide:1,impactHigh:true}
   hero.update(h,dt)
   const now=pose(),gap=clearance()
   low=Math.min(low,gap)
   if(u>=.38&&u<.38+dt/duration)assert(gap<.04,'missed ground impact cue')
   if(u>=.44&&u<=.54){
     assert(now[0].y<base.y+.43&&now[0].z<h.z-1.2,'back did not settle')
     assert(gap<.036,'body suspended on landing')
     prone++
   }
   hero.update(h,0)
   assert(difference(now,pose())<1e-6,'pose drift during hit stop')
 }
 assert(prone>0&&low>-.006,'body penetrated paving')
 assert(difference(guard,pose().map(p=>p.add(new T.Vector3(0,0,1.4))))<.025,'did not recover stance')
 console.log({rate,prone,low})
}
