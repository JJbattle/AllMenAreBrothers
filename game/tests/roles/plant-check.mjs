// Offline check, running against the private grey-robe rig with textures stubbed.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import fs from 'node:fs'
import assert from 'node:assert/strict'
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const b=fs.readFileSync(new URL('../../private/GreyRobe.glb',import.meta.url))
const actor=async path=>{
 const g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 g.scene.traverse(o=>{if(o.material)o.material.name='check'})
 return (await import(path)).createHero(g)
}
const hit=[],report=[]
async function run(path){
 const hero=await actor(path),root=hero.root
 const probe=s=>root.getObjectByName('Foot'+s).localToWorld(new T.Vector3(0,-.11,.223))
 const smooth=x=>T.MathUtils.smoothstep(x,0,1)
 let rear=0,lead=0,still=0,stack=0,count=0
 for(const rate of [30,60,120])for(const [action,duration,plant,range] of [['punch',.44,.40,.63],['drive',.50,.35,1.08],['hook',.43,.38,.56],['swing',.41,.31,.90]]){
  for(const sign of [-1,0,1])for(const lateral of [0,.097]){
   let x=1.4,z=-3.2,prev=0,mark=null,origin=null,peakLead=0,peakRear=0
   const dt=1/rate
   const facing=3.07
   for(let i=0;i<24;i++)hero.update({action:'idle',x,y:0,z,yaw:facing,t:i*dt,war:true},dt)
   for(let i=0;i<=Math.ceil(rate*duration);i++){
    const t=Math.min(duration,i*dt),u=t/duration
    const yaw=facing+sign*Math.min(plant,u)*duration*2.4
    const stride=range*smooth(u/(plant+.19))
    const side=lateral*(smooth((u-plant)/.25)-smooth((Math.max(0,u-dt/duration)-plant)/.25))
    x+=Math.sin(yaw)*(stride-prev)+Math.cos(yaw)*side
    z+=Math.cos(yaw)*(stride-prev)-Math.sin(yaw)*side
    prev=stride
    const h={action,duration,x,y:0,z,yaw,t,war:true}
    hero.update(h,dt)
    const right=probe('R'),left=probe('L')
    origin??=right
    if(u>=plant&&mark===null){
     mark=left
     const v=hero.point(['hook','swing'].includes(action)?'left':'right')
     hit.push(v)
     const snap=left.clone()
     hero.update(h,0)
     still=Math.max(still,snap.distanceTo(probe('L')))
    }
    if(u<plant-.028&&stride<=.26&&t>=.079)peakRear=Math.max(peakRear,Math.hypot(right.x-origin.x,right.z-origin.z))
    if(mark)peakLead=Math.max(peakLead,Math.hypot(left.x-mark.x,left.z-mark.z))
    assert(root.getObjectByName('FootR').matrixWorld.elements.every(Number.isFinite))
    count++
   }
   rear=Math.max(rear,peakRear);lead=Math.max(lead,peakLead)
   if(lateral===0&&sign===0)stack=Math.max(stack,peakLead)
  }
 }
 const result={path,rear,lead,still,stack,count}
 console.log(result)
 report.push(result)
}
if(process.argv[2])await run(process.argv[2])
await run('../../src/hero.js')
if(report.length>1){
 const n=hit.length/2
 const worst=Math.max(...hit.slice(0,n).map((v,i)=>v.distanceTo(hit[n+i])))
 console.log('largest fist offset',worst)
 assert(worst<1e-5)
}
const t=report.at(-1)
assert(t.still<.0001 && t.stack<.001 && t.lead<.003 && t.rear<.03)
