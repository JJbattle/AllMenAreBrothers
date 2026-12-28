import {offer,spend,canBurst,canStep,advanceStep,burstTime,burstContact} from './defense.js';
import {aimThrow,launch,advanceThrow} from './throws.js';
import {contest,ramp} from './contest.js';
import {drum,muster,prepare,charge,inLane,commit,contact,period} from './formation.js';
// World coordinates in metres: x east, n north. Angles measured from north.
const {sin,cos,hypot,atan2,min,max,PI}=Math;
const dist=(a,b)=>hypot(a.x-b.x,a.n-b.n);
const angle=(a,b)=>atan2(b.x-a.x,b.n-a.n);
function slide(a,r,d){a.x+=sin(r)*d;a.n+=cos(r)*d}
function approach(a,b,d,gap=0){slide(a,angle(a,b),min(d,max(0,dist(a,b)-gap)))}
function turnTo(h,foe,limit){
 const d=angle(h,foe)-h.dir;
 h.dir+=max(-limit,min(limit,atan2(sin(d),cos(d))));
}
function preferred(live,h,heading,standing){
 let pick,score=Infinity;
 for(const a of live){
  if(!standing(a))continue;
  const cost=dist(h,a)+.78*(1-cos(angle(h,a)-heading));
  if(cost<score){pick=a;score=cost}
 }
 return pick;
}
export const rules={
 drill:['亭前演拳',3,0],post:['锁定亭柱',1,0],road:['双僧拦路',3,1],reinforce:['援僧结阵',3,1],
 giants:['哼哈二将',9,2],court:['首院破围',3,1],line:['枪阵突进',3,1],flank:['两翼合围',3,1],
 duel:['鲁达 · 哨棒',24,2]
};
export class Boxing{
 constructor(stage,spots,limit){
  this.stage=stage;this.limit=limit;this.time=0;this.age=0;this.hp=12;this.index=0;
  this.enemies=spots.map(([x,n],i)=>({i,x,n,dir:0,hp:rules[stage][1],rest:.46+i*.27,down:0,hurt:0,swing:0,run:0,distance:0,ready:true,fly:0}));
  this.events=[];this.beat=0;this.charge=0;this.combo=0;this.punch=this.step=this.hurt=this.cool=this.chain=this.pressure=this.burst=this.freeze=0;
  this.replyTime=this.braced=this.side=0;this.heldAge=0;this.grapple=null;this.volley=1.65;this.volleyCount=0;this.lock=null;
 }
 get pose(){return {ready:true,finish:this.finale,stamp:this.beat===2?this.punch:0,charge:this.charge,combo:this.combo,punch:this.punch,step:this.step,side:this.side,hurt:this.hurt,guard:this.guard,braced:this.braced,
  heavy:this.action==='heavy',miss:this.missed,travel:this.travel||0,
  big:this.stage==='giants',victim:this.action==='strike'?null:this.foe,flinch:this.flinch,
  grab:this.action==='grab'?this.punch:0,grip:!!this.grapple,close:this.close,slam:this.slam,burst:this.burst,contest:this.clash||0,shared:this.shared}}
 get title(){return this.bare?'鲁达 · 太祖长拳':rules[this.stage][0]}
 emit(type,a){this.events.push({type,x:a.x,z:-a.n})}
 hit(a,h,damage,force,impact){
  if(this.stage==='duel'){
   a.repeat=this.action==='heavy'?(a.repeat||0)+1:0;
   a.readUntil=this.time+1.45;
  }
  a.hp=max(this.stage==='duel'&&!this.bare?12:0,a.hp-damage);
  if(!a.hp){
   a.finishBeat=this.beat;
   if(this.stage==='giants'&&!this.enemies.some(e=>e.hp)){
    const kind=this.burst?'burst':['drive','hook','stamp','drive'][this.beat];
    this.finale={kind,foe:a,dir:angle(h,a),time:0};
   }
  }
  a.held=false;a.stun=0;a.hurt=1;a.reeling=!!this.burst;a.pending=0;a.rest=a.repeat>=2?.94:.43;a.swing=0;a.dir=angle(a,h);
  a.reaction=this.burst?'burst':this.beat===1?'hook':this.beat===2?'stamp':force?'drive':'jab';
  a.force=force;a.forceDir=angle(h,a);
  if(!this.finale&&!this.burst)this.emit(impact||(a.hp&&!force?'punch':'down'),a);
  this.freeze=force?.065:.036;
 }
 releaseGrip(){
  this.grapple.held=false;
  this.grapple.pull=0;
  this.grapple=this.windup=this.aim=null;
  this.heldAge=this.close=0;
 }
 clinch(dt,h,input,live){
  const a=this.grapple;
  this.guard=false;
  this.heldAge+=dt;
  a.pull=ramp(this.heldAge,0,.17);
  a.x=this.catchX+(h.x+.77*sin(h.dir)-this.catchX)*a.pull;
  a.n=this.catchN+(h.n+.77*cos(h.dir)-this.catchN)*a.pull;
  a.dir=h.dir+PI;
  this.limit(a);
  // Once the button is accepted, releasing the other finger cannot
  // replace the move. Another opponent can still break the hold.
  if(!this.windup&&(input.attack||input.heavy)){
   this.consumed=true;this.aim=null;
   this.windup={slam:!!input.heavy,time:0};
  }
  const w=this.windup;
  // Two fingers can lift between consecutive frames. Keep the last
  // displayed bearing if the stick has already returned to centre.
  const dir=input.move??(!input.holdGrab?this.aim?.dir:null);
  if(w){
   const t=(w.time+=dt)/(w.slam?.28:.16);
   if(w.slam){
    this.slam=ramp(t,.16,1);
    a.down=.87*ramp(t,.28,1);
   }else this.close=Math.min(t,1);
   if(t<1)return;
  }else{
   if(input.holdGrab&&this.heldAge<=1.9){
    this.aim=aimThrow(this,h,a,dir,live);
    return;
   }
   this.consumed=true;
  }
  this.releaseGrip();
  this.hit(a,h,w?(w.slam?4:3):2,w&&!w.slam?2.8:0,w?.slam?'land':null);
  this.action=w?'strike':'grab';this.combo=w&&!w.slam?0:2;
  this.beat=3;this.power=false;this.punch=.47;
  if(w?.slam){a.grounded=1.1;this.freeze=.075}
  if(!w)launch(this,h,a,dir,live);
 }
 tick(dt,h,input={}){
  this.events=[];this.consumed=false;
  if(this.freeze>0){this.freeze-=dt;return}
  if(this.done||this.lost)return;
  const {stage,enemies}=this,dual=stage==='duel',big=stage==='giants',army=['line','flank'].includes(stage);
  this.time+=dt;
  const live=enemies.filter(a=>a.hp).sort((a,b)=>dist(a,h)-dist(b,h));
  const first=live[0];
  if(!first){
   // A lethal throw owns the end of this wave until contact with the floor.
   if(this.punch&&(this.punch+=dt/.55)>=1)this.punch=0;
   for(const a of enemies)if(a.fly){
    a.hurt=max(0,a.hurt-dt*3.8);
    advanceThrow(this,a,dt,live);
   }
   this.done=!enemies.some(a=>a.fly);this.landing=!this.done;
   return;
  }
  if(dual&&!this.bare&&first.hp===12){
   contest(this,h,first,dt);
   return;
  }
  if(dual&&this.time>first.readUntil)first.repeat=0;
  if(input.lock)this.lock=live.slice().sort((a,b)=>a.i-b.i).find(e=>e.i>(this.lock?.i??-1))??null;
  if(!this.lock?.hp)this.lock=null;
  const standing=a=>!a.fly&&!a.grounded;
  const target=this.lock&&standing(this.lock)?this.lock:preferred(live,h,input.move??h.dir,standing)||first;
  if(this.replyTime>0&&(this.replyTime-=dt)<=0)spend(this);
  for(const k of ['cool','chain','pressure','braced','hurt'])this[k]=max(0,this[k]-dt*(k==='hurt'?3.8:1));
  this.guard=!!input.guard&&!this.punch&&!this.step&&!this.burst;
  if(!this.guard)this.pressure=0;
  this.slam=max(0,(this.slam||0)-dt*2.2);
  if(this.grapple)this.clinch(dt,h,input,live);
  if(this.guard||this.lock&&!this.punch&&!this.grapple)turnTo(h,target,dt*9);
  if(canBurst(this)&&input.attack){
   this.consumed=true;this.guard=false;this.chain=0;spend(this);
   this.action='burst';this.burst=burstTime;this.cool=.74;this.hurt=this.braced=0;
  }
  if(this.burst){
   const old=this.burst;
   this.burst=max(0,old-dt);
   if(old>burstTime-burstContact&&this.burst<=burstTime-burstContact){
    this.emit('burst',h);
    for(const a of live)if(standing(a)&&dist(h,a)<2.8)this.hit(a,h,1,big?0:10);
   }
  }
  const startStep=input.step&&canStep(this);
  if(startStep){
   if(this.charge){
    this.punch=this.charge=0;this.power=false;offer(this,this.beat,.92);
   }
   this.guard=false;this.pressure=this.braced=0;
   this.departure={x:h.x,n:h.n};
   this.cool=.42;this.stride=input.move??(angle(h,target)+PI/2);
   this.side=sin(h.dir-this.stride);
  }
  if(startStep||this.step){
   advanceStep(this,h,dt);
  }else if(!this.grapple&&!this.punch&&!this.burst&&!this.guard&&this.hurt<.5){
   const action=input.grab?'grab':input.heavy?'heavy':input.attack?'jab':'';
   if(action&&standing(target)){
    const foe=action==='grab'?live.find(a=>a.swing&&dist(h,a)<2.15)||target:target;
    this.missed=false;this.travel=0;
    const lesson=stage==='drill'||stage==='post';
    const d=dist(h,foe),ahead=cos(angle(h,foe)-h.dir);
    // No pursuit while charging. The lesson has its own short approach.
    this.assist=action==='grab'?0:lesson?.56:input.move!=null||ahead<.12||d>(big?2.52:2.12)?0:
      action==='heavy'?.23:.14;
     this.action=action;this.foe=foe;this.punch=.001;
     this.consumed=true;
     this.beat=action==='jab'?(this.resume??(this.chain?(this.beat+1)%4:0)):3;
     spend(this);this.braced=this.charge=0;this.power=false;this.released=false;
     this.combo=[0,1,0,2][this.beat];
     this.throwDir=input.move;
   }
  }
  if(this.punch){
   const foe=this.foe,grab=this.action==='grab',t=this.punch;
   const hold=this.action==='jab'&&this.beat>0&&input.held&&t<=.201&&!this.released;
   if(hold){
    this.charge+=dt;
    this.punch=min(.2,t+dt*2.7);
    if(this.charge>.23)this.power=true;
   }else{
    this.charge=0;this.released=true;
    this.punch+=dt/(grab?.59:this.action==='heavy'?.68:[.34,.38,.44,.52][this.beat]);
   }
   const stamp=this.beat===2,heavy=this.combo===2||this.power;
   if(t<.46&&foe.hp){
     const end=min(.46,this.punch);
     turnTo(h,foe,(end-t)*(this.lock?6.4:input.move!=null?5.4:3.85));
     // A catch retains its existing reach during an incoming spear thrust.
     const step=grab?dt*2.9:this.assist*(ramp(end,.06,.43)-ramp(t,.06,.43));
     if(step>0&&cos(angle(h,foe)-h.dir)>.66){
      const x=h.x,n=h.n;
      approach(h,foe,step,big?1.36:stage==='drill'?1.47:stage==='post'?1.24:1.02);this.limit(h);
      this.travel+=hypot(h.x-x,h.n-n);
     }
    if(this.punch>=.46){
     if(stamp)this.emit('stamp',h);
     let landed=false;
     for(const a of [foe,...live.filter(a=>a!==foe)]){
      const counter=a.swing>.08&&a.swing<.74;
      const wide=stamp&&this.power;
      if(!standing(a)||grab&&a!==foe||dist(h,a)>(wide?2.45:big?2.3:grab&&counter?2.18:heavy?1.95:1.56))continue;
      if(!wide&&cos(angle(h,a)-h.dir)<(this.power&&this.beat===1?-.31:heavy?.28:.58))continue;
      if(grab&&(big||dual&&!counter||stage==='post'||stage==='drill'))continue;
      if(grab&&input.holdGrab&&!dual){
       a.swing=a.pending=a.force=a.fly=a.stun=0;a.held=true;a.run=0;
       this.grapple=a;this.catchX=a.x;this.catchN=a.n;
       this.aim=aimThrow(this,h,a,input.move,live);
       this.heldAge=0;this.punch=0;this.chain=0;
       this.emit('doors',a);landed=true;break;
      }
      // Two identical heavy hits give the officer a read. He can still
      // be interrupted during a committed attack or caught with a jab.
      if(dual&&this.action==='heavy'&&a.repeat>=2&&!a.swing&&!a.hurt){
       a.repeat=0;a.parry=.23;a.rest=0;this.age=this.time;
       this.emit('block',a);this.freeze=.055;landed=true;break;
      }
      if(dual&&a.swing&&a.swing<contact&&!heavy)continue;
      if(big&&!a.open&&(!a.swing||!heavy)){this.emit('block',a);landed=true;continue}
      if(big&&counter){a.open=1.7;a.rest=2}
      // The charged stamp leaves a fresh three-HP opponent standing for
      // a follow-up. A burst still launches the group away from the hero.
      const pin=wide&&['line','flank','court','road','reinforce'].includes(stage);
      const damage=pin?1:grab&&counter?4:this.power?3:heavy?2:1;
      const intercepted=counter&&a.swing<contact&&this.action==='heavy';
      this.hit(a,h,damage,big||stamp?0:heavy?3.5:0);
      if(pin&&a.hp)a.stun=a.rest=1.3;
      else if(wide)a.rest=1.3;
      if(intercepted)offer(this,3,1.04);
      if(grab||this.power&&this.beat===3&&!big&&!dual){
       launch(this,h,a,grab?this.throwDir:h.dir,live);
      }
      if(big&&counter)a.rest=1.85;
      landed=true;if(!heavy||grab||this.power&&this.beat===3)break;
     }
     this.missed=!landed;
     if(landed&&this.punch&&!this.grapple)this.punch=.46;
     if(!landed&&!stamp)this.emit('miss',h);
    }
   }
   if(this.punch>=1){this.punch=this.travel=0;this.chain=this.power||this.beat===3?0:.68}
  }
  this.limit(h);
  if(army&&(this.volley-=dt)<=0){
   drum(this);
   this.emit('drum',h);
  }
  let rankHit=false;
  for(const a of enemies){
   const x=a.x,n=a.n;
   a.parry=max(0,(a.parry||0)-dt);
   a.hurt=max(0,a.hurt-dt*(a.reeling?1.92:3.8));a.rest=max(0,a.rest-dt);a.open=max(0,(a.open||0)-dt);
   if(a.held)continue;
   if(a.stun>0){a.stun=max(0,a.stun-dt);a.run=0;continue}
   if(a.grounded&&a.hp){
    a.grounded=max(0,a.grounded-dt);a.down=min(1,a.grounded*2);a.run=0;continue;
   }
   if(a.fly>0){advanceThrow(this,a,dt,live);continue}
   // Integrate exponential drag, so a long frame does not throw troops
   // farther. Burst victims recover only after the outward push settles.
   if(a.force){
    const decay=Math.exp(-9*dt);
    slide(a,a.forceDir,a.force*(1-decay)/9);
    a.force=a.force*decay<.001?0:a.force*decay;
   }
   if(!a.hp){
    a.run=0;
    if(!dual)a.down=min(1,a.down+dt*1.8);
    this.limit(a);continue;
   }
   const d=dist(a,h),rank=live.indexOf(a),reach=big?3.6:dual&&!this.bare?2.42:this.bare?1.6:2;
   if(a.pending>0&&(a.pending-=dt)<=0&&!a.hurt){a.pending=0;a.swing=.001;a.dir=angle(a,h)}
   if(!a.swing&&!a.hurt){
    a.dir=angle(a,h);
    const close=rank<2||big;
    if(big&&!a.open&&d>3.35)approach(a,h,dt*.77,3.35);
    if(!big&&rules[stage][2]){
     if(army)muster(a,h,this,dt);
     else if(close)approach(a,h,dt*(dual?3.9:2.8),reach*.65);
     else slide(a,a.dir+(d<2.6?1.92:.61),dt*1.65);
    }
    if(!army&&rules[stage][2]&&close&&!a.rest&&this.time>=this.age&&(d<reach||big)){
     a.swing=.001;this.index++;this.age=this.time+(big?1.4:dual?.55:.87);
     a.variant=big?(a.i?2:1):this.bare?(this.index-1)%4:this.index%3;
    }
   }
   if(a.swing){
    const old=a.swing;
    a.swing+=dt/(big?1.75:army?period:dual?(this.bare?.59:.92):.93);
    if(army){
     if(old<commit)prepare(a,h,this);
     charge(a,old);
    }else if(a.swing<commit)a.dir=angle(a,h);
    // Once committed, a sidestep can take the monk out of the attack line.
    if(!army&&a.swing>commit&&a.swing<.63){
     if(big)slide(a,a.dir,min(dt*4,max(0,dist(a,h)-1.55)));
     else approach(a,h,dt*2,1);
    }
    if(old<contact&&a.swing>=contact){
     if(this.bare&&a.variant===2)this.emit('stamp',a);
     if(big)a.open=1.25;
     const covers=p=>army?inLane(a,p):dist(a,p)<reach&&
      cos(a.dir-angle(a,p))>(a.variant===1?-.1:a.variant===0?.76:.46);
     const connects=covers(h);
     // The attack must actually cross the current or vacated position.
     if(this.step&&(connects||covers(this.departure))){
      if(!rankHit){
       this.emit('dodge',h);offer(this,2,.86);
       if(army)rankHit=true;
      }
     }else if(connects&&!this.step&&!this.burst){
      // A rank of overlapping spear points gives a single impulse and
      // hit sound, even when more than one point reaches the target.
      if(!rankHit&&(this.guard||!this.grace)){
       if(army)rankHit=true;
       if(this.guard){
        h.dir=angle(h,a);
        this.emit('block',{x:h.x+.35*sin(h.dir),n:h.n+.35*cos(h.dir)});
        this.braced=.23;this.pressure=.58;offer(this,1,.78);
        this.freeze=.036;
       }else this.emit('staff',h);
       slide(h,a.dir,this.guard?.09:.33);
      }
      if(!this.guard&&!this.grace){
       if(this.grapple){
        this.grapple.rest=.38;this.grapple.down=0;this.slam=0;
        this.releaseGrip();
       }
       spend(this);this.chain=this.braced=0;
       if(this.charge){
        this.charge=this.punch=0;this.power=false;this.released=true;
       }
       this.flinch=a.variant===1?1:a.variant===2?-1:0;
       this.hp=max(0,this.hp-rules[stage][2]);this.hurt=1;this.grace=.43;
       if(!this.hp)this.lost=true;
      }
     }else this.emit('miss',a);
    }
    if(a.swing>=1){a.swing=0;a.rest=big?1.2:dual?.23:.66}
   }
   if(rules[stage][2]&&!(army&&a.swing>=commit&&a.swing<=contact+.06)){
    for(const b of live)if(a!==b&&b.hp&&standing(b)&&dist(a,b)<.91)slide(a,angle(b,a),.91-dist(a,b));
    const gap=big?1.42:.91;
    if(dist(h,a)<gap)slide(a,angle(h,a),gap-dist(h,a));
   }
   this.limit(a);a.run=min(1,hypot(a.x-x,a.n-n)/(dt*3));a.distance+=hypot(a.x-x,a.n-n);
  }
  this.grace=max(0,(this.grace||0)-dt);this.limit(h);
  if(!enemies.some(a=>a.hp)){
   this.landing=enemies.some(a=>a.fly);
   this.done=!this.landing;
  }
 }
}
