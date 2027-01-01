// Deterministic simulation only. The DOM, renderer and sound are not started.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {Scene} from './tests/scene.mjs'
import {Stage,dist,post,furnace,blinkAmount,overlapAmount} from './src/simulation.js'
import {atPavilion,underRoof} from '../pavilion/src/terrace.js'
import {onThreshold} from '../pavilion/src/wake.js'
import {createSong} from './src/song.js'

// Mock the media element only. Check the real pillar and route cues on every run.
globalThis.Audio=class {
  paused=true
  play(){this.paused=false;return Promise.resolve()}
  pause(){this.paused=true}
}

// Use the browser's actual autoplay inputs, without importing the page bootstrap.
const main=readFileSync(new URL('./src/main.js',import.meta.url),'utf8')
const source=main.match(/^function demo\s*\([^)]*\)\s*\{[\s\S]*?^\}/m)?.[0]
assert.ok(source,'Expected a top-level demo() in src/main.js')
const demo=runInNewContext('('+source+')',{dist},{filename:'main.js:demo'})

function play(skip,hz=60){
  const s=new Stage(),events=[],phases=[],song=createSong('test')
  const count=(kind,flag)=>s.actors.filter(a=>a.kind===kind&&(!flag||a.flag===flag)).length
  assert.ok(underRoof(s.hero.x,-s.hero.z),'The drinking seat must be under the roof')
  const pillar=atPavilion(3.8,2.2)
  assert.ok(Math.abs(Math.hypot(post.x-pillar.x,post.z+pillar.n)-.128)<1e-6,'Hit must land on the near right pillar')
  s.start()
  let skipped=false,pinned
  for(let frame=0;frame<hz*720;frame++){
    if(s.phase!==phases.at(-1)){
      phases.push(s.phase)
      switch(s.phase){
        case 'learn':
          assert.ok(!underRoof(s.hero.x,-s.hero.z),'Practice should start on the dirt apron')
          break
        case 'trail':
          assert.ok(song.playing,'Song should carry past the broken pillar')
          assert.equal(s.broken,1)
          assert.equal(count('wood','passer'),1)
          assert.equal(count('monk','sentry'),2)
          assert.ok(s.path.some(([x,y,z])=>x===6.08&&y===0&&z===-6),'Route should reach the foot of the stone stair')
          break
        case 'scouts':assert.equal(count('monk','enemy'),2);break
        case 'help':
          assert.equal(count('monk','arrival'),3)
          assert.ok(s.actors.some(a=>a.action==='fall'&&a.trailSlot===1),'the second monk should still be on screen')
          break
        case 'gods':
          assert.equal(song.playing,false,'Song should have ended before the guardians')
          assert.deepEqual(s.foes.map(a=>a.kind),['blue'])
          assert.equal(count('red','statue'),1)
          break
        case 'court1':case 'court2':
          assert.equal(s.environment,'temple')
          assert.equal(s.fallen,false)
          assert.equal(count('monk','crowd'),6)
          assert.equal(count('monk','enemy'),3)
          break
        case 'drums':assert.equal(s.throws,2);assert.equal(s.defeated.length,6);break
        case 'front':case 'seize':assert.equal(s.fallen,false,'The two throws must leave the burner upright');break
        case 'duel':
          assert.equal(s.environment,'battle')
          assert.equal(s.rival.kind,'luda')
          break
        case 'daze':
          assert.equal(s.fallen,true,'Lu pins the burner as he kneels')
          assert.equal(s.environment,'battle')
          assert.equal(s.rival.kind,'luda')
          assert.equal(s.rival.action,'held')
          assert.equal(s.rival.grabStrength,1)
          pinned=[s.rival.x,s.rival.y,s.rival.z,s.rival.yaw]
          break
        case 'recognize':
          assert.deepEqual([s.rival.x,s.rival.y,s.rival.z,s.rival.yaw],pinned)
          assert.equal(s.rival.action,'held')
          assert.equal(s.rival.grabStrength,1)
          assert.equal(s.environment,'market')
          assert.equal(s.rival.kind,'zheng')
          break
        case 'halt':assert.equal(s.punches,3);break
        case 'wake':
          assert.equal(s.fallen,true)
          assert.equal(s.thrown.length,2)
          assert.equal(s.defeated.length,6)
          assert.equal(new Set(s.defeated.map(a=>a.rest)).size,6)
          for(const a of s.defeated){
            const d=Math.hypot(a.x-furnace.x,a.z-(furnace.z-2))
            assert.ok(d>1.91,'A monk is under the fallen burner')
          }
          break
        case 'end':
          assert.equal(s.environment,'temple')
          assert.equal(count('elder'),1)
          assert.equal(s.elder.x,onThreshold)
          assert.equal(s.elder.z,-44)
          assert.equal(s.actors.filter(a=>a!==s.elder&&a.hp>0).length,0)
          break
      }
    }
    if(s.phase==='wake'&&s.elapsed>=1.64&&s.elapsed<1.73){
      assert.ok(s.defeated.every(a=>a.wince>0&&a.painPhase>0))
      assert.ok(s.elder.action==='walk')
    }
    if(s.phase==='end'||(skip&&s.phase==='trail'))break
    if(!skipped&&skip===s.phase&&(skip==='drink'||s.beat===2)){
      s.skipPractice()
      skipped=true
      assert.equal(s.phase,'learn')
      assert.equal(s.beat,6,'Skipping must still require locking the post')
      assert.equal(s.lock,null)
    }
    if(s.phase==='final'&&s.lag>0){
      assert.equal(s.hero.t,.275)
      assert.equal(s.hitHold,s.punches===1?.4:.53)
    }
    if(s.phase==='scouts'&&s.foes.length===2)assert.notEqual(s.foes[1].action,'attack')
    s.step(1/hz,demo(s)||{x:0,z:0,forward:true})
    for(const event of s.events){
      song.event(event,s)
      if(s.phase==='break')assert.equal(song.playing,false,'No singing before the roof comes to rest')
    }
    song.update(s,1/hz)
    if(s.phase==='break')assert.equal(song.playing,false)
    if(s.phase==='trail')assert.equal(song.playing,true)
    if(['drink','learn'].includes(s.phase))assert.equal(song.playing,false)
    events.push(...s.events)
    s.events.length=0
  }
  assert.equal(phases.at(-1),skip?'trail':'end','Stalled at '+s.phase+' / '+s.hero.action)
  assert.equal(skipped,Boolean(skip))
  const moves=['punch','hook','stamp','drive','kick','swing']
  const lessons=events.filter(e=>e.type==='lesson').map(e=>e.kind)
  assert.deepEqual(lessons,skip==='drink'?[]:skip==='learn'?moves.slice(0,2):moves)
  assert.equal(events.filter(e=>e.type==='postLock').length,1)
  assert.equal(events.filter(e=>e.type==='crack'&&dist(e,post)<1e-6).length,1)
  if(!skip){
    const order=events.filter(e=>['daze','recognize','accuse','fist','final','halt','wake'].includes(e.phase)||['recognize','groan','blow','call'].includes(e.type))
    assert.deepEqual(order.map(e=>e.phase??e.type),[
      'daze','recognize','accuse','recognize','fist','final','blow','blow','halt','call','wake',...Array(14).fill('groan')
    ])
    const down=events.filter(e=>e.type==='thud'&&e.kind==='censer')
    assert.equal(down.length,1)
    const kneeling=events.find(e=>e.phase==='seize').time
    assert.ok(down[0].time>=kneeling+.455&&down[0].time<kneeling+.5)
    const pain=events.filter(e=>e.type==='groan')
    const wakesAt=events.find(e=>e.phase==='wake').time
    assert.ok(Math.abs(pain[0].time-wakesAt-1.46)<.04)
    assert.equal(new Set(pain.filter(e=>e.time<wakesAt+3.22).map(e=>e.index)).size,6)
    assert.equal(new Set(pain.map(e=>e.index)).size,6)
    assert.ok(pain.some(e=>e.pan<0)&&pain.some(e=>e.pan>0))
    assert.deepEqual(pain.filter(e=>['ouch','heiyo','aiya'].includes(e.sound)).map(e=>e.sound),['heiyo','heiyo','aiya','ouch','ouch','heiyo','aiya','heiyo'])
    assert.equal(events.filter(e=>e.type==='tide').length,1)
    assert.equal(events.filter(e=>e.type==='drum').length,3)
    const hill=events.slice(events.findIndex(e=>e.phase==='scouts'),events.findIndex(e=>e.phase==='help'))
    assert.ok(hill.some(e=>e.type==='block'&&e.perfect&&e.by==='monk'))
    assert.ok(events.some(e=>e.type==='breakGuard'&&e.kind==='kick'))
    assert.ok(events.some(e=>e.type==='disarmReady'))
    assert.ok(events.some(e=>e.type==='block'&&e.by==='luda'&&!e.perfect))
    assert.ok(events.some(e=>e.type==='strike'&&e.forced))
    assert.ok(events.some(e=>e.type==='block'&&e.perfect&&e.by==='soldier'))
    assert.equal(events.filter(e=>e.type==='disarm').length,1)
    assert.deepEqual(events.filter(e=>e.type==='stoneLand').map(e=>e.god),['blue','red'])
    const court=events.filter(e=>['monkDown','toss','bronze'].includes(e.type))
    assert.deepEqual(court.map(e=>e.count||e.type),[1,2,3,'toss','bronze',4,5,6,'toss','bronze'])
    assert.ok(!phases.includes('defeat'))
  }
  return {phases,events}
}

