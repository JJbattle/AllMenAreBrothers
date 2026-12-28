import * as T from 'three';
import {marketInk} from './marketInk.js';
import {makeButcher} from './butcher.js';
import {makeMarketLane} from './marketLane.js';
import {makeMarketStalls} from './marketStalls.js';
import hornURL from '../assets/market-horn.mp3';
import crowdURL from '../assets/market-square.mp3';

const {sin,cos,PI,max,min}=Math;
const {clamp,lerp:mix,smoothstep:ease}=T.MathUtils;

// Capture the hand and face in the same coordinate system as the stalls.
// The leaf loses momentum at the face, the contents scatter independently.
function parcel(root,palm){
  const leaf=new T.Group(),geo=new T.CircleGeometry(.265,48);
  const v=geo.attributes.position;
  for(let i=1;i<v.count;i++){
    const a=i*PI/24,k=.93+.063*cos(8*a)+.058*sin(5*a);
    v.setXYZ(i,v.getX(i)*k,v.getY(i)*k,.06+.038*sin(6*a));
  }
  geo.computeVertexNormals();
  const disk=new T.Mesh(geo,new T.MeshLambertMaterial({color:0x668449,side:T.DoubleSide}));
  disk.rotation.x=-PI/2;leaf.add(disk);root.add(leaf);
  const veins=[];
  for(let i=1;i<v.count;i+=3)veins.push(0,0,.004,v.getX(i),v.getY(i),v.getZ(i)+.004);
  const lines=new T.BufferGeometry();
  lines.setAttribute('position',new T.Float32BufferAttribute(veins,3));
  disk.add(new T.LineSegments(lines,new T.LineBasicMaterial({color:0xb1b16c})));
  const bits=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial(),62);
  bits.frustumCulled=false;root.add(bits);
  const frag=new T.Object3D(),release=new T.Vector3(),hit=new T.Vector3();
  for(let i=0;i<bits.count;i++)bits.setColorAt(i,new T.Color([0xe89071,0xf8d4a7,0xca654a,0xc06544][i%4]));
  return b=>{
    const t=b.toss,age=t<.75?0:b.afterThrow;
    leaf.visible=bits.visible=age<1.6||t<.75;
    if(!leaf.visible)return;
    if(t<.36){
      palm.getWorldPosition(release);root.worldToLocal(release);
      release.y+=.068;
      hit.set(b.bx+.26*sin(b.enemyYaw),1.59,b.bz+.26*cos(b.enemyYaw));
    }
    const f=clamp((t-.36)/.39,0,1),s=min(.75,age);
    leaf.position.lerpVectors(release,hit,f);
    leaf.position.y+=.51*sin(PI*f)+s*.57-3.56*s*s;
    leaf.position.x+=s*1.64;leaf.position.z+=s*.42;
    leaf.rotation.set(-.15-1.36*f+2.02*s,f*2+s*6,.25*f-.33*s);
    leaf.scale.setScalar(1-ease(age,1.14,1.58));
    for(let i=0;i<bits.count;i++){
      const a=i*2.399,r=.023*Math.sqrt(i),h=.109-.0014*i;
      const drop=min(age,.9),spread=drop*(.55+.13*(i%9));
      frag.position.set(r*sin(a)+spread*cos(3*a),h+drop*(.4+1.72*sin(a))-5.1*drop*drop,
        r*cos(a)+spread*sin(3*a)+f*.10+drop*.39);
      frag.position.add(age?hit:leaf.position);
      frag.position.y=max(.012,frag.position.y);
      frag.rotation.set(a+s*11,2*a+s*6,3*a);
      frag.scale.set(.046,.032,.039).multiplyScalar((.56+.12*(i%6))*(1-ease(age,1,1.5)));
      frag.updateMatrix();bits.setMatrixAt(i,frag.matrix);
    }
    bits.instanceMatrix.needsUpdate=true;
  };
}

