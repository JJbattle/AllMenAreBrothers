// The first pair demonstrates commitment, then defence. Later groups pass
// the initiative on an attack or interruption, independently of target lock.
const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
const look=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const normal=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
const usable=a=>a.action!=='hit'&&a.action!=='stagger'&&!a.evade&&!a.knockdown
const windup=a=>a.action==='attack'&&!a.struck
const staffRange=2.44
const spearMin=2.38
const staffDuration={thrust:1.08,sweep:1.19,chop:1.43}
const followUp={thrust:'sweep',sweep:'chop',chop:'thrust'}

function enter(a,action,duration=1){
  a.action=action;a.t=0;a.duration=duration;a.struck=false
  if(action==='attack')a.contactResolved=false
}

// Guard belongs to the nearest active monk, not the one chosen to attack
// or targeted by the player. Sample after movement and again at contact:
// either fighter can change the order in the space of a single step.
export function syncGuard(s){
  if(s.phase!=='scouts'&&s.phase!=='help'&&!s.phase.startsWith('court'))return
  const monks=s.foes.filter(a=>a.kind==='monk')
  let nearest=null,range=Infinity
  // Actors stay in arrival order. A stagger or a change of target never
  // vacates a place. A defeated monk drops out of foes and frees one.
  for(const [i,a] of monks.entries()){
    a.reserve=i>=2
    if(a.reserve){a.lead=false;continue}
    const d=dist(a,s.hero)
    if(d<range){nearest=a;range=d}
  }
  for(const a of monks){
    if(s.phase==='scouts'&&a.trailSlot===0)continue
    if(!usable(a)||a.action==='attack')continue
    if(a===nearest&&!(a.exposed>s.time)){
      if(a.action!=='guard')enter(a,'guard')
    }else if(a.action==='guard'){
      enter(a,'walk',.8)
      a.counterAt=0
    }
  }
}
function turn(a,h,dt){
  a.yaw+=clamp(normal(a.yaw,look(a,h)),-5.7*dt,5.7*dt)
}
function step(a,dt,front,side,limit=2.36){
  const speed=Math.hypot(front,side)
  const scale=dt*Math.min(1,limit/Math.max(.001,speed))
  const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw)
  a.x+=(sn*front+cs*side)*scale
  a.z+=(cs*front-sn*side)*scale
  // Travel, not the animation timer, sets the planted leg. Keep the stride
  // through walk -> brace and do not cycle the legs through a hit stop.
  const stride=a.pace??={phase:a.id*1.9,v:0,z:0,x:0}
  stride.v+=clamp(dt*14,0,1)*(Math.min(speed,limit)-stride.v)
  stride.z+=(front*scale/Math.max(dt,.001)-stride.z)*clamp(dt*19,0,1)
  stride.x+=(side*scale/Math.max(dt,.001)-stride.x)*clamp(dt*19,0,1)
  stride.phase+=Math.min(11,4.2+stride.v*2.83)*dt
}
function watchPerimeter(s,a,dt){
  const h=s.hero,home=a.home??={x:a.x,z:a.z}
  const u=s.time*(a.kind==='soldier'?1.09:1.37)+a.id*2.38
  const bearing=look(home,h)
  const shift=.76*Math.sin(u)
  const duck=clamp((2.64-dist(home,h))*.63,0,.97)
  let x=home.x+Math.cos(bearing)*shift-Math.sin(bearing)*duck
  let z=home.z-Math.sin(bearing)*shift-Math.cos(bearing)*duck
  x=clamp(x,-31.4,-15);z=clamp(z,-52.15,-35.89)
  turn(a,h,dt)
  if(a.action!=='walk')enter(a,'walk')
  const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw)
  step(a,dt,4*((x-a.x)*sn+(z-a.z)*cs),4*((x-a.x)*cs-(z-a.z)*sn),1.51)
}

