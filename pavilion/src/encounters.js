// Stage the two encounters in their respective frames. Coordinates
// on the mountain are (east,north). In the temple they are (right,forward)
// from the inside edge of the arch, so a side lane can be checked in plan.
import {courtLine} from './pathSurface.js';

// Face downhill across the paving, one staff on either side of the centre.
const exit=courtLine(1);
const line=courtLine(.615);
function onLine(offset){
  return [line.x+offset*line.acrossX,line.n+offset*line.acrossN];
}
export const patrol=[
  {delay:.06,height:1.03,robe:0x525d68,stick:-1.07,pace:2.82,route:[[13.14,36.34],[12.07,35.33],onLine(-1.55)]},
  {delay:.32,height:.985,robe:0x816952,stick:1.18,pace:3.05,route:[[14.97,36.1],[14.5,34.28],onLine(1.55)]}
];

// The two sentries cover the *exit*, even against a diagonal approach.
// They close ranks when the player feints to either shoulder. No static
// obstacle on this floor: continuing the tour releases this encounter.
const rangeToExit=(x,n)=>Math.hypot(x-exit.x,n-exit.n);
const reach=5.85;
export class PatrolBlock{
  constructor(){this.reset()}
  reset(p){
    this.open=p&&(p.n>=37||rangeToExit(p.x,p.n)<reach)?1:0;
    this.released=!!this.open;
    this.notified=false;
    this.last=[];
  }
  release(){this.released=true}
  step(dt){
    if(this.released)this.open=Math.min(1,this.open+dt/.84);
  }
  // Retain the tangential component for a sidestep or retreat. The
  // correction cannot take a player through the edge of the walkable mesh.
  intercept(p,x0,n0,clear){
    if(this.released||p.n<27||p.n>=37)return false;
    const r=rangeToExit(p.x,p.n);
    if(r>=reach)return false;
    if(!r){p.x=x0;p.n=n0;return true}
    const x=exit.x+(p.x-exit.x)*reach/r,n=exit.n+(p.n-exit.n)*reach/r;
    if(clear(x,n)){p.x=x;p.n=n}
    else{p.x=x0;p.n=n0}
    return true;
  }
  pose(i,p,x,n,dt){
    const side=i===0?-1:1;
    const near=soft((9-rangeToExit(x,n))/3.1)*p.face;
    // Limit the pair's centre so that the outer man stays inside the
    // bank and the other keeps a full staff's width even at the wall.
    const centre=Math.max(-.989,Math.min(.375,Math.atan2(x-exit.x,exit.n-n)));
    const angle=centre+side*.235;
    const release=soft(this.open);
    const u=p.x+near*(exit.x+4.62*Math.sin(angle)-p.x);
    const v=p.n+near*(exit.n-4.62*Math.cos(angle)-p.n);
    const [a,b]=onLine(side*2.86);
    const last=this.last[i];
    // Freeze the starting position of the parting motion so that a
    // flank approach does not pull a retreating monk through the player.
    if(this.released&&last&&!last.from)last.from=[last.x,last.n];
    const [c,d]=last?.from??[u,v];
    p.x=c+(a-c)*release;p.n=d+(b-d)*release;
    if(last){
      const step=Math.hypot(p.x-last.x,p.n-last.n);
      p.distance=last.distance+step;
      p.run=Math.max(p.run*(1-release),Math.min(.72,step/(3*Math.max(.001,dt))));
    }
    this.last[i]={x:p.x,n:p.n,distance:p.distance,from:last?.from};
    return p;
  }
}
const wing=[[13.35,10.5],[10.3,10.5],[8.6,10.5]];
const passage=[[13.8,19.35],[10.65,17.35],[8.5,16]];
const entry=(side,path,...last)=>[...path,...last].map(([u,d])=>[side*u,d]);
// Three staggered ranks. Each of the four passages admits exactly three men.
// The dark-robed vanguard takes the floor. Grey robes hold the outer ring.
const ranks=[
  ['fighter',-1,wing,.05,1.04,4.36,[[6.6,9.8],[4.65,8.77],[3.14,7.52]]],
  ['fighter', 1,wing,.26,.985,4.58,[[6.58,10],[4.66,9.11],[3.61,7.96]]],
  ['fighter', 1,passage,.44,.975,4.45,[[5.83,14.68],[3.48,13.15],[2.41,11.58]]],
  ['fighter',-1,passage,.72,1.06,4.41,[[6.84,14.87],[5.32,13.28],[4.54,11.71]]],
  ['fighter',-1,wing,1.26,1,4.14,[[6.76,9.08],[6.18,7.4],[5.74,5.7]]],
  ['fighter', 1,wing,1.47,1.02,4.13,[[6.74,9.04],[6.18,7.4],[5.84,5.59]]],
  ['extra', 1,passage,1.65,.96,4.2,[[6.68,16.5],[4.15,17.5]]],
  ['extra',-1,passage,1.88,1.01,4.39,[[6.84,16.8],[4.32,17.3]]],
  ['extra',-1,wing,2.36,.986,4.07,[[7.22,11.6]]],
  ['extra', 1,wing,2.52,1.03,3.94,[[7.3,11.52]]],
  ['extra', 1,passage,2.82,.978,4.02,[[7.45,15.17]]],
  ['extra',-1,passage,3.08,1.04,4.18,[[7.24,15.12]]]
];
export const defenders=ranks.map(([role,side,path,delay,height,pace,stops],i)=>({
  role,delay,height,pace,route:entry(side,path,...stops),
  robe:(role==='fighter'?[0x37495b,0x4b5864,0x394753]:[0x948576,0x8b8074,0x958d7f])[i%3]
}));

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