export function makeStreet(scene,pavilion,monk,shadow,soil,reduced){
  const root=new T.Group();root.position.y=9;root.visible=false;scene.add(root);
  const lane=makeMarketLane(root,pavilion,soil),crowd=makeMarketStalls(root);
  const ink=marketInk(root,reduced);
  const butcher=makeButcher(),food=parcel(root,monk.palm);
  const contact=new T.Mesh(new T.PlaneGeometry(1.44,1.1),shadow.material);
  contact.rotation.x=-PI/2;
  root.add(butcher.root,contact);
  const horn=new Audio(hornURL),voices=new Audio(crowdURL);
  voices.loop=true;
  const start=()=>{
    for(const a of [horn,voices])if(a.paused&&!a.ended)a.play().catch(()=>{});
  };
  const pause=()=>{horn.pause();voices.pause()};
  function begin(wind){
    horn.volume=.78;voices.volume=wind?0:.42;
    for(const a of [horn,voices])a.currentTime=0;
  }
  let fear=0,called=false;
  // Use only locally installed Mandarin voices. A missing voice is not
  // a reason to hold the cut, issue network requests or replay the call.
  function call(){
    const synth=window.speechSynthesis;
    if(!synth||synth.speaking||synth.pending||!window.SpeechSynthesisUtterance)return;
    const voice=synth.getVoices().find(v=>v.localService&&/^zh[-_](CN|Hans)/i.test(v.lang)
      &&/Kangkang|Yunxi|Yunjian|Li-mu|Li Mu|Binbin|康康|云希|云健|李慕|斌斌/i.test(v.name));
    if(!voice)return;
    const cue=new SpeechSynthesisUtterance('智深！');
    cue.voice=voice;cue.lang=voice.lang;cue.rate=.94;cue.pitch=.79;
    synth.speak(cue);
  }
  function tick(b,time,dt){
    lane(time);
    fear=b.alarm?min(1,fear+dt*3.4):0;
    crowd(time,fear);
    butcher.root.position.set(b.bx,0,b.bz);butcher.root.rotation.y=b.enemyYaw;
    butcher.update(b.age,b.foe);
    contact.position.set(b.bx+.21*b.down,.012,b.bz-.70*b.down);
    contact.scale.y=1+1.58*b.down;
    food(b);ink(b);
    if(!b.finished)called=false;
    else if(!called){called=true;call()}
    const quiet=b.finished?0:1;
    horn.volume=.78*quiet;
    voices.volume=(.42-fear*.25)*ease(b.wind,.77,1.72)*quiet;
    if(!quiet&&(!horn.paused||!voices.paused))pause();
  }
  const look=new T.Vector3(),side=new T.Vector3(),focus=new T.Vector3();
  function frame(cam,b,yaw,pitch,zoom,bump){
    const narrow=clamp((1.25-cam.aspect)/.82,0,1);
    const move=b.explore||b.phase==='wind'?1:b.phase==='approach'?1-ease(b.elapsed,0,b.approach):0;
    const turn=.44*ease(b.toss,.21,.96)+.56*b.duel;
    const fall=ease(b.down,0,1),call=b.finished?ease(b.elapsed,.05,1.35):0;
    const follow=b.x+.66,h=move*(pitch-.16),z=mix(1,zoom,move);
    const cx=clamp(.86*follow+sin(yaw*move)*4*z,-3.65,3.65);
    cam.position.set(cx,9+2.35+4.6*h,b.z+5.18*z+.57*narrow+clamp((.56-cam.aspect)*6,0,.8)*(Math.abs(follow)/3));
    look.set((.63+.21*narrow)*follow,10.23-.55*h, .84*(b.z-2.55));
    const x=(b.x+b.bx)*.5,zmid=(b.z+b.bz)*.5;
    side.set(3.42+.19*narrow+.33*fall-.24*call,10.55+.57*fall-.35*call,
      zmid+1.78+1.22*narrow+1.29*fall-1.63*call);
    focus.set(x+.14*fall,10.04-.26*fall+.26*call,zmid-.52*fall+.17*call);
    // Rise from the full-body view toward the faces before the first
    // input. Hold the new line through the stopped punch.
    if(!reduced){
      const close=ease(b.duel,.24,1);
      focus.y+=close*.36;
      side.lerp(focus,close*(.14+.06*call));
    }
    cam.position.lerp(side,turn);look.lerp(focus,turn);
    cam.position.y+=bump;look.y-=bump;
    const wide=turn*(42+narrow*29+fall*(6+12*narrow));
    cam.fov=wide+(1-turn)*(47+narrow*22+15*max(0,1-z))+4*sin(PI*turn)-bump*25;
    // On narrow screens keep both faces inside the horizontal field as
    // the camera moves from behind the shoulder to the side of the stall.
    const angle=(x,z)=>Math.atan2(x-cam.position.x,cam.position.z-z);
    const near=angle(b.x,b.z),far=angle(b.bx+.43*fall,b.bz-1.55*fall);
    const middle=(near+far)/2,aim=angle(look.x,look.z);
    const dist=Math.hypot(cam.position.x-look.x,cam.position.z-look.z);
    const radius=(x,z)=>Math.atan2(.55,Math.hypot(x-cam.position.x,z-cam.position.z));
    const half=Math.abs(near-far)/2+max(radius(b.x,b.z),radius(b.bx,b.bz));
    const room=Math.atan(cam.aspect*Math.tan(cam.fov*PI/360));
    const target=middle+clamp(aim-middle,-max(0,room-half),max(0,room-half));
    look.x=cam.position.x+sin(target)*dist;look.z=cam.position.z-cos(target)*dist;
    if(room<half)cam.fov=min(89,360/PI*Math.atan(Math.tan(half)/cam.aspect));
    cam.lookAt(look);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  }
  return {root,begin,start,pause,tick,frame};
}