export function tactics(s,dt){
  if(!dt)return
  syncGuard(s)
  for(const a of s.actors)if(a.flag==='crowd')watchPerimeter(s,a,dt)
  if(s.phase!=='scouts'&&s.phase!=='help'&&!s.phase.startsWith('court'))return
  const group=s.foes.filter(a=>a.kind==='monk'&&!a.reserve)
  if(!group.length)return
  let lead
  if(s.phase==='scouts')lead=group.find(a=>a.trailSlot===0)||group[0]
  else{
    lead=group.find(windup)||group.find(a=>a.action==='guard'&&a.counterAt&&a.guardUntil>s.time)
      ||group.find(a=>a.lead&&usable(a)&&a.action!=='attack'&&a.takingTurn>s.time)
    if(!lead){
      const candidates=group.filter(a=>usable(a)&&a.action!=='attack')
      const cost=a=>dist(s.hero,a)+Math.max(0,a.cooldown)*2+(a.attackedAt>s.time-2.4?1.5:0)
      lead=candidates.sort((a,b)=>cost(a)-cost(b))[0]
    }
  }
  for(const [i,a] of group.entries()){
    if(!a.lead&&a===lead)a.takingTurn=s.time+2.48
    a.lead=a===lead
    a.watchSlot??=a.trailSlot??i
    // Don't turn the first man's defeat into a race to hit the second:
    // his staff is already coming up as his companion falls.
    if(s.phase==='scouts'&&a.watchSlot===1&&a.lead&&!a.defender){
      a.defender=true
      a.coverApproach=true;a.braceAt=s.time
      a.cooldown=0
    }
    if(!usable(a)||a.action==='attack'){
      a.guardUntil=0;a.counterAt=0;a.bar=null
    }
  }
}

// Stay on the forward arc. When the wall cuts off one side, change feet
// instead of skating in place or pinning the approaching man against it.
function circle(s,a,d,dt,soldier=false,holding=false){
  const side=a.orbit??=((a.watchSlot??a.rank??a.id)%2?1:-1)
  const wave=Math.sin(s.time*2.87+a.id)
  const radius=(a.reserve?4.7:soldier?2.75:holding?2.26:2.92)+.13*wave
  const close=a.reserve?d<3.9:soldier&&d<spearMin
  const pinned=close&&a.pinned
  const squeeze=pinned&&(d<1.3||pinned==='slide')
  // Backpedal to the working end of the weapon. Bracing across the ribs
  // shortens the step so the player can still close in for a guard break.
  const back=a.action==='guard'?(d<1.86?.38:1.02):squeeze?.54:a.reserve?2.34:1.78
  const advance=clamp((d-radius)*2.35,-back,soldier?1.87:2.21)
  const lateral=side*(squeeze?1.94:holding?.47:soldier?.81:1.13)*(.9+.21*wave)
  const x=a.x,z=a.z
  step(a,dt,advance,lateral)
  const nextX=a.x,nextZ=a.z
  s.bounds(a)
  const slip=((a.x-x)*Math.cos(a.yaw)-(a.z-z)*Math.sin(a.yaw))*side
  // A cornered spearman or waiting monk must first slide along the wall
  // to regain room without walking into the fight.
  const againstWall=nextX!==a.x||nextZ!==a.z
  if(close&&(pinned||againstWall)){
    a.pinned=againstWall?'slide':'exit'
    if(slip<dt*.137)a.orbit=-side
    return
  }
  a.pinned=false
  const bend=normal(s.hero.yaw,look(s.hero,a))
  const blocked=slip<dt*.137||bend*side< -1.59
  a.turnAt??=s.time+1.23+(a.id%5)*.133
  if((blocked&&s.time>(a.changedAt||0)+.33)||s.time>a.turnAt){
    a.orbit=-side;a.changedAt=s.time
    a.turnAt=s.time+1.52+.36*Math.sin(a.id+s.time)
  }
}

