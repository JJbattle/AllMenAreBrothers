import {abbotAt,doorsAt} from './wake.js';
import {flight} from './throws.js';
import {spearMarks} from './spearMarks.js';
import {drawGuardian,resetGuardian} from './guardians.js';
import {catchTime,release,resetTime,ramp} from './contest.js';
import * as T from 'three';
import {makeAbbot} from './abbot.js';
import {watchmen} from './gateMonks.js';
import {makeMonk} from './monk.js';
import {height,clamp,lane} from './route.js';
const {sin,cos,PI}=Math;
const unit=v=>clamp(v,0,1);
function mesh(parent,geometry,color,x,y,z){
 const o=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.81}));
 o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o;
}
function oval(parent,c,x,y,z,w,h,d){
 const o=mesh(parent,new T.SphereGeometry(1,16,10),c,x,y,z);o.scale.set(w,h,d);return o;
}
function ring(parent,c,y,r,h,b=r){
 return mesh(parent,new T.CylinderGeometry(r,b,h,22),c,0,y,0);
}
const iron=0x34404a,brass=0xc89b52,red=0x953123;
function captain(){
 const m=makeMonk(),u=m.upper;
 ring(m.head,iron,.153,.226,.125,.246);
 ring(m.head,brass,.095,.25,.023);
 oval(m.head,iron,0,.215,0,.227,.163,.218);
 oval(m.head,brass,0,.344,0,.073,.066,.073);
 oval(m.head,red,0,.479,-.052,.068,.15,.088).rotation.x=-.45;
 for(let j=0;j<6;j++){
  const r=.367+.016*sin(j*.64);
  ring(u,j===0?brass:iron,.036+.072*j,r,.073,r+.022).scale.z=.88;
  for(let k=-3;k<=3;k++)oval(u,brass,r*sin(k*.39),.067+.072*j,r*.9*cos(k*.39),.014,.014,.014);
 }
 for(const s of [-1,1]){
  oval(u,red,s*.37,.445,0,.205,.13,.255);
  oval(u,iron,s*.37,.49,0,.214,.115,.26);
  oval(u,brass,s*.38,.452,.237,.081,.085,.024);
 }
 ring(u,red,.493,.305,.08).scale.z=.86;
 const rod=new T.Group();rod.name='哨棒';m.upper.add(rod);
 ring(rod,0x572918,0,.037,2.2);
 for(const s of [-1,1]){
  ring(rod,brass,s*1.034,.044,.14);
  ring(rod,red,s*.902,.042,.076);
 }
 return {...m,rod};
}
export function company(scene,temple,pavilion){
 const marks=spearMarks(scene);
 // Two short jade flights mark direction without promising a hit on a
 // moving target. Keep them near the pair in a narrow portrait view.
 const arrow=new T.BufferGeometry();
 const vertices=[];
 for(const z of [.66,1])for(const s of [-1,1]){
  vertices.push(0,0,z,.28*s,0,z-.24,0,0,z-.12);
 }
 arrow.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 const aim=new T.Mesh(arrow,new T.MeshBasicMaterial({color:0x93ffdc,side:T.DoubleSide,
  transparent:true,depthWrite:false,opacity:.94}));
 aim.name='投向';scene.add(aim);
 const corps=watchmen(Array.from({length:7},(_,i)=>({height:1.045+i*.009,role:'fighter',soldier:i<4,robe:i<4?0x742e22:0x5c635d})));
 const boss=captain(),sage=makeAbbot();
 const hemShadow=temple.artShadows[2].clone();
 hemShadow.scale.set(.96,.75,1);hemShadow.position.y=.008;
 sage.root.add(hemShadow);
 const focus=mesh(scene,new T.TorusGeometry(.49,.024,6,40),0xffd280,0,0,0);
 focus.rotation.x=PI/2;focus.material.emissive.setHex(0xe57627);
 for(const m of [...corps,boss,sage])scene.add(m.root);
 // The same body rig carries the woodcutter's tied branches.
 const woodsman=watchmen([{height:1.026,u:0,z:0,lane:0,delay:0}])[0];
 const trunk=woodsman.root.children[0];
 ring(trunk,0xb9894c,.84,.058,.19,.341);
 ring(trunk,0x60472e,.75,.338,.025);
 for(let j=0;j<9;j++){
  const stick=ring(trunk,j%2?0x654128:0x90603e,.27,.028,1.04+.26*sin(j*3));
  stick.position.set((j%3-1)*.077,.24,-.244-.068*Math.floor(j/3));
  stick.rotation.z=.18+.065*cos(j);
 }
 scene.add(woodsman.root);let walk=0;
 function road(p,dt){
  if(p.n>5.4)walk+=dt;
  const n=22.7-walk*1.45;
  woodsman.root.visible=n>5.9&&p.n<27&&p.n>1;
  if(!woodsman.root.visible)return;
  const x=lane(n)[0]+.74;
  woodsman.update(walk+.23);
  woodsman.root.position.set(x,height(x,n),-n);
  woodsman.root.rotation.y=Math.atan2(lane(n-.1)[0]-lane(n)[0],.1);
 }
 const statues=temple.art.children,urn=statues[2];
 const fallenShadow=temple.artShadows[2].clone();
 fallenShadow.position.set(-.48,.023,-10.96);
 fallenShadow.scale.set(2.45,2.35,1);temple.temple.add(fallenShadow);
 function clear(){
  for(const m of [...corps,boss,sage])m.root.visible=false;
  focus.visible=aim.visible=false;marks.clear();
 }
 function reset(){
  walk=0;woodsman.root.visible=false;clear();pavilion.scale.y=1;pavilion.rotation.z=0;
  temple.shell.userData.open=0;urn.topple(false);fallenShadow.visible=false;
  for(let i=0;i<2;i++){
   const m=statues[i];resetGuardian(m);temple.artShadows[i].visible=true;m.weapon.rotation.set(0,0,0);m.arm.rotation.set(0,0,0);m.head.rotation.set(0,0,0);m.position.set(i?4.5:-4.5,0,2.5);m.rotation.set(0,i?-.1:.1,0);
   temple.artShadows[i].position.set(i?4.5:-4.5,.024,2.5);
  }
 }
 // World coordinates, shared by both rigs. The officer holds the inner
 // grips, the monk takes the outer grips. Flight starts at the release pose.
 function shaft(b,p,a){
  const v=b.clash,held=Math.min(v,release);
  const loft=ramp(held,1.23,release),q=(v-held)/(resetTime-release);
  const tilt=.08*sin(held*13)*(1-loft)+q*PI*2;
  const dir=b.axis,dx=cos(dir),dz=sin(dir);
  const center=new T.Vector3(q?b.pair.x:(a.x+p.x)/2,
   10.16+.04*sin(held*12)*(1-loft)+.26*loft+q*(7.5-8.7*q),
   q?-b.pair.n:-(a.n+p.n)/2);
  center.x+=dx*q*4;center.z+=dz*q*4;
  return {center,axis:new T.Vector3(dx*cos(tilt),sin(tilt),dz*cos(tilt)),
    blend:ramp(v,0,catchTime)*(1-ramp(v,release,release+.17))};
 }
 function draw(b,p,t){
  clear();
  const {stage}=b;
  if(b.aim&&!b.lost){
   const {x,n,dir,length}=b.aim;
   aim.visible=length>.35;
   aim.position.set(x,(['flank','line','court'].includes(stage)?9:height(x,n))+.066,-n);
   aim.rotation.y=PI-dir;
   aim.scale.z=Math.min(length,1.62+.11*sin(9*t));
  }
  let clay;
  for(const a of b.enemies){
   const y=['duel','line','flank','court','giants'].includes(stage)?9:height(a.x,a.n);
   const fly=4*(a.fly/flight)*(1-a.fly/flight);
   if(a===b.lock||stage==='post'){
    focus.visible=!!a.hp;focus.position.set(a.x,y+.043,-a.n);
   }
   if(stage==='court'){
    const m=b.cast[a.i];
    Object.assign(m,{x:a.n-44,n:-a.x-12.5,lift:fly*.89,pull:a.pull,yaw:PI/2-a.dir,
     hp:a.hp,reaction:a.reaction,variant:a.variant,run:a.run,distance:a.distance,held:a.held,stun:a.stun,hurt:a.hurt,swing:a.swing,down:a.down,ready:true});
   }else if(stage==='giants'){
    const impact=drawGuardian(statues[a.i],temple.artShadows[a.i],a,b,p);
    if(impact)clay=impact;
   }else if(stage==='duel'){
    const {root,rod}=boss,v=b.clash||0;
    const drop=a.down,tilt=PI*.5*drop;
    root.visible=true;
    // Roll onto the rear heel, then settle on the raised armour rim.
    const support=.36*sin(tilt)-.137*sin(PI*drop)+.019*ramp(drop,.96,1);
    root.position.set(a.x,y+support+fly*.8,-a.n);
    root.rotation.set(-tilt+(a.hp?fly:0),PI-a.dir,0,'YXZ');
    // Keep both hands on the same shaft through the change of grip.
    const shared=v?shaft(b,p,a):null;
    b.shared=shared;
    const f=a.swing,wind=sin(PI*unit(f/.62)),drive=sin(PI*unit((f-.43)/.38));
    const variant=a.variant||0;
    const grip=new T.Vector3(0,.34,.47),axis=new T.Vector3(1,.23,0);
    if(a.parry){grip.set(0,.46,.55);axis.set(.4,.9,0)}
    else if(v){grip.set(0,.31,.48);axis.set(1,0,0)}
    else if(variant===0){
      axis.lerp(new T.Vector3(.29,.1,.96),Math.min(1,wind+drive));
      grip.z+=.11*drive-.16*wind;
    }else if(variant===1){
      axis.set(1,.16,.63*(wind-drive));grip.x+=.22*(wind-drive);
      axis.z-=1.65*drive;grip.z+=.10*drive;
    }else{
      grip.y+=.45*wind-.22*drive;axis.set(.9,-.25,.4*drive);
    }
    axis.normalize();
    // The AI deals damage at .62, while the monk's fist/foot lands at .46.
    const strike=f<.62?f*.46/.62:.46+(f-.62)*.54/.38;
    boss.update(t,a.run,0,null,0,{
     staff:b.bare||v>release?null:{grip,axis},ready:true,shared,inner:true,
     guard:a.parry>0||a.repeat>=2&&!a.swing&&!a.hurt,contest:v,
     flinch:a.reaction==='hook'?1:a.reaction==='stamp'?-1:0,punch:strike,stamp:b.bare&&variant===2?strike:0,
     combo:b.bare?[0,1,0,2][variant]:variant,hurt:a.hurt*(1-drop),fall:drop});
    rod.visible=!b.bare;
    if(shared){
     const weight=ramp(v,0,catchTime);
     grip.lerp(boss.upper.worldToLocal(shared.center.clone()),weight);
     axis.lerp(shared.axis.clone().transformDirection(boss.upper.matrixWorld.clone().invert()),weight).normalize();
    }
    rod.position.copy(grip);
    rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis);
   }else if(stage!=='drill'&&stage!=='post'){
    const m=corps[a.i+(['road','reinforce'].includes(stage)?4:0)];
    m.root.visible=true;m.root.position.set(a.x,y+fly*.89,-a.n);
    m.root.rotation.set(0,PI-a.dir,0);
    m.brace(a.distance,a.run,t,a);
    if(!b.lost&&(stage==='line'||stage==='flank'))marks.show(a);
   }
  }
  return clay;
 }
 function wake(t){
  clear();
  temple.shell.userData.open=doorsAt(t);
  if(!fallenShadow.visible){urn.topple(true);fallenShadow.visible=true}
  const pose=abbotAt(t),{x,distance,gather}=pose;
  sage.root.visible=true;
  sage.root.position.set(x,9.018+.038*Math.sin(Math.PI*ramp(distance,.33,1.20)),-43.85);
  sage.root.rotation.y=PI/2-.107*gather;
  sage.pose(pose,t);
 }
 reset();return {clear,reset,draw,wake,road};
}
