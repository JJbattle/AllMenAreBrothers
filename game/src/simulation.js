import {spectate} from './sparring.js'
import {syncGuard,tactics,monkStep,guardStrike,soldierStep} from './tactics.js'
import {origin,underRoof} from '../../pavilion/src/terrace.js'
import {clear} from '../../pavilion/src/route.js'
import {abbotAt} from '../../pavilion/src/wake.js'

// Authored opening choreography is local to the four original pillars.
export const innX=origin.x,innZ=-origin.n
const innPoint=([x,z])=>({x:x+innX,z:z+innZ})

// World is in metres. +X east, -Z north. Facing is (sin yaw, cos yaw).
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=t=>clamp(t)**2*(3-2*clamp(t))
export const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
export const look=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
export const ahead=(a,n)=>({x:a.x+Math.sin(a.yaw)*n,z:a.z+Math.cos(a.yaw)*n})
const turn=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))
const PI=Math.PI,west=-PI/2
// Cue time, monk, voice, lead-in of the roll, roll duration. By the first
// step through the gate, all six have begun to turn on the paving.
const reactions=[
  [1.46,2,'heiyo',.91,1.89],[1.71,4,'breath',.95,1.76],
  [1.98,0,'heiyo',1.02,1.95],[2.23,3,'aiya',1.38,2.02],
  [2.51,1,'strain',1.43,2.06],[2.88,5,'ouch',1.63,2.19],
  [3.51,2,'wince',.61,1.78],[4.17,4,'sigh',.74,1.86],
  [4.66,0,'ouch',.79,1.56],[5.13,5,'heiyo',.63,1.76],
  [5.79,1,'aiya',.85,1.93],[6.33,3,'strain',.74,1.76],
  [6.94,2,'heiyo',.88,1.83],[7.61,5,'settle',.81,1.91]
]
// A short blink, a longer double exposure, then the blackout that hides
// the cut. This single clock drives the eyelids, scene and test cameras.
const blinks=[[.82,1.01,1.13,1.34],[1.72,1.91,2.03,2.27],[2.91,3.13]]
const recognitionAt=3.26
export function blinkAmount({phase,elapsed:t}){
  if(phase==='recognize')return 1-smooth((t-.08)/.25)
  if(phase!=='daze')return 0
  for(const [start,end,open,clear] of blinks){
    if(t<start)return 0
    if(t<end)return smooth((t-start)/(end-start))
    if(open==null||t<=open)return 1
    if(t<clear)return 1-smooth((t-open)/(clear-open))
  }
  return 0
}
export function overlapAmount({phase,elapsed:t}){
  if(phase!=='daze'||t>=blinks[2][1])return 0
  return smooth((t-1.99)/.43)*(.44+.07*Math.sin((t-2.32)*6.6))
}
export const furnace={x:-23.5,y:9,z:-41.8}
export const fights=['scouts','help','gods','court1','court2','army1','army2','duel']
export const tracks=['trail','bend','gate','ascent','enter']
export const areas={
  scouts:[3.8,14.6,-34.9,-28.1],help:[3.8,14.6,-34.9,-28.1],
  gods:[-7.94,-2.85,-49,-39],court1:[-29.8,-15.1,-51.4,-36.6],
  court2:[-29.8,-15.1,-51.4,-36.6],army1:[-30,-15.1,-51,-37],
  army2:[-30,-15.1,-51,-37],duel:[-30,-15.1,-51,-37]
}
const paths={
 trail:[[.25,0,1.48],[2.85,0,.06],[5.35,0,-2.55],[6.08,0,-4.35],[6.08,0,-6],[6.08,1.5,-10],[5.87,1.5,-12],[4.82,1.5,-14],[4.91,1.5,-16],[5.46,1.5,-18],[5.85,1.5,-20],[6,1.5,-21],[6,1.5,-23],[6,3,-27],[6.5,3,-29.2]],
 bend:[[13.8,3,-33.5],[14,3,-37],[14,4.5,-41],[14,4.5,-44],[12.5,4.5,-44],[8.5,6,-44],[7.6,6,-44]],
 ascent:[[7.6,6,-44],[5.5,6,-44],[-2.5,9,-44],[-4.2,9,-44]],
 enter:[[-10.58,9,-44],[-12.5,9,-44],[-16.6,9,-44]]
}
const sentries=[[6.2,-32.9],[9,-33.7]]
const downTrail=[[4.76,-18.89],[3.87,-16.9],[3.51,-15.88],[3.38,-14],[4.49,-12],[5.11,-10],[5.11,-6],[5.4,-1.24],[6.1,2.08]]
// Use the terrain survey directly. Stage faces -Z uphill while the scenery
// uses north-positive metres. The guide's waypoints never constrain manual play.
// Only the apron and the terrace east of the pavilion are open during
// practice. The old jar and bench outside the eaves were removed in inkPavilion.
const eave={x:innX+4.35,z:innZ-1.64}
function walkable(phase,x,z){
  const n=-z
  if(phase==='learn'){
    if(n< -4.65||n>5.65||x< -6.35)return false
    if(x<eave.x)return z>=eave.z
  }
  if(phase==='enter'){
    // A clear doorway between the two plinths leads onto the combat floor.
    if(x> -7.9||Math.abs(n-44)>7.4)return false
  }else{
    if(x< -7.9||underRoof(x,n,.22))return false
    if(phase==='trail'&&n>=27&&x<areas.scouts[0])return false
  }
  return clear(x,n)
}

function slide(phase,h,dx,dz){
  const steps=Math.ceil(Math.hypot(dx,dz)/.045)
  if(!steps)return
  dx/=steps;dz/=steps
  for(let i=0;i<steps;i++){
    if(walkable(phase,h.x+dx,h.z+dz)){h.x+=dx;h.z+=dz}
    else{
      if(walkable(phase,h.x+dx,h.z))h.x+=dx
      if(walkable(phase,h.x,h.z+dz))h.z+=dz
    }
  }
}

// Match the five stair runs and the short flight below the terrace.
// Keep the two uneven landings exactly at their nominal level: world.js
// samples the actual soil and paving there, for the body and shoes separately.
function walkHeight(h){
  const n=-h.z
  let d,base,length=4,uphill=Math.PI
  if((n>=41&&h.x<12.82)||(n>=39.5&&h.x<=8.5)||(n>34&&h.x<=-2.86)){
    uphill=-Math.PI/2
    if(h.x>7){base=4.5;d=12.5-h.x}
    else{base=6;d=5.5-h.x;length=8}
  }else if(n>32){base=3;d=n-37}
  else if(n>17){base=1.5;d=n-23}
  else if(n>0){base=0;d=n-6}
  else{base=-1.5;d=n+9}
  h.y=base+.375*clamp(d,0,length)
  // Project ankle offsets along the world stair axis even when walking
  // across a tread or turning to head downhill.
  const angle=uphill-h.yaw
  h.stair=d>=-.8&&d<=length+.6?{d,length,across:Math.sin(angle),along:Math.cos(angle)}:null
  h.slope=d>=0&&d<=length?.375:0
}
function stairAt(h,phase){
  const d=phase==='trail'?-h.z-(h.z> -17?6:23):phase==='bend'?(h.z> -42.4?-h.z-37:12.5-h.x):5.5-h.x
  const length=phase==='ascent'||phase==='gate'?8:4
  return phase!=='enter'&&d>=-.8&&d<=length+.6?{d,length}:null
}
function waiting(a,name,duration=1){
 if(name==='attack')a.contactResolved=false
 if(a.kind==='red'||a.kind==='luda'){
   a.pushGuard=false;a.guardBroken=false;a.blockAt=undefined
 }
 if(a.kind==='luda'){
   a.orbiting=false
   if(name!=='attack')a.rush=false
 }
 a.action=name;a.t=0;a.duration=duration;a.struck=false
 return a
}
function move(a,x,z,step){
  const d=Math.hypot(x-a.x,z-a.z);if(!d)return true
  const r=clamp(step/d);a.x+=(x-a.x)*r;a.z+=(z-a.z)*r;return r>=1
}
function place(a,b){a.x=b.x;a.z=b.z;if(b.y!=null)a.y=b.y}
function face(a,ang,dt){a.yaw+=Math.atan2(Math.sin(ang-a.yaw),Math.cos(ang-a.yaw))*clamp(dt*17)}
function separate(a,b,r){
 const d=dist(a,b);if(d>=r)return
 const theta=d>.001?look(b,a):0
 a.x=b.x+r*Math.sin(theta);a.z=b.z+r*Math.cos(theta)
}
const deadStates=['roll','down','fall','fly','rise','run','held']
const free=a=>['idle','walk','guard'].includes(a.action)
// Seconds, strike point, base damage, contact radius after advancing, travel.
const skills={
 punch:[.44,.4,10,1.42,.63], hook:[.43,.38,12,1.49,.56],
 stamp:[.49,.41,13,1.54,.69], drive:[.5,.35,20,1.64,1.08],
 swing:[.41,.31,28,1.57,.9],kick:[.68,.47,8,1.62,.93],smash:[1.38,.58,6,2.4,.65]
}
// Practice follows authored marks. Combat has a short planted step, never a distance bonus.
const stride={punch:.21,hook:.18,stamp:.22,drive:.32,swing:.21,kick:.27}
const chain=['punch','hook','stamp','drive'],holdThreshold=.235
// Strike height, depth of the near surface, reach of the animated fist/sole.
// A fist's centre sits a little behind its knuckles. A shoe socket is on
// the sole itself. A stamp travels through the floor, not the opponent.
const handToHand={
 punch:[1.365,.246,1.14], hook:[1.474,.264,.865], drive:[1.291,.268,1.222],
 swing:[1.456,.241,1.03], kick:[1.052,.168,1.16]
}
function contactPoint(h,a,kind){
 const [height,skin]=handToHand[kind]||[.105,.147]
 const u=a.t/a.duration
 const prone=!a.knockdown?0:a.action==='fall'?smooth((u-.1)/.83):a.action==='rise'?1-smooth((u-.06)/.74):1
 const coat=a.kind==='luda'?.064:a.kind==='soldier'?.028:0
 const offset=a.kind==='luda'?.071:0
 return {...ahead({...a,yaw:look(a,h)},mix(skin+coat,.08,prone)),y:a.y+mix(height+offset,Math.min(.34,height),prone),yaw:h.yaw}
}
function advanceFor(name,travel,u,timing){
 return travel*(name==='kick'?.67*smooth(u/timing)+.33*smooth((u-timing)/(1-timing)):smooth(u/(timing+.19)))
}
// Separation between the two roots and the local contact on the attacker.
// Keep these aligned with the hand / foot targets in hero.js.
const finishPoints={
 punch:[1.62,.015,1.76,1.12],drive:[1.71,.005,1.74,1.21],
 hook:[1.41,.045,1.78,.91],swing:[1.53,.047,1.81,1.03],
 kick:[1.62,-.42,.94,1.02],stamp:[1.33,.43,.16,.75]
}
const swordMoves={
 slash:{moment:.57,duration:1.37,reach:2.24,start:2.46},
 pierce:{moment:.62,duration:1.48,reach:2.94,start:3.53},
 cross:{moment:.68,duration:1.64,reach:2.86,start:2.68}
}
const gods={red:{moment:.64,duration:1.84,reach:4.45,start:4.28},blue:swordMoves.slash}
const soloSword=['slash','pierce'],pairedSword=['cross','slash','pierce']
// A committed line never turns to follow a sidestep. Only the body travels.
function forwardStep(a,h,u,dt,start){
 const progress=p=>clamp((p-start)/(a.moment-start))
 const step=a.advance*(progress(u)-progress(u-dt/a.duration))
 place(a,ahead(a,Math.min(step,Math.max(0,dist(a,h)-(a.kind==='blue'?1.57:1.05)))))
}
// One complete ordinary chain defeats a monk. The soldier has one jab left.
const monkHP=chain.reduce((n,k)=>n+skills[k][2],0),soldierHP=monkHP+skills.punch[2]
// Positions along the staff are measured from the centre of the four
// grips. Local +X points to the monk's left, +Z towards the officer.
// time, sideways, height, forward, elevation, horizontal turn
const bindKeys=[
 [.00,-.05,1.08,.68,.55,-.22],[.40,0,1.16,.64,.23,.11],
 [.53,-.016,1.11,.615,.35,.08],[.69,-.026,1.06,.574,.29,.06],
 [.85,.008,1.125,.617,.22,.084],[.97,.031,1.19,.643,.27,.087],
 [1.07,.07,1.35,.64,.24,.056]
]
function staffPose(h,a,t){
  let i=1
  while(i+1<bindKeys.length&&bindKeys[i][0]<t)i++
  const from=bindKeys[i-1],to=bindKeys[i],q=smooth((t-from[0])/(to[0]-from[0]))
  const [,side,y,z,tilt,turn]=from.map((v,j)=>mix(v,to[j],q))
  const angle=h.yaw+PI/2
  const center=ahead({...ahead(a,1.21-z),yaw:angle},side)
  center.y=h.y+y
  const axis={x:Math.sin(angle-turn)*Math.cos(tilt),y:Math.sin(tilt),z:Math.cos(angle-turn)*Math.cos(tilt)}
  return {center,axis}
}
const crowdPositions=[[-20,-51.8],[-24,-51.6],[-29.6,-49.2],[-30.7,-44],[-29.8,-38],[-25,-36.2]]
const landings=[[-2.16,-.25],[-1.71,1.67],[-.04,2.28],[.99,-1.86],[2.61,-.54],[1.71,1.86],[-1.03,-2.24],
  [2.1,-2.05],[-.06,-2.93],[-2.41,-1.54],[-2.82,.74],[.89,2.77]]
