import assert from 'node:assert/strict'
import {Scene} from './scene.mjs'
import {dist,look} from '../src/simulation.js'

for(const hz of [30,60,120])for(const phase of ['help','court1','court2']){
 const s=new Scene()
 s.setupFight(phase)
 const h=s.hero
 const crowd=s.actors.filter(a=>a.flag==='crowd')
 const frame=()=>s.step(1/hz,{guard:true})
 const arrivals=new Set()
 for(let i=0;i<hz*10;i++){
   frame()
   const group=s.foes
   if(group.length)arrivals.add(group.length)
   assert.equal(group.filter(a=>a.reserve).length,Math.max(0,group.length-2))
 }
 if(phase==='help')assert.deepEqual([...arrivals],[1,2,3])
 else assert.equal(crowd.length,6)
 const [first,second,reserve]=s.foes
 assert.ok(reserve.reserve&&dist(h,reserve)>3.9)
 assert.equal(reserve.attackedAt,undefined)
 assert.ok(first.attackedAt||second.attackedAt)

 // A change of target, a stagger and a point-blank encounter must not
 // change which two monks are taking turns in the middle.
 s.lock=reserve.id
 Object.assign(first,{action:'stagger',t:0,duration:1.72,exposed:s.time+1.72,push:0})
 Object.assign(reserve,{x:h.x+1.34,z:h.z})
 reserve.yaw=look(reserve,h)
 for(let i=0;i<hz*3;i++){
   frame()
   assert.ok(reserve.reserve&&!reserve.lead)
   assert.equal(reserve.action,'walk')
   assert.equal(reserve.attackedAt,undefined)
 }
 assert.ok(dist(h,reserve)>3.5)
 // Use lethal contact to remove exactly one monk without bypassing the
 // normal transition to a fallen body. The other two can now both close.
 const fallen=hz===60?second:first
 s.impact(fallen,fallen.hp,'kick')
 for(let i=0;i<hz*7&&reserve.attackedAt==null;i++)frame()
 assert.equal(s.foes.length,2)
 assert.ok(s.foes.includes(reserve)&&!s.foes.includes(fallen))
 assert.ok(!reserve.reserve&&reserve.attackedAt)
 assert.ok(crowd.every(a=>a.flag==='crowd'&&a.action==='walk'&&a.attackedAt==null))
}
console.log('Two active monks, relief arrivals, reserve retreat and replacement passed')
