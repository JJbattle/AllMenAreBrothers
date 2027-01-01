// Rehearse the actual two impacts and the interrupted third punch. All
// spatial checks compare the two rigs, independent of the viewing angle.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createActor} from '../../src/cast.js'
import {Stage,dist,clamp} from '../../src/simulation.js'

const prev=process.argv[2]&&(await import(process.argv[2])).createActor
const main=readFileSync(new URL('../../src/main.js',import.meta.url),'utf8')
const source=main.match(/^function demo\s*\([^)]*\)\s*\{[\s\S]*?^\}/m)?.[0]
assert(source,'Missing demo() in main.js')
const demo=runInNewContext('('+source+')',{dist},{filename:'main.js:demo'})

const bodyFrom=g=>g.attributes.skinIndex.array.findIndex((k,i)=>i%4===0&&k!==2)/4
const geom=(make,kind,variant)=>make(kind,variant).root.children[0].geometry
function compare(a,b,headOnly=false){
  const m=headOnly?bodyFrom(a):0,n=headOnly?bodyFrom(b):0
  if(headOnly)assert(m>0&&n>0)
  const same=(x,y)=>{
    assert.equal(x.itemSize,y.itemSize)
    assert.equal(x.normalized,y.normalized)
    assert.deepEqual(x.array.subarray(m*x.itemSize),y.array.subarray(n*y.itemSize))
  }
  assert.deepEqual(Object.keys(a.attributes),Object.keys(b.attributes))
  for(const k in a.attributes)same(a.attributes[k],b.attributes[k])
  // The sculpt begins with the head. Renumber the triangles below it.
  const tail=(g,start)=>{
    const i=g.index.array.findIndex(v=>v>=start)
    assert(i>=0&&i%3===0)
    return Array.from(g.index.array.subarray(i),v=>v-start)
  }
  assert.deepEqual(tail(a,m),tail(b,n))
  assert.equal(a.morphTargetsRelative,b.morphTargetsRelative)
  if(!headOnly)assert.deepEqual(Object.keys(a.morphAttributes),Object.keys(b.morphAttributes))
  for(const k in a.morphAttributes){
    const x=a.morphAttributes[k],y=b.morphAttributes[k]||[]
    if(!headOnly)assert.equal(x.length,y.length)
    for(const [i,att] of x.entries()){
      if(i<y.length)same(att,y[i])
      else assert(att.array.subarray(m*att.itemSize).every(v=>v===0),'new morph below the neck')
    }
  }
}
let unchanged=0,samples=0,holds=0,boneChecks=0,maxSocketDelta=0
if(prev){
  compare(geom(createActor,'zheng',0),geom(prev,'zheng',0),true)
  for(const [kind,v] of [['wood',0],['elder',0],['attendant',0],['monk',0],['monk',1],
    ['monk',2],['blue',0],['red',0],['soldier',1],['luda',0]]){
    compare(geom(createActor,kind,v),geom(prev,kind,v))
    unchanged++
  }
}
const rates=[]
for(const hz of [30,60,120]){
  const stage=new Stage(),dt=1/hz
  const actor=createActor('zheng',0),old=prev?.('zheng',0)
  const mesh=actor.root.children[0],bones=mesh.skeleton.bones
  const weights=mesh.morphTargetInfluences
  const contacts=[],blows=[]
  let reopen=1,peak=0,paused=0,round=0,call=false
  stage.start()
  for(let i=0;i<hz*300;i++){
    const input=demo(stage),clock=stage.time
    stage.step(dt,input||{x:0,z:0,forward:true})
    const delta=clamp(stage.time-clock,0,dt)
    for(const e of stage.events){
      if(e.type==='blow')blows.push(e.round)
      if(e.type==='call')call=true
    }
    stage.events.length=0
    const a=stage.actors.find(a=>a.kind==='zheng')
    if(!a)continue
    for(const rig of [actor,old])if(rig){
      rig.update(a,delta)
      rig.root.updateMatrixWorld(true)
    }
    if(old){
      const ref=old.root.children[0].skeleton.bones
      assert.equal(bones.length,ref.length)
      assert(actor.root.matrixWorld.equals(old.root.matrixWorld))
      for(const [j,b] of bones.entries()){
        assert.equal(b.name,ref[j].name)
        assert(b.matrixWorld.equals(ref[j].matrixWorld),b.name+' changed at '+stage.phase+' '+stage.elapsed)
        boneChecks++
      }
      for(const key of ['face','eyes','lapel']){
        const diff=actor.point(key).distanceTo(old.point(key))
        maxSocketDelta=Math.max(maxSocketDelta,diff)
        assert(diff<1e-8,key+' socket moved')
      }
    }
    const [,lid,tense]=weights
    assert(lid>=0&&lid<=1&&tense>=0&&tense<=1,'missing or invalid blink/flinch')
    peak=Math.max(peak,tense)
    const contact=(a.round||0)!==round
    if(contact){
      round=a.round
      assert.equal(a.recoil,1)
      assert(lid>.95,'eyes not closed at contact '+round)
      contacts.push([round,lid,tense])
    }
    if(round===2&&a.recoil===0)reopen=Math.min(reopen,lid)
    if(delta===0)paused++
    if(contact||delta===0||i%7===0){
      const frozen=bones.map(b=>b.matrixWorld.clone()),face=weights.slice()
      for(let k=0;k<4;k++){
        actor.update(a,0)
        actor.root.updateMatrixWorld(true)
        assert.deepEqual(mesh.morphTargetInfluences,face,'expression moved while paused')
        assert(bones.every((b,j)=>b.matrixWorld.equals(frozen[j])),'bone moved while paused')
        holds++
      }
    }
    samples++
    if(stage.phase==='halt')break
  }
  assert.equal(stage.phase,'halt')
  assert(call&&stage.punches===3&&round===2&&paused>0)
  assert.deepEqual(blows,[1,2])
  assert.deepEqual(contacts.map(r=>r[0]),[1,2])
  assert(reopen<.25&&peak>0,'no recovery or no flinch')
  rates.push({hz,paused,contacts,reopen,peak})
}
console.dir({samples,holds,unchanged,boneChecks,maxSocketDelta,rates},{depth:null})