export function besideFurnace(slot){
 const [x,z]=landings[slot]
 return {x:furnace.x+x,z:furnace.z+z,y:9}
}
function throwLane(h,used,crash){
 // Prefer free space on the near side. A short throw needs enough
 // horizontal travel to clear the lifter's shoulder and planted foot.
 const angle=look(furnace,h)
 let best=Infinity,choice
 for(let slot=0;slot<landings.length;slot++){
   if(used.some(a=>a.slot===slot))continue
   const end=besideFurnace(slot),d=dist(h,end)
   const diff=turn(angle,look(furnace,end))
   let cost=Math.abs(diff)*(crash?3:1.16)+Math.max(0,2.65-d)*2.4+(slot>=7?4:0)
   if(!crash){
     const dx=end.x-h.x,dz=end.z-h.z
     const t=clamp(((furnace.x-h.x)*dx+(furnace.z-h.z)*dz)/Math.max(.001,d*d))
     const clearance=dist(furnace,{x:h.x+dx*t,z:h.z+dz*t})
     // If a near-side slot is already occupied, a short lob into the next
     // vacant space is preferable to pulling the body through a handle.
     cost+=Math.max(0,.86-clearance)*48
   }
   if(cost>=best)continue
   best=cost
   const theta=angle+clamp(diff,-.63,.63)
   const normal={x:Math.sin(theta),z:Math.cos(theta)}
   // Land the head at the low eave. The tumbling body origin is
   // another 0.8 m out, on the far side of the shoulder.
   const rim={x:furnace.x+normal.x*1.30,z:furnace.z+normal.z*1.30,y:furnace.y+.96}
   choice={slot,normal,end,crash,dst:crash?rim:end}
 }
 return choice
}
export const officerHP=400
const marchStart=.52,firstThrust=marchStart+.95
const spears={
 thrust:{duration:1.16,tip:2.43,height:1.15,gap:2.56},
 chop:{duration:1.35,tip:2.24,height:.69,gap:2.34}
}
const staffMoves=['thrust','sweep','chop']
// Clip length and effective distance. The second phase shares the player's reach.
const officerMoves={
 thrust:[1.04,2.81],sweep:[1.13,2.65],chop:[1.25,2.53],
 ...Object.fromEntries(chain.map(k=>[k,[skills[k][0],skills[k][3]]]))
}
// Pick a reachable exit once per exchange. A greedy backstep can drive the
// officer into a corner and let K -> J repeat without a single counterattack.
function exitStep(a,h){
  const [left,right,near,far]=areas.duel
  let best,score=-Infinity
  const length=a.unarmed?2.14:2.94
  for(const turn of [0,.76,-.76,1.36,-1.36,1.88,-1.88]){
    const p=ahead({...a,yaw:look(h,a)+turn},length)
    p.x=clamp(p.x,left,right);p.z=clamp(p.z,near,far)
    const room=Math.min(right-p.x,p.x-left,p.z-near,far-p.z)
    const value=Math.min(dist(p,h),a.unarmed?2.66:3.45)+.25*dist(p,a)+.24*room
    if(value>score){score=value;best=p}
  }
  return best
}
// Take the weight on the shaft. A regular bare guard or the bind at
// half health never arms this response, even if they use the same timer.
function braceWeapon(a,h,duration){
  waiting(a,'guard',duration)
  a.yaw=look(a,h);a.pushGuard=true
  a.braces=(a.braces||0)+1
  if(a.kind==='luda')a.guardedAt=a.sequence
}
function officerAttack(a,h){
  a.rush=false;a.moment=.58
  const names=a.unarmed?chain:staffMoves
  a.move=a.disarmReady?'chop':names[a.sequence%names.length];a.sequence++
  a.yaw=look(a,h);a.wind=false;a.brokenStaff=false
  waiting(a,'attack',a.disarmReady?1.67:officerMoves[a.move][0])
}
function chargeDrive(a,h,d,now){
  a.rush=true;a.move='drive';a.moment=.72;a.yaw=look(a,h)
  a.wind=false;a.brokenStaff=false
  a.advance=Math.min(3.2,d-1.29);a.nextRush=now+5.2
  waiting(a,'attack',1.48)
}
// Keep his shoulders facing the player. Reverse the sidestep near a wall.
// The orbit uses the gap between attacks and never extends an opening.
function circleOfficer(s,a,h,d,dt){
  if(a.action!=='walk')waiting(a,'walk',.8)
  a.orbiting=true
  const ideal=a.unarmed?2.83:3.06
  const radial=clamp((d-ideal)*3.4,-1.74,2.35)
  const path=side=>ahead({...ahead(a,radial*dt),yaw:a.yaw+side*PI/2},1.62*dt)
  const p=path(a.orbitSide)
  s.bounds(p)
  if(dist(a,p)<dt*1.12)a.orbitSide*=-1
  place(a,path(a.orbitSide))
}
export const post={...innPoint([3.8,-2.072]),y:1.33}
const walkOut=[[.57,-3.9],[1.19,-2.95],[1.22,-2.03],[.51,-.71]].map(innPoint)
// Two passes across the terrace. Keep the feet where the previous
// movement planted them, even if the player stops to read the next cue.
const practice=[[.51,-.71],[.53,-.16],[.76,.35],[1.27,.65],[2.22,.70],[3.05,.37],[3.45,-.54]]
  .map(innPoint)
