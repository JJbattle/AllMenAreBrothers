import * as T from 'three'
import {terrain} from '../../pavilion/src/land.js'
import {valley} from '../../pavilion/src/valley.js'
import {applyLandscape} from '../../pavilion/src/landscape.js'
import {height} from '../../pavilion/src/route.js'
import {origin} from '../../pavilion/src/terrace.js'
import {soilHeight} from '../../pavilion/src/soil.js'
import {trailContact,trailBody} from '../../pavilion/src/pathSurface.js'
import {buildPavilion} from './inkPavilion.js'
import {buildTemple} from './inkTemple.js'
import {buildField} from './inkField.js'

// The stage still measures combat and the existing stair IK in grey-game
// metres. Sample only the relief above each level, never alter a hit test.
export function surfaceAt(a,contact=false) {
  const n=-a.z
  if(n<6&&a.y===0)return soilHeight(a.x,n)
  if((n>=10&&n<23&&a.y===1.5)||(n>=27&&n<37&&a.y===3)){
    return (contact?trailContact:trailBody)(a.x,n)
  }
  return a.y
}

const smooth=T.MathUtils.smoothstep
function lightRig(scene,sky,coarse) {
  const hemi=new T.HemisphereLight(0xf0f3ff,0xdfd6cc,1.92)
  const sun=new T.DirectionalLight(0xffedd9,2.1)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(coarse?1024:1536)
  Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.5,far:55})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.022
  sun.shadow.bias=-.00023
  scene.add(sun,sun.target,hemi)
  const day=new T.FogExp2(0xfffcf8,.017)
  const field=new T.Fog(0xc9925d,8,40),market=new T.Fog(0xffefda,9,42)
  const shadeBlue=new T.Color(0xc1d8ed),stone=new T.Color(0xa5b2b4)
  const westLight=new T.Vector3(11,16,8.3)
  const storm=sky.material.uniforms.storm
  return state=>{
    const {hero:h,environment:env,phase,smoke}=state
    const battle=env==='battle'
    if(battle||env==='market'){
      scene.fog=battle?field:market
      storm.value=battle?1:0
      hemi.color.setHex(battle?0xb2b6c4:0xfff6ec)
      hemi.groundColor.setHex(battle?0x956d53:0xd4cabb)
      hemi.intensity=battle?1.42:1.72
      sun.color.setHex(battle?0xffdfac:0xffebd4)
      sun.intensity=battle?2.9:2.36
      sun.target.position.set(h.x,h.y,h.z)
      sun.position.set(battle?-11:11,battle?9:17,8).add(sun.target.position)
      return
    }
    const n=-h.z, follow=smooth(n,6,14)
    const shade=smooth(n,9,20)*(1-.68*smooth(n,22,29))
    const west=smooth(n,36,42)*smooth(-h.x,-15,-6)
    const inside=smooth(-h.x,10,15)*west
    storm.value=phase==='drums'?smooth(state.elapsed,0,1.16):0
    hemi.color.setHex(0xf0f3ff).lerp(shadeBlue,shade)
    hemi.groundColor.setHex(0xdfd6cc).lerp(stone,shade)
    hemi.intensity=1.92-.42*shade+.11*west+.04*inside
    sun.color.setHex(0xffedd9)
    sun.intensity=(2.10-.72*shade+.24*west+.18*inside)*(1-.66*storm.value)
    sun.target.position.set(h.x*follow,h.y*follow,-4-(n-4)*follow)
    sun.position.set(-10.1,17,9.5).lerp(westLight,west).add(sun.target.position)
    scene.fog=day
    day.density=.017-.0047*west+(env==='temple'?smoke*.026:0)
  }
}

