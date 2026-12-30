// Deterministic simulation only. The DOM, renderer and sound are not started.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {Stage,dist,post,furnace} from './src/simulation.js'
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

function play(skip){
  const s=new Stage(),events=[],phases=[],song=createSong('test')
  const count=(kind,flag)=>s.actors.filter(a=>a.kind===kind&&(!flag||a.flag===flag)).length
  assert.ok(underRoof(s.hero.x,-s.hero.z),'The drinking seat must be under the roof')
  const pillar=atPavilion(3.8,2.2)
  assert.ok(Math.abs(Math.hypot(post.x-pillar.x,post.z+pillar.n)-.128)<1e-6,'Hit must land on the near right pillar')
  s.start()
  let skipped=false
  for(let frame=0;frame<60*300;frame++){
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
        case 'help':assert.equal(count('monk','arrival'),3);break
        case 'gods':
          assert.equal(song.playing,false,'Song should have ended before the guardians')
          assert.deepEqual(s.foes.map(a=>a.kind).sort(),['blue','red'])
          break
        case 'court1':case 'court2':
          assert.equal(s.environment,'temple')
          assert.equal(s.fallen,false)
          assert.equal(count('monk','crowd'),6)
          assert.equal(count('monk','enemy'),3)
          break
        case 'drums':assert.equal(s.throws,6);break
        case 'duel':
          assert.equal(s.environment,'battle')
          assert.equal(s.rival.kind,'luda')
          break
        case 'recognize':
          assert.equal(s.environment,'market')
          assert.equal(s.rival.kind,'zheng')
          break
        case 'halt':assert.equal(s.punches,3);break
        case 'wake':
          assert.equal(s.fallen,true)
          assert.equal(s.thrown.length,6)
          for(const a of s.thrown){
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
    if(s.phase==='end'||(skip&&s.phase==='trail'))break
    if(!skipped&&skip===s.phase&&(skip==='drink'||s.beat===2)){
      s.skipPractice()
      skipped=true
      assert.equal(s.phase,'learn')
      assert.equal(s.beat,6,'Skipping must still require locking the post')
      assert.equal(s.lock,null)
    }
    s.step(1/60,demo(s)||{x:0,z:0,forward:true})
    for(const event of s.events){
      song.event(event,s)
      if(event.type==='crack'&&s.phase==='break')assert.ok(song.playing)
    }
    song.update(s,1/60)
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
  return {phases,events}
}

play('drink')
play('learn')
const {phases,events}=play()
const route='drink learn break trail scouts help bend gate awaken gods ram enter court1 court2 drums front army1 army2 duel struggle duel recognize final halt wake end'
let cursor=0
for(const phase of route.split(' ')){
  const index=phases.indexOf(phase,cursor)
  assert.ok(index>=0,'Missing or out-of-order phase '+phase+': '+phases.join(' '))
  cursor=index+1
}
assert.equal(events.filter(e=>e.type==='toss').length,6)
const collisions=events.filter(e=>e.type==='toss'||e.type==='bronze')
assert.deepEqual(collisions.map(e=>e.type),['toss','toss','toss','bronze','toss','toss','toss','bronze'])
for(const e of collisions.filter(e=>e.type==='bronze')){
  assert.ok(Math.abs(dist(e,furnace)-1.18)<1e-6)
  assert.equal(e.y,9.84)
}
const finale=events.filter(e=>['blow','call','quiet'].includes(e.type)||(e.type==='whoosh'&&e.kind==='slam'))
assert.deepEqual(finale.map(e=>e.type+(e.round??'')),['whoosh1','blow1','whoosh2','blow2','whoosh3','call','quiet'])
console.log('Grey Song OK: both skips, full lesson, patrol, guardians, courtyard, duel, interrupted third punch and return to the temple.')
