import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Stage,clamp,smooth,dist,fights,tracks,post,blinkAmount,overlapAmount} from 'app/simulation.js'
import {createWorld,surfaceAt} from 'app/world.js'
import {createHero} from 'app/hero.js'
import {fitStrike} from 'app/impact.js'
import {createActor} from 'app/cast.js'
import {createFX} from 'app/fx.js'
import {createAudio} from 'app/audio.js'
import {createSong} from 'app/song.js'
import {makeEntrances} from 'app/entrances.js'
import {createMemory} from 'app/memory.js'
import {director} from 'app/director.js'
import {watchRelease} from 'app/updates.js'
import {bindLook} from 'app/look.js'

const $=id=>document.getElementById(id)
const assets=JSON.parse($('data').textContent);$('data').remove()
const uri=new URL(location.href),testing=uri.searchParams.has('qa')
const coarse=matchMedia('(pointer:coarse)').matches||uri.searchParams.has('touch')
const canvas=$('view')
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:testing})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(41,1,.038,172)
const offline=testing&&uri.searchParams.has('record')?{time:0,context:new OfflineAudioContext(2,48000*180,48000)}:null
const audio=createAudio(offline)
const song=createSong(assets.woodsong,offline)
delete assets.woodsong
const loading=createWorld(scene,renderer,coarse)
const bytes=Uint8Array.from(atob(assets.glb),c=>c.charCodeAt(0))
delete assets.glb
const [world,source]=await Promise.all([loading,new GLTFLoader().parseAsync(bytes.buffer,'')])
if(offline)await song.ready
const hero=createHero(source);scene.add(hero.root)
const fit=fitStrike(hero)
const memory=createMemory(renderer,scene,camera,hero)
const film=director(camera,hero),fx=createFX(scene,hero)
const stage=new Stage()
const entrances=makeEntrances()
const pots=new Map(),seen=new Set()
const shade=document.createElement('canvas');shade.width=shade.height=96
const ctx=shade.getContext('2d'),rad=ctx.createRadialGradient(48,48,2,48,48,46)
rad.addColorStop(0,'rgba(24,24,18,.65)');rad.addColorStop(.52,'rgba(32,24,14,.4)');rad.addColorStop(1,'rgba(37,36,22,0)')
ctx.fillStyle=rad;ctx.fillRect(0,0,96,96)
const blob=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
const shadowGeometry=new T.PlaneGeometry(1,1)
function softShadow(){
 const o=new T.Mesh(shadowGeometry,blob);o.rotation.x=-Math.PI/2;scene.add(o);return o
}
function plant(o,a,r){
 if(a.action==='carry'||a.action==='fly'||a.action==='roll'&&a.y>9.02){
   // The actor leaves the ground. Keep its penumbra on the flagstones.
   const d=Math.hypot(a.x+23.5,a.z+41.8),k=clamp(1-(a.y-9)*.21,.42,1)
   o.position.set(a.x+.11,9.019,a.z+.07)
   o.visible=d>.43;o.scale.set(2*k,1.13*k,1)
   return
 }
 const step=(a.x>4.44&&a.x<7.6&&((a.z< -6&&a.z> -10)||(a.z< -23&&a.z> -27)))||(a.y>3&&a.y<9)
 const y=step?Math.ceil(a.y/.15)*.15:surfaceAt(a,true)
 o.position.set(a.x+.08,y+.019,a.z+.06);o.scale.set(r*1.5,r,1)
 o.visible=a.action!=='fly'&&a.action!=='statue'
}
const footprint=softShadow()
// One additional draw for the soles of the active fighters. The larger
// shadow follows the hips. These small patches stay under planted feet
// and shrink as soon as the shoe clears the ground.
const tracksOnStone=new T.InstancedMesh(shadowGeometry,blob,32)
tracksOnStone.frustumCulled=false;tracksOnStone.count=0
const shoe=new T.Object3D()
scene.add(tracksOnStone)
function groundFeet(render,a,player){
 if(!stage.fighting||a.kind==='red'||a.kind==='blue')return
 if(!player&&a.flag!=='enemy'&&a.action!=='hit'&&a.action!=='fall')return
 for(const name of player?['stamp','foot']:['foot1','foot-1']){
   const p=render.point(name),r=player?1.19:1
   const floor=surfaceAt({x:p.x,y:a.y,z:p.z},true)
   const lift=Math.max(0,p.y-floor-(player?.016:.091))
   const weight=1-smooth(lift/.181)
   if(weight<.05||tracksOnStone.count>=tracksOnStone.instanceMatrix.count)continue
   const offset=player?0:.04
   shoe.position.set(p.x+offset*Math.sin(a.yaw),floor+.017,p.z+offset*Math.cos(a.yaw))
   shoe.rotation.set(-Math.PI/2,a.yaw,0,'YXZ')
   shoe.scale.set(.428*r*weight,.674*r*weight,1)
   shoe.updateMatrix()
   tracksOnStone.setMatrixAt(tracksOnStone.count++,shoe.matrix)
 }
}
function onSurface(a){
 const y=surfaceAt(a)
 return y===a.y?a:{...a,y}
}
function castModel(kind,n,key){
 let model=pots.get(key)
 if(!model){
  model=createActor(kind,n,hero);scene.add(model.root);model.shadow=softShadow()
  model.root.visible=model.shadow.visible=false
  pots.set(key,model)
 }
 return model
}
function updateActors(dt){
 const s=stage
 hero.update(onSurface(s.hero),dt);fit(s.hero);plant(footprint,s.hero,1.2)
 tracksOnStone.count=0
 groundFeet(hero,s.hero,true)
 seen.clear()
 const counts={}
 for(const a of entrances.cast(s)){
  if(a.flag==='gone')continue
  if(a.action==='held')a.palm=hero.point('left')
  const n=counts[a.kind]||0;counts[a.kind]=n+1
  const key=a.kind+(a.renderSlot??a.trailSlot??n)
  const render=castModel(a.kind,n,key)
  seen.add(key)
  if(a.action==='carry'||a.action==='fly'&&a.t===0){
    a.bearer=s.hero
    a.grip={left:hero.point('left'),right:hero.point('right')}
  }else if(a.grip&&a.action!=='fly'){
    a.grip=null;a.bearer=null
  }
  const pose=entrances.pose(s,a)
  render.root.visible=true;render.update(onSurface(pose),dt)
  if(a.action==='held'&&(s.phase==='daze'||s.phase==='recognize'))a.eyePoint=render.point('eyes')
  if(a.kind==='zheng')a.facePoint=render.point('face')
  groundFeet(render,pose,false)
  if(a.kind==='soldier'&&a.flag==='enemy')a.tip=render.point('spearTip')
  if(a.kind==='luda'&&a.unarmed){
    a.fist=a.action==='attack'?render.point(a.move==='stamp'?'foot1':a.move==='hook'?'palm1':'palm-1'):null
  }
  plant(render.shadow,pose,['red','blue'].includes(a.kind)?2.3:a.flag==='body'?1.6:1.02)
 }
 if(tracksOnStone.count)tracksOnStone.instanceMatrix.needsUpdate=true
 for(const [key,r] of pots)if(!seen.has(key))r.root.visible=r.shadow.visible=false
}

