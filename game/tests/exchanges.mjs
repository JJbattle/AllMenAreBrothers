import assert from 'node:assert/strict'
import {Scene} from './scene.mjs'
import {dist,fights} from '../src/simulation.js'

function fight(phase){
 const s=new Scene()
 s.setupFight(phase)
 return s
}
const advance=(s,n,input={})=>{for(let i=0;i<n;i++)s.step(1/120,input)}

// A stationary defender must meet weapons beyond the reach of the opening
// combination. Capture distance before knockback or a successful pull.
for(const phase of fights){
 const s=fight(phase),hits=[]
 const receive=s.receive
 s.receive=function(a,p){
   hits.push({kind:a.kind,d:dist(a,this.hero)})
   return receive.call(this,a,p)
 }
 advance(s,120*14,{guard:true})
 assert.ok(hits.length>=2&&hits[0].d>2.1,phase+' failed to establish range')
 if(phase==='gods')assert.deepEqual([...new Set(hits.map(a=>a.kind))],['blue'])
 assert.equal(s.hero.strain,0)
 assert.ok(!s.events.some(e=>e.perfect))
}

function dummy(d){
 const s=fight('scouts'),h=s.hero,a=s.foes[0]
 s.enemies=()=>{}
 a.x=h.x;a.z=h.z-d
 s.lock=a.id
 return {s,h,a}
}
for(const [index,charge,damage] of [[0,false,10],[1,false,12],[2,false,13],[3,false,20],
                                   [0,true,28],[1,true,28],[2,true,20],[3,true,40]]){
 for(const d of [1.26,2.54]){
   const {s,h,a}=dummy(d)
   h.combo=index
   s.press('attack')
   if(charge)advance(s,60)
   s.release()
   advance(s,92)
   assert.equal(a.max-a.hp,d<2?damage:0)
 }
}
{
 const {s,a}=dummy(1.25)
 for(const damage of [8,4,4]){
   const before=a.hp
   s.press('kick');advance(s,100)
   assert.equal(before-a.hp,damage)
 }
}

// Miss the first prompt by holding L, verify a new readable stroke, then tap.
{
 const s=fight('duel'),a=s.rival
 assert.equal(a.hp,400)
 s.impact(a,205,'drive')
 assert.equal(a.hp,200)
 assert.ok(a.disarmReady)
 assert.equal(s.phase,'duel')
 s.impact(a,40,'drive')
 assert.equal(a.hp,200)
 for(let i=0;i<800&&!s.events.some(e=>e.type==='block'&&e.by==='luda');i++)s.step(1/120,{guard:true})
 assert.ok(s.events.some(e=>e.type==='block'&&e.by==='luda'&&!e.perfect))
 assert.equal(s.phase,'duel')
 for(let i=0;i<800&&s.phase==='duel';i++){
   const guard=a.action==='attack'&&!a.struck&&a.duration*.58-a.t<.12
   if(guard)assert.ok(a.move==='chop'&&a.duration>1.5)
   s.step(1/120,{guard})
 }
 assert.equal(s.phase,'struggle')
 advance(s,240)
 assert.ok(s.disarmed&&a.unarmed&&!a.disarmReady)
 assert.equal(a.max,350);assert.equal(a.hp,350)
 assert.equal(s.events.filter(e=>e.type==='disarm').length,1)
}

// Compare the actual action and collision sequence, including individual
// counterattacks, rather than just checking the phase reached at the end.
function sequence(start,hz){
 const s=fight(start),trace=[]
 const allowed=[start,...({scouts:['help'],court1:['court2'],army1:['army2'],duel:['struggle']}[start]||[])]
 for(let n=0;allowed.includes(s.phase)&&n<180*hz;n++){
   s.step(1/hz,{spectate:true})
   for(const e of s.events){
     if(['phase','strike','block','hit','hurt','breakGuard','disarmReady','disarm'].includes(e.type))
       trace.push([e.type,e.phase,e.by,e.kind,e.perfect,e.protected,e.forced,e.power,e.id])
   }
   s.events.length=0
 }
 assert.ok(!allowed.includes(s.phase))
 return trace
}
const events=[]
for(const start of ['scouts','gods','court1','army1','duel']){
 const trace=sequence(start,60)
 for(const hz of [30,120])assert.deepEqual(sequence(start,hz),trace,start+' at '+hz+' Hz')
 events.push(...trace)
}
assert.ok(events.some(e=>e[0]==='strike'&&e[6]))
assert.ok(events.some(e=>e[0]==='hurt'&&e[5]))
assert.ok(events.some(e=>e[0]==='breakGuard'&&e[3]==='kick'))
assert.ok(events.some(e=>e[2]==='soldier'&&e[4]))
console.log('Weapon spacing, damage, kick scaling, recovery of missed disarm and 30/60/120 Hz action traces passed')
