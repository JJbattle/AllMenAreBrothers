import assert from 'node:assert/strict'
import {Scene} from './scene.mjs'
import {dist,look} from '../src/simulation.js'

function setup(phase,hz){
 const s=new Scene()
 s.setupFight(phase)
 const h=s.hero,a=s.foes[0]
 const tick=(control={})=>s.step(1/hz,control)
 function until(done,limit=4,control={}){
   for(let n=0;n<hz*limit&&!done();n++)tick(control)
   assert.ok(done(),[phase,hz,s.phase,h.action,a?.action,a?.move,s.elapsed].join(' '))
 }
 const events=type=>s.events.filter(e=>e.type===type)
 return {s,h,a,tick,until,events}
}

for(const hz of [30,60,120]){
 // Hold the steps. The third arrival stays uphill until someone goes down.
 {
   const {s,h,until}=setup('help',hz)
   h.x=13.38;h.z=-34.9
   const last=s.actors.find(b=>b.trailSlot===2)
   until(()=>s.elapsed>6,8,{guard:true})
   assert.equal(s.foes.length,2)
   assert.equal(last.flag,'arrival')
   assert.ok(dist(last,h)>3.8)
   s.impact(s.foes[0],100,'kick')
   until(()=>last.flag==='enemy',4,{guard:true})
   assert.ok(!last.reserve)
 }

 // Press while the spear is still raised, just before he drops guard.
 // Repeat on the march, mid-lunge, and with a second kick during the opening.
 for(const mode of ['guard','late','march','thrust','chop','repeat']){
   const {s,h,until,tick,events}=setup(mode==='chop'?'army2':'army1',hz)
   const a=s.foes.find(b=>!!b.chop===(mode==='chop'))
   s.actors=[a]
   a.x=h.x-1.36;a.z=h.z;a.yaw=look(a,h)
   if(mode==='march'){
     s.elapsed=.6
     a.muster={x:a.x,z:a.z}
     tick()
     assert.equal(a.action,'march')
   }else{
     a.order=null;a.action='idle';s.elapsed=s.formation.until+.1
     if(['thrust','chop'].includes(mode))s.levelSpears(a,false)
     else{
       until(()=>a.action==='guard')
       if(mode==='late')until(()=>a.guardUntil-s.time<.17)
       assert.equal(a.action,'guard')
     }
   }
   s.press('kick')
   until(()=>a.action==='stagger')
   assert.equal(a.hp,57)
   assert.equal(a.duration,1.72)
   assert.equal(a.order,null)
   assert.equal(a.lunge,null)
   assert.equal(a.lift,0)
   const end=a.exposed,where={...a}
   until(()=>h.action==='idle')
   if(mode==='repeat'){
     s.press('kick')
     until(()=>a.hp<57)
     assert.equal(a.exposed,end)
     assert.equal(a.action,'stagger')
     assert.equal(a.hp,53)
   }else{
     until(()=>s.time>=end-.93)
     assert.equal(a.action,'stagger')
     assert.ok(dist(a,where)<.01)
     s.press('attack')
     until(()=>h.charge===1)
     s.release()
     until(()=>h.struck)
     assert.ok(s.time<end)
     assert.equal(a.hp,29)
   }
   assert.equal(events('breakGuard').length,1)
   assert.equal(events('spear').length,0)
 }

 // A clean half is still solo. Crossing it during a wind-up preserves
 // the current move and unlocks the low sweep for the next attack.
 {
   const {s,h,a,until,events}=setup('gods',hz)
   const red=s.actors.find(b=>b.kind==='red')
   a.hp=a.max/2
   until(()=>events('deitySlam').length===4,15,{guard:true})
   assert.deepEqual(events('deitySlam').map(e=>e.move),['slash','pierce','slash','pierce'])
   assert.equal(red.flag,'statue')
   until(()=>a.action==='attack'&&!a.struck,3,{guard:true})
   const before=a.move
   s.impact(a,10,'punch')
   assert.equal(red.flag,'joining')
   assert.equal(a.move,before)
   until(()=>a.move==='cross'&&a.action==='attack',7,{guard:true})
   assert.ok(a.secondPhase)
   assert.ok(dist(a,h)<=2.7)
 }
 for(const name of ['pierce','cross','rush'])for(const response of ['stand','side','parry']){
   const rush=name==='rush'
   const {s,h,a,until,events}=setup(rush?'duel':'gods',hz)
   if(rush){
     a.unarmed=s.disarmed=true;s.go('duel')
     a.x=h.x-4.46;a.z=h.z
   }else{
     a.sequence=name==='pierce'?1:0;a.secondPhase=name==='cross'
     h.x=a.x=-5.2;h.z=-42;a.z=h.z-(name==='pierce'?3.48:2.56)
   }
   a.cooldown=0
   until(()=>a.action==='attack')
   assert.equal(a.move,rush?'drive':name)
   const origin={...a}
   until(()=>a.t/a.duration>.29)
   if(rush)assert.equal(dist(origin,a),0)
   if(response==='side'){
     // Change only the target position after the attack has committed.
     if(rush)h.z+=2
     else {h.x+=1.62;if(name==='cross')h.z=a.z+1.28}
   }
   until(()=>a.duration*a.moment-a.t<=.15)
   if(response==='parry'){
     until(()=>a.action==='stagger',1,{guard:true})
     assert.ok(events('block').at(-1).perfect)
     assert.equal(a.duration,rush?1.5:2.42)
   }else{
     until(()=>a.struck)
     assert.equal(events('hurt').length,+(response==='stand'||name==='cross'))
     assert.equal(a.yaw,origin.yaw)
     if(rush||name==='pierce')assert.ok(dist(a,origin)>(rush?3:.85))
     until(()=>a.action!=='attack')
     assert.ok(events('hurt').length<=1)
   }
   if(!rush)assert.equal(events('deitySlam').length,1)
 }

 // Idle time is visible footwork during both phases. Only bare hands
 // may launch a long drive, and it never consumes a link of the mirror combo.
 {
   const {s,a,h,tick}=setup('duel',hz)
   const orbits=[0,0],links=[]
   let firstRush=false,lastRush=-Infinity
   for(let n=0;n<100*hz&&['duel','struggle'].includes(s.phase);n++){
     tick({spectate:true})
     if(a.orbiting){
       assert.equal(a.action,'walk')
       assert.ok(Math.cos(look(a,h)-a.yaw)>.99)
       orbits[+a.unarmed]++
     }
     if(a.action==='attack'&&a.rush){
       assert.ok(s.disarmed&&a.unarmed)
       if(!firstRush){assert.equal(a.sequence,0);firstRush=true}
     }
     for(const e of s.events)if(e.type==='whoosh'&&e.by==='luda'&&a.unarmed){
       if(e.rush){
         assert.ok(s.time-lastRush>=5.19)
         lastRush=s.time
       }else links.push(e.kind)
     }
     s.events.length=0
   }
   assert.ok(orbits.every(n=>n>hz*.3)&&firstRush)
   assert.deepEqual(links.slice(0,4),['punch','hook','stamp','drive'])
   assert.equal(s.phase,'seize')
 }
}
console.log('R3 blocked arrival, spear stagger, sword phases, evasion, parries, circling and long drive passed')
