import * as T from 'three';
import {ramp} from './contest.js';

const {PI,sin,cos}=Math;
const unit=x=>T.MathUtils.clamp(x,0,1);
export const contact=.30,release=.91,duration=1.54;
const labels={drive:'破甲',hook:'摆拳',stamp:'震踏',burst:'迸发'};

// Only the last guardian enters the held pose. The other continues to fall.
export function finishGuardians(b,p,t){
 const f=b.finale;
 f.time=t;f.label=labels[f.kind];
 f.set=ramp(t,0,contact);
 f.drop=ramp(t,release,duration-.07);
 f.hold=f.set*(1-ramp(t,release,release+.17));
 p.dir=f.dir;
 b.guard=false;b.hurt=b.step=b.charge=0;
 b.punch=f.kind==='burst'||t>=release+.39?0:.46+.54*ramp(t,release,release+.39);
 b.burst=f.kind==='burst'?.24*(1-ramp(t,release,release+.29)):0;
 f.foe.down=f.drop;
}

export function resetGuardian(m){
 m.visible=true;
 m.waist.position.y=2;m.waist.rotation.set(0,0,0);m.legs.scale.y=1;
 for(const boot of m.boots){
  boot.rotation.x=0;boot.position.y=1.32;
 }
}

export function drawGuardian(m,shadow,a,b,p){
 const f=b.finale?.foe===a?b.finale:null;
 const w=ramp(b.time,.46,1.58),s=a.i?1:-1;
 const rise=ramp(a.swing,0,.37)*(1-ramp(a.swing,.38,.62));
 const smash=ramp(a.swing,.43,.62)*(1-ramp(a.swing,.71,1));
 const settle=sin(PI*ramp(a.swing,.62,.92));
 const arc=ramp(a.swing,.36,.62)-ramp(a.swing,.68,1);
 const brace=a.open?unit(a.open*2)*(1-unit((a.swing-.15)*3)):0;
 const gait=a.distance*4.6,stride=a.run*sin(gait);
 const k=f?.set||0,hook=f?.kind==='hook',low=f?.kind==='stamp'||f?.kind==='burst';
 const turn=hook?.91:low?.42:.22;
 const crouch=T.MathUtils.lerp(.12*smash+.14*brace+.085*settle,hook?.45:low?.38:.17,k);
 // Anchor the boots at the ground, let the apron cover the compressed knees.
 m.legs.scale.y=1-crouch/1.32;
 for(const [i,boot] of m.boots.entries()){
  const phase=gait+i*PI,step=a.run*(1-k)*(1-a.down);
  boot.rotation.x=.22*cos(phase)*step;
  boot.position.y=1.32+.136*Math.max(0,sin(phase))*step;
 }
 m.waist.position.y=2-crouch;
 m.waist.rotation.set(T.MathUtils.lerp(-.16*rise+.43*smash-.12*a.hurt+.31*brace,turn,k),
   (.33*rise-.27*arc)*(a.i?.12:1)*(1-k),.046*stride+s*.065*rise,'YXZ');
 m.weapon.rotation.set(-.52*rise+1.62*arc+.48*brace+.56*k,.23*rise,
   -.2*rise+(a.i?.07:.48)*arc+.36*k);
 m.arm.rotation.set(-1.28*rise+.48*smash+.64*k,-.36*smash,.12*k);
 m.head.rotation.set(T.MathUtils.lerp(.24*ramp(b.time,.14,1.2)+.19*rise-.17*smash,hook?-.56:.16,k),
   .17*sin(PI*w)+(hook?s*.18*k:0),s*(.17*a.hurt*(1-k)+(hook?.29:0)*k));
 let x=a.x,n=a.n;
 if(f){
  const gap=hook?2.22:low?1.85:1.58;
  x=T.MathUtils.lerp(x,p.x+sin(f.dir)*gap,k);
  n=T.MathUtils.lerp(n,p.n+cos(f.dir)*gap,k);
 }
 m.position.set(s*4.5*(1-w)+(n-44)*w,.31*sin(w*PI)-.68*w-3.75*a.down*a.down,2.5*(1-w)+(x+12.5)*w);
 m.rotation.set(-.67*a.down,w*(PI/2-a.dir),s*(a.finishBeat===1?.87:.31)*a.down,'YXZ');
 m.visible=shadow.visible=a.down<1;
 shadow.position.set(m.position.x,.028,m.position.z);
 if(!f)return;
 // The head is mirrored on the second guardian. Resolve the point from
 // the moving mesh, then solve the monk's arm in his own chest frame.
 if(low)f.point=new T.Vector3(p.x+.4*sin(f.dir),9.07,-p.n-.4*cos(f.dir));
 else if(hook)f.point=m.head.localToWorld(new T.Vector3(.14*s,.37,.48));
 else f.point=m.waist.localToWorld(new T.Vector3(0,.677,.614));
 if(!low){
  f.wrist=f.point.clone().addScaledVector(new T.Vector3(-sin(f.dir),0,cos(f.dir)),hook?.089:.074);
 }
 if(!f.struck&&f.time>=contact){
  f.struck=true;
  const {x,y,z}=f.point;
  return {type:'clay',x,y,z};
 }
}

