import {pine} from '../../pavilion/src/pine.js'
import * as T from 'three'
import {buildTempleWood} from '../../pavilion/src/templeWood.js'
import {buildTempleArt} from '../../pavilion/src/templeArt.js'
import {incenseSmoke} from '../../pavilion/src/temple.js'
import {doorsAt} from '../../pavilion/src/wake.js'

// The combat stage and the ink set share the same +9 m floor. The local
// origin is the inner sill, four metres beyond the gate's moving leaves.
// The live red and blue guardians already stand on the lotus seats.
export function buildTemple(scene,pavilion,clock){
  const terrain=scene.getObjectByName('TempleTerrain')
  const temple=new T.Group()
  temple.name='文殊寺'
  temple.position.set(-12.5,9,-44)
  temple.rotation.y=Math.PI/2
  const {shell,doors,closePassages}=buildTempleWood(pavilion)
  const art=buildTempleArt({pedestalOnly:true})
  const smoke=incenseSmoke(clock)
  temple.add(shell,art,...doors)
  // Side courts are only seen above the flank walls.
  for(const [x,z,scale] of [[13,-10,1.75],[-14,-15,1.86],[14,-19,1.42]]){
    const tree=pine(42+x,false,true)
    tree.position.set(x,0,z);tree.scale.setScalar(scale);temple.add(tree)
  }
  scene.add(temple)
  const burner=art.getObjectByName('首院 · 炉台')
  smoke.position.copy(burner.position).multiplyScalar(-1)
  burner.casting.add(smoke)
  const shade=contactShadow()
  const fallenShade=new T.Mesh(shade.geometry,shade.material)
  fallenShade.rotation.x=-Math.PI/2
  fallenShade.position.set(1.46,.024,.087)
  fallenShade.rotation.z=-.25
  fallenShade.scale.set(2.65,1.48,1)
  burner.add(fallenShade)
  for(const base of art.children){
    const plane=new T.Mesh(shade.geometry,shade.material)
    plane.rotation.x=-Math.PI/2
    plane.position.copy(base.position)
    plane.position.y=.024
    plane.scale.setScalar(base===burner?1.42:4.3)
    temple.add(plane)
  }
  function update(state){
    const {environment,hero,phase,elapsed}=state
    const visible=environment==='temple'||(environment==='mountain'&&hero.z< -35)
    terrain.visible=temple.visible=visible
    if(!visible)return
    // Stage.door is the fraction shut. Both leaves swing into the temple.
    doors[0].rotation.y=Math.PI*.5*(1-state.door)
    doors[1].rotation.y=-doors[0].rotation.y
    shell.userData.open=phase==='end'?1:phase==='wake'?doorsAt(elapsed):0
    // The monks have cleared the passages when Lu reaches the inner sill.
    const closing=phase==='enter'?T.MathUtils.clamp((-hero.x-12.5)/3.5,0,1):
      environment==='temple'?1:0
    closePassages(closing)
    burner.topple(state.fallen)
    if(!state.fallen&&state.ring&&environment==='temple'){
      const hit=state.ring,t=state.time-hit.time
      // The columns are cast on the same floor as the hero, turned 90°.
      if(t>=0&&t<.55)burner.rock(-hit.z,hit.x,t)
    }
    fallenShade.visible=state.fallen
    smoke.visible=!state.fallen&&hero.x< -6
  }
  return {temple,art,shell,smoke,doors,update}
}

function contactShadow(){
  const side=64,data=new Uint8Array(side*side*4)
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const d=Math.hypot(x-31.5,y-31.5)/32
    const opacity=1-T.MathUtils.smoothstep(d,.38,1)
    data.set([255,255,255,Math.round(112*opacity)],4*(y*side+x))
  }
  const map=new T.DataTexture(data,side,side)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  const material=new T.MeshBasicMaterial({
    map,color:0x36231e,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  })
  return {geometry:new T.PlaneGeometry(),material}
}
