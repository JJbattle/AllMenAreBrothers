import * as T from 'three'
import {frameWake} from '../../pavilion/src/wake.js'
import {overlook} from '../../pavilion/src/terrace.js'
import {clamp, mix, smooth, dist, look, innX, innZ} from 'app/simulation.js'
const V=(...p)=>new T.Vector3(...p)
const P=(a,up=0)=>V(a.x,a.y+up,a.z)
const forward=yaw=>V(Math.sin(yaw),0,Math.cos(yaw))
const west=-Math.PI/2, north=Math.PI
const local=(x,y,z)=>V(x+innX,y,z+innZ)
const vista=V(...overlook.eye)
const horizon=vista.clone().addScaledVector(V(Math.sin(overlook.yaw)*Math.cos(overlook.pitch),Math.sin(overlook.pitch),Math.cos(overlook.yaw)*Math.cos(overlook.pitch)),-17)
export function director(camera, model){
 const position=V(),focus=V()
 let lens=40,previous='',impact=0,epoch=0,orbit=west,activeThrow,throwAngle
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
 function event(e){
  const strength=({hit:({punch:.046,hook:.065,stamp:.079,drive:.129})[e.kind]??.112,hurt:e.protected?.027:e.high?.106:.047,block:e.perfect?.081:.047,knock:.086,chip:.13,door:e.ram?.139:.035,latch:.051,stoneLand:e.god==='red'?.123:.079,crack:.178,bronze:.041,drum:.042,blow:0,disarm:.068,deitySlam:e.god==='red'?.14:.075,breakGuard:.091})[e.type]
  if(strength&&!reduce){impact=strength;epoch=0}
  if(!reduce&&['clasp','brace','staffLand'].includes(e.type)){
   impact=e.type==='clasp'?.064:e.type==='brace'?.045:.024;epoch=0
  }
 }
 // Keep manual rotation in world space. Turning the player, locking a new
 // target and playing a cutaway must not rotate the player's viewing axis.
 let free=null,canTurn=false,lessonPost=0,practiceYaw=north
 function center(){free=null}
 function beginOrbit(){
  if(!canTurn)return false
  if(!free){
   const axis=camera.getWorldDirection(V())
   // Preserve the existing view direction on the first drag. The new pivot
   // slides from the previous composition to the player's upper body.
   free={yaw:Math.atan2(axis.x,axis.z),tilt:Math.asin(clamp(-axis.y,-1,1)),
    reach:clamp(position.distanceTo(focus),3.15,7.6),start:focus.clone(),lens,age:0}
  }
  return true
 }
 function turn(dx,dy){
  if(!(dx||dy)||!beginOrbit())return
  free.yaw+=dx*3.8/clamp(camera.aspect,.68,1.72)
  free.tilt=clamp(free.tilt-dy*1.72,-.15,1.08)
 }
 function zoom(d){
  if(!d||!beginOrbit())return
  free.reach=clamp(free.reach*Math.exp(d),2.4,8.1)
 }
 function update(s,dt,manual=false){
  const h=s.hero,p=s.phase,t=s.elapsed
  const practicing=p==='learn'&&s.freePractice&&!s.lock
  const post=p==='learn'&&!practicing&&s.beat>=6?s.beat:0
  if(!manual||p==='intro'||p==='break'||post&&post!==lessonPost)center()
  lessonPost=post
  canTurn=false
  // Let the kicked man's weight leave the ground before looking for the
  // next threat. On the final blow this also delays the cut to the escape.
  if(p==='wake'||p==='end'){
    // Cut back to the wounded men once the elder is in the doorway.
    frameWake(camera,p==='end'||t>=4.38?3.26:t,reduce)
    previous='temple'
    return previous
  }
  const after=h.aim?.at!=null&&h.action===h.aim.kind?h.t-h.aim.at:Infinity
  const hill=p==='scouts'||p==='help'
  const struck=hill&&after<.214?s.actors.find(b=>b.id===h.aim.id):null
  const a=s.prisoner||s.duelFinish?.a||struck||s.target
  const launched=s.thrown.at(-1)
  const carrying=s.prisoner?.flight?s.prisoner:null
  const ringing=s.ring&&s.time-s.ring.time<.61
  const flight=carrying||((launched?.action==='fly'||p==='drums'||h.action==='throw'||ringing)?launched:null)
  const road=manual&&(p==='trail'||p==='bend'||p==='ascent'||p==='gate')
  canTurn=(road||p==='learn'||p==='enter'||s.fighting)&&!s.duelFinish&&!s.prisoner&&!flight
  const orbiting=manual&&canTurn&&free
  let eye,aim,angle=42,shot=p,speed=7
  const move=(v,d,up,q=0)=>v.clone().addScaledVector(forward(h.yaw),d).addScaledVector(forward(h.yaw+Math.PI/2),q).add(V(0,up,0))
  const head=model.point('head')
  const routing=!a&&(p==='scouts'||p==='help')?s.actors.filter(a=>a.flag==='running'||a.action==='rise'||a.action==='fall'):[]
  const patrol=p==='trail'&&s.actors.find(b=>b.flag==='sentry'&&b.trailSlot===0)
  const entering=p==='help'&&s.actors.some(a=>a.flag==='arrival')
  const closeFace=(name,k,side)=>{
   shot=name;eye=move(head,1.41-k*.26,.06,side);aim=head.clone().add(V(0,-.055,0));angle=31;speed=13
  }
  if(orbiting){
   shot='orbit'
   const {yaw,tilt,reach}=free
   if(previous!=='orbit'&&free.age>0)free.age=1
   free.age+=dt
   const settle=reduce?1:smooth(free.age/.22)
   aim=free.start.clone().lerp(P(h,1.16),settle)
   eye=aim.clone().addScaledVector(forward(yaw),-reach*Math.cos(tilt))
   eye.y+=reach*Math.sin(tilt)
   angle=mix(free.lens,49+10*clamp((1.27-camera.aspect)*1.2),settle)
  }else if(p==='intro'||p==='drink'&&t<.46){
   // Keep the original valley bearing. Leave the left third for the book title.
   shot='view'
   const narrow=smooth((1.61-camera.aspect)/1.1)
   aim=horizon.clone().lerp(V(-2.50,2.15,-1.36),narrow)
   const offset=V(-Math.cos(overlook.yaw),0,Math.sin(overlook.yaw))
   aim.addScaledVector(offset,3.1*(1-smooth((.94-camera.aspect)/.23)))
   eye=aim.clone().add(vista).sub(horizon)
   angle=mix(38,55,narrow)
  }else if(p==='drink'&&t<5.4){
   const m=smooth((t-.46)/3.9)
   const rise=smooth((t-3)/1.18)
   eye=local(-1.5-.58*rise,1.43+.56*m,-1.91+.48*m)
   aim=P(h,1.1+.09*m-.33*rise);angle=39+6*m
  }else if(practicing){
   shot='practice'
   // Keep forward input continuous when stepping out of the fixed lesson.
   if(previous!==shot){
    practiceYaw=previous==='terrace'||previous==='sleeve'?
      Math.atan2(focus.x-position.x,focus.z-position.z):north
   }
   aim=P(h,1.16)
   eye=P(h,2.87).addScaledVector(forward(practiceYaw),-4.22)
   angle=50
  }else if(p==='drink'||p==='learn'&&h.action!=='postCharge'){
   const walk=p==='drink'
   const exit=walk?smooth((t-5.4)/2.2):1
   const pivot=walk?0:smooth((h.x-innX-.64)/1.4)
   shot='terrace'
   eye=local(mix(2.99,h.x-innX+.85,exit)+.42*pivot,2.16-.45*exit-.27*pivot,1.61+2.33*exit+.54*pivot)
   aim=P(h,1.02).add(V(.29*exit+.38*pivot,0,.38*(1-pivot)-.21*pivot))
   // Stay on the striking side through the held kick. Ease from a
   // three-quarter view of the first fist to the side of the drive.
   const start=exit*(1-smooth((h.x-innX-.79)/1.4))
   eye.x-=3.71*start;eye.z+=.3*start
   aim.x-=.22*start+.26*pivot
   angle=41-4*start;speed=9
   if(!walk&&(s.beat>5||s.beat===5&&h.lessonHold?.kind!=='kick')){
     // Cut as the player draws the next punch. Keep the fist and the
     // breakable upright apart as the body turns towards the wood.
     const locked=s.lock==='column'?smooth((s.time-s.lockTime)/.31):0
     shot='sleeve'
     eye=local(8.16-.33*locked,1.64-.07*locked,.97-1.59*locked)
     aim=P(h,1.11).add(V(.17,0,-.61+.02*locked))
     angle=42-3*locked
   }
   if(camera.aspect<1)eye.lerp(aim,-(shot==='sleeve'?.36:.13)*(1-smooth((camera.aspect-.5)/.5)))
  }else if(p==='break'||h.action==='postCharge'){
   // The camera follows the player's wind-up, then opens on impact.
   const tight=p==='break'?1:smooth(h.charge),wide=p==='break'?smooth((t-.24)/.71):0
   shot='sleeve'
   eye=local(7.83-.92*tight+2.6*wide,1.57-.29*tight+1.72*wide,-.62-.78*tight+3.75*wide)
   aim=local(3.62-.28*wide,1.11+.10*tight+.65*wide,-1.13-.52*wide)
   angle=39-tight+5*wide;speed=13
   if(camera.aspect<1){
     const extra=.36+.34*tight-.43*wide
     eye.lerp(aim,-extra*(1-smooth((camera.aspect-.5)/.5)))
   }
  }else if(!manual&&patrol&&patrol.descent>.15&&patrol.descent<2.44){
   // The spur hides the upper flight from the lower steps. One moving
   // insert shows both guards arriving, while the uphill input stays live.
   shot='patrol'
   const k=smooth((patrol.descent-.15)/2.29)
   eye=V(12.38-.76*k,4.21+.61*k,-34.12+2.14*k)
   aim=V(14-.44*k,5.37-1.31*k,-40.4+4.8*k)
   angle=37+5*k;speed=10
  }else if(road?h.z> -27:p==='trail'){
   shot='trail'
   // From the terrace the steps lie across the screen. Keep the first
   // flight in sight until we reach its foot. No steering is applied.
   const turn=road?smooth((-h.z-4.28)/1.64):smooth((-h.z-1.5)/3.2)
   const q=smooth((-h.z-.8)/5),r=smooth((-h.z-20)/6)
   const pass=smooth((-h.z-7.1)/3.8)*smooth((h.z+19.8)/3.8)
   const pitch=1-smooth((-h.z-8.6)/3)+smooth((-h.z-19)/3)
   eye=P(h,2.55+r*.32-.28*pass).add(V(mix(road?-4.11:-3.46,.15,turn)-.35*pass,0,mix(3.45,3.55,q)+.32*pass))
   aim=P(h,1.13).add(V((road?2.14:1.4)*(1-turn)-.65*pass+.77*smooth((-h.z-22)/3.1),.48*pitch*turn,-1.2-.7*turn))
   angle=49;speed=9
  }else if(manual&&(routing.length||entering&&!a)){
   // NPC cutaways would take the player out of frame during free movement.
   shot='landing';eye=P(h,3.04).add(V(-.85,0,4.1))
   aim=P(h,1.1).add(V(.6,0,-.91));angle=51
  }else if(entering&&!a&&t<1.94){
   // Stay with the previous blow and recovery. Then lead the runner
   // to the outside of the stair where the three fresh men pass him.
   const last=routing.find(b=>b.trailSlot===1)||routing.at(-1)
   const center=last?P(h).lerp(P(last),.57):P(h)
   const w=smooth((t-.24)/1.74)
   eye=center.clone().add(V(-2.52,2.67,4.22)).lerp(V(12.23,5.72,-30.53),w)
   aim=center.clone().add(V(.3,.88,0)).lerp(V(13.59,3.7,-35.96),w)
   angle=48;speed=8
  }else if((routing.length&&routing.every(a=>a.z< -34.95))||entering&&!a){
   shot='steps'
   const coming=entering?smooth((t-1.94)/1.24):0
   eye=V(14.04,4.83+.51*coming,-31.6+1.07*coming)
   aim=V(14,4.76-.44*coming,-39.09+3.55*coming);angle=36+9*coming
  }else if(routing.length){
   const mid=routing.reduce((m,b)=>m.add(P(b)),V()).multiplyScalar(1/routing.length)
   const span=Math.max(...routing.map(b=>dist(mid,b)))
   const approach=smooth((mid.x-9)/4),tall=clamp((1-camera.aspect)*2)
   shot='rout'
   eye=mid.clone().add(V((-1.3+1.29*approach)*(1-.62*tall),2.37+span*.35,4.33+span*(.57+1.14*tall)))
   aim=mid.clone().add(V(.39*(1-approach)*(1-tall),.83,.16))
   angle=46;speed=7
  }else if(road?(h.z> -40||h.x>8.5):p==='bend'){
   shot='bend'
   const q=smooth((-h.z-40.8)/3.2)
   eye=P(h,2.84).add(V(3.2*q,0,3.48*(1-q)))
   aim=P(h,1.5).add(V(-2.4*q,.32,-2.2*(1-q)));angle=52;speed=9
  }else if(!manual&&p==='gate'&&t<.58){
   // Keep the centre of the opening clear as the runners turn.
   shot='gate';eye=P(h,1.69).add(V(1.76,0,-.96))
   aim=V(-9,11.3,-44);angle=33-2*smooth(t/.58)
  }else if(!manual&&p==='gate'&&(s.shutAt===null||t-s.shutAt<.57)){
   // Follow the last man through the opening. The rear hall stays
   // framed on the axis until the two leaves meet.
   shot='threshold'
   const k=smooth((t-.58)/1.39)
   eye=V(-.4-2.79*k,10.32+.27*k,-44)
   aim=V(-9.9,10.94+.21*k,-44);angle=37+4*k;speed=15
   if(camera.aspect<1.12)angle+=12*clamp((1.12-camera.aspect)*1.38)
  }else if(road||p==='gate'||p==='ascent'||p==='awaken'&&t<.44){
   shot='ascent'
   const rise=smooth((6-h.x)/9)
   eye=P(h,1.75+.38*rise).add(V(3.84,0,.5))
   aim=V(-9.3,mix(11.9,11.18,rise),road?h.z:-44);angle=49+4*rise
  }else if(p==='awaken'){
   if(t<2.85){
    shot='knocking';eye=V(-5.72,10.5,-40.6);aim=P(h,1.23);angle=42
   }else if(t<3.78){
    shot='statue';eye=V(-6.36,11.74,-46.8);aim=V(-10,12.8,-48.5);angle=(camera.aspect<1?39:28)-5*(t-2.85)
   }else if(t<4.35){
    closeFace('challenge',.6,0)
   }else if(t<7.2){
    shot='parry';eye=V(-4.16,11.07,-49.42);aim=V(-8.33,10.97,-47.23);angle=camera.aspect<1?72:49
   }else{
    shot='leap'
    const k=smooth((t-7.69)/.81)
    // Follow the sword alone. The parasol stays still on the other plinth.
    const sword=s.actors.find(b=>b.kind==='blue')
    const z=mix(h.z,sword.z,.57)
    eye=V(-.92+1.26*k,10.41-.35*k,z)
    aim=V(-8.6,11.35+.28*Math.sin(Math.PI*k)-.38*k,z);angle=51+5*k
   }
  }else if(p==='gods'){
   // Use the footprint of the live fight instead of swinging the camera
   // between the selected target and a second attacker on the far flank.
   let x0=h.x,x1=h.x,z0=h.z,z1=h.z,canopy=0
   for(const b of s.actors){
     if(b.flag!=='enemy'&&b.flag!=='joining')continue
     const weight=b.flag==='joining'?smooth(b.t/.21):1
     const x=mix(h.x,b.x,weight),z=mix(h.z,b.z,weight)
     x0=Math.min(x0,x);x1=Math.max(x1,x)
     z0=Math.min(z0,z);z1=Math.max(z1,z)
     if(b.kind==='red')canopy=weight
   }
   const narrow=clamp((1.26-camera.aspect)*1.16)
   angle=51+23*narrow
   const halfX=(x1-x0)/2,halfZ=(z1-z0)/2
   const tan=Math.tan(angle*Math.PI/360)
   // Reserve the sword's sideways sweep and enough headroom to see
   // the parasol turn over before it falls. Portrait uses the same centre.
   const depth=Math.max(5.55+1.4*canopy,(3.6+.53*canopy)/(tan*camera.aspect),
     (halfZ+2.25+.57*canopy)/(tan*camera.aspect)+halfX,(2.16+1.36*canopy)/tan+halfX)
   aim=V((x0+x1)/2,h.y+1.63+.68*canopy,(z0+z1)/2)
   // Keep the near pine out of the line between the phone camera and
   // the horizontal parasol. Ease sideways as the second statue lands.
   const flank=canopy*(.11+.11*narrow)
   eye=V(aim.x+depth,aim.y+.32*depth,aim.z-.22-depth*flank)
   eye.z=mix(eye.z,clamp(eye.z,-49,-46.8),canopy*narrow)
   speed=7
  }else if(p==='ink'){
   const f=h.finish,foot=f.kind==='kick'||f.kind==='stamp'
   const hit=smooth(f.t/.16),release=smooth((f.t-.16)/.54)
   const mid=P({...f.end,y:h.y},foot?1.01:1.7).lerp(P(f.point),.53)
   // Shoot across the strike. Prefer the active limb's side, but never
   // place the camera inside the gate or behind the side of the platform.
   const hand=['punch','drive','kick'].includes(f.kind)?-1:1
   const range=4.11-.75*hit+1.67*release
   const cut=foot?1.31:1.43
   let best=-Infinity
   for(const side of [hand,-hand]){
    const dir=forward(f.yaw+side*cut)
    const c=mid.clone().addScaledVector(dir,3.6)
    const score=(side===hand?.87:0)-Math.max(0,-7.82-c.x)*4-Math.max(0,Math.abs(c.z+44)-5)*2
    if(score<=best)continue
    best=score;eye=mid.clone().addScaledVector(forward(f.yaw+side*(cut+.16*release)),range)
   }
   eye.y=h.y+(foot?1.06:1.21)-.19*hit+.64*release
   aim=mid;aim.y+=.22+.64*release
   angle=(foot?43:39)+5*release
   if(f.kind==='stamp'){
    // The far instep would disappear behind the near shin in a wide
    // profile. Reach the camera around the planted ankle for an insert.
    shot='instep'
    aim=P(f.point,.26+.81*release)
    eye=aim.clone().addScaledVector(forward(f.yaw+2.03),2.12-.4*hit+1.43*release)
    eye.y=h.y+.94+.48*release
    angle=48+6*release
   }
  }else if(p==='ram'&&t<.91){
   shot='shoulder'
   const q=smooth(t/.79)
   eye=V(-5.51-.88*q,10.58-.5*q,-47.13+.66*q)
   aim=V(-7.48-.47*q,10.23,-44.07);angle=42-4*q;speed=18
  }else if(p==='ram'||p==='enter'){
   shot='door'
   const pass=smooth((-h.x-8.28)/5.4)
   eye=P(h,1.91+.66*pass).add(V(3.27+.47*pass,0,.59-.84*pass))
   aim=P(h,1.41).add(V(-3.35,0,-.17))
   angle=52+3*pass;speed=11
  }else if(p==='drums'&&t>.45){
   closeFace('search',smooth((t-.45)/1.8),mix(-.27,.27,t/2.3))
   aim.y+=7*smooth((t-1.77)/1.39)
  }else if(s.environment==='temple'&&flight?.flight?.crash&&(!carrying||h.t>.38)){
   // Cut on the turn of the hips. Stay on this side of the throw until
   // the vessel rings, including the first drum before the close-up.
   shot='rim'
   const u=carrying?0:flight.action==='fly'?smooth(flight.t/flight.duration):1
   const pot=V(-23.5,10.30,-41.8),k=clamp((1.1-camera.aspect)*1.5)
   const arm=look(h,pot)
   const pass=P(h,1.24).lerp(pot,.38+.19*u)
   const side=arm+(Math.sin(orbit-arm)>0?1:-1)*(1.22-.82*k)
   eye=pass.clone().addScaledVector(forward(side),-Math.max(4.46,dist(h,pot)*.92+1))
   eye.y+=1.38+.64*u+k*.85
   aim=pass;aim.y+=.42*Math.sin(Math.PI*u)
   angle=43+8*k;speed=10
  }else if(p==='front'){
   const k=smooth(t/2)
   shot='line'
   eye=P(h,1.83+k*.42).add(V(4.38,0,.59))
   aim=P(h,1.34).add(V(-4.25,17*(1-smooth(t/1.12)),0));angle=41
  }else if(p==='rival'){
   const q=smooth(t/3.3)
   if(t<2.88){shot='emerge';eye=V(-20.5,10.24,-44.8);aim=P(s.rival,1.27);angle=25+8*q}
   else{
    // On narrow screens look past the monk's shoulder. The broad
    // profile two-shot would otherwise put both men outside the frame.
    shot='standoff'
    const q=smooth((1.58-camera.aspect)/1.02)
    const mid=(h.x+s.rival.x)/2
    eye=V(mid+5.76*q,10.73+.53*q,-50.28+2.53*q)
    aim=V(mid+.62*q,10.01,-44);angle=35+12*q
    // On tablets the pair still span nearly their full separation.
    const tablet=clamp(1-((camera.aspect-1.225)/.424)**2)
    eye.lerp(aim,-.265*tablet)
   }
  }else if(p==='struggle'){
   const grip=smooth(t/.44),toss=smooth((t-.94)/.44),back=smooth((t-1.31)/.45)
   const portrait=clamp((1-camera.aspect)*2)
   const mid=P(h).lerp(P(s.rival),.5)
   const reach=3.58-1.61*grip+2.39*toss+.31*back+portrait*(.43+.58*toss)
   const cameraAngle=h.yaw+1.05+.43*grip-.66*toss
   eye=mid.clone().addScaledVector(forward(cameraAngle),-reach)
   eye.y=h.y+2.03+.78*grip-.8*toss+.36*back
   aim=move(mid,.03+.12*portrait,1.11+.02*grip+.51*toss-.54*back,.06+.46*(toss-back)*(1-portrait))
   angle=39+5*toss+6*portrait;speed=12
  }else if(s.duelFinish){
   const f=s.duelFinish,w=smooth(f.time/f.duration)
   const side=forward(f.endYaw+f.side*(.68+.34*w))
   shot='fall';aim=P(h,1.03).lerp(P(f.a,1-.71*w),.53)
   eye=aim.clone().addScaledVector(side,4.06-.53*w)
   eye.y=h.y+1.57+.48*w
   angle=42;speed=11
  }else if(p==='seize'){
   const lean=smooth(t/1.04)
   shot='seize';eye=move(P(h),1.58-.17*lean,1.48+.15*lean,2.74-.68*lean)
   aim=move(P(h),.74,.92-.18*lean);angle=43
  }else if(p==='daze'||p==='recognize'){
   // One downward POV. Match eye lines and compensate for the officer's larger head.
   const officer=p==='daze',u=smooth(t/1.27)
   const size=officer?1.21:1,range=size*(officer?1.07-.07*u:1-.065*u)
   shot=officer?'officer':'butcher'
   aim=move(s.rival.eyePoint,.024*size,0)
   eye=move(aim,.19*range,.607*range,-.052*range)
   angle=35;speed=22
  }else if(p==='accuse'){
   shot='accusation'
   aim=head.clone().add(V(0,-.019,0))
   eye=move(aim,.88-.1*smooth(t/1.34),-.52,-.28)
   angle=32
  }else if(p==='fist'||p==='final'&&s.punches===3||p==='halt'&&t<.11){
   const hand=model.point('right')
   const falling=p!=='fist'
   shot=falling?'falling':'lift'
   // Stay above the knuckles on the way down. The camera sees Zheng
   // beneath the hand only in the last few frames before the call.
   eye=falling?move(hand,.47,.63,-.19):move(hand,.51,.48,-.32)
   aim=hand.clone().add(V(0,falling?-.055:-.03,0));angle=falling?31:30;speed=74
  }else if(p==='final'){
   const pull=.38*(1-smooth(t/.58))
   const hit=h.action==='slam'?smooth(h.t/.26)*(1-smooth((h.t-.34)/.16)):0
   shot='street';eye=move(P(h),1.63+.28*pull+.49*hit,1.4+.95*hit,-2.82-.56*pull+.94*hit)
   aim=move(P(h),.6+.11*hit,.96-.32*hit)
   angle=42+3*pull;speed=14
  }else if(p==='halt'){
   if(t<1.66)closeFace('shock',smooth(t),-.16)
   else{
    shot='reveal'
    const back=smooth((t-1.72)/1.8),narrow=clamp((1.28-camera.aspect)*1.4)
    eye=move(P(h),1.94-.77*back,1.89+.66*back,1.71+1.35*back+.18*narrow)
    aim=move(P(h),.72-.17*back,.74+.14*back,.08)
    angle=41+3*back+3*narrow;speed=12
   }
  }else{
   const line=s.formation,ordered=line&&t<line.until
   const facing=(p==='scouts'||p==='help')?north:line?line.side*Math.PI/2:west
   let mid=P(h),direction=forward(facing),behind=4.68,elev=3.01,offset=.44
   const near=a?dist(h,a):1.1
   // Hold a three-quarter view of the first exchange. Straight down
   // the path, the torso would completely hide the driving leg.
   const flank=p==='duel'?(s.disarmed?1.12:.87)*clamp(camera.aspect,.65,1)
     :line?(line.round===1?.56:.75)*clamp(camera.aspect,.49,1)
     :hill?.82*clamp((camera.aspect-.28)*1.32,.68,1):0
   const intercept=p==='help'&&camera.aspect<1&&a
   const partner=p==='scouts'&&s.actors.find(b=>b!==a&&b.flag==='enemy')
   if(previous!==p)orbit=intercept?look(h,a)+.4:(p==='duel'&&a?look(h,a):p==='help'?2.51:facing)+flank
   let desired=orbit
   if(a&&near>.02){
     const scale=Math.min(.42,2.25/near)
     mid.lerp(P(a),scale)
     if(intercept&&near>2.41){
       mid=P(h).lerp(P(a),.46)
       desired=look(h,a)+.4
       behind+=.51
     }else if(ordered&&!s.lock){
      // Hold the line through all three thrusts. Picking the nearest
      // flanker as camera centre here would whip across the formation.
      const front=s.foes.reduce((v,b)=>v.add(P(b)),V()).multiplyScalar(1/s.foes.length)
      mid=P(h).lerp(front,.46)
     }else if(struck){
      desired=h.yaw+flank
     }else if(s.lock===a.id||p==='duel'||line){
      desired=look(h,a)+flank
     }else if(!s.lock&&near>2.7){
      desired=(p==='help'?2.51:facing)+flank
     }
   }
   // Ease around the fighters instead of interpolating through them
   // when a selected target crosses the camera axis in close quarters.
   const turn=Math.atan2(Math.sin(desired-orbit),Math.cos(desired-orbit))
   const rate=reduce?1.9:3.2
   orbit+=clamp(turn,-rate*dt,rate*dt)
   direction=forward(orbit)
   if(hill&&!intercept||intercept&&near<2.41){
     const close=smooth((3.55-near)/1.46)*clamp(camera.aspect,.4,1)
     elev-=.52*close;behind-=.32*close
   }
   if(partner){
     // Keep the man circling outside the leading staff in frame. Ease
     // back into single combat as soon as the first man falls.
     const tall=clamp((1.35-camera.aspect)*1.18)
     mid.lerp(P(partner),.214+.16*tall)
     behind+=.58+1.12*tall;elev+=.31+.77*tall;angle+=2+6*tall
   }
   if((p==='court1'||p==='court2')&&!flight&&s.foes.length===3){
     // Leave room for both the monk's near shoulder and the flanking
     // staff on a phone. Tighten back up as the first pair closes.
     const wideEntry=clamp((.92-camera.aspect)*2.4)*smooth((near-2.52)/1.35)
     angle+=11*wideEntry
     mid.lerp(P(h),.06*wideEntry)
   }
   if(p==='duel'&&h.action==='topple'){
     // The head lands well behind the feet. Follow it down and ease back
     // to the shared centre as he gets up, without rotating the view.
     const fall=smooth(h.t/.28)*(1-smooth((h.t-.72)/.5))
     mid.lerp(P(h),.64*fall)
     mid.y-=.34*fall
     behind+=.94*fall
     angle+=4*fall
   }
   if(line){
     elev=ordered?3.26:2.82;behind=ordered?5.11:4.94;angle=ordered?46:43
     if(ordered&&camera.aspect<1)behind+=1.11
   }
   if(flight?.flight&&s.environment==='temple'){
     if(activeThrow!==flight){activeThrow=flight;throwAngle=orbit}
     const dst=flight.flight.dst,d=dist(h,dst)
     const k=carrying?smooth((h.t-.12)/.4):1
     const u=flight.action==='fly'?smooth(flight.t/flight.duration):0
     const arc=Math.atan2(Math.sin(h.pivot.exit-throwAngle),Math.cos(h.pivot.exit-throwAngle))
     const side=arc<0?1:-1
     const target=arc+side*mix(.92,.38,clamp(1.2-camera.aspect))
     orbit=throwAngle+clamp(target,-1,1)*k
     direction=forward(orbit)
     const center=P(h).lerp(V(dst.x,9,dst.z),.32+.19*u)
     center.y+=.36+.3*Math.sin(Math.PI*u)
     mid.lerp(center,k)
     elev=3.04+.74*k;behind=mix(4.68,Math.max(5.24,d*.77+1),k);angle=42+5*k
   }
   const wide=flight?1:1+clamp((near-3)/6)*.29
   eye=mid.clone().addScaledVector(direction,-behind*wide).add(V(-direction.z*offset,elev*wide,direction.x*offset))
   aim=mid.clone().add(V(0,.94,0)).addScaledVector(direction,.44)
   if(facing===north){eye.x=clamp(eye.x,3.2,14.8);eye.z=Math.max(eye.z,-35.4)}
   if(dist(eye,h)<2.33){eye.y+=2.7;angle+=10}
   speed=h.action==='topple'?10:6
  }
  // Horizontal space for the two fists and the opposing line in portrait.
  const tall=clamp((1.26-camera.aspect)*1.16)
  if(tall&&!orbiting&&shot!=='view'&&shot!=='gods'){angle+=tall*(angle>35?18:9);eye.lerp(aim,-.16*tall)}
  if(tall&&!road&&(shot==='leap'||shot==='ascent')){
   if(shot==='ascent'){aim.z=mix(aim.z,-44,tall);eye.z=mix(eye.z,-44,tall)}
   eye.lerp(aim,-.47*tall);angle+=11*tall
  }
  if(tall&&shot==='scouts'&&eye.z> -27.84){
    // The inside face of the cliff is directly behind the portrait
    // camera. Gain height over it instead of cutting off the second man.
    const depth=eye.z+27.84
    eye.z=-27.84;eye.y+=.83*depth;eye.x+=.42*depth
    angle+=Math.min(10,depth*3.2)
  }
  if(tall&&shot==='gate'){
    eye.z=mix(eye.z,-44.67,tall)
    angle+=26*tall
  }
  if(tall&&shot==='challenge'){
    eye.lerp(aim,-.32*tall)
    aim.x-=.17*tall
  }
  if(!orbiting&&s.environment==='temple'&&p!=='enter'){
    eye.x=clamp(eye.x,-31.6,-13.1);eye.z=clamp(eye.z,-52,-36)
  }
  if(p==='ink'){eye.x=Math.max(eye.x,-7.82);eye.z=clamp(eye.z,-49.2,-38.8);impact=0}
  const hardCut=orbiting||practicing||shot!==previous||dt===0||p==='final'&&s.hitAge===0
  const alpha=hardCut||p==='ink'?1:s.lag>0?0:1-Math.exp(-speed*dt)
  position.lerp(eye,alpha);focus.lerp(aim,alpha);lens=mix(lens,angle,alpha)
  previous=shot
  epoch+=dt;impact*=Math.exp(-dt*14)
  camera.position.copy(position)
  camera.position.y+=impact*Math.cos(epoch*94)
  camera.position.x+=impact*Math.sin(epoch*77)
  camera.fov=lens-impact*9
  camera.lookAt(focus)
  if(!reduce&&p==='daze')camera.rotateZ(.046*Math.sin(t*3.1)*smooth((t-.38)/.58))
  if(!reduce&&p==='recognize')camera.rotateZ(-.027*(1-smooth(t/.97)))
  camera.updateProjectionMatrix()
  return shot
 }
 return {event,update,turn,zoom,center,get orbiting(){return canTurn&&!!free}}
}