// The lesson stops at contact. Neither a second key during the hold
// nor a held key is a request for the next lesson.
function checkTiming(hz){
  const s=new Scene(),h=s.hero
  const wait=(test,max=5)=>{
    for(let i=0;i<max*hz&&!test();i++)s.step(1/hz)
    assert.ok(test(),s.phase+' '+h.action+' '+h.t)
  }
  s.start();wait(()=>s.phase==='learn',10)
  const lessons=[
    // Name, contact time, next input time, normalized contact pose.
    ['punch',.33,.54,.4],['hook',.39,.58,.38],['stamp',.47,.64,.41],
    ['drive',.415,.66,.35],['kick',.365,.52,.47],['swing',.127,.31,.31]
  ]
  for(const [i,[name,contact,end,pose]] of lessons.entries()){
    s.press(name==='kick'?'kick':'attack')
    assert.equal(h.lessonHold,null)
    if(name==='swing'){wait(()=>h.charge===1);s.release()}
    assert.equal(h.action,name)
    assert.equal(h.duration,end)
    wait(()=>h.struck)
    assert.ok(h.t>=contact-1e-6&&h.t<contact+1.01/hz,name+' contact time')
    assert.equal(h.lessonPose,pose)
    const planted=[h.x,h.z,h.yaw]
    wait(()=>h.t>=h.duration*.86)
    assert.equal(h.lessonPose,pose)
    assert.equal(s.beat,i)
    s.press('attack')
    assert.equal(s.buffer,null)
    wait(()=>h.action==='idle')
    const held={kind:name,charge:name==='swing'?1:0,duration:end,pose}
    assert.deepEqual(h.lessonHold,held)
    for(let j=0;j<hz;j++)s.step(1/hz,{guard:true,x:1})
    s.release()
    assert.equal(s.beat,i+1);assert.equal(h.action,'idle')
    assert.deepEqual(h.lessonHold,held)
    assert.deepEqual([h.x,h.z,h.yaw],planted)
  }
  s.press('attack');s.release()
  assert.equal(s.phase,'learn');assert.equal(s.beat,6)
  s.press('lock')
  assert.equal(h.lessonHold,null);assert.equal(h.charge,0)
  assert.equal(s.lock,'column');assert.equal(h.action,'idle')
  s.setupFight('duel')
  const tap=()=>{s.press('attack');s.release()}
  tap();wait(()=>h.t>=.29)
  tap();assert.equal(s.buffer,null)
  wait(()=>h.t>=.352);tap()
  assert.equal(s.buffer.key,'attack');s.press('kick');assert.equal(s.buffer.key,'attack')
  assert.equal(h.action,'punch')
  wait(()=>h.action==='hook')
  s.setupFight('scouts')
  s.press('kick');wait(()=>h.miss)
  wait(()=>h.t>=.85);tap();assert.equal(s.buffer,null)
  assert.equal(h.action,'kick')
  const start=s.time-h.t
  wait(()=>h.action==='idle')
  assert.ok(s.time-start>=.97-1e-6&&s.time-start<.97+1.01/hz)
  for(const [phase,throws,bodies] of [['court1',0,0],['court2',1,3],['army2',2,6],['duel',2,6]]){
    s.setupFight(phase)
    assert.equal(s.throws,throws);assert.equal(s.thrown.length,throws)
    assert.equal(s.defeated.length,bodies)
  }
}
// Keep moving and changing the locked target. Check on every frame,
// including the one in which a new lead arrives or is hit.
function checkNearest(hz){
  let switches=0,guarded=0,unlocked=0,offTurn=0
  for(const phase of ['scouts','help','court1','court2']){
    for(let i=0;i<8;i++){
      const s=new Scene(),h=s.hero
      s.setupFight(phase)
      let prev=0,releaseAt=0
      for(let n=0;n<hz*11&&s.phase===phase;n++){
        if(n%Math.round(.48*hz)===0)s.cycle()
        if(i%4===0&&n%hz===0&&s.target&&dist(h,s.target)<2.02)s.press('kick')
        if(i%4===1&&n%Math.round(1.12*hz)===0){
          s.press('attack');releaseAt=n+Math.round(hz*.46)
        }
        if(n&&n===releaseAt)s.release()
        const u=1.64*n/hz+i
        s.step(1/hz,{x:Math.sin(u),z:Math.cos(u)})
        if(s.phase!==phase)break
        const monks=s.foes.filter(a=>a.kind==='monk')
        const group=monks.filter(a=>!a.reserve).sort((a,b)=>dist(h,a)-dist(h,b))
        assert.equal(group.length,Math.min(2,monks.length))
        assert.ok(!monks.some(b=>b.reserve&&['guard','attack'].includes(b.action)))
        const a=group[0]
        if(!a)continue
        if(prev&&a.id!==prev)switches++
        prev=a.id
        assert.ok(!group.slice(1).some(b=>b.action==='guard'&&!b.evade),'guard did not transfer')
        if(a.trailSlot===0&&phase==='scouts'){assert.notEqual(a.action,'guard');continue}
        if(['attack','stagger','hit'].includes(a.action)||a.evade)continue
        if(a.exposed>s.time){assert.notEqual(a.action,'guard');continue}
        assert.equal(a.action,'guard',phase+' closest monk, '+hz+' Hz, frame '+n)
        guarded++
        if(s.lock&&s.lock!==a.id)unlocked++
        if(!a.lead)offTurn++
      }
    }
  }
  assert.ok(switches&&unlocked&&offTurn)
  console.log(hz+' Hz: '+guarded+' guarding frames, '+switches+' distance changes, '+unlocked+' while locked elsewhere')
}
function checkPracticeWalk(hz){
  const s=new Scene(),h=s.hero
  const step=(x=0,z=0)=>s.step(1/hz,{free:true,x,z})
  const walk=(x,z,seconds)=>{for(let j=0;j<hz*seconds;j++)step(x,z);step()}
  s.start()
  for(let i=0;i<9*hz&&s.phase==='drink';i++)step()
  assert.equal(s.phase,'learn')
  assert.equal(s.freePractice,false)
  walk(1,0,1)
  assert.ok(s.freePractice&&h.x> -2&&h.x< -1.9)
  for(let i=0;i<6;i++){
    const start={x:h.x,z:h.z}
    s.press(i===4?'kick':'attack')
    if(i===5)for(let j=0;j<hz/2;j++)step()
    s.release()
    for(let j=0;j<2*hz&&s.beat===i;j++)step()
    assert.equal(s.beat,i+1)
    assert.ok(h.x>start.x+.5&&Math.abs(start.z-h.z)<.01,'strike from the new stance')
  }
  walk(-1,0,1.1);walk(0,-1,3);walk(-1,0,1)
  assert.equal(h.lessonHold,null)
  assert.ok(h.x>=-.901&&h.x<-.8&&h.z>=-5.65&&h.z< -5.5,'east side of the pavilion')
  s.press('lock');step()
  assert.ok(s.approaching&&!s.lock)
  step(1,0)
  assert.ok(!s.approaching&&!s.lock)
  s.press('lock');s.press('attack')
  assert.equal(s.phase,'learn')
  for(let i=0;i<5*hz&&s.approaching;i++){
    const prev={x:h.x,z:h.z}
    step()
    assert.ok(dist(prev,h)<=2.8/hz+.0001&&!underRoof(h.x,-h.z,.3),'walk around the post')
  }
  assert.equal(s.lock,'column')
  assert.equal(s.events.filter(e=>e.type==='postLock').length,1)
  const locked={x:h.x,z:h.z}
  step(1,0)
  assert.equal(dist(locked,h),0)
  s.press('attack')
  for(let i=0;i<Math.ceil(.72*hz);i++)step(1,0)
  assert.equal(dist(locked,h),0)
  s.release()
  assert.equal(s.phase,'break')
  assert.ok(!s.freePractice&&dist(locked,h)<.001)
  // Skipping should leave a freely positioned hero where he is.
  s.go('learn');walk(-1,0,1)
  const atEdge={x:h.x,z:h.z}
  s.press('attack')
  for(let j=0;j<hz;j++)step()
  assert.ok(h.x>=-6.35&&dist(h,atEdge)<.05,'strike at the cliff edge')
  s.skipPractice()
  assert.ok(dist(h,atEdge)<.05)
  s.press('lock')
  for(let i=0;i<3*hz&&s.approaching;i++)step()
  assert.equal(s.lock,'column')
  const skip=new Stage()
  skip.start();skip.skipPractice()
  skip.step(1/hz,{free:true,x:1})
  assert.ok(skip.freePractice&&skip.hero.x>locked.x)
}
function checkPost(s,hz){
  const h=s.hero,frames=Math.ceil(.72*hz)
  const run=n=>{for(let i=0;i<n;i++)s.step(1/hz)}
  const ready=()=>{
    assert.equal(s.phase,'learn');assert.equal(s.lock,'column')
    assert.equal(h.action,'idle');assert.equal(h.charge,0)
    assert.equal(s.chargeHeld,false);assert.equal(s.broken,0)
  }
  ready()
  s.press('attack');s.release()
  ready()
  s.press('attack');run(frames-1)
  assert.ok(h.charge>0&&h.charge<1)
  s.release()
  ready()
  // Cancelling even a full charge (e.g. on blur) must not fire on keyup.
  s.press('attack');run(frames)
  assert.equal(h.charge,1)
  s.cancelHold();s.release()
  ready()
  s.press('attack');run(frames-1)
  assert.ok(h.charge>0&&h.charge<1)
  run(1)
  assert.equal(h.charge,1)
  run(2*hz)
  assert.equal(s.phase,'learn');assert.equal(h.action,'postCharge')
  assert.equal(h.charge,1);assert.equal(s.broken,0)
  assert.ok(!s.events.some(e=>e.type==='crack'||e.phase==='break'))
  s.release()
  assert.equal(s.phase,'break');assert.equal(h.action,'smash')
  assert.equal(h.t,.56);assert.equal(h.charge,1)
  const start=s.time
  for(let i=0;i<2*hz&&s.phase==='break';i++){
    if(s.elapsed<.24)assert.equal(s.broken,0)
    s.press('attack');s.release()
    run(1)
  }
  assert.equal(s.phase,'trail');assert.equal(s.broken,1)
  assert.equal(s.events.filter(e=>e.phase==='break').length,1)
  assert.equal(s.events.filter(e=>e.type==='whoosh'&&e.kind==='smash').length,1)
  const cracks=s.events.filter(e=>e.type==='crack')
  assert.equal(cracks.length,1)
  const hit=cracks[0].time-start,end=s.time-start
  assert.ok(hit>=.24-1e-6&&hit<.24+1.01/hz)
  assert.ok(end>=1.36-1e-6&&end<1.36+1.01/hz)
}
function checkRoam(hz){
  const s=new Scene(),h=s.hero
  const step=(x,z)=>s.step(1/hz,{free:true,x,z})
  const to=(x,z)=>{
    const phase=s.phase
    for(let i=0;phase===s.phase;i++){
      const d=dist(h,{x,z})
      if(d<.1)return
      assert.ok(i<12*hz,phase+' blocked going to '+[x,z]+' from '+[h.x,h.z])
      const prev={x:h.x,z:h.z,y:h.y}
      step((x-h.x)/d,(z-h.z)/d)
      assert.ok(dist(h,prev)<=2.8/hz+.0001,'manual movement must be speed limited')
      assert.ok(Math.abs(h.y-prev.y)<=1.06/hz,'stairs must not teleport')
    }
  }
  s.start();s.skipPractice();s.press('lock')
  checkPost(s,hz)
  to(0,1.5);to(6,1.5);to(6,-8)
  assert.ok(h.y>.69&&h.y<.81)
  to(6,-5)
  assert.equal(h.y,0)
  to(6,-14);to(3.45,-14)
  for(let i=0;i<hz;i++)step(-1,0)
  assert.ok(h.x>=2&&h.x<2.2,'slope edge')
  const parked=[h.x,h.z,h.y]
  for(let i=0;i<hz;i++)s.step(1/hz,{free:true,forward:true})
  assert.deepEqual([h.x,h.z,h.y],parked)
  assert.equal(h.speed,0)
  to(5.8,-14);to(5.8,-24);to(5.8,-29)
  assert.equal(s.phase,'scouts')
  assert.ok(s.actors.every(a=>a.y===3&&a.z<=-32))
  // Combat is covered by play(). Exercise the freely chosen route between bouts.
  s.go('bend')
  to(14,-33.5);to(12.7,-36);to(12.7,-40);to(14,-44);to(7,-44)
  assert.equal(s.phase,'gate')
  to(0,-44)
  assert.equal(s.phase,'ascent')
  const climb=h.y
  to(3,-44)
  assert.ok(h.y<climb-.8)
  to(0,-46.5);to(-5,-46.5);to(-5,-44)
  assert.equal(s.phase,'awaken')
  const start={x:h.x,z:h.z}
  step(0,0)
  assert.ok(dist(start,h)<.05,'walk into the knock from the arrival point')
  h.x=-7.05;h.z=-44;s.go('ram')
  for(let i=0;i<3*hz&&s.phase==='ram';i++)step(0,0)
  assert.equal(s.phase,'enter')
  for(let i=0;i<hz;i++)step(0,-1)
  assert.ok(h.z>=-45.5&&h.z< -45.35,'doorway collision')
  to(-13.5,-44);to(-13.5,-47);to(-14.5,-47);to(-16.8,-47)
  assert.equal(s.phase,'court1')
  assert.ok(h.z< -46.8)
}
for(const hz of [30,60,120]){
  checkPracticeWalk(hz)
  checkRoam(hz)
  checkNearest(hz)
  checkTiming(hz)
  if(hz!==60)play(null,hz)
}
play('drink')
play('learn')
const {phases,events}=play()
assert.deepEqual(events.filter(e=>['knock','taunt','chip','bell'].includes(e.type)).map(e=>e.type),['knock','knock','taunt','chip','bell'])
for(const rate of [12,30,60]){
  const scene=new Stage()
  scene.statues();scene.go('awaken')
  const run=n=>{for(let i=0;i<n*rate;i++)scene.step(1/rate,{})}
  scene.press('kick');run(9);scene.press('attack');run(1)
  assert.equal(scene.elapsed,5.9)
  assert.equal(scene.phase,'awaken')
  scene.press('guard');run(4)
  assert.equal(scene.phase,'gods')
  assert.equal(scene.events.filter(e=>e.type==='block').length,1)
}
for(const hz of [10,30,60,120]){
  let blinks=0,shut=false,seen=false
  for(let i=0;i/hz<3.26;i++){
    const state={phase:'daze',elapsed:i/hz}
    const closed=blinkAmount(state)===1
    if(closed&&!shut)blinks++
    if(overlapAmount(state)>.35&&!closed){assert.equal(blinks,2);seen=true}
    shut=closed
  }
  assert.equal(blinks,3)
  assert.ok(shut&&seen)
  assert.equal(blinkAmount({phase:'recognize',elapsed:0}),1)
}
const route='drink learn break trail scouts help bend gate awaken gods ram enter court1 court2 drums front army1 army2 duel struggle duel seize daze recognize accuse fist final halt wake end'
let cursor=0
for(const phase of route.split(' ')){
  const index=phases.indexOf(phase,cursor)
  assert.ok(index>=0,'Missing or out-of-order phase '+phase+': '+phases.join(' '))
  cursor=index+1
}
assert.equal(events.filter(e=>e.type==='toss').length,2)
const collisions=events.filter(e=>e.type==='toss'||e.type==='bronze')
assert.deepEqual(collisions.map(e=>e.type),['toss','bronze','toss','bronze'])
for(const e of collisions.filter(e=>e.type==='bronze')){
  assert.ok(Math.abs(dist(e,furnace)-1.30)<1e-6)
  assert.equal(e.y,9.96)
}
const finale=events.filter(e=>['blow','call','quiet'].includes(e.type)||(e.type==='whoosh'&&e.kind==='slam'))
assert.deepEqual(finale.map(e=>e.type+(e.round??'')),['whoosh1','blow1','whoosh2','blow2','whoosh3','call','quiet'])
console.log('Grey Song OK: 30/60/120 Hz, held contact poses, charged pillar punch, recovery, kick miss, guard, precise parry, disarm, two throws, both skips, full lesson, patrol, guardians, courtyard, duel, interrupted third punch and return to the temple.')