const lessonYaw=practice.map((p,i)=>look(p,practice[i+1]||post))
const lessonMoves=[...chain,'kick','swing']
// Preparation, contact and next input (seconds). Stop both the skeleton
// and the planted foot at contact. Combat keeps its own recovery clock.
const lessonTiming={
  punch:[.205,.33,.54],hook:[.255,.39,.58],
  stamp:[.325,.47,.64],drive:[.295,.415,.66],
  kick:[.22,.365,.52],swing:[0,.127,.31]
}
function lessonClock(t,hit,[load,contact]){
  if(t>=contact)return hit
  const ready=load?hit*.49:0
  return t<load?ready*t/load:mix(ready,hit,(t-load)/(contact-load))
}
const drinking=5.4
export class Stage {
 constructor(){
  this.freePractice=this.approaching=false
  this.time=0;this.phase='intro';this.elapsed=0;this.environment='mountain'
  this.door=0;this.smoke=0;this.dust=0;this.broken=0;this.fallen=false
  this.serial=0;this.events=[];this.actors=[];this.hits=0;this.punches=0;this.kills=0;this.throws=0
  this.hero=waiting({...walkOut[0],y:0,yaw:-1.05,speed:0,war:false,strain:0,impactT:99,impactHigh:false,impactProtected:false,impactSide:1,face:'normal',charge:0,combo:0,until:0},'drink',drinking)
  this.lag=0;this.chargeHeld=false;this.thrown=[];this.defeated=[];this.lock=null;this.buffer=null;this.banner=''
  this.prisoner=this.rival=this.elder=null
  this.guardDown=false;this.guardAt=-Infinity;this.remainder=0
  this.ring=null;this.duelFinish=null;this.heldFor=0;this.staffDrop=null
  this.disarmed=false;this.path=[];this.node=this.travelled=this.beat=0
 }
 emit(type,props={}){this.events.push({type,time:this.time,...props})}
 actor(kind,x,z,yaw=PI/2,hp=2,flag='enemy',y=this.hero.y){
   const a=waiting({id:++this.serial,kind,x,y,z,yaw,hp,max:hp,flag,unarmed:false,cooldown:1+this.actors.length%3*.38},'idle')
   if(kind==='monk'&&flag==='enemy'){
     a.move=(this.phase==='scouts'?['chop','thrust']:staffMoves)[this.foes.length%3]
   }
   this.actors.push(a);return a
 }
 get foes(){return this.actors.filter(a=>a.flag==='enemy'&&a.hp>0)}
 get fighting(){return fights.includes(this.phase)}
 get target(){
   const list=this.foes
   const incoming=this.phase==='gods'&&list.find(a=>a.action==='attack'&&!a.struck)
     ||this.phase==='army2'&&list.filter(a=>a.action==='attack'&&!a.struck).sort((a,b)=>b.t/b.duration-a.t/a.duration)[0]
   return list.find(a=>a.id===this.lock)||incoming||list.sort((a,b)=>dist(a,this.hero)-dist(b,this.hero))[0]
 }
 cycle(){const list=this.foes;if(list.length)this.lock=list[(list.indexOf(this.target)+1)%list.length].id}
 start(){if(this.phase==='intro'){this.go('drink');this.emit('start')}}
 statues(){for(const [i,k] of ['red','blue'].entries()){
  waiting(this.actor(k,-10,-39.5-i*9,PI/2,k==='red'?360:320,'statue',9.72),'statue')
 }}
 gateCast(){
   if(this.actors.some(a=>a.flag==='statue'))return
   this.statues()
   for(const [i,[x,z]] of [[-7.23,-45.22],[-6.48,-42.78],[-5.51,-44]].entries()){
     const a=this.actor('monk',x,z,PI/2,0,'retreat',9)
     a.unarmed=true;a.leave=.09+.071*i;a.fromX=x
   }
 }
 courtCast(){
   if(this.actors.some(a=>a.flag==='forming'))return
   this.spectators()
   for(let i=0;i<3;i++){
     const x=-20.5-i*1.7,z=-47.3+i*1.55
     const a=this.actor('monk',x-3.1,z-.32,PI/2,monkHP,'forming',9)
     a.mark={x,z};a.move=staffMoves[i]
   }
 }
 spectators(kind='monk'){
  for(const [i,[x,z]] of crowdPositions.entries()){
   let a=this.actor(kind,x,z,look({x,z},this.hero),1,'crowd',9);a.t=.2*i
  }
 }
 go(phase){
  this.freePractice=this.approaching=false
  this.phase=phase;this.elapsed=0;this.lock=null;this.buffer=null;this.beat=0
  this.emit('phase',{phase})
  const h=this.hero
   h.trail=tracks.includes(phase);h.slope=0;h.stair=null
  if(phase==='ink'){this.emit('ink');return}
  if(!['front','army1','army2'].includes(phase))this.formation=null
  h.parry=null
  h.practicing=phase==='learn'
  h.lessonHold=h.lessonPose=null;h.miss=false;h.forward=h.lateral=0
  h.aim=null
  h.finish=null
  this.guardAt=-Infinity;h.burst=false;h.forced=false;h.kickAt=-Infinity;h.linked=false
  h.speed=0;this.chargeHeld=false;this.heldFor=0;h.combo=h.until=h.charge=0;h.face='normal'
  waiting(h,'idle',2)
  if(tracks.includes(phase)){
   this.path=[ [h.x,h.y,h.z],...paths[phase==='gate'?'ascent':phase] ];this.node=1;this.travelled=0
  }
  switch(phase){
   case 'drink':waiting(h,'drink',drinking);break
   case 'learn':Object.assign(h,practice[0],{yaw:lessonYaw[0]});break
   case 'break':waiting(h,'smash',1.38);h.t=.56;h.charge=1;break
   case 'trail':{
     // The traveller is already around the bend. The sentries are on the
     // next landing well before the camera can see over the last riser.
     this.passing=0
     const wood=this.actor('wood',5.38,-20.06,-.48,1,'passer',1.5)
     wood.pathIndex=0;wood.foot=0
     for(let i=0;i<2;i++){
       const a=this.actor('monk',13.48+i*.95,-41.16-i*1.34,0,2,'sentry',4.5)
       a.trailSlot=i;a.descent=0
     }
     break
   }
   case 'scouts':{
    // Reuse the men already visible above the last riser. A scene fixture
    // starts here directly and creates the same pair at their marks.
    this.actors=this.actors.filter(a=>a.flag==='sentry')
    for(const [i,[x,z]] of sentries.entries()){
      const a=this.actors[i]||this.actor('monk',x,z,0)
      a.hp=a.max=monkHP;a.flag='enemy';a.move=i?'thrust':'chop';a.cooldown=.79+i*.64;a.trailSlot=i
      waiting(a,'idle')
    }
    break
   }
   case 'help':{
     // Route the two defeated men up the outside edge as the relief
     // files down the other side. Their original models stay in play.
     this.actors=this.actors.filter(a=>a.kind==='monk'&&!a.hp)
     for(let i=0;i<3;i++){
       const a=this.actor('monk',13.38-i*1.45,-43.76,PI/2,monkHP,'arrival',4.5)
       a.trailSlot=i;a.renderSlot=2+i;a.move=staffMoves[i]
       waiting(a,'walk',.92)
     }
     this.emit('reinforce')
     break
   }
   case 'bend':this.actors=[];break
   case 'gate':h.yaw=west;this.gateCast();this.shutAt=null;break
   case 'awaken':this.approach={x:h.x,z:h.z};h.yaw=west;this.braced=false;waiting(h,'walk',.79);break
   case 'gods':
    for(const a of this.actors){
      a.reach=gods[a.kind].reach
      if(a.kind==='blue'){
        a.flag='enemy';a.sequence=0;a.secondPhase=false;waiting(a,'idle');a.cooldown=.34
      }
    }
    break
   case 'ram':this.actors=[];this.courtCast();h.yaw=west;waiting(h,'ram',1.38);break
   case 'enter':this.door=0;this.environment='temple';this.smoke=.11;break
   case 'court1':this.emit('bell');this.thrown=[];this.defeated=[];this.throws=0;this.smoke=.11;this.courtCast()
    for(const a of this.actors)if(a.flag==='forming'){
      place(a,a.mark);a.flag='enemy';waiting(a,'idle')
    }
    break
   case 'court2':for(let i=0;i<3;i++)this.actor('monk',-27.8+i*1.8,-39-i*.44,PI/2,monkHP);break
   case 'drums':this.smoke=1;this.emit('drum');break
   case 'front':this.actors=[];this.environment='battle';this.smoke=0;h.war=true;h.yaw=west;h.x=-18.8;h.z=-44;this.kills=0;this.dust=.06
    this.spectators('soldier')
    this.line(1);break
   case 'army1':if(!this.foes.length)this.line(1);break
   case 'army2':this.line(2);break
   case 'rival':this.actors=[];this.dust=1;this.rival=this.actor('luda',-30,-44,PI/2,officerHP,'rival',9);this.disarmed=false
    waiting(this.rival,'walk',1);h.yaw=west;h.x=-18.8;h.z=-44;break
   case 'duel':
    this.rival.flag='enemy';this.rival.cooldown=this.disarmed?.56:.67
    h.bind=this.rival.bind=null;this.rival.sequence=0
    this.rival.orbitSide=this.disarmed?-1:1;this.rival.nextRush=0
    this.rival.approaching=!this.disarmed
    break
   case 'struggle':this.takeStaff();break
   case 'seize':
    this.actors=[this.rival];this.rival.flag='rival';this.rival.unarmed=true
    this.duelFinish=null;h.war=false;h.round=0
    this.rival.grabStrength=0;waiting(this.rival,'held',.83);waiting(h,'grab',1.02);break
   case 'daze':waiting(h,'grab',1.02);h.t=h.duration;h.face='daze';break
   case 'accuse':
    waiting(h,'grab',1.02);h.t=h.duration;h.face='anger'
    this.emit('recognize');break
   case 'fist':waiting(h,'raise',.66);h.face='anger';break
   case 'recognize':
    this.environment='market';this.dust=0;this.actors=[];this.punches=0
    // The eyes are shut. Keep the pinned man's position as the world changes.
    const pos=this.rival
    this.rival=this.actor('zheng',pos.x,pos.z,pos.yaw,0,'rival',pos.y)
    h.face='normal'
    waiting(this.rival,'held',.8);this.rival.t=.8;this.rival.grabStrength=1;this.rival.read=.6
    waiting(h,'grab',1.02);h.t=h.duration;break
   case 'final':this.hitAge=null;waiting(h,'raise',.54);h.t=h.duration;h.face='anger';break
   case 'halt':waiting(h,'stop',2.3);h.face='shock';this.emit('call');break
   case 'wake':
    this.smoke=.07
    this.elder=this.actor('elder',abbotAt(0).x,-44,PI/2,1,'elder',9.015)
    waiting(this.elder,'idle')
    h.face='shock';waiting(h,'stop',2.3);h.t=h.duration;this.emit('quiet');break
  }
  syncGuard(this)
 }
 revealBurner(){
    const h=this.hero
    this.environment='temple';this.actors=[...this.defeated];this.smoke=.07
    h.yaw=west;place(h,{x:-22.42,y:9,z:-43.10})
    for(const a of this.actors){
      // The six witnesses keep their injuries through the cut. On return
      // they lie between the overturned bowl and the abbot.
      const i=this.defeated.indexOf(a)
      const [dx,dz]=[[-2.48,-3.48],[-5.48,1.06],[-3.11,1.43],[-4.82,-1.47],[-6.08,-4.10],[-2.1,-.22]][i]
      place(a,{x:furnace.x+dx,z:furnace.z+dz,y:9})
      a.settled=true;a.flight=null;a.rest=i;waiting(a,'roll',1.7);a.t=4+i*.7
    }
 }
 line(round){
  const h=this.hero
  const side=round===2&&h.x< -24.6?1:-1
  const x=round===1?-25.7:clamp(h.x+side*6,-29.25,-15.9)
  const z=clamp(h.z,-49.36,-38.64),spacing=round===1?1.43:1.55
  this.formation={round,side,x,z,until:round===1?2.83:4.17}
  for(let i=0;i<3;i++){
   const chop=round===2&&i===1
   const a=this.actor('soldier',x+(chop?.55*side:0),z+side*(i-1)*spacing,-side*PI/2,soldierHP,'enemy',9)
   a.rank=i;a.chop=chop;a.move=chop?'chop':'thrust';a.lift=0
   a.order=firstThrust+(round===1?0:[0,1.19,.64][i])
   a.muster={x:a.x,z:a.z};a.group=round
   waiting(a,'ready',marchStart)
  }
 }
 levelSpears(a,ordered){
   const h=this.hero,k=spears[a.move]
   // The first line covers three parallel lanes. In the second line
   // each flanker commits to the position seen at the start of his beat.
   if(!ordered||a.group===2)a.yaw=look(a,h)
   const along=(h.x-a.x)*Math.sin(a.yaw)+(h.z-a.z)*Math.cos(a.yaw)
   const advance=clamp(along-k.gap,ordered?0:-.61,a.chop?1.48:1.29)
   a.charged=!!a.chop
   a.lunge={x:a.x,z:a.z,yaw:a.yaw,advance,catch:0}
   a.wind=false;a.order=null;waiting(a,'attack',k.duration)
 }
 spearImpact(a,k){
   const h=this.hero,point={...ahead(a,k.tip),y:a.y+k.height}
   const offset=dist(point,h)
   // Sidestepping the locked tip or slipping inside the thrust is safe.
   const hit=offset<(h.action==='guard'?.65:a.chop?.61:.46)||a.chop&&dist(a,h)<k.tip&&Math.cos(look(a,h)-a.yaw)>.957
   const blocked=hit&&h.action==='guard'
   const contact={...point,yaw:a.yaw,kind:a.move,rank:a.rank,id:a.id,group:a.group,hit,blocked}
   this.emit('spear',contact)
   if(h.parry?.id===a.id)h.parry=null
   if(hit)this.receive(a,contact)
 }
 receive(a,contact){
   const h=this.hero,god=!!gods[a.kind],officer=a.kind==='luda'
   if(a.contactResolved||h.action==='throw'||h.action==='topple'||this.prisoner||this.duelFinish)return
   a.contactResolved=true
   const high=god||officer||!!a.charged
   const kind=god?(a.kind==='red'?'chop':a.move==='pierce'?'thrust':'sweep'):a.move
   const event={...contact,id:a.id,kind,by:a.kind,high}
   const recoil=distance=>{
     place(h,ahead({...h,yaw:look(a,h)},distance));this.bounds(h)
   }
   if(h.action==='guard'){
     const perfect=this.time-this.guardAt<=.225+1e-8
     this.guardAt=-Infinity
     h.parry={kind,t:0,side:1-(a.rank??1),group:a.group??0,point:contact}
     this.emit('block',{...event,perfect})
     this.lag=perfect?.089:high?.072:.046
     if(!perfect){recoil(high?.35:.105);return}
     this.lock=a.id;h.yaw=look(h,a)
     if(officer&&a.disarmReady){this.go('struggle');return}
     if(officer){a.openHits=0;a.brokenStaff=false}
     const window=god?(a.kind==='red'?2.95:2.42):officer?1.5:1.72
     a.exposed=this.time+window;a.cooldown=window+.15;a.retreatUntil=0
     a.push=0;a.pushYaw=h.yaw;a.counterAt=a.guardUntil=a.lift=0
     a.order=a.lunge=a.bar=null
     a.ready=a.reply=false
     if(god){
       a.deflected=true
       this.emit('breakGuard',{...contact,god:a.kind})
     }else{
       // The long staff tips forward on the check. Lu Da keeps his footing.
       const goal=ahead(h,officer?Math.min(dist(a,h),1.86):1.13);this.bounds(goal)
       a.pull={x:a.x,z:a.z,goal}
     }
     waiting(a,'stagger',window)
     return
   }

   // The charge and its release are one move. A second attacker can
   // interrupt it, a second collision sample from the same swing cannot.
   const covered=h.burst&&(h.action==='charge'||skills[h.action]&&!h.struck)
   if(h.action==='charge')this.release(true)
   h.burst=false
   h.strain=Math.min(100,h.strain+(high?20:10))
   h.impactT=0;h.impactSide=Math.sin(look(h,a)-h.yaw)>=0?1:-1
   h.impactHigh=high;h.impactProtected=!!covered
   this.emit('hurt',{...event,protected:!!covered})
   this.lag=covered?.039:high?.069:.044
   if(covered)return
   recoil(high?.36:.1)
   this.buffer=null;h.aim=null;h.combo=0;h.miss=false
   if(h.action!=='hit')waiting(h,'hit',high?.34:.17)
 }
 spearman(a,dt){
   const f=this.formation,h=this.hero,t=this.elapsed
   if(a.order!=null){
     if(t<marchStart)return
     if(a.action==='ready'&&!a.formed){
       waiting(a,'march',.95)
       this.emit('march',{x:a.x,z:a.z,y:a.y,yaw:a.yaw,rank:a.rank,group:a.group})
     }
     if(t<firstThrust){
       const u=smooth((t-marchStart)/.95)
       const distance=a.group===1?3.38:2.88
       const next=mix(a.muster.x,a.muster.x-distance*f.side,u)
       // A player already in a lane arrests just this man's advance.
       if(!a.checked){
         if(Math.hypot(h.x-next,h.z-a.z)<1.12)a.checked=true
         else a.x=next
       }
       return
     }
     if(!a.formed){a.formed=true;waiting(a,'ready',.64)}
     if(a.chop)a.lift=smooth((t-firstThrust-.62)/.57)
     if(t<a.order){
       face(a,look(a,h),dt*.28)
       return
     }
     this.levelSpears(a,true)
   }
   if(a.action==='attack'){
     const u=a.t/a.duration,p=a.lunge,k=spears[a.move]
     if(!a.struck){
       // The arms intercept the tip before it reaches the body. Set
       // the brace only for the lane that can actually meet the guard.
       const guarding=h.action==='guard'
       p.catch=mix(p.catch,guarding?(a.chop?.29:.30):0,clamp(dt*28))
       const lead=a.t-.58*a.duration
       const point={...ahead(p,p.advance-p.catch+k.tip),y:a.y+k.height}
       const inLane=dist(point,h)<.65
       if(guarding&&inLane&&lead<0&&lead>=-(a.chop?.13:.08)){
         h.parry={kind:a.move,t:lead,side:1-a.rank,group:a.group,id:a.id,point}
       }else if(h.parry?.id===a.id)h.parry=null
     }
     if(!a.wind&&u>=.34){
       a.wind=true;this.emit('whoosh',{kind:a.move,by:'soldier',rank:a.rank,group:a.group})
     }
     const push=smooth((u-.24)/.34),withdraw=smooth((u-.68)/.32)
     place(a,ahead(p,(p.advance-p.catch)*push-.48*Math.max(0,p.advance-p.catch)*withdraw))
     this.bounds(a)
     if(!a.struck&&u>=.58){a.struck=true;this.spearImpact(a,k)}
     if(u>=1){
       a.lift=0;a.lunge=null;waiting(a,'idle')
       a.cooldown=.86+a.rank*.19
     }
     return
   }
   soldierStep(this,a,dt)
 }
 press(key){
   const h=this.hero
   if(this.phase==='intro'){this.start();return}
   if(this.phase==='end'){Object.assign(this,new Stage());this.start();return}
   if(this.phase==='awaken'){
     if(key==='guard'&&this.elapsed>=5.3&&!this.braced)this.braced=true
     return
   }
   if(this.duelFinish)return
   if(key==='guard'){
     if(this.fighting&&!this.guardDown&&free(h)){
       this.guardAt=this.time
       if(h.action!=='guard')waiting(h,'guard',.64)
     }
     this.guardDown=true
     return
   }
   if(key==='lock'){
     if(this.phase==='learn'){
       if(this.beat===6&&free(h)&&!this.approaching){
         const goal=practice[6]
         if(!this.freePractice||dist(h,goal)<1e-6)this.lockColumn()
         else{
           // A straight approach can cut across the pavilion's southeast
           // corner. Turn there only if the segment would cross the eaves.
           const around=h.z<eave.z&&mix(h.x,goal.x,(eave.z-h.z)/(goal.z-h.z))<eave.x
           this.practiceTarget=around?eave:goal
           this.approaching=true
           h.lessonHold=null
         }
       }
     }else this.cycle()
     return
   }
   if(this.phase==='final'){
     if(key==='attack'&&!this.chargeHeld&&h.action==='raise'){
       this.chargeHeld=true;this.heldFor=0;this.emit('wind')
     }
     return
   }
   if(!this.fighting&&this.phase!=='learn')return
   if(!free(h)){
     // Only the last third of actual recovery accepts one fresh input.
     // Training is stricter: wait for the held pose and the next prompt.
     const skill=skills[h.action]
     if(this.fighting&&skill&&!this.prisoner&&!h.miss&&h.struck&&!this.buffer&&
        (h.linked||h.t>=h.duration*(2+skill[1])/3))this.buffer={key,released:false}
     return
   }
   if(this.phase==='learn'&&this.beat>=6){
     if(this.lock==='column'&&key==='attack'){
       waiting(h,'postCharge',.72);h.charge=0
       this.chargeHeld=true;this.heldFor=0;this.emit('wind')
     }
     return
   }
   if(this.phase==='learn'){
     if(this.beat<4){
       if(key==='attack'){h.charge=0;this.strike(chain[this.beat])}
       return
     }
     if((this.beat===4)!==(key==='kick'))return
   }
   if(key==='kick'){h.charge=h.combo=0;this.strike('kick');return}
   if(key==='attack'){
    const target=this.target;if(target)h.yaw=look(h,target)
    h.chargeTarget=target?.id;h.loadedAt=this.time;h.burst=this.fighting
    h.lessonHold=null;h.charge=0;waiting(h,'charge',.47);this.chargeHeld=true
   }
 }
 cancelHold(){
   const h=this.hero
   this.chargeHeld=false;this.heldFor=h.charge=0
   if(this.phase==='final'&&h.action==='raise')h.t=this.punches?0:h.duration
   if(h.action==='charge'||h.action==='postCharge')waiting(h,'idle',1)
 }
 release(forced=false){
   const h=this.hero
   if(this.buffer?.key==='attack')this.buffer.released=true
   if(!this.chargeHeld)return
   this.chargeHeld=false
   if(this.phase==='final'&&h.action==='raise'){
    if(this.heldFor<.24){this.cancelHold();this.emit('short');return}
    h.round=++this.punches;waiting(h,'slam',.5);this.emit('whoosh',{kind:'slam',round:h.round});return
   }
   if(h.action==='postCharge'){
     if(h.charge<1){this.cancelHold();this.emit('short');return}
     this.go('break');this.emit('whoosh',{kind:'smash',charge:1});return
   }
   if(this.phase==='learn'&&h.action==='charge'&&h.charge<holdThreshold){
     this.cancelHold();this.emit('short');return
   }
   if(h.action==='charge')this.strike(h.charge>=holdThreshold&&h.combo<2?'swing':chain[h.combo],forced)
 }
 strike(kind,forced=false){
  const h=this.hero,t=forced?this.foes.find(a=>a.id===h.chargeTarget):this.target
  h.forced=forced;h.linked=false
  if(this.fighting){
    this.guardAt=-Infinity
    h.burst=!forced
    h.repeatKick=kind==='kick'&&this.time-h.kickAt<1.65
    h.kickAt=kind==='kick'?this.time:-Infinity
    this.emit('strike',{kind,charge:h.charge,forced,combo:h.combo})
  }
  if(this.phase==='learn'){
    const i=this.beat
    this.lessonFrom=h.yaw;this.lessonStep=lessonMoves[i]===kind?i:-1
  }
  if(t&&!forced){h.yaw=look(h,t);this.lock=t.id}
  h.miss=false;h.lessonHold=null
  const timing=h.practicing&&lessonTiming[kind]
  h.lessonPose=timing?0:null
  waiting(h,kind,timing?timing[2]:kind==='swing'?.69:skills[kind][0]);h.prev=h.speed=0
  h.aim=null
  if(t&&!gods[t.kind]&&handToHand[kind]){
    const [,timing]=skills[kind]
    const [,depth,extension]=handToHand[kind]
    const gap=Math.min(skills[kind][3]-.01,depth+extension+(t.kind==='luda'?.064:t.kind==='soldier'?.028:0))
    h.aim={id:t.id,kind,timing,gap,point:null,ground:!!t.knockdown}
  }
  if(!timing||!timing[0])this.emit('whoosh',{kind,charge:h.charge})
 }
 bounds(a){
  const box=areas[this.phase]
  if(!box)return
  if(this.environment==='temple')separate(a,furnace,1.04)
  a.x=clamp(a.x,box[0],box[1]);a.z=clamp(a.z,box[2],box[3])
  // Trim the corners that intersect the pine and the retaining stones.
  // A fight may end here, so the next step must still have ground under it.
  if((this.phase==='scouts'||this.phase==='help')&&!clear(a.x,-a.z)){
    if(a.z> -30)a.z=-28.34
    else if(a.x<4.5)while(a.x<4.5&&!clear(a.x,-a.z))a.x+=.01
  }
 }
 wakeRear(a){
   const h=this.hero,blue=this.actors.find(b=>b.kind==='blue')
   // Land on the open flank. Keep the far strike in camera even when
   // the sword fight has crossed to the other side of the gate.
   let best=-Infinity
   for(const x of [-7.34,-4.2])for(const z of [-40.15,-42,-44,-46,-47.85]){
     const p={x,z},d=dist(h,p),apart=dist(blue,p)
     const score=-Math.abs(d-4.1)+Math.min(apart,4.7)*.58-dist(a,p)*.14
     if(score>best){a.landing=p;best=score}
   }
   a.flag='joining';waiting(a,'wakeStone',1.25)
   this.emit('stoneWake',{god:a.kind,x:a.x,y:a.y,z:a.z})
 }
 rearLanding(a){
   const v=clamp((a.t-.32)/.66)
   a.x=mix(-10,a.landing.x,v);a.z=mix(-39.5,a.landing.z,v)
   a.y=9.72-.72*v+2.04*v*(1-v)
   a.yaw=PI/2+turn(PI/2,look(a.landing,this.hero))*smooth(v/.82)
   if(v===1&&!a.landed){
     a.landed=true
     this.emit('stoneLand',{god:a.kind,x:a.x,y:a.y,z:a.z})
   }
   if(a.t>=a.duration){
     a.flag='enemy';waiting(a,'idle');a.cooldown=.12
   }
 }
 endStatue(a,kind){
   // Close only along the line of the actual blow. If the hero is against
   // a wall, take up the remaining distance with the statue instead.
   const h=this.hero,yaw=look(h,a),[gap,x,y,z]=finishPoints[kind]
   const pressed=ahead({...h,yaw},Math.max(dist(h,a),gap))
   this.bounds(pressed)
   const end=ahead({...pressed,yaw},-gap)
   this.bounds(end)
   const origin={...ahead({...end,yaw},gap),y:a.y}
   const point=ahead({...ahead({...end,yaw},z),yaw:yaw+Math.PI/2},x)
   a.lastStrike=kind;waiting(a,'shatter',.7)
   // The low insert isolates the last statue. The fallen guardian can
   // otherwise lie between the lens and the contact in a corner.
   this.actors=[a]
   h.finish={kind,god:a.kind,t:0,a,yaw,start:{x:h.x,z:h.z,yaw:h.yaw},end,
     from:{x:a.x,z:a.z,yaw:a.yaw},origin,point:{...point,y:h.y+y}}
   h.speed=0;this.lag=0
   this.emit('shatter',{...h.finish.point,origin,yaw,god:a.kind,kind})
   this.go('ink')
 }
 finishBlow(dt){
   // Real time advances during the hold. The animation clock and every
   // particle share one frozen sample, including the hand or sole in contact.
   const h=this.hero,f=h.finish,a=f.a
   this.elapsed+=dt
   const t=this.elapsed<.2?this.elapsed*.8:.16+Math.max(0,this.elapsed-.82)
   this.time+=t-f.t;f.t=a.t=t
   const q=smooth(t/.16)
   for(const [actor,from,to,angle] of [[h,f.start,f.end,f.yaw],[a,f.from,f.origin,f.yaw+PI]]){
     actor.x=mix(from.x,to.x,q);actor.z=mix(from.z,to.z,q)
     actor.yaw=from.yaw+turn(from.yaw,angle)*q
   }
   if(t>=a.duration){place(h,{x:-7.05,z:-44});this.go('ram')}
 }
 takeStaff(){
   const h=this.hero,a=this.rival,yaw=look(h,a)
   a.flag='rival';h.yaw=yaw;a.yaw=yaw+PI
   waiting(h,'guard',1.28);waiting(a,'guard',1.28)
   // Preserve the approach direction even at the edge of the field.
   // Translate both people by the same correction to fit the locked pose.
   const [xmin,xmax,zmin,zmax]=areas.duel
   const step=ahead(h,(dist(h,a)-1.21)*.55)
   const point=ahead({...step,yaw},1.21)
   const dx=clamp(0,xmin-Math.min(step.x,point.x),xmax-Math.max(step.x,point.x))
   const dz=clamp(0,zmin-Math.min(step.z,point.z),zmax-Math.max(step.z,point.z))
   this.clinch={from:{x:h.x,z:h.z},opposite:{x:a.x,z:a.z},
     step:{x:step.x+dx,z:step.z+dz},point:{x:point.x+dx,z:point.z+dz}}
   h.bind=a.bind=staffPose(h,a,0)
 }
 contestStaff(dt){
   const t=this.elapsed,h=this.hero,a=this.rival,c=this.clinch
   a.t+=dt
   if(t<=.45){
     const u=smooth(t/.375)
     for(const [actor,from,to] of [[h,c.from,c.step],[a,c.opposite,c.point]]){
       actor.x=mix(from.x,to.x,u);actor.z=mix(from.z,to.z,u)
     }
   }
   if(!this.disarmed)h.bind=a.bind=staffPose(h,a,t)
   if(t>=.4&&this.beat===0){
     this.beat=1;this.lag=.048;this.emit('clasp',{...h.bind.center})
   }
   if(t>=.685&&this.beat===1){
     this.beat=2;this.emit('brace',{...ahead(h,.12),y:h.y})
   }
   if(t>=1.07&&!this.disarmed){
     this.disarmed=true;a.unarmed=true;a.disarmReady=false;a.ready=a.reply=a.brokenStaff=false;a.exposed=a.answer=0;a.hp=a.max=350
     this.emit('disarm',{...h.bind.center,axis:h.bind.axis,yaw:h.yaw})
     this.staffDrop=this.time+.88
     waiting(a,'hit',.64)
   }
   if(t>1.12){
     // Split the recoil when a wall prevents the officer stepping back.
     const retreat=1.18*smooth((t-1.12)/.48)
     place(a,ahead({...c.point,yaw:h.yaw},retreat))
     this.bounds(a)
     const rest=1.21+retreat-dist(c.step,a)
     place(h,ahead({...c.step,yaw:h.yaw},-Math.max(0,rest)))
     this.bounds(h)
   }
   if(t>=1.75){waiting(a,'idle');this.clinch=null;this.go('duel')}
 }
 knockDown(a,kind){
   const h=this.hero,yaw=look(h,a)
   const landing=ahead({...a,yaw},kind==='drive'||kind==='kick'?.91:.58)
   this.bounds(landing)
   // As the officer turns and falls, stride round to his shoulders.
   // Pick the open side of the pair before either actor starts to move.
   let best=Infinity
   for(const side of [1,-1]){
     const endYaw=yaw+side*1.31
     const seat=ahead({...landing,yaw:endYaw},-1.22)
     const end={...seat};this.bounds(end)
     const cost=dist(seat,end)*5+dist(end,h)*.1
     if(cost>=best)continue
     best=cost
     const dst=ahead({...end,yaw:endYaw},1.22)
     this.duelFinish={a,side,from:{x:a.x,z:a.z,yaw:a.yaw},dst,end,endYaw,
       start:{x:h.x,z:h.z,yaw:h.yaw},exit:look(dst,h),radius:dist(dst,h),
       duration:.35+clamp(dist(h,end)/2.95,.63,1.14),time:0}
   }
   this.buffer=null;this.lock=null;a.lastStrike=kind
   waiting(a,'fall',.72)
 }
 closeDistance(dt){
   const f=this.duelFinish,h=this.hero,{a,from,dst}=f
   f.time+=dt
   const t=f.time,q=smooth(t/.57)
   a.t=Math.min(t,a.duration)
   a.x=mix(from.x,dst.x,q);a.z=mix(from.z,dst.z,q)
   a.yaw=from.yaw+turn(from.yaw,f.endYaw)*smooth((t-.04)/.57)
   if(t>.53&&!f.landed){
     f.landed=true
     this.emit('thud',{...dst,y:a.y,kind:'armor'})
   }
   if(t<=.33)return
   if(h.action!=='walk')waiting(h,'walk',.78)
   const u=smooth((t-.33)/(f.duration-.33))
   const arc=turn(f.exit,f.endYaw+PI)
   const angle=f.exit+arc*u
   const r=mix(f.radius,1.22,u)+.14*Math.sin(PI*u)
   const prev={x:h.x,z:h.z}
   place(h,ahead({...dst,yaw:angle},r));this.bounds(h)
   h.yaw=f.start.yaw+turn(f.start.yaw,f.endYaw)*u
   h.speed=dt?dist(h,prev)/dt:0
   if(t>=f.duration){place(h,f.end);h.yaw=a.yaw=f.endYaw;this.go('seize')}
 }
 impact(a,power,kind){
  const h=this.hero
  const god=['red','blue'].includes(a.kind)
  const light=a.kind==='monk'||a.kind==='soldier'
  const broken=light&&guardStrike(this,a,kind)
  if(broken&&kind!=='kick')return
  const officer=a.kind==='luda'
  const brace=!!a.pushGuard
  if((officer&&a.disarmReady)||(kind!=='kick'&&a.action==='guard'&&(brace||officer))){
    const point={...ahead(a,god?.86:.51),y:a.y+(god?1.42:a.unarmed?1.49:1.26)}
    if(h.aim?.id===a.id){h.aim.point=point;h.aim.at=h.t}
    this.emit('block',{...point,targetKind:a.kind,kind,brace})
    this.lag=.055
    // During the lift an incoming fist can be stopped, but an already
    // committed blow must not trigger a counter before the bar is visible.
    if(brace&&a.t>=.15){
      // One blocked strike, one answer. The sender cannot move the
      // contact sideways by turning or switching lock during the push.
      a.yaw=look(a,h);a.moment=.5
      a.advance=clamp(dist(a,h)-(god?1.70:1.30),0,god?.62:.54)
      a.contact=this.time
      waiting(a,'shove',.68)
    }else a.blockAt=a.t
    return
  }
  // Finish a charge already started in the opening, even if the statue
  // straightens while the fist is on its way. A new swing gets no grace.
  const punish=god&&h.charge>=holdThreshold&&h.chargeTarget===a.id&&h.loadedAt<a.exposed&&this.time<=a.exposed+.68
  const damage=god&&!brace&&!a.deflected&&!punish?Math.round(power*.5):power
  const before=a.hp,grounded=a.knockdown
  a.hp=Math.max(officer&&!a.unarmed?a.max/2:0,a.hp-damage)
  if(a.kind==='blue'&&!a.secondPhase&&a.hp<a.max/2){
    // Change only the next attack. Never replace a tell mid-swing.
    a.secondPhase=true;a.sequence=0
    const red=this.actors.find(b=>b.kind==='red'&&b.flag==='statue')
    if(red)this.wakeRear(red)
  }
  if(broken&&a.hp)return
  if(light&&chain.includes(kind))h.linked=true
  if(!broken)this.hits++
  this.lag=({punch:.048,hook:.055,stamp:.061,drive:.104})[kind]??.087
  const contact=god?{...ahead({...a,yaw:look(a,h)},.48),y:a.y+(kind==='stamp'?.18:kind==='kick'?.89:1.58),yaw:h.yaw}:contactPoint(h,a,kind)
  if(h.aim?.id===a.id){h.aim.point=contact;h.aim.at=h.t}
  this.emit('hit',{...contact,kind,power:before-a.hp,charge:h.charge,floor:a.y,targetKind:a.kind,stone:god,god:god?a.kind:null})
  a.lastStrike=kind;a.lastPower=h.charge
  a.push=({kick:2.25,swing:1.42,hook:.4,stamp:.19,drive:1.74+1.36*h.charge})[kind]??.59
  a.pushYaw=look(h,a)+(a.kind==='monk'?(kind==='swing'?-.29:kind==='hook'?-.21:0):0)
  // Contact is the last sample before hit stop. Start the reaction on
  // the next simulation tick so the camera can see the two bodies touch.
  a.contact=this.time
  if(a.kind==='soldier'){a.order=a.lunge=null;a.lift=0}
  if(a.hp===0){
   this.lock=null
   if(this.phase.startsWith('court')){
     this.defeated.push(a)
     const count=this.defeated.length
     this.emit('monkDown',{id:a.id,count,phase:this.phase})
     if(!this.foes.length){
       this.buffer=null
       a.flag='captured';this.prisoner=a;waiting(a,'hit',.48);a.unarmed=true
       return
     }
   }
   if(a.kind==='soldier'){this.kills++;this.dust=.06+.94*this.kills/6;this.emit('sand',{x:a.x,z:a.z,y:a.y})}
   a.flag='body'
   if(god&&!this.foes.length&&!this.actors.some(b=>b.flag==='joining')){this.endStatue(a,kind);return}
   if(a.kind==='luda'){this.knockDown(a,kind);return}
   if(grounded){
     // Continue the fall through a fifth hit. Never pop up just to fall again.
     a.knockdown=false
     if(a.action!=='fall')waiting(a,'down')
     return
   }
   waiting(a,'fall',.59)
   if(a.kind==='monk')a.push=({kick:2.49,swing:1.73+.45*h.charge,punch:1.36,hook:1.54,stamp:.74,drive:2.22+.58*h.charge})[kind]
   else a.push=god?.42:Math.max(2.26,a.push)
   if(god)this.emit('crack',{x:a.x,y:10.5,z:a.z})
  }else{
    if(god&&!brace){a.push=0;return}
    if(officer&&!a.unarmed&&a.hp<=a.max/2){
      a.disarmReady=true;a.cooldown=.25;a.retreatUntil=0
      this.emit('disarmReady',{id:a.id})
      waiting(a,'guard',.55)
      return
    }
    if(brace||officer&&a.action==='guard'){
      a.exposed=this.time+1.72;a.push=god?0:.085;a.ready=a.reply=false
      if(god)a.deflected=true
      else {a.brokenStaff=true;a.openHits=0}
      a.cooldown=1.8;a.retreatUntil=0
      this.emit('breakGuard',{...contact,targetKind:a.kind,god:god?a.kind:null,kind,brace})
      waiting(a,'stagger',1.72)
      a.guardBroken=brace
      return
    }
    a.pull=null
    if(light){
      if(grounded)return
      if(a.kind==='soldier'&&kind==='kick'&&a.action==='stagger'){
        a.push=0
        return
      }
      if(kind==='drive'){
        // Follow-through puts a surviving soldier on his back, still targetable.
        a.knockdown=true;a.push=.18;a.exposed=this.time+1.68
        waiting(a,'fall',.78)
        this.emit('knockdown',{id:a.id,kind:a.kind})
        return
      }
      const lightLink=chain.includes(kind)&&h.charge<holdThreshold
      if(lightLink){
        a.push=.034
        // Each landed link keeps this opponent committed through the next
        // valid input. Other enemies still have their own initiative.
        a.exposed=this.time+1.27
      }else if(kind==='kick'&&a.exposed>this.time)a.push=.13
      a.cooldown=.48
      waiting(a,'hit',lightLink?.48:.36)
      return
    }
    // A short opening lets the player cash in the parry or kick. When it
    // closes, alternate the staff guard with a diagonal countering step.
    const opening=a.exposed>this.time
    if(kind!=='kick'&&kind!=='drive'&&kind!=='swing')a.push*=.2
    if(kind==='kick'&&opening)a.push=.13
    waiting(a,'hit',.34);a.cooldown=.46
    a.answer=(a.answer??0)+1
    if(opening&&++a.openHits===1&&kind!=='swing'&&kind!=='drive'){
      // Leave a second link after a clean opening. A kick cannot loop
      // straight into a fresh guard before the officer has answered.
      a.ready=a.reply=false
      a.cooldown=Math.max(.64,a.exposed-this.time)
    }else{
      a.exposed=0
      a.ready=!a.brokenStaff&&(!a.unarmed||a.answer%3===1)
      a.reply=!a.ready
      if(a.brokenStaff)a.guardedAt=a.sequence
    }
  }
 }
 connect(kind){
  syncGuard(this)
  const h=this.hero
  if(this.phase==='learn'){
    if(this.lessonStep===this.beat){
     if(kind==='stamp')this.emit('stamp',{...ahead(h,.27),y:h.y,yaw:h.yaw,floor:h.y,heavy:h.charge>=holdThreshold})
    }
    return
  }
  const [, ,base,reach]=skills[kind]
  const charged=h.charge>=holdThreshold
  const min=kind==='swing'?skills[chain[h.combo]][2]:base
  const max=({stamp:20,drive:40})[kind]??base
  const power=h.repeatKick?4:charged?Math.round(mix(min,max,h.charge)):base
  const stomp=kind==='stamp',wide=stomp&&h.charge>=holdThreshold
  if(stomp)this.emit('stamp',{...ahead(h,.27),y:h.y,yaw:h.yaw,floor:h.y,heavy:wide})
  let struck=0
  for(const a of this.foes.sort((a,b)=>Number(b.id===this.lock)-Number(a.id===this.lock)||dist(h,a)-dist(h,b))){
   if(h.forced&&a.id!==h.chargeTarget)continue
   const d=dist(h,a), margin=['red','blue'].includes(a.kind)?.51:0
   if(d>reach+margin+(wide?.43:0)||(!wide&&Math.cos(look(h,a)-h.yaw)<(kind==='swing'?-.16:.08)))continue
   this.impact(a,struck?Math.round(power*.5):power,kind)
   struck++
   if(this.prisoner||(!wide&&kind!=='swing')||struck>=3)break
  }
 }
 gather(a){
   const h=this.hero,crash=this.foes.length===0
   const facing=look(h,a)
   const pivot=ahead({...h,yaw:facing},clamp(dist(h,a)-.93,0,.28))
   this.bounds(pivot)
   // Lean away from the vessel before turning a close grab into a throw.
   separate(pivot,furnace,crash?2.54:1.73)
   const lane=throwLane(pivot,this.thrown,crash)
   a.slot=lane.slot
   a.flight={...lane,finish:this.phase==='court2'&&crash}
   h.pivot={start:{x:h.x,z:h.z},pivot,foe:{x:a.x,z:a.z},yaw:h.yaw,facing,exit:look(pivot,lane.dst)}
   h.combo=h.speed=0
   waiting(h,'throw',.91)
   // A monk in the path of a flung body should flinch and give way.
   // Freeze the chosen line once, so the others don't jitter as we turn.
   const x=Math.sin(h.pivot.exit),z=Math.cos(h.pivot.exit)
   for(const b of this.foes){
     const dx=b.x-pivot.x,dz=b.z-pivot.z
     const depth=dx*x+dz*z,side=dx*z-dz*x
     if(depth<-.12||depth>dist(pivot,lane.dst)+.65||Math.abs(side)>1.36)continue
     const n=(side>=0?1:-1)*1.58-side
     const to={x:b.x+n*z,z:b.z-n*x}
     this.bounds(to)
     b.evade={...to,until:this.time+1.12}
     b.cooldown=.93
     waiting(b,'walk',.61)
   }
 }
 carry(a){
   const h=this.hero,p=h.pivot,t=Math.min(h.t,.52)
   h.t=t
   const reach=smooth(t/.16),sweep=smooth((t-.16)/.36)
   h.x=mix(p.start.x,p.pivot.x,reach);h.z=mix(p.start.z,p.pivot.z,reach)
   h.yaw=p.yaw+turn(p.yaw,p.facing)*reach+turn(p.facing,p.exit)*sweep
   const lift=smooth((t-.16)/.26)
   const grip=ahead(h,.91-.46*lift+.48*smooth((t-.4)/.12))
   a.x=mix(p.foe.x,grip.x,reach);a.z=mix(p.foe.z,grip.z,reach)
   a.yaw=h.yaw+PI;a.y=h.y+lift*1.23
   if(a.action!=='carry'&&t>=.16){
     waiting(a,'carry',.52);this.emit('grip')
   }
   a.t=t
   if(t>=.52)this.toss(a)
 }
 toss(a){
   const f=a.flight
   f.start={x:a.x,z:a.z,y:a.y};f.yaw=a.yaw
   const d=dist(f.start,f.dst)
   const time=f.crash?clamp(.18+d*.09,.205,.9):clamp(.43+d*.057,.51,.99)
   // Solve the vertical velocity for a single descending contact. The
   // shorter throw to the eave should not balloon over a nearby opponent.
   f.vy=(f.dst.y-a.y)/time+4.905*time
   a.flag='body';a.contact=this.time;waiting(a,'fly',time)
   this.throws++;this.thrown.push(a);this.prisoner=null;this.emit('toss')
 }
 bodies(dt){
  for(const a of this.actors){
   if(a.flag==='enemy'||a.flag==='captured'||a.flag==='statue'||a.contact===this.time)continue
   a.t+=dt;const u=clamp(a.t/a.duration)
   if(a.flag==='joining'){this.rearLanding(a);continue}
   if(a.action==='fall'||a.action==='hit'){
    if(a.push){const d=a.push*Math.exp(-6*a.t)*dt*6;place(a,{x:a.x+Math.sin(a.pushYaw)*d,z:a.z+Math.cos(a.pushYaw)*d});this.bounds(a)}
    if(this.phase==='scouts'||this.phase==='help'){
      // Leave enough flagstone for the next man's supporting palm.
      for(const b of this.actors)if(b!==a&&['fall','rise','run'].includes(b.action)&&dist(a,b)<1){
        const d=dist(a,b)
        separate(a,b,Math.min(1,d+3.6*dt))
        this.bounds(a)
      }
    }
    if(u>=1){
      if(a.kind==='monk'&&this.phase.startsWith('court')){
        a.unarmed=true;waiting(a,'roll',1.12+.13*(a.id%4))
        this.emit('thud',{x:a.x,y:a.y,z:a.z,kind:'ground'})
      }else waiting(a,['scouts','help'].includes(this.phase)?'rise':'down',1.02)
    }
   }else if(a.action==='rise'&&u>=1){
    a.flag='running';waiting(a,'run',.6)
    // Two parallel tracks round the corner. A man on the inside makes
    // the turn first, while the outside man has an extra stride to go.
    const lane=a.renderSlot==null?14.57:14+(a.trailSlot%2?.61:-.61)
    a.escape=[{x:lane,z:-35.13},{x:lane,z:-37},{x:lane,z:-42.65}]
    if(a.x<11.95)a.escape.unshift({x:12.14,z:lane<14?-34.52:-33.04})
    this.emit('scramble',{x:a.x,y:a.y,z:a.z})
   }
   else if(a.flag==='running'){
    // Corner guides are not destinations. If another man pushes us
    // past one, take the next bearing instead of doubling back into him.
    while(a.escape.length>1&&a.escape[0].z> -37&&
      (dist(a,a.escape[0])<.47||a.z< -35.04||a.escape[0].x===12.14&&a.x>12.12))a.escape.shift()
    const end=a.escape[0]
    const haste=smooth((a.t-.41)/.31)
    face(a,look(a,end),dt*mix(.33,1,haste))
    const pace=mix(1.92+.57*Math.sin(a.t*19),5.1,haste)
    // A runner escaping from the far side can catch a nearer man
    // before the latter has even stood. Shorten the stride on approach.
    let advance=pace*dt
    for(const b of this.actors)if(b!==a&&(b.flag==='running'||b.action==='rise')){
      const gap=dist(a,b)
      if(gap>1.62||Math.cos(look(a,b)-look(a,end))<.48)continue
      const priority=b.action==='rise'||(a.z< -35?b.z<a.z:b.x-b.z>a.x-a.z)
      if(priority)advance*=clamp((gap-.87)/.63,.24,1)
    }
    if(move(a,end.x,end.z,advance)){
      a.escape.shift();if(!a.escape.length)a.flag='gone'
    }
    if(a.z> -36.45)for(const b of this.actors){
      if(b===a||!(b.flag==='running'||b.action==='rise'))continue
      const d=dist(a,b)
      if(d<.90)separate(a,b,Math.min(.9,d+5.5*dt))
    }
    a.y=3+clamp((-a.z-37)/4)*1.5
   }else if(a.flag==='arrival'){
    const landing=13.38
    // A player at the foot of the steps must not draw the reserve into
    // the scrum before a place opens. Wait on the stairs without snapping.
    if(a.trailSlot===2&&dist(a,this.hero)<3.95&&
       this.actors.filter(b=>b.flag==='enemy'||b.flag==='arrival').length===3){
      if(dist(a,this.hero)<3.82){
        if(a.action!=='walk')waiting(a,'walk',.92)
        a.z-=dt*2.34
        a.y=3+clamp((-a.z-37)/4)*1.5
      }else if(a.action!=='idle')waiting(a,'idle')
      face(a,look(a,this.hero),dt)
      continue
    }
    if(a.action==='idle')waiting(a,'walk',.92)
    if(a.x<landing){
      a.x=Math.min(landing,a.x+dt*2.72)
      face(a,PI*.5*smooth((landing-a.x)/.84),dt)
    }else{
      a.z=Math.min(-34.9,a.z+dt*2.72)
      face(a,0,dt)
    }
    a.y=3+clamp((-a.z-37)/4)*1.5
    if(a.z>=-34.9){
      a.flag='enemy';a.cooldown=.22+a.trailSlot*.19
      waiting(a,'walk',.8)
      this.emit('join',{x:a.x,y:a.y,z:a.z})
    }
   }else if(a.action==='fly'){
    const f=a.flight
    const dst=f.dst
    a.x=mix(f.start.x,dst.x,u);a.z=mix(f.start.z,dst.z,u)
    a.yaw=f.yaw+turn(f.yaw,look(furnace,f.crash?f.dst:f.end))*smooth(u)
    const t=u*a.duration
    a.y=f.start.y+t*(f.vy-4.905*t)
    // The plinth can block a sidestep. Resolve the last bit of clearance
    // against the descending body, leaving the airborne trajectory intact.
    if(!f.crash&&a.y<10.74)for(const b of this.foes){
      if(dist(b,a)>.78)continue
      separate(b,a,.8);this.bounds(b)
      if(b.evade){b.evade.x=b.x;b.evade.z=b.z}
    }
    if(u>=1){
      if(f.crash){
        this.smoke=f.finish?1:.49
        this.ring={time:this.time,...f.normal}
        this.emit('bronze',{...dst});this.lag=.09
      }else this.emit('thud',{...dst,kind:'ground'})
      waiting(a,'roll',1.33)
      if(f.finish){
        this.go('drums');return
      }
    }
   }else if(a.action==='roll'&&a.flight){
    const f=a.flight
    if(f.crash&&!f.landed){
      const u=clamp(a.t/.61),q=1-(1-u)**1.5
      const angle=look(furnace,f.dst),r=mix(dist(furnace,f.dst),dist(furnace,f.end),q)
      const yaw=angle+turn(angle,look(furnace,f.end))*smooth(u)
      a.x=furnace.x+Math.sin(yaw)*r;a.z=furnace.z+Math.cos(yaw)*r
      a.y=mix(f.dst.y,9,u)+1.825*u*(1-u)
      if(u===1){f.landed=true;this.emit('thud',{...f.end,kind:'ground'})}
    }
   }
  }
  this.actors=this.actors.filter(a=>a.flag!=='gone')
 }

