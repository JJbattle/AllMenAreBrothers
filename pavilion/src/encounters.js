// Block the two encounters spatially without starting a fight. Coordinates
// on the mountain are (east,north). In the temple they are (right,forward)
// from the inside edge of the arch, so a side lane can be checked in plan.
export const patrol=[
  {delay:.1,height:1.03,robe:0x525d68,pace:2.35,route:[[.58,34.88],[1.02,33.95],[1.38,32.99]]},
  {delay:.52,height:.985,robe:0x816952,pace:2.69,route:[[8.8,34.42],[7.2,33.8],[6.47,33.33]]}
];
const wing=[[13.35,10.5],[10.3,10.5],[8.6,10.5]];
const passage=[[13.8,19.35],[10.65,17.35],[8.5,16]];
const entry=(side,path,...last)=>[...path,...last].map(([u,d])=>[side*u,d]);
export const defenders=[
  // First pair closes from the open rooms. Leave both the door axis and
  // the left side of the incense plinth clear for the third group.
  {delay:.12,height:1.04,robe:0x665f52,pace:4.36,route:entry(-1,wing,[6.6,9.83],[4.65,8.77],[3.14,7.52])},
  {delay:.41,height:.985,robe:0x596572,pace:4.58,route:entry(1,wing,[6.58,10],[4.66,9.11],[3.61,7.96])},
  // Come around the back corners. Keep the abbot's central door shut.
  {delay:1.67,height:.975,robe:0x576869,pace:4.21,route:entry(1,passage,[5.83,14.68],[3.48,13.15],[2.41,11.58])},
  {delay:2.1,height:1.06,robe:0x7d6c56,pace:4.41,route:entry(-1,passage,[6.84,14.87],[5.32,13.28],[4.54,11.71])},
  {delay:3.78,height:1,robe:0x495864,pace:4.07,route:entry(-1,passage,[6.63,15.14],[4.43,14.69],[2.25,14.1],[1.36,13.52])},
  {delay:4.22,height:1.02,robe:0x80624e,pace:3.88,route:entry(1,wing,[7.84,10.56],[6.67,10.89],[5.74,11.36])}
];

const {atan2,cos,hypot,max,min,sin}=Math;
const clamp=t=>max(0,min(1,t));
const soft=t=>(t=clamp(t),t*t*(3-2*t));
export function turnToward(a,b,t){
  return a+t*atan2(sin(b-a),cos(b-a));
}
// Round the heading through a bend, then brake smoothly over the last pace.
// Movement follows the measured aisle centre until the jambs have cleared.
export function approach(actor,time){
  let {route,pace,delay}=actor;
  const elapsed=max(0,time-delay);
  let length=0;
  for(let i=1;i<route.length;i++)length+=hypot(route[i][0]-route[i-1][0],route[i][1]-route[i-1][1]);
  const stop=length/pace+.18, left=max(0,stop-elapsed);
  const progress=left<.36?length-pace*left*left/.72:pace*elapsed;
  let d=progress,heading;
  for(let i=1;i<route.length;i++){
    const [a,b]=route[i-1],[c,e]=route[i],l=hypot(c-a,e-b);
    const angle=atan2(c-a,b-e);
    if(d<=l||i===route.length-1){
      const t=min(1,d/l);
      return {x:a+(c-a)*t,n:b+(e-b)*t,yaw:i===1?angle:turnToward(heading,angle,soft(d/.49)),
        distance:progress,run:soft(elapsed/.15)*soft(left/.38),face:soft((.45-left)/.45)};
    }
    heading=angle;d-=l;
  }
}
export class EncounterCue{
  reset(p){
    this.bay=p&&(p.n>28.4||p.x< -8)?3:-1;
    this.court=-1;
    this.wait=p&&p.x< -13.6&&p.n>34?0:.78;
  }
  constructor(){this.reset()}
  step(p,opened,dt){
    if(this.bay<0&&p.n>25.92)this.bay=0;
    if(this.bay>=0)this.bay=min(this.bay+dt,3);
    if(this.court<0&&opened&&p.x< -13.6&&p.n>34){
      this.wait-=dt;
      if(this.wait<=0)this.court=0;
    }
    if(this.court>=0)this.court=min(this.court+dt,9);
  }
}