function strike(s,a,counter=false){
  a.nextMove??=a.move
  if(counter){
    a.move='thrust'
    s.emit('counter',{id:a.id,x:a.x,y:a.y+1,z:a.z,targetKind:a.kind,kind:a.move})
  }else{
    a.move=a.nextMove
    a.nextMove=followUp[a.move]
  }
  // The overhead wind-up is the charged staff attack. The reverse
  // thrust after a block always has the ordinary impact class.
  a.charged=a.move==='chop'
  a.yaw=look(a,s.hero);a.attackedAt=s.time;a.counterAt=0;a.bar=null
  a.guardUntil=0;a.counter=counter;a.coverApproach=false
  // Give the first pair a longer, readable backswing before the reinforcements.
  const duration=staffDuration[a.move]*(s.phase==='scouts'?1.32:1)
  enter(a,'attack',counter?(a.answered==='drive'?.74:.88):duration)
}

function guardRecoil(a,dt){
  const b=a.bar
  if(!b)return
  const push=b.push*(Math.exp(-8*b.t)-Math.exp(-8*(b.t+dt)))
  a.x+=Math.sin(b.yaw)*push;a.z+=Math.cos(b.yaw)*push
  b.t+=dt
  if(b.t>.37)a.bar=null
}

export function monkStep(s,a,dt){
  if(!usable(a)||a.exposed>s.time)return
  const h=s.hero,d=dist(a,h)
  const engaged=!s.prisoner&&h.action!=='throw'
  turn(a,h,dt)
  if(a.reserve){
    if(a.action!=='walk')enter(a,'walk',.8)
    circle(s,a,d,dt)
    return
  }
  const ready=a.lead&&engaged
  const front=Math.cos(look(a,h)-a.yaw)>.42
  const inReach=d<=staffRange
  if(a.defender&&a.attackedAt&&a.lastGuard!==a.attackedAt&&a.cooldown<.86){
    a.guardUntil=s.time+.92
    a.lastGuard=a.attackedAt
  }
  guardRecoil(a,dt)
  // Time limits determine when a braced fighter can commit to attacking,
  // never whether he lowers the staff while approaching or circling.
  if(a.coverApproach&&ready&&inReach){
    a.coverApproach=false
    a.guardUntil=s.time+1.18
  }
  if(a.action==='guard'){
    if(a.braceAt!=null&&s.time-a.braceAt<.232){step(a,dt,0,0);return}
    if(ready&&front&&a.counterAt&&s.time>=a.counterAt&&inReach){
      const linked=['punch','hook','stamp','drive','swing','charge'].includes(h.action)
      if(!linked||a.answered==='drive'||a.counterAt<s.time-.44){
        strike(s,a,true);return
      }
    }
    if(ready&&front&&inReach&&a.cooldown<=0&&!(a.guardUntil>s.time)&&!a.bar){
      strike(s,a);return
    }
    if(a.bar){
      step(a,dt,0,0)
    }else if(!ready){
      circle(s,a,d,dt)
    }else if(!inReach){
      step(a,dt,clamp((d-2.22)*2.8,.4,1.96),.132*Math.sin(3*s.time))
    }else circle(s,a,d,dt,false,true)
    return
  }
  if(a.action!=='walk')enter(a,'walk',.8)
  a.counterAt=0
  if(!ready){circle(s,a,d,dt);return}
  if(!inReach){
    step(a,dt,Math.min(2.22,(d-2.22)*4),.258*Math.sin(4*s.time+a.id))
  }else if(front&&a.cooldown<=0){
    strike(s,a)
  }else circle(s,a,d,dt,false,true)
}

