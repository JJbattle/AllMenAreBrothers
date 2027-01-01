// Run with node game/tests/roles/lesson-poses.mjs after importing private/GreyRobe.glb.
// The controller returns to idle between prompts. Check the rendered skeleton,
// including its feet, rather than only the controller's normalized timestamps.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Stage} from '../../src/simulation.js'
import {createHero} from '../../src/hero.js'

// Node needs neither an image decoder nor a canvas to animate the real rig.
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const bytes=readFileSync(new URL('../../private/GreyRobe.glb',import.meta.url))
async function greyRobe(){
  const gltf=await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
  gltf.scene.traverse(o=>{if(o.material)o.material.name='pose-test'})
  return createHero(gltf)
}

// Contact phase, striking socket and conservative local reach in metres.
// This also catches a rig frozen in its starting stance for the whole lesson.
const lessons=[
  ['punch',.40,'right',.90],['hook',.38,'left',.70],['stamp',.41,'stamp',.23],
  ['drive',.35,'right',.95],['kick',.47,'foot',.88],['swing',.31,'left',.82]
]
async function check(hz){
  const stage=new Stage(),h=stage.hero,actor=await greyRobe(),direct=await greyRobe(),dt=1/hz
  const joints=['Hips','Spine','Chest','Head','UpperArmL','UpperArmR','ForearmL',
    'ForearmR','HandL','HandR','ThighL','ThighR','ShinL','ShinR','FootL','FootR']
    .map(name=>actor.root.getObjectByName(name))
  function capture(){
    return joints.map(o=>o.matrixWorld.clone())
  }
  function unchanged(reference,label){
    for(const [i,bone] of joints.entries()){
      const original=reference[i].elements,actual=bone.matrixWorld.elements
      let delta=0
      for(let j=0;j<16;j++)delta=Math.max(delta,Math.abs(original[j]-actual[j]))
      assert.ok(delta<1e-5,hz+' Hz '+label+' '+bone.name+' drift '+delta)
    }
  }
  function step(){
    stage.step(dt)
    actor.update(h,dt)
  }
  function wait(until){
    for(let i=0;i<10*hz&&!until();i++)step()
    assert.ok(until(),hz+' Hz timeout in '+stage.phase+' / '+h.action+' at '+h.t)
  }

  stage.start()
  wait(()=>stage.phase==='learn')
  for(const [name,pose,socket,reach] of lessons){
    stage.press(name==='kick'?'kick':'attack')
    if(name==='swing'){
      wait(()=>h.charge===1)
      stage.release()
    }
    assert.equal(h.action,name)
    wait(()=>h.struck)
    assert.equal(h.lessonPose,pose)
    const z=actor.root.worldToLocal(actor.point(socket)).z
    assert.ok(z>=reach,hz+' Hz '+name+' only extended '+z+' m')
    const contact=capture()
    for(let i=0;i<hz&&h.action===name;i++){
      step()
      unchanged(contact,name+' at contact')
    }
    assert.equal(h.action,'idle')
    assert.equal(h.lessonHold?.kind,name)
    assert.equal(h.lessonHold.pose,pose)
    for(let i=0;i<hz;i++){
      step()
      unchanged(contact,name+' awaiting input')
    }
  }

  stage.press('lock')
  assert.equal(stage.lock,'column')
  assert.equal(h.lessonHold,null)
  for(let i=0;i<hz/2;i++)step()
  const ready=actor.point('right')
  stage.press('attack')
  assert.equal(h.action,'postCharge')
  wait(()=>h.charge===1)
  const loaded=capture()
  assert.ok(ready.distanceTo(actor.point('right'))>.08,'Missing pillar wind-up')
  for(let i=0;i<hz;i++){
    step()
    unchanged(loaded,'full pillar charge')
  }
  stage.release()
  assert.equal(h.action,'smash')
  assert.equal(h.t,.56)
  // Render on the input edge, before any forward displacement of the root.
  actor.update(h,0)
  unchanged(loaded,'pillar release')
  // A blend can conceal a bad hand-off on frame zero and slow the first
  // frames. The clip sampled from rest must match the moving pose as well.
  direct.update(h,0)
  unchanged(joints.map(o=>direct.root.getObjectByName(o.name).matrixWorld),'pillar release phase')
  const start=actor.point('right')
  step()
  direct.update(h,dt)
  unchanged(joints.map(o=>direct.root.getObjectByName(o.name).matrixWorld),'first pillar step')
  wait(()=>stage.events.some(e=>e.type==='crack'))
  assert.ok(start.distanceTo(actor.point('right'))>.5,'Pillar punch never advanced')
  console.log(hz+' Hz OK: six held contacts and charged pillar release')
}
for(const hz of [30,60,120])await check(hz)
