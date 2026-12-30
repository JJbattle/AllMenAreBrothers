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
  const ring=censerMotion(burner,smoke)
  const shade=contactShadow()
  const fallenShade=new T.Mesh(shade.geometry,shade.material)
  fallenShade.rotation.x=-Math.PI/2
  fallenShade.position.set(1.34,.024,.08)
  fallenShade.scale.set(2.41,1.19,1)
  burner.add(fallenShade)
  for(const base of art.children){
    const plane=new T.Mesh(shade.geometry,shade.material)
    plane.rotation.x=-Math.PI/2
    plane.position.copy(base.position)
    plane.position.y=.024
    plane.scale.setScalar(base===burner?1.16:4.3)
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
    ring(state)
    fallenShade.visible=state.fallen
    smoke.visible=!state.fallen&&hero.x< -6&&!(phase==='drums'&&elapsed>.14)
  }
  return {temple,art,shell,smoke,doors,update}
}

// Rotate the bronze and joss sticks as one casting. The feet rock about
// the lowest point in the direction of impact, leaving the plinth fixed.
function censerMotion(burner,smoke){
  const bronze=burner.getObjectByName('首院 · 铜香炉')
  const sticks=burner.getObjectByName('线香')
  const pivot=new T.Group(),axis=new T.Vector3()
  smoke.position.copy(burner.position).multiplyScalar(-1)
  pivot.add(bronze,sticks,smoke)
  burner.add(pivot)
  const vertices=bronze.geometry.attributes.position
  const sole=bronze.geometry.boundingBox.min.y
  // Read the exact wake pose from the casting. Both the return and the
  // last throw must leave the feet, handles and rim in the same place.
  burner.topple(true)
  const rest=bronze.position.clone(),fallen=bronze.quaternion.clone()
  burner.topple(false)
  const plinth=burner.getObjectByName('香炉石座').geometry
  plinth.computeBoundingBox()
  const radius=plinth.boundingBox.max.x,point=new T.Vector3()
  function tip(t){
    const u=t*(.54+.46*t)
    pivot.quaternion.slerp(fallen,u)
    pivot.position.copy(rest).multiplyScalar(u)
    // The fixed stone supports the near foot first. Once the feet clear
    // the edge the bronze lands on the paving, including the roof tips.
    let height=-Infinity
    for(let i=0;i<vertices.count;i++){
      point.fromBufferAttribute(vertices,i).applyQuaternion(pivot.quaternion)
      const x=point.x+pivot.position.x,z=point.z+pivot.position.z
      const ground=x*x+z*z<radius*radius?sole:.013
      height=Math.max(height,ground-point.y)
    }
    pivot.position.y=height
    sticks.visible=t<.68
  }
  const feet=[]
  for(let i=0;i<vertices.count;i++){
    if(vertices.getY(i)<sole+.001)feet.push([vertices.getX(i),vertices.getZ(i)])
  }
  function arc(t,span,peak){
    if(t<=0||t>=span)return 0
    const u=t/span
    return 4*peak*u*(1-u)
  }
  return state=>{
    pivot.position.set(0,0,0)
    pivot.quaternion.identity()
    bronze.material.emissive.setScalar(0)
    burner.topple(state.fallen)
    if(state.fallen||!state.ring||state.environment!=='temple')return
    const hit=state.ring,t=state.time-hit.time
    if(t<0||t>=.67)return
    if(hit.tip!=null){
      tip(hit.tip)
      bronze.material.emissive.setRGB(.28,.14,.04).multiplyScalar(Math.exp(-14*t))
      return
    }
    const angle=(state.throws>=2?1.13:1)*
      (arc(t,.28,.093)-arc(t-.28,.185,.046)+arc(t-.465,.121,.016)-arc(t-.586,.084,.0045))
    // Inverse of the temple's quarter turn.
    const x=-hit.z,z=hit.x,s=Math.sin(angle),c=Math.cos(angle)
    let foot=0
    for(const [u,v] of feet){
      const d=x*u+z*v
      if(d*s<foot*s)foot=d
    }
    const shift=foot*(1-c)+sole*s
    pivot.position.set(x*shift,sole*(1-c)-foot*s,z*shift)
    pivot.quaternion.setFromAxisAngle(axis.set(-z,0,x),angle)
    bronze.material.emissive.setRGB(.28,.14,.04).multiplyScalar(Math.exp(-14*t))
  }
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