const pressed=new Set(),stick={x:0,y:0}
let sound=true,paused=false,auto=false,manualClock=false,shot='',short=0,flash=0,hitTint='',stone=0
const command={KeyJ:'attack',Space:'attack',KeyK:'kick',KeyL:'guard',KeyQ:'lock',Enter:'attack'}
const checkAtHome=watchRelease({
 cover:$('checkUpdate'),menu:$('updateNow'),pause:$('pause'),
 home:document.documentElement.dataset.home,canRestart:()=>stage.phase==='intro'
})
const opening=()=>{audio.unlock();song.unlock(audio.context);stage.start()}
function takeOver(){
 if(!auto)return
 auto=false
 if(stage.chargeHeld)stage.cancelHold()
}
function clearMovement(){
 lookControls.clear()
 pressed.clear();stick.x=stick.y=0
 joystick.firstElementChild.style.transform=''
}
function pause(set){
 if(['intro','defeat','end'].includes(stage.phase))return
 paused=set;audio.pause(set);song.pause(set);clearMovement()
 if(set){stage.buffer=null;if(stage.chargeHeld)stage.cancelHold()}
 hud()
}
function reset(){
 audio.stopVoices();song.reset();lookControls.center()
 paused=auto=false;audio.pause(false);Object.assign(stage,new Stage());clearMovement();short=flash=stone=0
 advance(0);paint();checkAtHome()
}
function act(key){
 if(paused)return
 if(stage.phase==='intro'){opening();return}
 takeOver()
 stage.press(key)
}
$('begin').onclick=opening
$('watch').onclick=()=>{auto=true;opening()}
$('skip').onclick=()=>{if(!paused){takeOver();stage.skipPractice();clearMovement();advance(0);paint()}}
// The diamond locks on the first press. A new press owns the wind-up.
const postButton=$('post')
postButton.onkeydown=e=>{
 if(!['Space','Enter'].includes(e.code))return
 e.preventDefault()
 if(!e.repeat)act(stage.lock==='column'?'attack':'lock')
}
$('home').onclick=reset
$('resume').onclick=()=>{if(paused)pause(false);else if(stage.phase==='end')reset();else act('attack')}
$('sound').onclick=()=>{
 sound=!sound;audio.setEnabled(sound)
 if(sound)song.unlock(audio.context)
 song.setEnabled(sound);$('sound').textContent=sound?'声':'静'
}
$('pause').onclick=()=>pause(!paused)
addEventListener('keydown',e=>{
 if(e.target instanceof HTMLButtonElement&&['Space','Enter'].includes(e.code))return
 if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)pause(!paused);return}
 if(paused)return
 if(e.code in command||e.code.startsWith('Arrow'))e.preventDefault()
 if(e.repeat)return
 pressed.add(e.code)
 if(command[e.code])act(command[e.code])
 if(e.code.startsWith('Arrow')||['KeyW','KeyA','KeyS','KeyD'].includes(e.code))takeOver()
})
addEventListener('keyup',e=>{
 pressed.delete(e.code)
 if(!paused&&command[e.code]==='attack')stage.release()
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!testing)pause(true)})
for(const btn of [postButton,...document.querySelectorAll('[data-key]')]){
 let pointer=null,key
 btn.onpointerdown=e=>{
   e.preventDefault()
   if(pointer!==null)return
   key=btn===postButton?(stage.lock==='column'?'attack':'lock'):btn.dataset.key
   if(key==='attack'&&stage.chargeHeld&&!auto)return
   pointer=e.pointerId;btn.setPointerCapture(pointer);pressed.add(key);act(key)
 }
 btn.onpointerup=btn.onpointercancel=btn.onlostpointercapture=e=>{
   if(pointer!==e.pointerId)return
   pointer=null;pressed.delete(key)
   if(key==='attack'&&!paused){
     if(e.type==='pointerup')stage.release()
     else if(stage.chargeHeld)stage.cancelHold()
   }
 }
}
const joystick=$('joystick')
function drag(e){
 if(!joystick.hasPointerCapture(e.pointerId))return
 const r=joystick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,m=Math.max(r.width*.33,Math.hypot(x,y))
 stick.x=x/m;stick.y=y/m;joystick.firstElementChild.style.transform='translate('+stick.x*63+'%,'+stick.y*63+'%)'
}
joystick.onpointerdown=e=>{takeOver();joystick.setPointerCapture(e.pointerId);drag(e)}
joystick.onpointermove=drag
joystick.onlostpointercapture=()=>{stick.x=stick.y=0;joystick.firstElementChild.style.transform=''}
const lookControls=bindLook({
 area:$('ui'),reset:$('centerView'),film,stage,takeOver,act,
 enabled:()=>!paused&&!stage.duelFinish&&(stage.fighting||tracks.includes(stage.phase)||['learn','final'].includes(stage.phase))
})
document.oncontextmenu=e=>e.preventDefault()
function input(){
 const includes=(...keys)=>keys.some(k=>pressed.has(k))
 const ix=Number(includes('KeyD','ArrowRight'))-Number(includes('KeyA','ArrowLeft'))+stick.x
 const iy=Number(includes('KeyW','ArrowUp'))-Number(includes('KeyS','ArrowDown'))-stick.y
 const len=Math.max(1,Math.hypot(ix,iy))
 const f=camera.getWorldDirection(new T.Vector3());f.y=0;f.normalize()
 return {x:(iy*f.x-ix*f.z)/len,z:(iy*f.z+ix*f.x)/len,guard:includes('guard','KeyL'),free:!auto,forward:auto||iy>.08}
}
const rooms={
 learn:['壹','半山酒亭','太祖长拳'],trail:['贰','松阴山道','循山歌上山'],scouts:['贰','盘山石台','两僧拦路'],help:['贰','盘山石台','冲开援僧'],bend:['贰','盘山石台','沿右后石阶上行'],
 ascent:['叁','文殊寺山门','登阶问路'],gods:['叁','山门金刚','迎击破阵'],enter:['肆','文殊寺首院','径入中门'],
 court1:['肆','文殊寺首院','第一阵'],court2:['肆','文殊寺首院','第二阵'],army1:['伍','边塞','破枪阵'],army2:['伍','边塞','两戳一劈'],duel:['陆','沙场','夺棒 · 破势']
}
const names={monk:'巡山僧',soldier:'边军',luda:'鲁提辖',red:'哈将',blue:'哼将'}
function label(id,text){if($(id).textContent!==text)$(id).textContent=text}
const marker=new T.Vector3(post.x,post.y,post.z)
function lessonHint(s){
 const fist=coarse?'「拳」':' J '
 const i=s.beat
 if(s.approaching)return coarse?'走向亭柱　推摇杆可停下':'走向亭柱　按方向键可停下'
 if(i===6&&s.freePractice)return coarse?'点「锁柱」走近亭柱':'按 Q 走近并锁定亭柱'
 if(!['idle','walk'].includes(s.hero.action)&&!s.chargeHeld)return ['右直拳','左摆拳','踏步','右冲拳','正蹬','斜摆拳'][i]||''
 if(i<4)return (i?'再点':'点')+fist+['打右直拳','接左摆拳','踏步震地','进身冲拳'][i]
 if(i===4)return coarse?'点「蹬」迎面蹬踹':'按 K 迎面蹬踹'
 if(i===5)return s.chargeHeld?(s.hero.charge>=.235?'松手，抡出去！':'把拳举高'):'按住'+fist+'举拳蓄力'
 if(i===6)return coarse?'点亭柱上的菱形，锁定它':'按 Q 或点菱形，锁定亭柱'
 if(s.chargeHeld)return s.hero.charge===1?'松手，一拳打塌凉亭！':'蓄满再松手'
 if(short>0)return '蓄力不足，按住'+fist+'等蓄满'
 return coarse?'按住「拳」或菱形蓄力':'按住 J 蓄力击柱'
}
const nav=document.querySelector('nav')
function hud(){
 lookControls.refresh()
 const s=stage,p=s.phase,h=s.hero,t=s.elapsed,r=rooms[p],a=s.target
 const terminal=p==='end'||p==='defeat',intro=p==='intro',playing=p==='awaken'||!!r&&!s.duelFinish||p==='final'||p==='gate'
 $('cover').hidden=!intro;$('hud').hidden=!r||paused||!!s.duelFinish||p==='ascent'&&t<.18
 $('pad').hidden=!coarse||paused||!playing||auto||p==='final'&&h.action!=='raise'
 $('pad').classList.toggle('final',p==='final')
 $('pad').classList.toggle('parry',p==='awaken')
 if(p==='awaken'&&(t<5.3||s.braced))$('pad').hidden=true
 $('pad').classList.toggle('practice',p==='learn')
 $('pad').classList.toggle('locked',p==='learn'&&s.beat===7)
 $('pad').classList.toggle('climb',tracks.includes(p))
 $('skip').hidden=auto||paused||!(p==='drink'||p==='learn'&&s.beat<6)
 $('post').hidden=auto||paused||p!=='learn'||s.beat<6||!!s.approaching
 if(!$('post').hidden){
   const q=marker.clone().project(camera)
   const dock=s.beat===6&&(s.freePractice||film.orbiting)||Math.abs(q.x)>.78||Math.abs(q.y)>.7||Math.abs(q.z)>1
   $('post').classList.toggle('docked',dock&&s.beat===6)
   $('post').style.left=dock?'50%':(q.x+1)*50+'%';$('post').style.top=dock?'68%':(1-q.y)*50+'%'
   $('post').classList.toggle('locked',s.beat===7)
   $('post').classList.toggle('ready',h.action==='postCharge'&&h.charge===1)
   $('post').setAttribute('aria-label',s.beat===7?'按住蓄力，松手击柱':'锁定亭柱')
 }
 $('pause').hidden=intro||terminal;$('sound').hidden=terminal
 // Let the eyelids cover the corner buttons and the warm paper vignette too.
 const blink=blinkAmount(s)
 nav.style.opacity=$('shade').style.opacity=blink?1-smooth(blink*3):''
 $('modal').hidden=!(terminal||paused)
 $('help').hidden=terminal
 if(terminal||paused){
  label('heading',paused?'歇脚':p==='end'?'酒醒五台山':'再来过')
  label('resume',paused?'继续':p==='end'?'回到酒亭':'重试此战')
  $('home').hidden=p==='end'
 }
 if(r){
  label('index',r[0]);label('where',r[1])
  const lesson=s.beat<4?'头一路 · 太祖长拳':s.beat<6?'第二路 · 蹬踹接摆拳':s.beat===6?'锁定亭柱':'蓄力断柱'
  label('objective',(auto?'观战 · ':'')+(p==='learn'?lesson:s.disarmed&&p==='duel'?'太祖长拳':r[2])+(p.startsWith('court')?'　'+(s.defeated.length-(p==='court2'?3:0))+' / 3':''))
  $('life').hidden=!s.fighting;$('life').style.setProperty('--pct',h.hp/h.max)
 }
 $('enemy').hidden=!s.fighting||!a||paused
 if(a&&s.fighting){$('enemy').firstElementChild.textContent=p.startsWith('court')?'知客僧':names[a.kind];$('enemy').style.setProperty('--pct',a.hp/a.max)}
 let hint='',line=''
 if(p==='learn')hint=lessonHint(s)
 if(tracks.includes(p)&&p!=='gate'&&t<5)hint=coarse?'左手摇杆移动　右手滑动转视角':'WASD 自由移动　拖动转视角　R 回正'
 if(s.fighting&&p==='scouts'&&t<5)hint=coarse?'按住拳蓄力，松开出击':'WASD 走位　J 拳　K 蹬　L 架　Q 换人'
 if(p==='help'&&t>2.6&&t<7)hint=coarse?'等收势再按「拳」接招':'收势时再按 J 接下一招'
 if(a?.kind==='monk'&&a.action==='guard')hint=coarse?'按「蹬」踹开横棍':'横棍招架　按 K 蹬开'
 if(a?.kind==='monk'&&a.action==='stagger')hint=coarse?'按「拳」追击':'破防　按 J 追击'
 if(a?.kind==='monk'&&a.counter&&a.action==='attack'&&!a.struck)hint=coarse?'小心反击　按「架」':'小心反击　按住 L'
 if(h.miss)hint='蹬空，收步'
 if(p==='gods'&&t<5)hint=coarse?'按住「架」迎击，趁势抢攻':'按住 L 架开重击，趁势抢攻'
 if(p==='army1'&&t<2.66)hint=coarse?'按住「架」挡枪，收枪时抢进':'按住 L 挡枪，收枪时抢进'
 if(p==='army2'&&t<3.52)hint='左戳、右戳、中路劈下'
 if(p==='duel'&&a?.action==='guard')hint=coarse?'蹬开哨棒':'K 蹬开哨棒'
 else if(p==='duel'&&s.disarmed&&t<3.5)hint=coarse?'架住来拳，等他收势':'按住 L 接拳，等他收势'
 if(s.fighting&&h.action==='charge'&&h.charge>.9)hint=(coarse?'松手':'松开 J ')+['抡拳','抡拳','踏地','冲拳'][h.combo]
 if(auto)hint=p!=='awaken'&&playing&&!['final','gate','ascent'].includes(p)&&t<1.7?(coarse?'轻触画面接手':'按拳键接手'):''
 if(p==='awaken'){
   if(t>=3.75&&t<5.31)line='连你也敢取笑俺！'
   if(t>=5.3&&!s.braced)hint=coarse?'按「蹬」架开来剑':'按 K　架开来剑'
 }
 if(p==='accuse'&&t>.03)line='是你这厮！'
 if(p==='final'&&h.action==='raise'){
  hint=['第一拳','第二拳','第三拳'][s.punches]+'　'+(s.chargeHeld&&s.heldFor>=.24?'松开出拳':short>0?'再蓄一刻，等拳收紧':coarse?'按住「拳」蓄力':'按住 J 蓄力')
 }
 if(p==='halt'&&t<1.66)line='智深！'
 label('hint',hint);$('hint').hidden=!hint||paused;label('line',line)
 $('charging').hidden=!s.chargeHeld||paused
 $('charging').classList.toggle('ready',h.action==='postCharge'&&h.charge===1)
 $('charging').style.setProperty('--pct',h.charge)
 $('flash').style.background=hitTint;$('flash').style.opacity=flash
 const dust=p==='drums'?smooth((t-2.41)/.8):p==='front'?1-smooth(t/.74):0
 $('blink').style.background=dust?'#b6a187':''
 $('blink').style.opacity=dust
 const ink=p==='ink'?smooth(t/.2)*(1-smooth((t-.9)/.46)):0
 canvas.style.filter=ink?`grayscale(${ink}) contrast(${1+ink*.36})`:stone>0?'contrast(1.16)':''
}
function demo(s){
 if(s.phase==='awaken'&&s.elapsed>=5.74&&!s.braced)s.press('kick')
 const h=s.hero
 if(s.phase==='learn'){
   if(h.action==='idle'&&s.elapsed>.31&&(!h.lessonHold||h.t>.32)){
     if(s.beat===6)s.press('lock')
     else if(s.beat<7||s.time-s.lockTime>.43){
       s.press(s.beat===4?'kick':'attack')
       if(s.beat<5)s.release()
     }
   }else if(h.action==='charge'&&h.charge===1||h.action==='postCharge'&&h.t>=h.duration+.22)s.release()
 }
 if(s.fighting&&s.foes.length){
  const a=s.target,d=dist(h,a),giant=s.phase==='gods'
  if(s.phase==='scouts'){
    // First see the descending staff. Let the other monk stop a complete
    // combination, answer with his own thrust, then open him up with K.
    const idle=h.action==='idle'||h.action==='walk'||h.action==='guard'
    if(a.trailSlot===0){
      if(!a.struck&&a.action!=='hit'&&a.attackedAt==null)return {}
      if(a.action==='attack'&&!a.struck)return {guard:a.t>.24}
      if(idle)s.press('kick')
      return {}
    }
    if(a.counter&&a.action==='attack')return {guard:!a.struck}
    if(a.counter&&!a.exposed&&a.action!=='guard')return {}
    if(idle){
      if(d>1.63)return {x:(a.x-h.x)/d,z:(a.z-h.z)/d}
      if(a.action==='guard'&&a.counter)s.press('kick')
      else if(a.action==='guard'&&a.answered==='drive'){
        if(a.counterAt)return {guard:true}
        s.press('kick')
      }else if(a.action==='stagger'||a.exposed>s.time||a.action==='hit'){s.press('attack');s.release()}
      else if(a.action==='guard'||a.action==='walk'){s.press('attack');s.release()}
    }
    return {}
  }
  if(giant&&s.elapsed<1.69)return {guard:s.elapsed>1.21}
  if(s.formation&&s.elapsed<(s.phase==='army1'?2.19:3.47))return {guard:s.elapsed>1.68}
  if(s.phase==='duel'){
    // Let the audience see the officer's combination once before
    // answering it with the monk's same four movements.
    const count=s.disarmed?4:1
    const parry=a.sequence===count||!s.disarmed&&a.move==='chop'
    if(a.sequence<count||parry&&a.action==='attack'&&!a.struck){
      if(!s.disarmed&&d>2.51)return {x:(a.x-h.x)/d,z:(a.z-h.z)/d}
      return {guard:a.action==='attack'&&a.t>.08||h.action==='guard'}
    }
  }
  if(h.action==='idle'||h.action==='walk'){
    // Close ground before committing. Let the second rank see the
    // four-beat sequence instead of repeatedly swinging into empty air.
    const series=s.phase==='army2'||s.phase==='duel'&&s.disarmed
    const leadKick=!series&&(s.phase==='duel'?a.hp===18:a.action==='guard'||s.hits%4===1&&a.action!=='stagger')
    const reach=series?1.78:leadKick?(s.phase==='duel'?1.58:2.11):giant?3.36:2.83
    if(d>reach)return {x:(a.x-h.x)/d,z:(a.z-h.z)/d}
    if(series){
      s.press('attack')
      if(h.combo!==3)s.release()
    }else if(leadKick)s.press('kick')
    else s.press('attack')
  }
  if(h.action==='charge'&&h.charge>=.98)s.release()
 }
 if(s.phase==='final'&&h.action==='raise'){
   if(!s.chargeHeld)s.press('attack')
   if(s.heldFor>.99)s.release()
 }
 if(s.phase==='defeat'&&s.elapsed>1.5)s.press('attack')
}
function resize(){
 const w=innerWidth,h=innerHeight
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75,Math.sqrt((coarse?1170000:2190000)/(w*h))))
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
}
resize()
addEventListener('resize',()=>{resize();shot=film.update(stage,0,!auto);paint()})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause(true)})
canvas.addEventListener('webglcontextrestored',()=>location.reload())