// Orbit towards the contact point; interpolate angles to avoid travelling
// straight through the pair after a manual orbit. Portrait needs more room.
export function finisherCamera(f,cam,base,look,theta){
 const cut=ramp(f.time,0,contact)*(1-ramp(f.time,release,duration));
 const low=f.kind==='stamp'||f.kind==='burst';
 // The temple façade occupies x <= -8.44. Prefer the striking side,
 // then the reverse angle. Keep the orbit on the stairs side of the wall.
 const preferred=f.kind==='hook'?-1:1;
 const dist=Math.max(low?4.4:3.62,1.27/(cam.aspect*Math.tan(cam.fov*PI/360)));
 if(!f.side){
  f.side=f.point.x+sin(-f.dir+preferred*1.16)*dist< -8.05?-preferred:preferred;
 }
 const aim=-f.dir+f.side*1.16;
 const fromStairs=angle=>Math.atan2(-cos(angle),sin(angle))+PI/2;
 const orbit=T.MathUtils.lerp(fromStairs(theta),fromStairs(aim),cut);
 const target=f.point.clone();
 target.y=low?10.18:10.58;
 const radius=T.MathUtils.lerp(Math.hypot(base.x-look.x,base.z-look.z),dist,cut);
 const elevation=T.MathUtils.lerp(base.y-look.y,low?1.65:-.14,cut);
 look.lerp(target,cut);
 const limit=Math.asin(T.MathUtils.clamp((-8.05-look.x)/radius,-1,1));
 const angle=T.MathUtils.clamp(orbit,limit,PI-limit);
 base.set(radius*sin(angle),elevation,radius*cos(angle)).add(look);
}

// In portrait the two figures start far apart on their pedestals. Frame
// the live meshes, not the destinations they will occupy after the blink.
export function frameGate(b,p,art,cam,target,dt,manual){
 const view=b.gateView??={blend:manual?0:1};
 const ease=1-Math.exp(-6*dt);
 view.blend=T.MathUtils.lerp(view.blend,manual?0:1,ease);
 let left=p.n,right=p.n;
 const figures=[];
 for(const a of b.enemies){
  if(!a.hp&&a!==b.finale?.foe)continue;
  const m=art.children[a.i],n=44+m.position.x;
  left=Math.min(left,n);right=Math.max(right,n);
  figures.push({n,x:m.position.z-12.5});
 }
 const mid=(left+right)/2;
 view.center=T.MathUtils.lerp(view.center??mid,mid,ease);
 const strength=view.blend*(1-ramp(cam.aspect,.55,1));
 target.z=T.MathUtils.lerp(target.z,-view.center,strength);
 target.y+=.27*strength;
 cam.fov+=9*strength;
 const width=Math.tan(cam.fov*PI/360)*cam.aspect;
 const space=(n,r)=> (Math.abs(n+target.z)+r)/width;
 let radius=Math.max(6.65,space(p.n,.57));
 for(const m of figures)radius=Math.max(radius,space(m.n,.85)+m.x-p.x+.59);
 view.distance=T.MathUtils.lerp(view.distance??radius,Math.min(radius,14),ease);
 return T.MathUtils.lerp(6.65,Math.min(14,view.distance),strength);
}
