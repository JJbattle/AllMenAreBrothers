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

const old=process.argv[2]?await actor(process.argv[2]):null
const hero=await actor('../../src/hero.js')
const root=hero.root,smooth=x=>T.MathUtils.smoothstep(x,0,1)
function probe(a,side,z){return a.root.getObjectByName('Foot'+side).localToWorld(new T.Vector3(0,-.11,z))}
let n=0,shared=0,still=0,gap=0
const run=()=>({prior:0,current:0,priorLead:0,currentLead:0,rise:0,travel:0})
const basic=run(),turns=run()
const planar=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
for(const rate of [30,60,120])for(const dir of [0,-2.6,2.6])for(const limit of [0,.442,.93,1.24])for(const mode of ['hit','miss','practice']){
 const miss=mode==='miss',practice=mode==='practice',extra=Math.max(0,limit-.93)
 const startYaw=3.04,dt=1/rate
 let x=2.3,z=-1.8,last=0,ref=null,oldRef=null,right=null,oldRight=null
 const log=(!dir&&limit===.93)?basic:turns
 for(const a of [hero,old])if(a)for(let i=0;i<35;i++)a.update({action:'idle',x,y:0,z,yaw:startYaw,t:i/rate,war:true},dt)
 for(let i=0;i<=Math.ceil(rate*(miss?.97:.68));i++){
  const t=Math.min(miss?.97:.68,i/rate),u=Math.min(1,t/.68)
  const yaw=startYaw+dir*Math.min(t,.68*.47)
  const forward=Math.min(limit,miss&&t>.32?.93*.67+extra+.35*smooth((t-.32)/.255)+.18*smooth((t-.575)/.265):(.93*.67+extra)*smooth(u/.47)+.93*.33*smooth((u-.47)/.53))
  x+=Math.sin(yaw)*(forward-last);z+=Math.cos(yaw)*(forward-last);last=forward
  const h={action:'kick',x,y:0,z,yaw,war:true,t,duration:.68,miss:miss&&t>=.32,practicing:practice}
  for(const a of [hero,old])if(a) a.update(h,dt)
  n++
  if(old&&(mode!=='hit'||u<=.703)){
    for(const key of ['foot','stamp','left','right','head'])assert(hero.point(key).distanceTo(old.point(key))<1e-6)
    shared++
  }
  if(mode!=='hit')continue
  if(u<.70)continue
  const toe=probe(hero,'L',.223),foot=probe(hero,'R',-.115)
  if(old){
    const prev=probe(old,'L',.223),lead=probe(old,'R',-.115)
    oldRef??=prev
    if(u<=.855)log.prior=Math.max(log.prior,planar(oldRef,prev))
    if(u>=.855){
     oldRight??=lead
     log.priorLead=Math.max(log.priorLead,planar(oldRight,lead))
    }
    for(const key of ['left','right','head'])gap=Math.max(gap,hero.point(key).distanceTo(old.point(key)))
  }
  ref??=toe
  if(u<=.855)log.current=Math.max(log.current,planar(ref,toe))
  if(u>=.855){
    right??=foot
    log.currentLead=Math.max(log.currentLead,planar(right,foot))
    log.rise=Math.max(log.rise,toe.y)
    log.travel=Math.max(log.travel,planar(toe,ref))
    hero.update(h,0)
    still=Math.max(still,probe(hero,'L',.223).distanceTo(toe),probe(hero,'R',-.115).distanceTo(foot))
  }
 }
}
console.log({n,shared,still,gap,basic,turns})
assert(still<1e-6&&gap<.0001&&basic.current<.001&&basic.currentLead<.001&&basic.rise>.055&&turns.currentLead<.002)