// Transparent pigment pass. The scene and the HUD keep independent colour.
function brushwork(){
 const layer=document.createElement('canvas'),c=layer.getContext('2d')
 layer.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none'
 canvas.after(layer)
 const {sin,cos,PI}=Math,rand=i=>.5+.5*sin(i*173.451+1.97)
 const hand={smash:'right',punch:'right',swing:'left',hook:'left',drive:'right',stamp:'stamp',kick:'foot'}
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
 let time=0,hit,trace=[],dirty=false
 function event(e){
   if(e.type==='phase'){
     trace=[];hit=null
   }
   if(e.type==='hit')hit={...e,start:time}
 }
 function step(dt){
   if(paused)return
   time+=dt
   const h=stage.hero,side=hand[h.action]
   if(stage.phase==='intro'){hit=null;trace=[]}
   trace=trace.filter(v=>time-v.start<.155)
   if(side&&h.t/h.duration<.63&&stage.phase!=='awaken'){
     const p=hero.point(side)
     if(!trace.length||trace.at(-1).p.distanceTo(p)>.022)trace.push({p,start:time})
   }
 }
 function draw(){
   const h=stage.hero,charge=h.action==='postCharge'||h.action==='charge'&&h.combo!==2
   if(!charge&&!trace.length&&(!hit||time-hit.start>.33)){
     if(dirty)c.clearRect(0,0,layer.width,layer.height)
     dirty=false;return
   }
   const W=canvas.width,H=canvas.height
   if(layer.width!==W||layer.height!==H){layer.width=W;layer.height=H}
   dirty=true;c.clearRect(0,0,W,H)
   const project=p=>{
     const q=p.clone().project(camera)
     return [(1+q.x)*W/2,(1-q.y)*H/2]
   }
   const unit=p=>H/(2*Math.tan(camera.fov*PI/360)*Math.max(.5,p.distanceTo(camera.position)))
   function stroke(points,width,col,opacity){
     c.beginPath();for(const [x,y] of points)c.lineTo(x,y)
     c.lineWidth=width;c.strokeStyle=col;c.globalAlpha=clamp(opacity);c.stroke()
   }
   c.save();c.lineCap='round';c.lineJoin='round'
   if(charge){
     const fist=hero.point(h.action==='postCharge'||h.combo===3?'right':'left'),[x,y]=project(fist),u=unit(fist)
     for(let i=0;i<19;i++){
       const k=(time*1.75+i*.385)%1,a=i*2.4+time*2.8,r=u*(.09+.31*(1-k))
       const pts=Array.from({length:9},(_,j)=>[x+r*(1-j*.052)*cos(a+j*.092),y+.71*r*(1-j*.052)*sin(a+j*.092)])
       stroke(pts,u*.027,i%3?'#203b40':'#fff6d8',.28*h.charge*sin(k*PI))
       stroke(pts,u*.006,'#fffce7',.53*h.charge*sin(k*PI))
     }
   }
   if(trace.length>1){
     const points=trace.map(o=>project(o.p)),u=unit(trace.at(-1).p)
     for(let i=0;i<12;i++){
       const pts=points.map(([x,y],j)=>[x+u*.061*cos(i+j*.31),y+u*(i-6)*.016])
       stroke(pts,u*(.012+rand(i)*.035),i%3?'#27464c':'#f9f2de',.13*(1-(time-trace.at(-1).start)/.155))
     }
   }
   if(hit&&time-hit.start<.33){
     const p=new T.Vector3(hit.x,hit.y,hit.z),[x,y]=project(p),u=unit(p),t=(time-hit.start)/.33
     for(let i=0;i<16;i++){
       const a=i*2.4,r=u*(.082+.48*Math.sqrt(t))*(.62+.6*rand(i))
       const pts=Array.from({length:8},(_,j)=>[x+r*cos(a+j*.073),y+.78*r*sin(a+j*.073)])
       stroke(pts,u*(.014+.043*rand(i)),i%2?'#fcf6dd':'#343f3d',.25*(1-t))
     }
   }
   c.restore()
 }
 return {draw,event,step}
}
const pigment=brushwork()

