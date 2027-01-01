import assert from 'node:assert/strict'
import {Scene as Stage} from './scene.mjs'
import { dist} from '../src/simulation.js'

// Feed individual weapon contacts through production combat, with no unrelated
// AI attacks while a timer or release is under test.
function fixture(phase='scouts'){
  const s=new Stage()
  s.setupFight(phase)
  s.enemies=()=>{}
  const h=s.hero,[a,b]=s.foes
  Object.assign(a,{x:h.x,z:h.z-2.22,yaw:0,charged:false})
  if(b)Object.assign(b,{x:h.x+.48,z:h.z-3.1,yaw:0,charged:false})
  function contact(foe=a){
    s.receive(foe,{x:h.x,y:h.y+1,z:h.z,yaw:foe.yaw})
  }
  const events=type=>s.events.filter(e=>e.type===type)
  return {s,h,a,b,contact,events}
}
function near(actual,expected){
  assert.ok(Math.abs(actual-expected)<1e-7,`Expected ${expected}, got ${actual}`)
}

for(const hz of [30,60,120]){
  const {s,h,a,contact,events}=fixture()
  const run=seconds=>{for(let n=0;n<seconds*hz;n++)s.step(1/hz)}
  assert.ok(!('hp' in h))
  contact()
  assert.equal(h.strain,10)
  assert.equal(h.impactHigh,false)
  contact()
  assert.equal(h.strain,10)
  assert.equal(events('hurt').length,1)
  run(1)
  a.charged=true
  a.contactResolved=false
  contact()
  assert.equal(h.strain,30)
  assert.equal(h.impactHigh,true)
  run(2)
  near(h.strain,30)
  run(1)
  near(h.strain,18)
  run(2)
  near(h.strain,0)
  for(let i=0;i<12;i++){
    a.contactResolved=false
    contact()
  }
  assert.equal(h.strain,100)
  assert.equal(s.phase,'scouts')
  run(3)
  near(h.strain,88)
}

function guard(held,high=false){
  const {s,h,a,events,contact}=fixture()
  a.charged=high
  const start={x:h.x,z:h.z}
  s.step(held,{guard:true})
  assert.equal(h.action,'guard')
  contact()
  assert.equal(h.strain,0)
  assert.equal(events('block').length,1)
  const perfect=!!events('block')[0].perfect
  if(perfect){
    assert.equal(a.action,'stagger')
    delete s.enemies
    s.step(.27,{guard:true})
    assert.ok(dist(a,h)<1.5,'A parried monk must be in punch range')
  }else{
    assert.notEqual(a.action,'stagger')
    assert.ok(dist(a,h)>2.22,'A held guard must yield ground')
  }
  return {perfect,retreat:dist(h,start)}
}
assert.ok(guard(27/120).perfect)
assert.ok(!guard(28/120).perfect)
const light=guard(.6),heavy=guard(.6,true)
assert.ok(!light.perfect&&!heavy.perfect)
assert.ok(heavy.retreat>light.retreat&&light.retreat>0)

// A tap shorter than one frame still parries. The pulled soldier leaves his
// firing order, while the rest of the line retains its scheduled attacks.
for(const phase of ['court1','army1','army2']){
  const {s,h,a,b,contact}=fixture(phase)
  const order=b.order
  s.press('guard')
  s.step(.12)
  contact()
  assert.equal(a.action,'stagger')
  if(phase.startsWith('army')){
    assert.equal(a.order,null)
    assert.equal(a.lunge,null)
    assert.equal(b.order,order)
  }
  delete s.enemies
  s.step(.27)
  assert.ok(dist(h,a)<1.5)
  assert.equal(s.lock,a.id)
  s.press('attack')
  s.release()
  s.step(.26)
  assert.equal(a.max-a.hp,10,'A pulled enemy should take the opening jab without a kick')
}
for(const kind of ['red','blue','luda']){
  const {s,a,b,contact}=fixture(kind==='luda'?'duel':'gods')
  const foe=s.actors.find(c=>c.kind===kind)
  if(kind==='red'){
    s.wakeRear(foe)
    s.step(1.3)
    assert.equal(foe.flag,'enemy')
  }
  assert.equal(foe.kind,kind)
  s.step(.15,{guard:true})
  contact(foe)
  assert.equal(foe.action,'stagger')
  if(kind==='luda')assert.ok(foe.duration>=1.2&&foe.duration<1.72&&!foe.unarmed)
  else{
    assert.ok(foe.deflected&&foe.duration>=2&&foe.duration<=3)
    s.impact(foe,10,'punch')
    assert.equal(foe.max-foe.hp,10)
    assert.ok(foe.deflected,'A follow-up must not close the opening')
  }
}

