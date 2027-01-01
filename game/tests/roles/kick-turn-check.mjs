// Compare the complete kick to the recovery-only pass on the same grey-robe rig.
// Supply the earlier hero module relative to this file. Without it, test current only.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import fs from 'node:fs'
import assert from 'node:assert/strict'
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const b=fs.readFileSync(new URL('../../private/GreyRobe.glb',import.meta.url))
async function actor(path){
 const g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 g.scene.traverse(o=>{if(o.material)o.material.name='check'})
 return (await import(path)).createHero(g)
}
const now=await actor('../../src/hero.js')
const old=process.argv[2]?await actor(process.argv[2]):null
const cast=old?[old,now]:[now]
const sample=(a,side,d=.223)=>a.root.getObjectByName('Foot'+side).localToWorld(new T.Vector3(0,-.11,d))
const flat=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const smooth=x=>T.MathUtils.smoothstep(x,0,1)
const stats=()=>({push:0,brace:0,land:0,high:0,low:0,knee:0})
const report=cast.map(()=>({full:stats(),short:stats(),extra:stats()}))
let n=0,hand=0,contact=0,still=0,practice=0,finishing=0,nHit=0,nFreeze=0
for(const rate of [30,60,120])for(const turn of [-2.6,0,2.6])for(const limit of [0,.442,.93,1.24])for(const mode of ['hit','practice','miss','finish']){
 const dt=1/rate,miss=mode==='miss',teach=mode==='practice',finish=mode==='finish'
 const duration=finish?1.02:miss?.97:.68
 const yaw0=3.04,hit=.68*.47,extra=Math.max(0,limit-.93)
 let x=2.3,z=-1.8,travel=0
 const tracks=cast.map(a=>{
   for(let i=0;i<35;i++)a.update({action:'idle',x,y:0,z,yaw:yaw0,t:i*dt,war:true},dt)
   return {start:sample(a,'R')}
 })
 for(let i=0;i<=Math.ceil(duration*rate);i++){
   const t=Math.min(i*dt,duration),u=Math.min(t/.68,1)
   const clock=finish?Math.min(t,hit):t,f=clock/.68
   const angle=yaw0+turn*Math.min(hit,clock),yaw=Math.atan2(Math.sin(angle),Math.cos(angle))
   const normal=(.93*.67+extra)*smooth(f/.47)+.93*.33*smooth((f-.47)/.53)
   const d=miss&&t>.32?.93*.67+extra+.35*smooth((t-.32)/.255)+.18*smooth((t-.575)/.265):normal
   const step=Math.min(Math.max(0,limit-travel),Math.max(0,d-travel),6.7*dt)
   travel+=step;x+=Math.sin(yaw)*step;z+=Math.cos(yaw)*step
   const h={action:'kick',x,z,y:0,yaw,t:clock,duration:.68,war:true,miss:miss&&t>=hit,practicing:teach}
   if(finish&&t>=hit)h.finish={kind:'kick',t:t-hit}
   for(const a of cast)a.update(h,dt)
   n++
   if(old){
    const dist=key=>old.point(key).distanceTo(now.point(key))
    hand=Math.max(hand,dist('left'),dist('right'),dist('head'))
    if(f>=.345){contact=Math.max(contact,dist('foot'));nHit++}
    if(teach)practice=Math.max(practice,dist('stamp'),dist('foot'))
    if(finish&&t>hit+.16)finishing=Math.max(finishing,dist('stamp'),dist('foot'))
   }
   for(const [j,a] of cast.entries()){
    const vals=report[j][limit===.93?'full':limit>.93?'extra':'short'],track=tracks[j]
    const toe=sample(a,'R'),other=sample(a,'L'),heel=sample(a,'R',-.115),rear=sample(a,'L',-.115)
    for(const p of [toe,heel,other,rear])assert(p.toArray().every(Number.isFinite))
    if(mode!=='hit')continue
    const knee=a.root.getObjectByName('ShinR').getWorldPosition(new T.Vector3())
    if(u<=.211){
      vals.push=Math.max(vals.push,flat(track.start,toe))
      if(track.knee)vals.knee=Math.max(vals.knee,knee.distanceTo(track.knee)*rate)
      track.knee=knee
    }
    if(u>=.262&&u<=.855){
      track.mark??=other
      vals.brace=Math.max(vals.brace,flat(track.mark,other))
    }
    if(u>=.855){
      track.land??=heel
      vals.land=Math.max(vals.land,flat(track.land,heel))
    }
    const ground=Math.min(toe.y,heel.y,other.y,rear.y)
    vals.high=Math.max(vals.high,ground);vals.low=Math.min(vals.low,ground)
   }
   if(!(i%4)){
     const r=sample(now,'R'),l=sample(now,'L')
     now.update(h,0)
     still=Math.max(still,r.distanceTo(sample(now,'R')),l.distanceTo(sample(now,'L')))
     nFreeze++
   }
 }
}
console.log({n,hand,nHit,contact,practice,finishing,nFreeze,still})
for(const v of report)console.table(v)
const {full,short,extra}=report.at(-1)
assert(contact<1e-6&&practice<1e-6&&finishing<1e-6&&hand<1e-6&&still<1e-6)
assert(full.push<.001&&full.brace<.001&&full.land<.001)
assert(Math.max(short.push,extra.push)<.02)
assert(Math.max(short.brace,extra.brace)<.036)