 shove(a,h,dt){
   const god=a.kind==='red',u=a.t/a.duration
   const drive=p=>smooth((p-.18)/(a.moment-.18))
   const step=a.advance*(drive(u)-drive(u-dt/a.duration))
   if(step>0){place(a,ahead(a,step));this.bounds(a)}
   if(!a.struck&&u>=a.moment){
     a.struck=true
     const d=dist(a,h),front=Math.cos(look(a,h)-a.yaw)
     if(front>.55&&d<=(god?1.98:1.54)){
       // The first blow has already stopped on the shaft. Its recovery,
       // including queued inputs, ends here. No second attack has begun.
       this.buffer=null;this.chargeHeld=false;this.guardAt=-Infinity
       h.aim=h.parry=null;h.burst=h.forced=h.miss=h.linked=false
       h.combo=h.charge=h.until=h.speed=h.forward=h.lateral=0
       h.yaw=look(h,a);h.strain=Math.min(100,h.strain+20)
       h.impactT=0;h.impactHigh=true;h.impactProtected=false;h.impactSide=1
       waiting(h,'topple',1.27)
       this.emit('hurt',{...ahead(h,.26),y:h.y+1.25,yaw:a.yaw,id:a.id,by:a.kind,kind:'shove',high:true,protected:false})
       this.lag=.082
     }
   }
   if(u>=1){
     waiting(a,'idle');a.cooldown=.86
   }
 }
 guardianStep(a,h,d,dt){
   const other=this.foes.find(b=>b!==a)
   const rear=a.kind==='red',busy=h.action==='topple'||(other?.action==='attack'&&!other.struck)
   const ready=a.cooldown<=0&&!busy&&other?.action!=='shove'&&!other?.pushGuard
   a.yaw=look(a,h)
   if(!rear&&(other?.action==='shove'||h.action==='topple')){
     // Leave the landing clear instead of walking into the falling man.
     if(d<2.86){
       if(a.action!=='walk')waiting(a,'walk',.8)
       place(a,ahead(a,-Math.min(2.86-d,dt*1.83)))
     }else if(a.action!=='idle')waiting(a,'idle')
     return
   }
   // Honour a charged punish that started within a parry window.
   if(rear&&h.chargeTarget===a.id&&h.loadedAt<a.exposed&&this.time<=a.exposed+.68&&
      (h.action==='charge'||skills[h.action]&&!h.struck&&h.charge>=holdThreshold))return
   // One close defence between overhead blows. After it he must make
   // room to swing the parasol again, even if the player keeps chasing.
   if(rear&&d<=2.48&&!a.bracedSinceSlam&&!busy){
     a.bracedSinceSlam=true;a.backing=0;a.lane=null
     braceWeapon(a,h,1.12)
     return
   }
   if(rear&&(d<3.53||other&&dist(a,other)<2.75)){
     // Pick a lane for the full sidestep, so a wall cannot force the
     // rear guardian to keep shuffling in place on top of the player.
     if(!a.lane||dist(a.lane,a)<.08){
       let score=-Infinity
       for(let i=0;i<16;i++){
         const p=ahead({...a,yaw:i*PI/8},3.2);this.bounds(p)
         const spread=other?Math.min(3.65,dist(p,other)):0
         const side=dist(a,p),angle=Math.cos(look(a,p)-a.yaw)
         const room=Math.min(-2.85-p.x,p.x+7.94,-39-p.z,p.z+49)
         const value=-Math.abs(dist(p,h)-4.12)+.35*spread+.25*side+.38*room-3*Math.max(0,angle-.5)
         if(value>score){a.lane=p;score=value}
       }
     }
     if(a.action!=='walk')waiting(a,'walk',.8)
     move(a,a.lane.x,a.lane.z,dt*2.72)
     a.backing=(a.backing||0)+dt
     if(!ready||d<3.25&&a.backing<1.48)return
   }
   const pattern=a.secondPhase?pairedSword:soloSword
   const next=rear?'chop':pattern[a.sequence%pattern.length]
   const moveData=rear?gods.red:swordMoves[next]
   if(d>moveData.start){
     if(a.action!=='walk')waiting(a,'walk',.8)
     move(a,h.x,h.z,(rear?1.65:2.13)*dt)
   }else if(ready){
     a.backing=0;a.lane=null;a.move=next
     a.moment=moveData.moment;a.reach=moveData.reach
     if(rear)a.bracedSinceSlam=false
     else a.sequence++
     if(next==='pierce')a.advance=clamp(d-2.11,0,.9)
     waiting(a,'attack',moveData.duration)
   }else if(!rear&&d>2.1){
     if(a.action!=='walk')waiting(a,'walk',.8)
     move(a,h.x,h.z,1.56*dt)
   }else if(a.action!=='idle')waiting(a,'idle')
 }
 enemies(dt){
  const h=this.hero
  tactics(this,dt)
  for(const a of this.foes){
   if(a.contact===this.time)continue
   a.t+=dt;a.cooldown-=dt
   const d=dist(a,h),god=['red','blue'].includes(a.kind),boss=a.kind==='luda'
   if(a.kind==='monk'){
     // Read the raised knee too late. The crossbar comes up over the ribs
     // and leaves the lower part of the robe exposed to the heel.
     a.highBlock=h.action==='kick'&&h.aim?.id===a.id&&d<2.2
       ?smooth((h.t-.134)/.147)*(1-smooth((h.t-.33)/.18)):0
   }
   if(a.evade){
     if(this.time<a.evade.until){
       const reached=move(a,a.evade.x,a.evade.z,dt*3.84)
       if(reached&&a.action!=='guard')waiting(a,'guard',.44)
       for(const b of this.foes)if(a!==b)separate(a,b,.94)
       separate(a,h,1.12);this.bounds(a);face(a,look(a,h),dt)
       continue
     }
     a.evade=null
   }
   if(a.knockdown){
     if(a.action==='fall'){
       place(a,ahead({...a,yaw:a.pushYaw},a.push*Math.exp(-a.t*7)*dt*7))
       this.bounds(a)
       if(a.t>=a.duration)waiting(a,'down',.38)
     }else if(a.action==='down'&&a.t>=a.duration)waiting(a,'rise',.52)
     else if(a.action==='rise'&&a.t>=a.duration){a.knockdown=false;waiting(a,'idle')}
     continue
   }
   if(a.action==='shove'){this.shove(a,h,dt);continue}
   if(a.pushGuard&&god){
     a.yaw=look(a,h)
     if(a.t>=a.duration)waiting(a,'idle')
     continue
   }
   if(boss&&a.action==='guard'){
     a.yaw=look(a,h)
     if(a.t>=a.duration){if(d>(a.unarmed?1.65:2.61))waiting(a,'walk');else officerAttack(a,h)}
     continue
   }
   if(a.action==='hit'||a.action==='stagger'){
     if(a.pull){
       const {x,z,goal}=a.pull,u=smooth(a.t/.145)
       a.x=mix(x,goal.x,u);a.z=mix(z,goal.z,u)
       if(u>=1)a.pull=null
     }else if(a.push){
       const step=a.push*Math.exp(-a.t*7)*dt*7
       place(a,{x:a.x+Math.sin(a.pushYaw)*step,z:a.z+Math.cos(a.pushYaw)*step})
     }
     this.bounds(a)
     if(a.t>=a.duration){
       a.deflected=false
       if(boss&&a.reply){
         a.reply=a.ready=false;a.cooldown=0
         a.retreatUntil=this.time+(a.unarmed?.54:.72)
         a.exit=exitStep(a,h)
         waiting(a,'walk',.55)
       }else if(boss&&a.ready){
         a.ready=false
         if(a.unarmed)waiting(a,'guard',.8)
         else braceWeapon(a,h,.98)
       }else waiting(a,'idle')
     }
     continue
   }
   if(a.kind==='soldier'){
     this.spearman(a,dt)
     if(!this.fighting)return
     continue
   }
   if(a.action==='attack'){
     const u=a.t/a.duration,moment=a.moment??.58
     const reach=boss?officerMoves[a.move][1]:a.reach??(a.move==='thrust'?2.78:2.62)
     if(boss&&!a.wind&&u>=(a.rush?.48:a.move==='drive'?.41:.30)){
       a.wind=true;this.emit('whoosh',{kind:a.move,by:'luda',rush:a.rush})
     }
     if(a.kind==='monk'&&u<.46&&d<2.27&&!(a.exposed>this.time)){
       // Carry the weapon back on its windup. Charging from outside
       // punching range needs an actual step, even against the patrol.
       place(a,ahead(a,-Math.min(dt*2.44,2.27-d)));this.bounds(a)
     }
     if(boss&&!a.unarmed&&u<.3&&d<reach-.23){
       place(a,ahead(a,-Math.min(dt*1.52,reach-.23-d)));this.bounds(a)
     }
     if(a.move==='pierce'&&u<.36&&d<2.38){
       // Give the blade room to come forward even after a close punish.
       const prev={x:a.x,z:a.z}
       place(a,ahead(a,-Math.min(1.08*dt,2.38-d)));this.bounds(a)
       a.advance=Math.min(.9,a.advance+dist(prev,a))
     }
     if(a.rush||a.move==='pierce'){
       forwardStep(a,h,u,dt,a.rush?.48:.39);this.bounds(a)
     }else if(boss&&a.unarmed){
       // Both boxers cover the same ground by contact and by recovery.
       // The officer's pose reaches contact at 58% of his clip.
       const timing=skills[a.move][1]
       const travel=p=>advanceFor(a.move,stride[a.move],p<=moment?p*timing/moment:
         timing+(p-moment)*(1-timing)/(1-moment),timing)
       const step=travel(u)-travel(Math.max(0,u-dt/a.duration))
       place(a,ahead(a,Math.max(0,Math.min(step,d-1.05))));this.bounds(a)
     }else if(a.move!=='cross'&&u>.32&&u<moment&&d>reach){
       place(a,ahead(a,Math.min(d-reach,1.32*dt)));this.bounds(a)
     }
     if(!a.struck&&u>=moment){
      a.struck=true
      const point=god&&ahead(a,a.kind==='red'?2.15:a.move==='pierce'?2.6:2.24)
      if(god)this.emit('deitySlam',{...point,y:a.y+(a.kind==='blue'?(a.move==='cross'?.78:1.04):0),yaw:a.yaw,reach:a.reach,god:a.kind,move:a.move})
      if(boss&&a.move==='stamp')this.emit('stamp',{...ahead(a,.41),y:a.y,heavy:true,by:'luda'})
      const facing=Math.cos(look(a,h)-a.yaw)
      const along=dist(a,h)*facing
      const onTarget=a.kind==='red'?along>=1.45&&along<=a.reach&&Math.abs(Math.sin(look(a,h)-a.yaw)*dist(a,h))<=.74:
        a.move==='pierce'?along>=1.15&&along<=reach&&Math.abs(Math.sin(look(a,h)-a.yaw)*dist(a,h))<=.54:
        a.move==='cross'?dist(a,h)<=reach&&facing>.12:
        god?dist(point,h)<1.06:
        boss?dist(a,h)<=reach&&facing>(a.move==='sweep'||a.move==='hook'?.23:a.move==='stamp'?-.2:.78)
        :dist(a,h)<=reach&&facing>.34
      if(onTarget){
        this.receive(a,{...ahead({...h,yaw:look(h,a)},.39),y:h.y+(a.move==='stamp'?.2:1.18),yaw:a.yaw})
        if(!this.fighting)return
      }
     }
     if(u>=1){
       if(boss&&a.unarmed&&!a.rush&&a.sequence%chain.length&&d<2.38)officerAttack(a,h)
       else {
         if(boss)a.orbitSide*=-1
         waiting(a,'idle',1.4);a.cooldown=boss?(a.unarmed?.64:.46):a.kind==='blue'?.45:.86
       }
     }
   }else if(a.kind==='monk'){
    monkStep(this,a,dt)
   }else if(god){
    this.guardianStep(a,h,d,dt)
   }else{
    a.yaw=look(a,h)
    const approach=a.unarmed?1.5:2.52
    if(a.exposed>this.time)continue
    if(a.approaching&&d<3.74){
      a.approaching=false
      if(d>2.8&&a.sequence===0&&!a.disarmReady)a.cooldown=.55
    }
    if(boss&&a.retreatUntil>this.time){
      if(d>(a.unarmed?2.45:3.11))circleOfficer(this,a,h,d,dt)
      else {
        a.orbiting=false
        if(move(a,a.exit.x,a.exit.z,dt*4.15))a.retreatUntil=0
      }
    }else if(!a.disarmReady&&a.cooldown>0&&d<4.4){
      circleOfficer(this,a,h,d,dt)
    }else if(a.unarmed&&a.cooldown<=0&&d>=2.24&&d<=4.6&&this.time>=a.nextRush){
      chargeDrive(a,h,d,this.time)
    }else if(d>approach){
     a.orbiting=false
     if(a.action!=='walk')waiting(a,'walk',.8)
     move(a,h.x,h.z,2.35*dt)
    }else if(boss&&a.cooldown<=0){
      if(!a.unarmed&&!a.disarmReady&&a.guardedAt!==a.sequence&&(d<1.94||a.sequence%3===1)){
        braceWeapon(a,h,.98)
      }else officerAttack(a,h)
    }
    else if(!a.unarmed&&d<approach-.22){
      if(a.action!=='walk')waiting(a,'walk',.8)
      place(a,ahead(a,-dt*1.74))
    }
    else if(a.action!=='idle')waiting(a,'idle',1.4)
   }
   for(const b of this.foes)if(a!==b)separate(a,b,god?1.68:.97)
   const reposition=a.kind==='red'&&a.action==='walk'&&a.lane
   separate(a,h,reposition?1.18:god?1.57:1.02);this.bounds(a)
   if(god&&!reposition&&dist(a,h)<1.55){
     separate(h,a,1.55);this.bounds(h)
   }
  }
 }
 combat(dt,input){
   const h=this.hero,learn=this.phase==='learn',t=this.target
   if(learn&&h.action==='postCharge'){
     this.heldFor=h.t;h.charge=clamp(h.t/h.duration)
     return
   }
   if(h.parry&&((h.parry.t+=dt)>.36||h.action!=='guard'))h.parry=null
   if(this.prisoner&&h.action!=='throw'){
    this.prisoner.t+=dt
    if(h.struck&&h.t>=h.duration*.65)this.gather(this.prisoner)
   }
   if(h.action==='throw'){
    if(this.prisoner)this.carry(this.prisoner)
    else{
     place(h,ahead({...h.pivot.pivot,yaw:h.yaw},.32*smooth((h.t-.52)/.3)))
     this.bounds(h)
    }
    if(h.t>=h.duration)waiting(h,'idle')
   }else if(h.action==='topple'){
    const u=h.t/h.duration,travel=p=>1.4*smooth(p/.38)
    place(h,ahead(h,travel(u-dt/h.duration)-travel(u)))
    this.bounds(h)
    if(!h.struck&&u>=.38){
      h.struck=true
      this.emit('thud',{...ahead(h,-.24),y:h.y,kind:'topple'})
    }
    if(u>=1)waiting(h,'idle')
   }else if(skills[h.action]){
    const name=h.action,[,timing,,,reach]=skills[name]
    const pace=learn&&lessonTiming[name]
    const u=pace?lessonClock(h.t,timing,pace):clamp(h.t/h.duration)
    if(pace){
      // Use the same clock for the root, the rig, the sleeve and the foot.
      h.lessonPose=u
      if(pace[0]&&h.t>=pace[0]&&h.t-dt<pace[0])this.emit('whoosh',{kind:name,charge:h.charge})
    }
    const aim=h.aim
    let forward=pace?reach*smooth(h.t/pace[1]):advanceFor(name,learn?reach:stride[name],u,timing)
    if(learn){
      const i=this.lessonStep
      if(this.freePractice){
        const step=forward-h.prev
        slide('learn',h,step*Math.sin(h.yaw),step*Math.cos(h.yaw))
        h.prev=forward
      }else if(i>=0){
        const a=practice[i],b=practice[i+1],k=forward/reach
        h.x=mix(a.x,b.x,k);h.z=mix(a.z,b.z,k)
        h.yaw=this.lessonFrom+turn(this.lessonFrom,lessonYaw[i])*smooth(h.t/Math.min(.18,pace[1]))
      }
    }else{
     // Loaded attacks step into the blow. A forced release keeps the same
     // physical stride for its charge but cannot steer or switch targets.
     const load=h.charge>=holdThreshold?h.charge:0
     const correction=2.6+load*1.7
     forward+=load*(name==='stamp'?.24:name==='drive'?.44:.39)*smooth(u/timing)
     const tracking=!h.forced&&t&&!h.struck&&(aim?.id===t.id||load&&h.chargeTarget===t.id)
     if(tracking){
       h.yaw+=clamp(turn(h.yaw,look(h,t)),-correction*dt,correction*dt)
       if(aim&&dist(h,t)<=skills[name][3])aim.point=contactPoint(h,t,name)
     }
     const gap=tracking&&aim?aim.gap:t&&gods[t.kind]?1.55:.97
     // If an opponent takes a step back or shoves us during startup,
     // keep the unused part of this stride, bounded by the foot speed.
     const n=Math.max(0,Math.min(forward-h.prev,t?dist(h,t)-gap:forward-h.prev,tracking?dt*6.7:Infinity))
     place(h,ahead(h,n));this.bounds(h)
     if(tracking&&u<timing)h.prev+=n
     else h.prev=forward
    }
    if(!h.struck&&u>=timing){
      h.struck=true;h.burst=false;const hits=this.hits
      this.connect(name)
      if(!learn&&name==='kick'&&this.hits===hits){
        h.miss=true;this.buffer=null
        this.emit('overstep',{x:h.x,y:h.y,z:h.z})
      }
      if(aim&&aim.at==null)h.aim=null
    }
    if(this.duelFinish||!learn&&!this.fighting)return
    // Keep the fist in recovery until the horizontal weapon has pushed
    // through. A buffered punch must not refresh burst on a caught arm.
    if(h.t>=(h.miss?.97:h.duration)&&!this.foes.some(a=>a.action==='shove'&&!a.struck)){
      if(learn&&this.lessonStep===this.beat){
        this.beat++
        this.emit('lesson',{kind:name,beat:this.beat})
        h.lessonPose=null
        h.lessonHold={kind:name,charge:h.charge,duration:h.duration,pose:timing}
      }
      h.miss=false
      // Resolve the next link only at recovery. A buffered press then
      // inherits the new link, while a held key cannot advance on its own.
      h.combo=learn?(this.beat<4?this.beat:0):h.charge<holdThreshold?(chain.indexOf(name)+1)%chain.length:0
      h.until=this.time+.72
      h.aim=null;waiting(h,'idle',2)
    }
   }else if(h.action==='hit'){
    if(h.t>=h.duration)waiting(h,'idle')
   }else{
    const charging=h.action==='charge'
    if(learn&&!charging)return this.practiceWalk(dt,input)
    if(!learn&&!charging&&this.time>h.until)h.combo=0
    if(charging){
     h.charge=clamp(h.t/.47)
     if(learn&&!this.freePractice)face(h,lessonYaw[5],dt*.63)
     if(h.t>=.135&&!h.struck){this.emit('wind');h.struck=true}
    }
    let vx=input.x,vz=input.z
    // Holding J alone never walks into range.
    const n=Math.hypot(vx,vz)
    const planted=charging&&h.combo===2&&h.t>.095
    const go=!learn&&!planted&&(vx||vz)
    if(t&&(!charging||t.id===h.chargeTarget)&&(this.lock||!go||charging||input.guard||dist(h,t)<3.62))face(h,look(h,t),dt)
    else if(go)face(h,Math.atan2(vx,vz),dt)
    else if(!t&&h.action==='idle'&&(this.phase==='scouts'||this.phase==='help')){
      const runner=this.actors.find(a=>a.flag==='running')
      if(runner)face(h,look(h,runner),dt*.28)
    }
    const forward=Math.sin(h.yaw)*vx+Math.cos(h.yaw)*vz
    const lateral=Math.cos(h.yaw)*vx-Math.sin(h.yaw)*vz
    const pace=mix(1.9,forward<0?1.6:2.6,Math.abs(forward)/Math.max(.001,n))
    const rate=go?(charging?1.3:input.guard?1.23:pace):0
    h.forward=rate*forward;h.lateral=rate*lateral;h.speed=rate*n
    if(!charging){
     const next=(!learn&&(input.guard||this.time-this.guardAt<=.225+1e-8))?'guard':go?'walk':'idle'
     if(h.action!==next)waiting(h,next,next==='guard'?.64:1.04)
    }
    if(go){
      h.x+=rate*dt*vx;h.z+=rate*dt*vz
      for(const a of this.foes)separate(h,a,gods[a.kind]?1.54:1.05)
      this.bounds(h)
    }
   }
   if(free(h)&&this.buffer){
     const b=this.buffer;this.buffer=null;this.press(b.key);if(b.released)this.release()
   }
   if(learn)return
   this.enemies(dt);if(!this.fighting)return
   this.bodies(dt);if(!this.fighting)return
   syncGuard(this)
   if(this.phase==='scouts'&&!this.foes.length){
     // Preserve the player's recovery and any buffered input across
     // the wave boundary. Nobody has to wait for the runners to vanish.
     const hero={...h},buffer=this.buffer
     this.go('help');Object.assign(h,hero);this.buffer=buffer
     return
   }
   if(this.foes.length||this.prisoner||this.actors.some(a=>a.flag==='arrival'||['fly','fall','rise','run'].includes(a.action)))return
   if(this.phase==='court1'&&(h.action==='throw'||this.ring&&this.time-this.ring.time<.61))return
   const next={help:'bend',court1:'court2',army1:'army2',army2:'rival'}[this.phase]
   if(next)this.go(next)
 }
 lockColumn(){
   const h=this.hero
   this.approaching=false
   h.lessonHold=null;h.charge=0
   h.yaw=lessonYaw[6];h.forward=h.lateral=h.speed=0
   waiting(h,'idle')
   this.beat=7;this.lock='column';this.buffer=null
   this.lockTime=this.time;this.emit('postLock',post)
 }
 practiceWalk(dt,input){
   if(this.beat>=7)return
   const h=this.hero
   if(input.free===true&&Math.hypot(input.x,input.z)>.08){
     this.approaching=false
     this.freePractice=true
     h.lessonHold=null
     this.walk(dt,input)
   }else if(this.approaching){
     const point=this.practiceTarget,goal=practice[6]
     const aim=point===goal&&dist(h,goal)<.52?lessonYaw[6]:look(h,point)
     face(h,aim,dt)
     if(h.action!=='walk')waiting(h,'walk',.79)
     h.speed=h.forward=2.8;h.lateral=0
     if(move(h,point.x,point.z,dt*h.speed)){
       if(point===goal)this.lockColumn()
       else this.practiceTarget=goal
     }
   }else if(h.action==='walk')this.walk(dt,{})
 }
 skipPractice(){
   if(!['drink','learn'].includes(this.phase))return
   if(this.phase==='drink')this.go('learn')
   else{
     if(this.beat>=6)return
     this.cancelHold();this.buffer=null;this.lock=null
     this.hero.speed=this.hero.combo=0;waiting(this.hero,'idle',2)
   }
   this.hero.practicing=false;this.hero.lessonHold=this.hero.lessonPose=null
   this.beat=6;this.lessonStep=-1
   if(!this.freePractice)Object.assign(this.hero,practice[6],{yaw:lessonYaw[6]})
 }
 leaveSeat(t,dt){
   const h=this.hero
   if(t>=4.32&&!this.beat){this.beat=1;this.emit('setJar',{...innPoint([-.006,-4.301]),y:.131})}
   if(t<drinking)return
   if(h.action!=='walk')waiting(h,'walk',1)
   // First step clears the stool. A short arc passes just inside the
   // near post and finishes facing outwards, ready for the first punch.
   const time=t-drinking
   const times=[0,.78,1.37,2.35]
   let i=time<times[1]?0:time<times[2]?1:2
   const a=walkOut[i],b=walkOut[i+1]
   const u=clamp((time-times[i])/(times[i+1]-times[i]))
   h.speed=dist(a,b)/(times[i+1]-times[i])
   h.x=mix(a.x,b.x,u);h.z=mix(a.z,b.z,u)
   const heading=look(a,b)
   face(h,mix(heading,lessonYaw[0],smooth((time-2)/.27)),dt*.37)
   if(time>=2.35)this.go('learn')
 }
 hillside(dt,manual=false){
   const h=this.hero
   if(!this.passing&&h.z<=-3){
     this.emit('woodStep',{distance:12})
     this.passing=1
   }
   const a=this.actors.find(a=>a.flag==='passer')
   if(a&&this.passing===1){waiting(a,'walk',1);this.passing=2}
   if(a&&this.passing===2){
     a.t+=dt
     const [x,z]=downTrail[a.pathIndex]
     face(a,Math.atan2(x-a.x,z-a.z),dt*.65)
     if(move(a,x,z,1.96*dt)){
       if(++a.pathIndex===downTrail.length)this.actors=this.actors.filter(b=>b!==a)
     }
     a.y=1.5*clamp((-a.z-6)/4)
     const d=dist(a,h)
     a.yielding=smooth((3.4-d)/2.4)
     if(a.t>a.foot){
       this.emit('woodStep',{distance:d,behind:a.z>h.z});a.foot+=.434
     }
   }
   if(h.z<=(manual?-13:-14)||this.actors.some(a=>a.flag==='sentry'&&a.descent>0)){
     for(const [i,[x,z]] of sentries.entries()){
       const a=this.actors.find(b=>b.flag==='sentry'&&b.trailSlot===i)
       const from=13.48+i*.95,top=-41.16-i*1.34
       const step=Math.min(1,(a.descent+=dt)/(5.15+.11*i))
       const edge= -35.23
       const ratio=(edge-top)/(edge-top+Math.hypot(from-x,z-edge))
       const v=clamp((step-ratio)/(1-ratio))
       const ox=a.x,oz=a.z
       a.x=mix(from,x,v);a.z=mix(top,edge,clamp(step/ratio))+(z-edge)*v
       a.y=3+1.5*clamp((-a.z-37)/4)
       const walking=Math.hypot(a.x-ox,a.z-oz)>.00001
       if(a.action!==(walking?'walk':'idle'))waiting(a,walking?'walk':'idle')
       face(a,walking?Math.atan2(a.x-ox,a.z-oz):look(a,h),dt*.65)
       a.t+=dt
     }
   }
 }
 closeGate(dt,input){
   const t=this.elapsed,h=this.hero
   const monks=this.actors.filter(a=>a.flag==='retreat')
   for(const a of monks){
     const u=t-a.leave
     a.yaw=PI/2-PI*smooth(u/.24)
     if(u>.16){
       if(a.action!=='run')waiting(a,'run',.62)
       a.x=a.fromX-4.3*(u-.16)
     }
     a.t+=dt
   }
   // The leaves swing inward two metres. The back of the last man
   // must clear both their sweep and the threshold before closing.
   if(this.shutAt===null&&monks.every(a=>a.x< -10.99)){
     this.shutAt=t;this.emit('shut')
   }
   if(this.shutAt!==null){
     const u=t-this.shutAt
     this.door=smooth(u/.52)
     if(u>=.52&&this.beat===0){this.beat=1;this.emit('door')}
     if(u>=.75&&this.beat===1){this.beat=2;this.emit('latch')}
   }
   if(this.node<this.path.length)this.follow(dt,input)
   else if(h.action!=='idle'){h.speed=0;waiting(h,'idle')}
   if(this.shutAt!==null&&t-this.shutAt>=.85){
     this.actors=this.actors.filter(a=>a.flag==='statue')
     const {node,path,travelled}=this,step={...h}
     this.go('ascent')
     Object.assign(this,{node,path,travelled});Object.assign(h,step)
   }
 }
 walk(dt,input){
   const h=this.hero,phase=this.phase
   const vx=input.x||0,vz=input.z||0,mag=Math.hypot(vx,vz)
   const startX=h.x,startZ=h.z
   if(mag>.08){
     const rate=2.8*dt/Math.max(mag,1)
     slide(phase,h,vx*rate,vz*rate)
   }
   const moved=Math.hypot(h.x-startX,h.z-startZ)
   h.speed=h.forward=dt?moved/dt:0;h.lateral=0
   this.travelled+=moved
   const walking=h.speed>.015
   if(walking)face(h,Math.atan2(h.x-startX,h.z-startZ),dt)
   const action=walking?'walk':'idle'
   if(h.action!==action)waiting(h,action,walking?.79:1)
 }
 roam(dt,input){
   const h=this.hero,phase=this.phase
   this.walk(dt,input)
   walkHeight(h)

   // Crossing a landing advances the story regardless of the path taken
   // there. Backtracking must not re-spawn a defeated patrol or open a gate.
   if(phase==='trail'){
     this.hillside(dt,true)
     if(h.z<=-28.15)this.go('scouts')
   }else if(phase==='bend'){
     if(h.z< -35)this.gateCast()
     if(h.z< -41&&h.x<=7.6)this.go('gate')
   }else if(phase==='ascent'){
     if(h.x<=-4.2&&Math.abs(h.z+44)<=2.15)this.go('awaken')
   }else if(phase==='enter'){
     const k=smooth((-h.x-9.21)/6.83)
     for(const a of this.actors){
       if(a.flag==='forming'){
         const x=a.mark.x-3.1*(1-k)
         const walking=x>a.x+1e-5
         if(a.action!==(walking?'walk':'idle'))waiting(a,walking?'walk':'idle')
         if(walking){a.x=x;a.z=a.mark.z-.32*(1-k)}
       }
       a.t+=dt
     }
     if(h.x<=-16.6)this.go('court1')
   }
 }
 follow(dt,input){
   if(input.free===true){this.roam(dt,input);return}
   if(this.phase==='ascent'&&this.node>=this.path.length){this.go('awaken');return}
   const h=this.hero,pt=this.path[this.node],old=this.path[this.node-1]
   if(this.phase==='trail')this.hillside(dt)
   if(this.phase==='bend'&&h.z< -35)this.gateCast()
   if(this.phase==='enter'){
     const k=smooth((-h.x-9.21)/6.83)
     for(const a of this.actors){
       if(a.flag==='forming'){
         const walking=input.forward&&k>0&&k<1
         if(a.action!==(walking?'walk':'idle'))waiting(a,walking?'walk':'idle')
         a.x=a.mark.x-3.1*(1-k);a.z=a.mark.z-.32*(1-k)
       }
       a.t+=dt
     }
   }
   const step=input.forward?dt*2.8:0
   if(!step){if(h.action!=='idle')waiting(h,'idle');h.speed=0;return}
   if(h.action!=='walk')waiting(h,'walk',.79)
   const next={x:pt[0],z:pt[2]}
   const d=dist(h,next)
   if(d>.01)face(h,look(h,next),dt)
   h.speed=h.forward=2.8;h.lateral=0;this.travelled+=Math.min(d,step)
   const arrived=move(h,next.x,next.z,step)
   h.y=mix(pt[1],old[1],clamp(dist(h,next)/Math.max(.01,Math.hypot(pt[0]-old[0],pt[2]-old[2]))))
   h.stair=stairAt(h,this.phase)
   h.slope=h.stair&&h.stair.d>=0&&h.stair.d<=h.stair.length?.375:0
   if(arrived&&++this.node>=this.path.length&&this.phase!=='gate')this.go({trail:'scouts',bend:'gate',ascent:'awaken',enter:'court1'}[this.phase])
 }
 step(dt,input={}){
   // Resolve every combat contact on the same clock, including spectator input.
   if(!this.fighting&&this.phase!=='struggle'){this.tick(dt,input);return}
   const slice=1/120
   this.remainder+=dt
   while(this.remainder>=slice-1e-9){
     this.remainder-=slice
     const controls=this.fighting&&input.spectate&&!this.lag?spectate(this):input
     this.tick(slice,controls)
     if(!this.fighting&&this.phase!=='struggle'){this.remainder=0;break}
   }
 }
 tick(dt,input){
   const h=this.hero
   const before=h.impactT
   h.impactT+=dt
   h.strain=Math.max(0,h.strain-12*Math.max(0,h.impactT-Math.max(2,before)))
   if(this.fighting&&!this.lag){
     if(input.guard&&!this.guardDown)this.press('guard')
     this.guardDown=!!input.guard
   }
   if(this.phase==='intro'||this.phase==='end')return
   if(this.phase==='final'&&this.hitAge!=null)this.hitAge+=dt
   if(this.lag>0){this.lag=Math.max(0,this.lag-dt);return}
   if(this.phase==='ink'){this.finishBlow(dt);return}
   if(this.phase==='awaken'&&!this.braced){if(this.elapsed>=5.9)return;dt=Math.min(dt,5.9-this.elapsed)}
   this.time+=dt;this.elapsed+=dt;h.t+=dt
   const t=this.elapsed
   if(this.staffDrop!=null&&this.time>=this.staffDrop){
     this.staffDrop=null;this.emit('staffLand')
   }
   if(this.duelFinish){this.closeDistance(dt);return}
   if(this.fighting||this.phase==='learn'){this.combat(dt,{x:0,z:0,...input});return}
   if(this.phase==='gate'){this.closeGate(dt,input);return}
   if(tracks.includes(this.phase)){this.follow(dt,input);return}
   switch(this.phase){
    case 'drink':this.leaveSeat(t,dt);break
    case 'break':{
     // The player has already wound up to 0.56 s in the 1.38 s clip.
     const plant=smooth(t/.24)
     h.yaw=mix(lessonYaw[6],PI-.24,plant)
     h.x=practice[6].x+.12*plant;h.z=practice[6].z-.382*plant
     if(t>=.24&&!this.beat){this.beat=1;this.emit('crack',post);this.lag=.093}
     this.broken=smooth((t-.24)/.88)
     if(t>1.38-.56){h.t=h.duration;if(t>1.36)this.go('trail')}
     break}
    case 'awaken':{
     const blue=this.actors.find(a=>a.kind==='blue')
     const walk=smooth(t/1.12),turning=smooth((t-2.51)/.66),back=smooth((t-6.36)/1.05)
     h.x=mix(this.approach.x,-7.54,walk)+2.05*back
     h.z=mix(this.approach.z,-44,walk)-2.68*smooth((t-4.21)/1.03)+2.68*back
     h.yaw=west+turning*(-1.05+.43*smooth((t-4.21)/1.03))*(1-back)
     const action=t<1.12?'walk':t<1.8?'punch':t<2.55?'hook':t<4.21?'taunt':t<5.24?'walk':t<5.78?'idle':t<6.36?'guard':t<7.4?'walk':'idle'
     if(h.action!==action)waiting(h,action,action==='taunt'?1.66:action==='guard'?.58:.69)
     h.speed=action==='walk'?3:0
     h.parry=action==='guard'?{kind:'chop',side:1,t:t-5.94,group:0}:null
     if(t>=[1.4,2.07,3.75,5.28,6.01,6.29,7.2][this.beat]){
       this.emit(['knock','knock','taunt','rumble','block','chip','rumble'][this.beat++],{x:-7.97,y:10.38,z:-47.08})
       if(this.beat===5)this.lag=.105
     }
     blue.challenge=t<7.41?t:0
     blue.yaw=PI/2-.64*turning*(1-smooth((t-6.58)/.82))
     for(const [i,a] of this.actors.entries()){
       if(a!==blue)continue
       const u=t-7.45-i*.10
       if(u<0)continue
       if(a.action==='statue'){
         waiting(a,'wakeStone',1.25)
         this.emit('stoneWake',{god:a.kind,x:a.x,y:a.y,z:a.z})
       }
       a.t=Math.min(1.25,u)
       const v=clamp((u-.32)/.66)
       a.x=mix(-10,-7.1,v);a.z=mix(-39.5-i*9,-41.2-i*5.6,v)
       a.y=9.72-.72*v+2.04*v*(1-v)
       a.yaw=mix(PI/2,look({x:-7.1,z:-41.2-i*5.6},h),smooth(v/.82))
       if(v===1&&!a.landed){
         a.landed=true
         this.emit('stoneLand',{god:a.kind,x:a.x,y:a.y,z:a.z})
       }
     }
     if(t>=8.8){h.yaw=west;this.go('gods')}
     break}
    case 'ram':
     h.x=-7.05+.24*smooth(t/.38)-1.033*clamp((t-.38)/.42)**1.68-.08*smooth((t-.8)/.08)-1.007*smooth((t-.88)/.47)
     if(t>=.8-1e-8&&!this.beat){this.beat=1;this.emit('door',{ram:true});this.lag=.09}
     this.door=1-smooth((t-.8)/.4)
     if(t>1.38)this.go('enter')
     break
    case 'drums':
     this.bodies(dt)
     // The collision sounded the first drum. Bring in the tide exactly on
     // the cut to Lu's face, while the last two beats continue beneath it.
     if(t>.45&&this.beat===0){
       this.beat=1;h.face='search';this.emit('drum');this.emit('tide')
     }
     if(t>.94&&this.beat===1){this.beat=2;this.emit('drum')}
     if(t>3.24)this.go('front')
     break
    case 'front':if(t>1.98)this.go('army1');break
    case 'rival':
     this.rival.t+=dt;this.rival.x=-30+6.5*smooth(t/3.1)
     if(t>3.0&&this.rival.action==='walk')waiting(this.rival,'idle',1.4)
     if(t>4.36)this.go('duel')
     break
    case 'struggle':this.contestStaff(dt);break
    case 'seize':
     this.rival.t=t;this.rival.grabStrength=smooth((t-.46)/.31)
     // Both thrown bodies left it standing. The weight of Lu coming down
     // on the officer is what finally puts the bronze on the paving.
     if(t>=.46&&!this.fallen){
       this.fallen=true;this.ring=null
       this.emit('thud',{...ahead(h,.68),y:h.y,kind:'censer'})
     }
     if(t>=.59&&!this.beat){this.beat=1;this.emit('grip')}
     if(t>=1.04)this.go('daze')
     break
    case 'daze':h.t=h.duration;if(t>=recognitionAt)this.go('recognize');break
    case 'recognize':
     this.rival.read=.6+.4*smooth((t-.1)/.65)
     h.t=h.duration;if(t>=1.38)this.go('accuse');break
    case 'accuse':h.t=h.duration;if(t>=1.48)this.go('fist');break
    case 'fist':h.t=Math.min(t,h.duration);if(t>=1.08)this.go('final');break
    case 'final':
     this.rival.recoil=Math.max(0,(this.rival.recoil||0)-dt*4.8)
     if(h.action==='raise'){
       if(this.chargeHeld)this.heldFor+=dt
       h.t=this.punches?this.heldFor:h.duration
       h.charge=clamp(this.heldFor/h.duration)
     }else if(this.punches===3){
       if(h.t>=.215){this.go('halt');this.lag=.11}
     }else if(h.action==='slam'){
       if(!h.struck&&h.t>=h.duration*.55){
        h.struck=true;this.rival.round=this.punches;this.rival.recoil=1
        h.t=h.duration*.55
        this.hitAge=0;this.hitHold=this.punches===1?.4:.53
        this.lag=this.hitHold
        this.emit('blow',{...ahead(h,.57),y:h.y+.492,yaw:h.yaw,round:this.punches})
       }
       if(h.t>=h.duration){waiting(h,'raise',.54);this.heldFor=h.charge=0}
     }
     break
    case 'halt':
     // The third fist never lands. Hold the same knuckles and bent knees
     // across the cut, then uncurl the left hand before rising.
     if(t>=1.66&&this.environment==='market')this.revealBurner()
     h.t=Math.min(t,1.66+.64*Math.max(0,t-2.52),h.duration)
     if(t>=3.61)this.go('wake')
     break
    case 'wake':
     this.bodies(dt)
     // Two side steps clear the toppled roof without sliding the soles.
     h.aside=clamp((t-.06)/.82,0,2)
     h.z=-43.10+.55*(smooth(h.aside)+smooth(h.aside-1))
     this.elder.x=abbotAt(t).x
     const gait=t>=1.46&&t<3.22?'walk':'idle'
     if(this.elder.action!==gait)waiting(this.elder,gait)
     while(this.beat<reactions.length&&t>=reactions[this.beat][0]){
         const [,index,sound]=reactions[this.beat++]
         const a=this.defeated[index]
         this.emit('groan',{index,sound,pan:clamp((-44-a.z)/4.3,-.83,.83)})
       }
       for(const a of this.defeated){a.wince=0;a.painPhase=0}
       for(const [i,[cue,index,,lead,length]] of reactions.entries()){
         const u=(t-cue+lead)/length
         if(u<=0||u>=1)continue
         const a=this.defeated[index]
         a.painPhase=u
         a.rollSide=(index+(i<6?0:i<12?1:2))%2?1:-1
         a.wince=Math.sin(PI*u)**2
       }
       if(t>8.93){this.phase='end';this.elapsed=0;this.emit('phase',{phase:'end'})}break
   }
 }
}

