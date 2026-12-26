import assert from 'node:assert/strict';
import * as T from 'three';
import {makeMonk} from './src/monk.js';
import {buildTempleArt} from './src/templeArt.js';
import {Boxing} from './src/boxing.js';
import {finishGuardians,drawGuardian,resetGuardian,finisherCamera,contact,release,duration} from './src/guardians.js';

const monk=makeMonk(),art=buildTempleArt(),shadow=new T.Object3D();
art.position.set(-12.5,9,-44);art.rotation.y=Math.PI/2;
const cam=new T.PerspectiveCamera(52,1,.048,150);
const noop=()=>{};
const cases=['drive','hook','stamp','burst'];
for(const kind of cases){
 let meshGap=0,arm=0,edge=0;
 for(const rate of [16,30,60,120])for(const i of [0,1]){
  const dt=1/rate,dir=i?-.6:-2.3;
  const h={x:-4.5,n:44,dir};
  const b=new Boxing('giants',[[0,0],[0,0]],noop);
  b.time=2;
  const a=b.enemies[i],other=b.enemies[1-i],m=art.children[i];
  Object.assign(a,{hp:1,open:1,rest:2,x:h.x+1.72*Math.sin(dir),n:h.n+1.72*Math.cos(dir)});
  Object.assign(other,{hp:0,down:1});
  b.resume=cases.indexOf(kind);
  b.pressure=.5;
  for(let j=0;j<rate&&!b.done;j++)b.tick(dt,h,{attack:!j,guard:kind==='burst'});
  assert(b.done&&b.finale?.kind===kind);
  let hits=0;
  for(let j=1;j<=Math.ceil(duration*rate);j++){
   const t=j*dt;
   finishGuardians(b,h,t);
   const event=drawGuardian(m,shadow,a,b,h);
   if(event){
    hits++;assert(event.type==='clay'&&t>=contact&&t<contact+dt);
   }
   if(t<contact||t>release)continue;
   monk.root.position.set(h.x,9,-h.n);monk.root.rotation.y=Math.PI-h.dir;
   monk.update(t,0,0,null,0,b.pose);
   art.updateMatrixWorld(true);monk.root.updateMatrixWorld(true);
   const f=b.finale;
   if(f.wrist&&t-dt<contact){
    const mesh=kind==='drive'?m.waist.children[0]:m.head;
    const fist=monk.root.getObjectByName(kind==='hook'?'左手':'右手');
    const v=new T.Vector3(),points=[];
    const vertices=mesh.geometry.attributes.position;
    for(let n=0;n<vertices.count;n++){
     v.fromBufferAttribute(vertices,n).applyMatrix4(mesh.matrixWorld);
     if(v.distanceTo(f.point)<.18)points.push(v.clone());
    }
    let best=Infinity;
    const fistVertices=fist.geometry.attributes.position;
    for(let n=0;n<fistVertices.count;n++){
     v.fromBufferAttribute(fistVertices,n).applyMatrix4(fist.matrixWorld);
     for(const pt of points)best=Math.min(best,pt.distanceTo(v));
    }
    meshGap=Math.max(meshGap,best);assert(best<.012,'contact outside tolerance '+best);
   }
   if(f.wrist){
    const hand=monk.root.getObjectByName(kind==='hook'?'左手':'右手');
    const wrist=hand.getWorldPosition(new T.Vector3());
    assert(wrist.distanceTo(f.wrist)<1e-6);
    const shoulder=monk.upper.localToWorld(new T.Vector3(kind==='hook'?.285:-.285,.521,-.011));
    arm=Math.max(arm,shoulder.distanceTo(wrist));

   }
   for(const aspect of [360/840,390/844,844/390,1280/720]){
    cam.aspect=aspect;cam.fov=aspect<1?62:52;cam.updateProjectionMatrix();
    const look=new T.Vector3(h.x,10.2,-h.n);
    cam.position.set(h.x+6,11.2,-h.n);
    finisherCamera(f,cam,cam.position,look,Math.PI/2);
    cam.lookAt(look);cam.updateMatrixWorld();
    for(const point of [f.point,monk.head.getWorldPosition(new T.Vector3()),m.head.localToWorld(new T.Vector3(0,.46,.25))]){
     const screen=point.clone().project(cam);
     edge=Math.max(edge,Math.abs(screen.x),Math.abs(screen.y));
    }
   }
  }
  assert.equal(hits,1);assert(!m.visible&&!shadow.visible);
  resetGuardian(m);assert(m.visible&&m.waist.position.y===2&&m.legs.scale.y===1);
 }
 assert(edge<.9&&arm<.654);
 console.log(kind,'max |NDC|',edge.toFixed(3),arm?'max contact gap (mm) '+(meshGap*1000).toFixed(2):'ground impact');
}

// Sweep the façade from both ends. A manual orbit can start on the far
// side, but the held shot must stay in front of the gate.
for(const kind of cases)for(let j=0;j<48;j++){
 const dir=2*Math.PI*j/48;
 const f={kind,dir,time:.56,point:new T.Vector3(-7.62,10.45,-44)};
 const eye=new T.Vector3(-2,11,-44),look=new T.Vector3(-7,10,-44);
 finisherCamera(f,cam,eye,look,Math.PI-dir);
 assert(eye.x>=-8.051&&eye.distanceTo(look)>3);
}
for(const i of [0,1]){
 const b=new Boxing('giants',[[0,1.8],[0,1.8]],noop),h={x:0,n:0,dir:0};
 b.enemies[1-i].hp=0;b.enemies[i].rest=0;
 b.tick(.02,h);assert.equal(b.enemies[i].variant,i?2:1);
 const a=b.enemies[i];a.swing=.69;a.open=1;
 b.punch=.45;b.beat=0;b.action='jab';b.foe=a;
 b.tick(.03,h);assert.equal(a.hp,8);
}
console.log('Facade orbit, guardian variants and recovery punish verified.');