// True consumes a blocked contact. The caller still applies kick damage
// after a break. The stagger leaves time to follow up with a fist.
export function guardStrike(s,a,kind){
  const h=s.hero
  const kick=kind==='kick',stomp=kind==='stamp'
  if(kick&&a.kind==='soldier'){
    // A heel can catch the shaft on the march or during a thrust as
    // well as on guard. A repeat kick cannot extend an existing stagger.
    if(a.knockdown||a.action==='stagger'&&a.exposed>s.time)return false
    a.order=a.lunge=a.pull=null;a.lift=0;a.pinned=false
    if(h.parry?.id===a.id||h.parry?.point?.id===a.id)h.parry=null
  }else if(a.action!=='guard'||!usable(a)||a.exposed>s.time||Math.cos(look(a,h)-a.yaw)<.38)return false
  const heavy=kind==='swing'||(kind==='drive'||stomp)&&h.charge>=.235
  const y=kick?1.052:stomp?.16:1.286
  const depth=kick?.168:stomp?.158:.36
  const side=kick&&a.kind==='soldier'?look(a,h):a.yaw
  const point={x:a.x+depth*Math.sin(side),y:a.y+y,z:a.z+depth*Math.cos(side),yaw:h.yaw}
  if(h.aim?.id===a.id){h.aim.point=point;h.aim.at=h.t}
  const impact={...point,targetKind:a.kind,kind,id:a.id,floor:a.y,charge:h.charge}
  a.coverApproach=false
  a.contact=s.time
  if(kick){
    a.guardUntil=a.counterAt=0;a.bar=null
    // Keep the target planted through kick recovery and a full charge.
    a.push=0;a.pushYaw=look(h,a);a.cooldown=1.82
    a.lastStrike=kind;a.lastPower=0;enter(a,'stagger',1.72)
    a.exposed=s.time+a.duration
    if(a.kind==='soldier')a.guardAgain=a.exposed+.8
    s.hits++;s.lag=.092
    s.emit('breakGuard',impact)
  }else{
    const push=heavy?.71:({punch:.129,hook:.184,stamp:.072,drive:.38})[kind]??.24
    a.bar={kind,t:0,yaw:look(h,a),push}
    a.answered=kind
    if(a.kind==='monk'){
      // Start the counter during recovery from a blocked finishing blow.
      a.counterAt=heavy?0:s.time+(kind==='drive'?.084:h.duration-h.t+.226)
      a.guardUntil=s.time+(heavy?.52:1.32)
    }
    s.lag=heavy?.077:.052
    s.emit('block',impact)
  }
  return true
}

export function soldierStep(s,a,dt){
  // A fighter pulled out of rank must remain available for the follow-up
  // even when the next volley is already due.
  if(!usable(a)||a.exposed>s.time||a.order!=null||a.action==='attack')return
  const h=s.hero,d=dist(a,h)
  turn(a,h,dt)
  const free=s.elapsed>=s.formation.until
  if(a.action!=='walk')a.pinned=false
  // Inside the point, brace the shaft across the body for one short beat.
  // Blocked punches don't reset this timer. Then step back into spear range.
  if(free&&!a.pinned&&a.action!=='guard'&&d<=2&&Math.cos(look(a,h)-a.yaw)>.42&&!(a.guardAgain>s.time)){
    enter(a,'guard',.72)
    a.guardUntil=s.time+a.duration
    a.guardAgain=a.guardUntil+1.08
  }
  if(a.action==='guard'){
    if(a.guardUntil>s.time&&d<spearMin){
      guardRecoil(a,dt)
      step(a,dt,0,0)
      s.bounds(a)
      return
    }
    a.bar=null
  }
  if(free&&a.cooldown<=0&&d>=spearMin&&d<3.45&&!s.foes.some(b=>b!==a&&windup(b))){
    s.levelSpears(a,false);return
  }
  if(a.action!=='walk')enter(a,'walk',.8)
  circle(s,a,d,dt,true)
  for(const b of [...s.foes,h]){
    if(a===b)continue
    // Allow a shoulder-width squeeze along a wall. If this side is
    // too narrow to pass, take the other one.
    const gap=dist(a,b),r=b===h?(a.pinned?.72:1.07):1.16
    if(gap>=r)continue
    if(b===h&&a.pinned)a.orbit=-a.orbit
    const theta=look(b,a)
    a.x=b.x+r*Math.sin(theta);a.z=b.z+r*Math.cos(theta)
  }
  s.bounds(a)
}
