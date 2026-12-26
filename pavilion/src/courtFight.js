// Court coordinates: x is right of the axis, n is depth beyond the gate.
// No scene, real time clock, or animation callback owns a combat result.
import {approach,defenders,EncounterCue,turnToward} from './encounters.js';
import {incense,clamp} from './route.js';

const {abs,sin,cos,hypot,atan2,min,max}=Math;
const plinth={x:incense.n-44,n:-incense.x-12.5};
const distance=(a,b)=>hypot(a.x-b.x,a.n-b.n);
const unit=x=>clamp(x,0,1);
const punchTimes=[.36,.4,.57];
const actorFacing=(a,b)=>atan2(b.x-a.x,a.n-b.n);
function pushAway(a,b,r){
  const d=distance(a,b);
  if(d<r){
    a.x=b.x+(d?(a.x-b.x)/d:1)*r;
    a.n=b.n+(d?(a.n-b.n)/d:0)*r;
  }
}
function bounds(a,pad=0){
  a.x=clamp(a.x,-8.45+pad,8.45-pad);
  a.n=clamp(a.n,1+pad,19.3-pad);
  pushAway(a,plinth,incense.r+.4);
}
// Signed side of a straight approach to the burner. Steer along its
// tangent if necessary; a short range strike can't reach through it.
function steer(a,b,amount){
  let dx=b.x-a.x,dn=b.n-a.n;
  const d=hypot(dx,dn);
  if(d<.001)return;
  dx/=d;dn/=d;
  const x=plinth.x-a.x,n=plinth.n-a.n;
  const side=dx*n-dn*x,front=dx*x+dn*n;
  if(front>0&&front<d&&front<2.4&&abs(side)<1.32){
    const t=(side<0?-1:1)*(1.48-abs(side));
    const scale=1/hypot(1,t);
    [dx,dn]=[(dx+t*dn)*scale,(dn-t*dx)*scale];
  }
  a.x+=dx*min(amount,d);a.n+=dn*min(amount,d);
}
export const fighterCount=defenders.filter(a=>a.role==='fighter').length;
export class CourtFight{
  constructor(){this.reset()}
  reset(p){
    this.cue=new EncounterCue();this.cue.reset(p);
    this.phase='waiting';this.doors=0;this.defeated=0;this.smoke=0;
    this.clock=0;this.since=0;this.nextAttack=0;this.attackHold=0;
    this.punch=0;this.stepTime=0;this.stepRest=0;this.combo=0;this.hurt=0;
    this.events=[];this.direction=null;this.target=null;
    this.cast=defenders.map((a,i)=>({
      ...approach(a,0),i,role:a.role,hp:a.role==='fighter'?3:null,
      swing:0,hurt:0,down:0,cheer:0,ready:false,rest:0,knock:0
    }));
  }
  get locked(){return this.phase!=='waiting'&&this.phase!=='field'}
  get active(){return this.phase==='fighting'}
  get field(){return this.phase==='field'||this.smoke>=1.44}
  get ready(){return this.active||this.phase==='closing'}
  get pose(){return {ready:this.ready,punch:this.punch,combo:this.combo,step:this.stepTime,hurt:this.hurt}}
  change(phase){this.phase=phase;this.since=0}
  emit(type,a){this.events.push({type,x:-12.5-a.n,z:-44-a.x})}
  step(dt,p,opened,input={}){
    this.events.length=0;
    this.cue.step(p,opened,dt);
    if(this.cue.court<0||this.phase==='field')return;
    this.clock+=dt;this.since+=dt;
    const hero={x:p.n-44,n:-p.x-12.5};
    if(this.phase==='waiting')this.change('rush');
    if(this.phase==='rush'){
      for(const a of this.cast)Object.assign(a,approach(defenders[a.i],this.cue.court));
      // Wait for every back foot to be safely clear of all four jambs.
      if(this.cast.every(a=>abs(a.x)<8.04))this.change('closing');
    }else if(this.phase==='closing'){
      this.doors=min(1,this.doors+dt/.83);
      for(const a of this.cast)Object.assign(a,approach(defenders[a.i],this.cue.court));
      if(this.doors===1&&this.cast.every(a=>a.face===1)){
        this.change('fighting');this.emit('doors',hero);this.nextAttack=this.clock+.61;
      }
    }else if(this.active){
      this.exchange(dt,p,hero,input);
    }else if(this.phase==='smoke'){
      // Finish the last strike before the gaze rises above the fallen.
      if(this.punch){
        this.punch+=dt/punchTimes[this.combo];
        if(this.punch>=1)this.punch=0;
      }
      this.hurt=0;
      this.smoke=max(0,this.since-.55);
      for(const beat of [.32,1.12,1.59])if(this.since>=beat&&this.since-dt<beat)this.emit('drum',hero);
      if(this.smoke>=3.32)this.change('field');
    }
    if(!this.field){
      bounds(hero);
      for(const a of this.cast){
        if(a.hp===0){
          if(a.down<1){
            const recoil=dt*3.5*(1-a.down)**3;
            a.x-=sin(a.yaw)*recoil;a.n+=cos(a.yaw)*recoil;
            bounds(a,.41);
          }
          a.down=min(1,a.down+dt/.58);a.hurt=0;
          continue;
        }
        if(a.role==='extra'&&a.face===1){
          a.cheer=(.5+.5*sin(this.clock*3.6+a.i*2.4))**2;
          if(this.phase==='smoke')a.cheer*=unit(1-this.since*2);
          const [x,n]=defenders[a.i].route.at(-1);
          steer(a,{x:x+.31*cos(this.clock*1.7+a.i),n:n+.36*sin(this.clock*2.1+a.i)},dt*1.16);
          pushAway(a,hero,1.48);bounds(a);
        }
        if(a.face>0){
          // Keep the head turned to the player. Once a staff descends its
          // direction is committed, so a sidestep actually evades the blow.
          if(!a.swing||a.swing<.28)a.yaw=turnToward(a.yaw,actorFacing(a,hero),a.face*min(1,dt*12));
          if(a.face===1&&this.phase!=='smoke'){pushAway(a,hero,.92);bounds(a)}
        }
      }
      p.n=hero.x+44;p.x=-12.5-hero.n;
    }
  }
  exchange(dt,p,h,input){
    const alive=this.cast.filter(a=>a.hp>0).sort((a,b)=>distance(a,h)-distance(b,h));
    this.hurt=max(0,this.hurt-dt/.32);
    this.stepRest=max(0,this.stepRest-dt);
    this.attackHold=max(0,this.attackHold-dt);
    if(input.step&&!this.stepRest&&!this.punch){
      this.stepTime=.001;this.stepRest=.55;
      const len=hypot(input.x||0,input.n||0);
      this.direction=len>.01?[(input.x||0)/len,(input.n||0)/len]:[cos(p.dir),-sin(p.dir)];
    }
    if(this.stepTime){
      const ds=dt*9.3*sin(this.stepTime*Math.PI);
      h.x+=this.direction[0]*ds;h.n+=this.direction[1]*ds;
      this.stepTime+=dt/.29;if(this.stepTime>=1)this.stepTime=0;
    }else if(!this.punch&&input.attack&&this.hurt<.51){
      const target=alive[0],d=distance(h,target);
      if(!input.moving&&d>1.18)steer(h,target,dt*4.5);
      p.dir=atan2(h.n-target.n,target.x-h.x);
      if(d<1.56||!input.held){
        this.punch=.001;this.combo=this.attackHold?(this.combo+1)%3:0;
        this.target=target;
      }
    }
    if(this.punch){
      const before=this.punch;
      this.punch+=dt/punchTimes[this.combo];
      if(before<.46){
        if(distance(h,this.target)>1.08)steer(h,this.target,dt*2.45);
        p.dir=atan2(h.n-this.target.n,this.target.x-h.x);
        if(this.punch>=.46){
          const heavy=this.combo===2;
          let landed=false;
          for(const a of alive){
            const d=distance(h,a);
            const dot=(a.x-h.x)*cos(p.dir)-(a.n-h.n)*sin(p.dir);
            if(d>(heavy?1.72:1.49)||dot<d*(heavy?.24:.61))continue;
            a.hp=max(0,a.hp-(heavy?2:1));a.hurt=1;a.swing=0;a.rest=.72;
            a.knock=heavy?3.5:1.7;a.yaw=actorFacing(a,h);landed=true;
            if(!a.hp){a.run=0;this.defeated++}
            this.emit(!a.hp?'down':'punch',a);
            if(!heavy)break;
          }
          if(!landed)this.emit('miss',h);
          if(this.defeated===fighterCount){
            this.change('smoke');return;
          }
        }
      }
      if(this.punch>=1){this.punch=0;this.attackHold=.44}
    }
    bounds(h);
    for(const [rank,a] of alive.entries()){
      if(!a.hp)continue;
      const d=distance(a,h),x=a.x,n=a.n;
      a.ready=true;a.rest=max(0,a.rest-dt);a.hurt=max(0,a.hurt-dt/.27);
      if(a.knock>.03){
        a.x-=sin(a.yaw)*a.knock*dt;a.n+=cos(a.yaw)*a.knock*dt;
        a.knock*=Math.exp(-10*dt);
      }
      if(!a.swing&&!a.hurt){
        // Two press close, others circle a pace behind. Only one starts
        // a new swing at a time; flanks rotate naturally as the player moves.
        if(rank<2){
          if(d>1.38)steer(a,h,dt*(rank?2.46:3.22));
          if(d<1.89&&!a.rest&&this.clock>=this.nextAttack){
            a.swing=.001;this.nextAttack=this.clock+1.06;
          }
        }else{
          const angle=atan2(a.n-h.n,a.x-h.x)+.19;
          steer(a,{x:h.x+3.05*cos(angle),n:h.n+3.05*sin(angle)},dt*1.66);
        }
      }
      if(a.swing){
        const before=a.swing;a.swing+=dt/.88;
        if(before<.62&&a.swing>=.62){
          const dot=(h.x-a.x)*sin(a.yaw)-(h.n-a.n)*cos(a.yaw);
          if(!this.stepTime&&d<2.06&&dot>.71*d){
            this.hurt=1;this.emit('staff',h);
            h.x+=sin(a.yaw)*.34;h.n-=cos(a.yaw)*.34;
            bounds(h);
          }else this.emit('miss',a);
        }
        if(a.swing>=1){a.swing=0;a.rest=1.15}
      }
      for(const b of alive)if(b!==a&&b.hp)pushAway(a,b,.98);
      pushAway(a,h,1.01);bounds(a,.38);
      const stride=hypot(a.x-x,a.n-n);
      a.distance+=stride;
      a.run=unit(stride/(dt*3))*(a.swing||a.hurt?0:1);
    }
  }
}
