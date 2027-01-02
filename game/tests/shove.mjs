import assert from 'node:assert/strict'
import {Scene} from './scene.mjs'
import {areas,look} from '../src/simulation.js'

function setup(kind,hz,wall=false){
 const s=new Scene()
 s.setupFight(kind==='luda'?'duel':'gods')
 const h=s.hero,a=s.actors.find(b=>b.kind===kind),right=areas[s.phase][1]
 // Isolate one standing enemy. Let its actual AI choose the guard.
 s.actors=[a]
 if(wall)h.x=right-.05
 Object.assign(a,{flag:'enemy',action:'idle',x:h.x-(kind==='luda'?1.48:1.8),y:h.y,z:h.z,cooldown:0})
 a.yaw=look(a,h)
 const events=type=>s.events.filter(e=>e.type===type)
 const tap=()=>{s.press('attack');s.release()}
 function until(done,limit=2,input={},press){
   for(let i=0;i<hz*limit&&!done();i++){
     press?.()
     s.step(1/hz,input)
     assert.ok(h.x<=right,'push crossed arena boundary')
   }
   assert.ok(done(),[kind,hz,s.phase,h.action,a.action,s.time].join(' '))
 }
 const brace=()=>until(()=>a.action==='guard'&&a.pushGuard,.3)
 return {s,h,a,until,events,tap,brace,right}
}

for(const hz of [30,60,120]){
 for(const kind of ['red','luda']){
   // Begin a punch while the opponent is still recovering. The shaft
   // can stop it during the first .15 s, but only the next hook earns a push.
   {
     const {a,h,brace,tap,until,events}=setup(kind,hz)
     Object.assign(a,{action:'stagger',t:0,duration:.10})
     tap()
     brace()
     until(()=>events('block').length===1)
     assert.ok(a.action==='guard'&&a.pushGuard&&a.t<.15)
     assert.equal(a.hp,a.max)
     until(()=>h.action==='idle')
     assert.equal(events('hurt').length,0)
     tap()
     until(()=>h.action==='topple')
     assert.deepEqual(events('block').map(e=>e.kind),['punch','hook'])
     assert.deepEqual(events('hurt').map(e=>e.kind),['shove'])
   }
   // Neither an unanswered guard nor an out-of-range jab earns a shove.
   for(const miss of [false,true]){
     const {a,h,brace,until,tap,events}=setup(kind,hz)
     brace()
     if(miss){a.x=h.x-3.1;tap()}
     until(()=>a.action!=='guard')
     assert.notEqual(a.action,'shove')
     assert.equal(events('block').length,0)
     assert.equal(events('hurt').length,0)
   }
   for(const charged of [false,true]){
     const {a,s,h,brace,until,tap,events,right}=setup(kind,hz,charged)
     brace()
     s.press('attack')
     if(charged)until(()=>h.charge===1)
     s.release()
     until(()=>a.action==='shove')
     assert.deepEqual(events('block').map(e=>e.kind),[charged?'swing':'punch'])
     assert.equal(a.hp,a.max)
     // Mash through recovery. No fresh attack may start before the push.
     until(()=>h.action==='topple',.7,{},charged?()=>s.press('kick'):tap)
     assert.equal(h.combo,0)
     assert.equal(s.buffer,null)
     assert.ok(!h.burst&&!s.chargeHeld&&!h.impactProtected)
     assert.equal(h.strain,20)
     const start=h.x
     until(()=>h.action!=='topple')
     assert.equal(h.action,'idle')
     assert.ok(charged?Math.abs(h.x-right)<.001:h.x-start>1)
     assert.deepEqual(events('hurt').map(e=>e.kind),['shove'])
     assert.deepEqual(events('thud').map(e=>e.kind),['topple'])
     assert.equal(events('strike').length,1)
     tap()
     assert.equal(h.action,'punch')
   }
   // The opening lasts through kick recovery and a full charged punish.
   {
     const {a,s,h,brace,until,events}=setup(kind,hz)
     brace()
     s.press('kick')
     until(()=>a.action==='stagger'&&a.guardBroken)
     const end=a.exposed,before=a.hp
     until(()=>h.action==='idle')
     s.press('attack')
     until(()=>h.charge===1)
     s.release()
     until(()=>h.struck)
     assert.ok(s.time<end)
     assert.equal(before-a.hp,28)
     assert.equal(events('breakGuard').length,1)
     assert.equal(events('hurt').length,0)
   }
   // With every opponent active, the demo must show both outcomes and
   // get past the fight. The sword cannot start a new blow over a fall.
   {
     const s=new Scene(),phase=kind==='red'?'gods':'duel'
     s.setupFight(phase)
     const sword=s.foes.find(b=>b.kind==='blue')
     for(let i=0;i<hz*100&&s.phase===phase;i++){
       s.step(1/hz,{spectate:true})
       if(sword&&s.hero.action==='topple')assert.ok(sword.action!=='attack'||sword.struck)
     }
     assert.equal(s.phase,kind==='red'?'ink':'struggle')
     assert.ok(s.events.some(e=>e.type==='hurt'&&e.by===kind&&e.kind==='shove'))
     assert.ok(s.events.some(e=>e.type==='breakGuard'&&e.targetKind===kind&&e.brace))
   }
 }
 {
   const {a,tap,until,events}=setup('blue',hz)
   tap()
   until(()=>a.hp<a.max)
   assert.equal(events('block').length,0)
   assert.ok(!a.pushGuard)
 }
 {
   const {a,s,brace,until,events}=setup('luda',hz)
   a.hp=a.max/2+4
   brace()
   s.press('kick')
   until(()=>a.disarmReady)
   assert.ok(!a.pushGuard)
   until(()=>a.action==='attack'&&a.duration*a.moment-a.t<.14)
   until(()=>s.phase==='struggle',.4,{guard:true})
   until(()=>s.disarmed)
   assert.equal(events('disarm').length,1)
 }
 {
   const {a,h,s,tap,until,events}=setup('luda',hz)
   a.unarmed=s.disarmed=true
   s.go('duel')
   a.x=h.x-1.1
   tap()
   until(()=>a.action==='guard')
   assert.ok(!a.pushGuard)
   tap()
   until(()=>events('block').length===1)
   assert.equal(a.action,'guard')
   until(()=>h.action==='idle')
   s.press('kick')
   until(()=>a.action==='stagger')
   assert.ok(!a.guardBroken)
   assert.equal(events('hurt').length,0)
 }
}
console.log('Horizontal guard, single push, bounded fall, kick punish, disarm and bare guard passed')
