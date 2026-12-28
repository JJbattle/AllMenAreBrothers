// Local street coordinates, with the meat shop on the left and north at -Z.
// Only a fresh press can start a blow. A held court combo cannot carry over.
const {min,max,atan2,hypot,sin,cos,PI}=Math;
const unit=t=>max(0,min(t,1));
const ease=t=>{t=unit(t);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
const times=[.59,.68,.65],hold=[.052,.088];
const contact=.46;
// Zheng Tu lowers his forehead with each impact. Local wrist targets in
// the monk's rotating chest frame, calibrated at full reach (46%).
const aims=[
  {x:.355,y:.834,z:.52,height:1.604,depth:.258,lateral:.028},
  {x:.507,y:.763,z:.379,height:1.611,depth:.287,lateral:-.003},
  {x:.359,y:.779,z:.322}
];
const stopAt=.41;
const advance=(combo,t)=>combo===2 ? .067*ease(t/stopAt) : .12*ease(t/contact)+.10*ease((t-.65)/.35);
function feet(combo,t){
  const stopped=combo===2;
  return {travel:advance(combo,t),stride:stopped ? .105 : .22,
    lead:ease((t-.042)/((stopped?stopAt:contact)-.042)),rear:stopped?0:ease((t-.49)/.47)};
}
export const stoppedPose=()=>({aim:aims[2],combo:2,punch:stopAt,listen:1,feet:feet(2,stopAt)});
export class MarketBeat{
  constructor(){this.reset()}
  reset(){
    this.phase='off';this.elapsed=0;this.age=0;this.wind=0;
    this.x=-.66;this.z=2.55;this.bx=.42;this.bz=-1.10;
    this.facing=atan2(this.bx-this.x,this.bz-this.z);
    this.enemyYaw=this.facing-PI;
    this.retreat=0;this.impact=null;this.count=0;this.combo=0;this.punch=0;this.toss=0;this.down=0;
    this.afterHit=10;this.afterThrow=10;this.alarm=0;this.duel=0;
    this.moving=0;this.goal=null;this.events=[];
  }
  change(p){this.phase=p;this.elapsed=0}
  start(fromField=false){
    this.reset();this.wind=fromField?0:1.9;
    this.change(fromField?'wind':'street');
  }
  get on(){return this.phase!=='off'}
  get inside(){return this.on&&this.wind>=.77}
  get explore(){return this.phase==='street'}
  get finished(){return this.phase==='echo'}
  get available(){return this.explore||this.phase==='guard'}
  get label(){
    if(this.finished)return '';
    if(this.explore)return '泼肉末';
    if(this.phase==='guard')return ['第一拳','第二拳','第三拳'][this.count];
    return '';
  }
  get foe(){
    return {retreat:this.retreat,hit:this.count&&this.afterHit<.54?max(.00001,this.afterHit/.54):0,
      count:this.count,down:this.down,alarm:this.alarm,
      splatter:Math.max(0,1-this.afterThrow/1.03)};
  }
  get pose(){
    return {aim:aims[this.combo],feet:feet(this.combo,this.punch),ready:!this.finished&&this.duel>0,punch:this.punch,combo:this.combo,
      check:this.finished?.35*sin(PI*ease(this.elapsed/.265)):0,
      listen:this.finished?ease((this.elapsed-.12)/.64):0,carry:this.toss<.36,throwing:this.toss};
  }
  act(){
    if(!this.available)return false;
    if(this.explore){
      this.goal=null;this.origin={x:this.x,z:this.z,yaw:this.facing};
      const d=hypot(this.x+.66,this.z-2.55);
      this.approach=max(.24,d/4.65);this.change('approach');
    }else{
      this.combo=this.count;this.punch=.001;
      this.launchX=this.x;this.launchZ=this.z;this.change('strike');
    }
    return true;
  }
  step(dt,dx=0,dz=0){
    this.events.length=0;
    if(!this.on)return;
    this.elapsed+=dt;this.age+=dt;this.afterHit+=dt;this.afterThrow+=dt;
    const x=this.x,z=this.z;
    this.moving=0;
    if(this.phase==='wind'){
      this.wind=min(1.9,this.elapsed);
      if(this.wind>=1.9)this.change('street');
      return;
    }
    if(this.explore){
      if(hypot(dx,dz)>.05)this.goal=null;
      else if(this.goal){
        const step=dt*2.86,d=hypot(this.goal.x-x,this.goal.z-z);
        dx=(this.goal.x-x)/max(.000001,d,step);dz=(this.goal.z-z)/max(.000001,d,step);
        if(d<=step)this.goal=null;
      }
      const k=dt*2.86/max(1,hypot(dx,dz));
      this.x=max(-3.22,min(3.22,x+k*dx));this.z=max(.34,min(6.45,z+k*dz));
      if(this.x===x&&this.z===z)this.goal=null;
      const yaw=atan2(this.bx-this.x,this.bz-this.z);
      this.facing+=atan2(sin(yaw-this.facing),cos(yaw-this.facing))*min(1,dt*14);
      this.enemyYaw=this.facing-PI;
    }else if(this.phase==='approach'){
      const t=ease(this.elapsed/this.approach);
      this.x=mix(this.origin.x,-.66,t);this.z=mix(this.origin.z,2.55,t);
      this.facing=atan2(this.bx-this.x,this.bz-this.z);
      this.enemyYaw=this.facing-PI;
      if(t>=1)this.change('throw');
    }else if(this.phase==='throw'){
      this.toss=unit(this.elapsed);
      if(this.toss>=.36&&!this.alarm){this.events.push({type:'miss'});this.alarm=1}
      if(this.toss>=.75&&this.afterThrow>5){
        this.afterThrow=0;this.events.push({type:'slap'});
      }
      if(this.toss>=1)this.change('advance');
    }else if(this.phase==='advance'){
      this.duel=ease(this.elapsed/.85);
      this.x=mix(-.66,this.bx-sin(this.facing)*1.28,this.duel);
      this.z=mix(2.55,this.bz-cos(this.facing)*1.28,this.duel);
      if(this.duel>=1)this.change('guard');
    }else if(this.phase==='strike'){
      const duration=times[this.combo];
      let t=unit(this.elapsed/duration);
      // Always show the actual contact pose, even when a slow frame
      // crosses both the hit and the end of the shorter hold.
      if(this.combo<2&&t>=contact){
        const first=this.punch<contact;
        t=first?contact:max(contact,unit((this.elapsed-hold[this.combo])/duration));
        this.afterHit=(t-contact)*duration;
        this.retreat=(t-contact)/(1-contact);
        if(first){
          const {height,depth,lateral}=aims[this.combo];
          const x=this.bx-depth*sin(this.facing)+lateral*cos(this.enemyYaw);
          const z=this.bz-depth*cos(this.facing)-lateral*sin(this.enemyYaw);
          this.count++;
          this.impact={type:'punch',at:this.age,accent:this.combo===0?'oil':'silk',x,y:9+height,z};
          this.events.push(this.impact);
        }
      }
      // Clamp travel as well as the arm on the interrupted third input.
      // Even a long frame may not advance through Zheng Tu's face.
      const drive=advance(this.combo,t);
      this.x=this.launchX+sin(this.facing)*drive;
      this.z=this.launchZ+cos(this.facing)*drive;
      if(this.combo===2&&t>=stopAt){
        this.punch=stopAt;this.change('echo');return;
      }
      this.punch=t;
      const retreat=.22*ease((t-contact)/.34);
      const distance=1.28+retreat;
      this.bx=this.launchX+sin(this.facing)*distance;
      this.bz=this.launchZ+cos(this.facing)*distance;
      if(t>=1){this.punch=0;this.change('guard')}
      return;
    }
    this.moving=unit(hypot(this.x-x,this.z-z)/max(.001,dt*2.9));
  }
}
