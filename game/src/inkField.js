import * as T from 'three'
import {makeBattlefield} from '../../pavilion/src/battlefield.js'
import {makeMarketLane} from '../../pavilion/src/marketLane.js'
import {makeMarketStalls} from '../../pavilion/src/marketStalls.js'
import {applyMarketWash} from '../../pavilion/src/marketWash.js'

// The grey-robed game's arena already shares the painted field's centre and
// west-facing axis. The wind, dust banks and distant ranks stay fixed there.
// All active troops, the officer, Zheng Tu, sounds and cameras belong to Stage.
export function buildField(scene,pavilion,clock,textures){
  const field=makeBattlefield(scene)
  const street=new T.Group()
  street.name='菜市口'
  street.visible=false
  scene.add(street)
  let lane,crowd,atlas

  function enterMarket(hero){
    if(!lane){
      lane=makeMarketLane(street,pavilion,textures.soil)
      crowd=makeMarketStalls(street)
      applyMarketWash(street,atlas)
    }
    // Keep both hands in their final world positions, even for a finish
    // against the edge of the arena. The street's +X now follows the grip.
    // Leave clearance for the reverse shot and frame the meat stall beyond.
    const yaw=hero.yaw-Math.PI/2
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const x=-3.10,z=1.19
    street.rotation.y=yaw
    street.position.set(hero.x-c*x-s*z,9,hero.z+s*x-c*z)
  }

  function update(state){
    field.root.visible=state.environment==='battle'
    if(field.root.visible)field.update(0,clock.value)
    if(state.environment!=='market'){
      street.visible=false
      return
    }
    if(!street.visible)enterMarket(state.hero)
    street.visible=true
    lane(clock.value)
    // Recoil starts on contact, not while the player is holding the button.
    const {hero,punches}=state
    const fear=!punches?0:punches===1&&hero.action==='slam'
      ? T.MathUtils.smoothstep(hero.t,.55*hero.duration,hero.duration) : 1
    crowd(clock.value,fear)
  }
  return {root:field.root,street,setAtlas(value){atlas=value},update}
}
