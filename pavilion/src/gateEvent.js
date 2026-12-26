// The sweep of each 2 m leaf is on the courtyard side of the gate.
// Leave the central sightline clear and stagger the three retreats.
export const sentries=[
  {u:-1.72,z:6.85,lane:-.85,delay:.08,height:1.02},
  {u:.15,z:6.0,lane:.04,delay:0,height:.96},
  {u:1.87,z:7.5,lane:.84,delay:.24,height:1.05}
];
const unit=t=>Math.max(0,Math.min(1,t));
const ease=t=>(t=unit(t),t*t*(3-2*t));
export function withdrawal(actor,t){
  const elapsed=Math.max(0,t-actor.delay);
  const run=Math.max(0,elapsed-.21),turn=ease(elapsed/.28);
  const z=actor.z-4.55*run;
  const u=actor.u+(actor.lane-actor.u)*ease(run/.62)+actor.lane*2.7*ease(-z/2.4);
  return {u,z,turn,run};
}
const crossing=8,contact=-7.85;
export class GateEvent {
  constructor(){this.reset()}
  reset(p){
    this.elapsed=-1;
    this.strike=-1;
    if(!p||p.n<34||p.n<39.5&&p.x> -2.5)return;
    if(p.x<contact){this.elapsed=3;this.strike=1}
    else if(p.x<5.5)this.elapsed=3;
  }
  get opened(){return this.strike>=.68}
  get swing(){
    if(this.strike>=0)return ease((this.strike-.22)/.46)+.027*Math.sin(Math.PI*unit((this.strike-.68)/.2));
    return 1-ease((this.elapsed-2.02)/.58);
  }
  get force(){return Math.sin(Math.PI*unit(this.strike/.46))**2}
  // Only hold the forward component at the door. Leave the walk queue
  // intact so tapping behind the gate works just like holding W.
  step(p,dt){
    if(this.elapsed<0&&p.n>=39.5&&p.x<=crossing)this.elapsed=0;
    if(this.elapsed>=0)this.elapsed=Math.min(3,this.elapsed+dt);
    if(this.strike>=0)this.strike=Math.min(1,this.strike+dt);
    if(p.n>34&&p.x<=contact&&!this.opened){
      if(this.strike<0&&this.elapsed>=2.6)this.strike=0;
      p.x=contact;
      return true;
    }
    return false;
  }
}