// Each independent action absorbs its first contact, including heavy blows.
for(const key of ['attack','kick']){
  const {s,h,a,b,events,contact}=fixture()
  s.press(key)
  if(key==='attack')s.release()
  const action=h.action
  assert.ok(h.burst)
  a.charged=true
  contact()
  assert.equal(h.action,action)
  assert.equal(h.strain,20)
  assert.ok(!h.burst&&h.impactProtected)
  contact()
  assert.equal(events('hurt').length,1)
  assert.equal(h.action,action)
  contact(b)
  assert.equal(h.action,'hit')
  assert.ok(!h.impactProtected)
  assert.equal(h.strain,30)
}
{
  const {s,h,contact}=fixture()
  s.press('attack')
  s.release()
  s.step(.25)
  assert.equal(h.action,'punch')
  assert.ok(h.struck&&!h.burst)
  contact()
  assert.equal(h.action,'hit')
  assert.ok(!h.impactProtected)
}
{
  const {s,h,a,b,contact}=fixture()
  a.z=h.z-1.3
  s.press('attack')
  s.release()
  contact(b)
  s.step(.6)
  assert.equal(a.max-a.hp,10,'The protected punch must still land')
  s.press('attack')
  s.release()
  assert.equal(h.action,'hook')
  assert.ok(h.burst,'The second punch gets fresh protection')
  contact(a)
  assert.equal(h.action,'hook')
  assert.ok(h.impactProtected)
}

for(const [combo,held,kind] of [[0,.05,'punch'],[1,.25,'swing'],[2,.25,'stamp'],[3,.5,'drive']]){
  const {s,h,a,b,events,contact}=fixture()
  h.combo=combo
  s.press('attack')
  s.step(held)
  const charge=h.charge,heading=h.yaw
  assert.equal(h.action,'charge')
  // The second monk steps closer, outside the line of the original strike.
  Object.assign(b,{x:h.x+1.18,z:h.z})
  contact(b)
  assert.equal(h.action,kind)
  assert.equal(h.charge,charge)
  assert.equal(h.yaw,heading)
  assert.ok(h.impactProtected&&!h.burst&&!s.chargeHeld)
  assert.equal(events('strike').length,1)
  assert.equal(events('strike')[0].charge,charge)
  contact(b)
  s.release()
  assert.equal(events('hurt').length,1)
  assert.equal(events('strike').length,1)
  assert.equal(h.action,kind)
  if(kind==='swing'){
    s.step(.55)
    assert.equal(events('hit').length,0,'A forced swing may whiff')
    assert.equal(b.hp,b.max,'Do not snap to the nearer attacker')
  }else{
    contact(a)
    assert.equal(h.action,'hit','Forced release must spend this action’s protection')
  }
}
{
  const {s,h,a,b,contact}=fixture()
  h.combo=1
  a.z=h.z-1.33
  s.press('attack')
  s.step(.25)
  const charge=h.charge
  assert.ok(charge>0&&charge<1)
  contact(b)
  s.step(.4)
  assert.equal(a.max-a.hp,Math.round(12+(28-12)*charge),'Use the charge at impact, not full damage')
}
console.log('Impact, strain, guard, charge and attack protection passed')