function events(){
 for(const e of stage.events){
  pigment.event(e);film.event(e);fx.event(e);audio.event(e);song.event(e,stage)
  if(e.type==='short')short=1.33
  if(['hit','hurt','crack','breakGuard'].includes(e.type)){
   stone=.075;flash=e.type==='hurt'?.32:.104;hitTint=e.type==='hurt'?'radial-gradient(transparent 30%,#b52616)':'#ffedc8'
  }
  if(testing&&e.type==='phase')historyLog.push(e.phase)
 }
 stage.events.length=0
}
function advance(dt,controls){
 if(offline)offline.time+=dt
 const move=controls?controls(stage):auto&&demo(stage)
 const clock=stage.time
 stage.step(dt,move||input());events()
 const delta=clamp(stage.time-clock,0,dt)
 updateActors(delta);shot=film.update(stage,dt,!auto)
 fx.update(stage,delta,camera);audio.update(stage,delta,hero.trailFoot)
 song.update(stage,delta);pigment.step(dt)
 short=Math.max(0,short-dt);stone=Math.max(0,stone-dt);flash=Math.max(0,flash-2.85*dt)
}
function paint(){
 world.update(stage,camera,shot);hud()
 const echo=overlapAmount(stage)
 const zheng=echo?castModel('zheng',0,'zheng0'):pots.get('zheng0')
 if(!memory.draw(stage,zheng,echo))renderer.render(scene,camera)
 pigment.draw()
}
const historyLog=[]
let then=performance.now()
function tick(now){
 const dt=clamp((now-then)*.001,0,.1);then=now
 if(!paused&&!manualClock&&stage.phase!=='intro'&&stage.phase!=='end'){
  let left=dt
  while(left>1e-6){const step=Math.min(left,1/60);advance(step);left-=step}
  paint()
 }
 requestAnimationFrame(tick)
}
if(testing){
 manualClock=true
 window.review={
  music(){return {playing:song.playing,volume:song.volume,position:song.position}},
  cast(){return [...pots.entries()].filter(([,m])=>m.root.visible)
   .map(([key,m])=>[key,...m.root.position.toArray()])},
  async pcm(){
    const recording=await offline.context.startRendering()
    const frames=Math.min(recording.length,Math.ceil(offline.time*recording.sampleRate))
    const pcm=new Int16Array(2*frames)
    for(let c=0;c<2;c++){
      const channel=recording.getChannelData(c)
      for(let i=0;i<frames;i++)pcm[2*i+c]=Math.round(clamp(channel[i],-1,1)*32767)
    }
    let result=''
    const data=new Uint8Array(pcm.buffer)
    for(let i=0;i<data.length;i+=24576)result+=btoa(String.fromCharCode(...data.subarray(i,i+24576)))
    return result
  },
  frame(seconds=0){for(let n=0;n<Math.round(seconds*60);n++)advance(1/60);paint();return this.info()},
  until(p,t=0,controls){
    for(let n=0;n<13500;n++){
     if(typeof p==='function'?p(stage):stage.phase===p&&stage.elapsed>=t)break
     if(stage.phase==='end')throw Error('Phase not reached '+p)
     advance(1/60,controls)
    }
    paint();return this.info()
  },
  info(){return {phase:stage.phase,t:stage.elapsed,action:stage.hero.action,health:stage.hero.hp,shot,blink:blinkAmount(stage),overlap:overlapAmount(stage),fallen:stage.fallen,defeated:stage.defeated.length,throws:stage.throws,kills:stage.kills,punches:stage.punches,log:historyLog.slice(),draw:renderer.info.render.calls}},
  sockets(){return Object.fromEntries(['head','left','right','foot','stamp'].map(n=>[n,hero.point(n).toArray()]))},
  props(){return Object.fromEntries(['Jar','Seat'].map(n=>[n,hero.root.getObjectByName(n).getWorldPosition(new T.Vector3()).toArray()]))},
  opponent(){
    const a=stage.rival
    if(a?.action!=='held')return null
    const actor=pots.get(a.kind+0)
    return Object.fromEntries(['face','lapel'].map(n=>[n,actor.point(n).toArray()]))
  },
  staff(){
    const r=pots.get('luda0'),stick=fx.staff
    const framed=Object.fromEntries(['palm1','palm-1','foot1','staffBase','staffTip'].map(n=>[n,r.point(n).toArray()]))
    if(stick.visible){
      framed.base=stick.localToWorld(new T.Vector3(0,-1.165,0)).toArray()
      framed.tip=stick.localToWorld(new T.Vector3(0,1.257,0)).toArray()
    }
    return framed
  },
  spears(){
    return stage.foes.filter(a=>a.kind==='soldier').map(a=>{
      const r=pots.get('soldier'+stage.actors.filter(b=>b.kind==='soldier').indexOf(a))
      return {rank:a.rank,tip:r.point('spearTip').toArray(),base:r.point('spearBase').toArray()}
    })
  },
  project(x,y,z){return new T.Vector3(x,y,z).project(camera).toArray()},
  view(){return {eye:camera.position.toArray(),forward:camera.getWorldDirection(new T.Vector3()).toArray(),auto}},
  state:stage,manual(v){manualClock=v},demo(v){auto=v}
 }
}
T.DefaultLoadingManager.onLoad=()=>{if(stage.phase==='intro')paint()}
updateActors(.1);shot=film.update(stage,.1,!auto);paint()
$('loader').hidden=true;$('ui').hidden=false
requestAnimationFrame(tick)