// One scene, camera and clock. Only Stage owns actors, doors and transitions.
// The original ink modules supply geometry and paint without booting app.js.
export async function createWorld(scene,renderer,coarse) {
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  scene.background=new T.Color(0xf9f6ef)
  const clock={value:.86},textures={}
  const village=new T.Group()
  village.name='五台山'
  scene.add(village)
  const [cliffs,sky]=await Promise.all([terrain(village,clock,textures),valley(scene,clock)])
  const inn=await buildPavilion(village,clock,textures)
  const court=buildTemple(village,inn.pavilion,clock)
  const field=buildField(scene,inn.pavilion,clock,textures)
  const light=lightRig(scene,sky,coarse)
  field.setAtlas(applyLandscape(village,court.temple,field.root))
  scene.updateMatrixWorld(true)
  const ray=new T.Raycaster(),target=new T.Vector3(),hits=[]
  // Match the temple's quarter-turn and the inn's post spacing. Query
  // simple hulls so a phone never raycasts every lattice and roof tile.
  const box=(x,y,z,w,h,d)=>new T.Box3().setFromCenterAndSize(
    new T.Vector3(x,y,z),new T.Vector3(w,h,d))
  const hall=[box(-10.5,14.61,-44,5.2,2.84,15.6),box(-34.5,11.45,-44,4.18,5.15,19.1),
    box(-23.5,10.04,-41.8,.97,2.08,.97)]
  const roof=box(origin.x+2,3.68,-origin.n-4,5.1,2.16,5.1),pavilion=[roof]
  const shut=box(-8.5,11.1,-44,.24,4.2,4),open=[]
  for(const side of [-1,1]){
    hall.push(box(-10.5,11,-44+side*4.56,4.12,4.5,5.17),
      box(-22.7,11.1,-44+side*9.38,20.4,4.9,1),
      box(-12.4,10.4,-44+side*8.6,.3,3,3.3))
    open.push(box(-9.5,11.1,-44+side*2,2,4.2,.24))
    for(const n of [2.2,5.8])pavilion.push(box(origin.x+2+side*1.8,1.4,-origin.n-n,.33,2.8,.33))
  }
  const hit=new T.Vector3()
  let reach=Infinity,lastOrbit=-1
  function clearOrbit(state,camera){
    const {hero:h,time}=state,eye=camera.position
    target.set(h.x,h.y+1.16,h.z)
    ray.ray.origin.copy(target)
    ray.ray.direction.subVectors(eye,target)
    const requested=ray.far=ray.ray.direction.length()
    ray.ray.direction.normalize()
    let limit=requested
    if(village.visible){
      hits.length=0
      ray.intersectObjects(cliffs,false,hits)
      if(hits.length)limit=Math.min(limit,hits[0].distance-.22)
      const clip=hull=>{
        if(ray.ray.intersectBox(hull,hit))limit=Math.min(limit,target.distanceTo(hit)-.18)
      }
      if(!state.broken)for(const hull of pavilion)clip(hull)
      if(court.temple.visible){
        for(const hull of hall)clip(hull)
        if(state.door>.5)clip(shut)
        else for(const leaf of open)clip(leaf)
      }
    }
    // Pull in immediately. Ease back out when a rock or post clears. At
    // touching distance lift over the shoulder instead of entering the body.
    const dt=time-lastOrbit
    if(dt>=0&&dt<.2&&reach<requested)limit=Math.min(limit,reach+(requested-reach)*(1-Math.exp(-12*dt)))
    lastOrbit=time
    reach=Math.max(.12,limit)
    ray.ray.at(reach,eye)
    const floor=village.visible?height(eye.x,-eye.z):h.y
    const lift=1-smooth(reach,.45,2.7)
    const y=Math.max(eye.y,floor+.4,h.y+.4+3.15*lift)
    if(reach<requested||y>eye.y){
      eye.y=y
      if(!state.broken&&roof.containsPoint(eye))eye.y=roof.min.y-.16
      camera.lookAt(target)
    }
  }
  function clearCliffs(h,camera){
    target.set(h.x,h.y+1.21,h.z)
    ray.ray.origin.copy(target)
    ray.ray.direction.subVectors(camera.position,target)
    ray.far=ray.ray.direction.length()
    ray.ray.direction.normalize()
    hits.length=0
    ray.intersectObjects(cliffs,false,hits)
    if(hits.length&&hits[0].distance>1.45){
      ray.ray.at(Math.max(1.31,hits[0].distance-.19),camera.position)
      camera.lookAt(target)
    }
  }
  function update(state,camera,shot) {
    clock.value=.86+state.time
    village.visible=state.environment==='mountain'||state.environment==='temple'
    light(state)
    inn.update(state,camera)
    court.update(state,camera)
    field.update(state,camera)
    // A cutaway looks up the other flight. Never pull that lens back
    // to the player behind the intervening cliff.
    if(shot==='orbit'||shot==='practice')clearOrbit(state,camera)
    else if(shot==='trail'||shot==='bend'||shot!=='patrol'&&['scouts','help'].includes(state.phase))clearCliffs(state.hero,camera)
    camera.updateMatrixWorld()
  }
  return {update}
}
