import {MarketBeat} from './marketBeat.js';
import {makeStreet} from './market.js';
import {CourtFight,fighterCount} from './courtFight.js';
import {enableSound,makeImpact,makeVeil} from './impact.js';
import {makeBattlefield} from './battlefield.js';
import {mountTemple} from './temple.js';
import {PatrolBlock} from './encounters.js';
import {GateEvent} from './gateEvent.js';
import {leg,labels,arrival,itinerary,guideCamera,locationName} from './guide.js';
import {standPoint,jarSpot,overlook,viewpoints} from './terrace.js';
import * as T from 'three';
import {terrain,randomStream} from './land.js';
import {valley} from './valley.js';
import {makePavilion} from './architecture.js';
import {makeMonk} from './monk.js';
import {seat,clamp,clear,height,pathTo,translate,onSteps,footHeight} from './route.js';

const $=id=>document.getElementById(id);
const {sin,cos,PI,hypot,abs}=Math, mix=T.MathUtils.lerp;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
const smooth=x=>x*x*(3-2*x);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(42,1,.048,150);
const textures={},clock={value:0}, ray=new T.Raycaster(),target=new T.Vector3();
const gate=new GateEvent(),patrol=new PatrolBlock();
const fight=new CourtFight(),beat=new MarketBeat();
const streetFog=new T.Fog(0xffefda,9,42);
let street;
const fieldFog=new T.Fog(0xc9925d,8,40),dayFog=new T.FogExp2(0xfffcf8,.017);
const village=new T.Group();
let temple,sky,field,impact,veil,jolt=0,attackBuffer=0,stepBuffer=0,punchPointer=null;
const player={...seat,dir:-.52};
let sun,skyLight,pickables,renderer,monk,pavilion,rocks,shadow,first=true,paused=false;
let time=0,animation=0,stand=0,walking=false,speed=0,mode='sit',targetMode='',queue=[];
let townView=false;
let yaw=overlook.yaw,pitch=overlook.pitch,zoom=1,twist=0,auto=false,tour=[],goal=null;
let last=0,shadeDirty=true,arm=5.8,turning=0,low=false,slow=0,sleeper;
let keys=new Set(),joy={x:0,y:0},drag=null,joystick=null;
const posture=t=>clamp(t,0,1);
function jar(){
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const g=c.getContext('2d'),rnd=randomStream(336),base=g.createLinearGradient(0,0,0,256);
  for(const [y,color] of [[0,'#412820'],[.29,'#704230'],[.44,'#a7764c'],[.64,'#734733'],[1,'#342621']])base.addColorStop(y,color);
  g.fillStyle=base;g.fillRect(0,0,512,256);
  for(let i=0;i<920;i++){
    g.fillStyle=rnd()<.49?'#f8dfad':'#210e0a';g.globalAlpha=.025+rnd()*.17;
    g.fillRect(rnd()*512,rnd()*250,.5+rnd()**3*48,.36+rnd()**3*5);
  }
  g.fillStyle="#fbe4bc";g.globalAlpha=.42;
  for(let i=0;i<95;i++)g.fillRect(205+rnd()*24,86+rnd()*34,1+rnd()*6,1+rnd()*2);
  const glaze=new T.CanvasTexture(c);glaze.colorSpace=T.SRGBColorSpace;
  const a=new T.Group(), body=new T.MeshLambertMaterial({map:glaze}), red=new T.MeshLambertMaterial({color:0xaf3024}), cord=new T.MeshLambertMaterial({color:0x573c31});
  const lathe=(p,m)=>a.add(new T.Mesh(new T.LatheGeometry(p.map(x=>new T.Vector2(...x)),28),m));
  lathe([[0,0],[.114,0],[.177,.08],[.202,.205],[.195,.26],[.156,.32],[.09,.35],[.108,.37],[.102,.41]],body);
  const silk=new T.LatheGeometry([[.154,.299],[.135,.359],[.117,.394],[.136,.424],[.10,.431],[0,.43]].map(p=>new T.Vector2(...p)),60);
  const pos=silk.attributes.position;
  for(let i=0;i<pos.count;i++){
    const t=2*PI*Math.floor(i/6)/60,band=i%6;
    const fold=1+(.061*cos(t*9)+.036*sin(t*16))*(band===0?1.9:band===2?.22:.7);
    pos.setXYZ(i,pos.getX(i)*fold,pos.getY(i)+(band===0?.026:.002)*sin(t*5),pos.getZ(i)*fold);
  }
  silk.computeVertexNormals();a.add(new T.Mesh(silk,red));
  const tie=new T.Mesh(new T.TorusGeometry(.123,.012,6,24),cord);tie.rotation.x=PI/2;tie.position.y=.393;a.add(tie);
  for(const i of [-1,1]){
    const tail=new T.Mesh(new T.BoxGeometry(.045,.18,.019),red);
    tail.position.set(i*.042,.317,.157);tail.rotation.set(-.58,0,i*.38);a.add(tail)
  }
  a.traverse(o=>{o.castShadow=o.receiveShadow=true});a.position.set(jarSpot.x,0,-jarSpot.n);
  return a;
}
function shadowDisc(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,2,64,64,64);
  g.addColorStop(0,'rgba(38,26,24,.61)');g.addColorStop(.4,'rgba(50,40,30,.32)');g.addColorStop(1,'rgba(85,65,50,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const disc=new T.PlaneGeometry(1.45,1.04,10,8);
  disc.attributes.position.setUsage(T.DynamicDrawUsage);
  const mesh=new T.Mesh(disc,new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  mesh.rotation.x=-PI/2;scene.add(mesh);return mesh;
}
function placeShadow(p,h){
  shadow.visible=fight.field||!onSteps(p.n,p.x);
  const prev=shadow.position;
  if(!shadow.visible||(prev.x===p.x&&prev.z===-p.n&&prev.y===h+.018))return;
  // After rotation, local X/Y run east/north and local Z is elevation.
  // Keep the soft shadow against the actual surface without climbing the
  // risers at either end of the section.
  const [lo,hi]=p.n<6?[-5,6]:p.n<23?[10,23]:p.n<37?[27,37]:[41,46];
  const v=shadow.geometry.attributes.position;
  for(let i=0;i<v.count;i++){
    const x=p.x+v.getX(i),n=p.n>34&&p.x<12.5?p.n+v.getY(i):clamp(p.n+v.getY(i),lo,hi);
    v.setZ(i,fight.field?0:footHeight(x,n)-h);
  }
  v.needsUpdate=true;
  prev.set(p.x,h+.018,-p.n);
}
function say(msg,duration=3300){
  clearTimeout(sleeper);$('hint').textContent=msg;$('hint').hidden=!msg;
  if(msg)sleeper=setTimeout(()=>$('hint').hidden=true,duration);
}
function showControls(){
  if(beat.on){
    document.body.classList.toggle('changing',beat.phase==='wind');
    $('title').querySelector('h1').textContent='菜市口';
    $('title').classList.add('sm','temple');
    $('guide').classList.add('temple');
    $('guide').textContent=beat.label;$('guide').hidden=!beat.label;
    $('act').hidden=$('fight').hidden=$('tally').hidden=true;
    $('joy').classList.toggle('show',touch&&beat.explore);
    $('reset').hidden=false;
    return;
  }
  const section=leg(player.n,player.x);
  $('guide').textContent=auto?'停步':section==='enter'&&gate.opened?'进入首院':labels[section];
  const place=fight.field?'边疆战场':locationName(player.n,player.x);
  if(fight.phase==='field')$('guide').textContent='转入菜市';
  document.body.classList.toggle('changing',fight.phase==='smoke');
  $('fight').hidden=!fight.ready;
  $('tally').hidden=!fight.active;
  $('tally').textContent='破围　'+fight.defeated+' / '+fighterCount;
  $('title').querySelector('h1').textContent=place;
  $('title').classList.toggle('temple',place.startsWith('文殊寺')||fight.field);
  $('guide').classList.toggle('temple',!auto&&(section==='gate'||section==='enter'));
  $('guide').hidden=mode!=='walk'||fight.locked;$('act').hidden=mode!=='sit';
  $('title').classList.toggle('sm',mode!=='sit');
  $('joy').classList.toggle('show',mode==='walk'&&touch&&fight.phase!=='smoke');
  $('reset').hidden=mode==='sit'&&abs(twist)<.001&&zoom===1&&pitch===overlook.pitch&&!townView;
}
function standUp(){
  if(mode!=='sit')return;
  mode='rise';showControls();say('');
}
function manual(){
  if(auto||queue.length){auto=false;queue=[];showControls()}
}
function reset(showTown=false){
  if(street){street.root.visible=false;street.pause()}
  beat.reset();field.root.visible=false;village.visible=true;scene.fog=dayFog;
  $('call').hidden=true;$('game').style.filter='';impact(1,[]);
  gate.reset();patrol.reset();temple.reset();shadeDirty=true;previousReach=-1;
  townView=showTown;
  mode='sit';stand=0;auto=false;speed=0;queue=[];yaw=overlook.yaw;twist=0;pitch=townView?.192:overlook.pitch;zoom=1;arm=5.8;
  Object.assign(player,seat,{dir:-.52});turning=0;targetMode='';clearInput();say('');showControls()
}
function setView([x,n,angle,elevation,scale,dir]){
  reset();stand=1;mode='walk';
  yaw=angle;pitch=elevation;zoom=scale;arm=scale*5.7;
  Object.assign(player,{x,n,dir});gate.reset(player);patrol.reset(player);temple.reset(player);
  showControls();
}
function openView(id=location.hash.slice(1)){
  if(id==='bazaar')enterMarket(false);
  else if(id==='battlefield'){
    setView(viewpoints.entry);field.root.position.set(player.x,9,-player.n);
    fight.change('field');fight.smoke=3.33;showControls();
  }
  else if(Object.hasOwn(viewpoints,id))setView(viewpoints[id]);
  else reset(id==='market');
}
function guide(){
  if(beat.on){
    if(beat.finished)enterMarket(false);
    else if(beat.act()){clearInput();showControls()}
    return;
  }
  if(fight.phase==='field'){enterMarket(true);return}
  if(fight.locked)return;
  if(auto){manual();say('');return}
  if(mode==='sit')standUp();
  say('');
  auto=true;targetMode=leg(player.n,player.x);tour=itinerary(player);
  if(targetMode==='elbow')patrol.release();
  queue=[];showControls();
}
// Build the field under the last strike, even if the fight ends against
// a wall. The monk and the projected ridge stay in world coordinates.
function fieldPoint(x,n){
  const o=field.root.position;
  return {x:clamp(x,o.x-8,o.x+8),n:clamp(n,-o.z-7.5,-o.z+7.5)};
}
function walk(p,x,n){
  if(!fight.field){translate(p,x,n);return}
  Object.assign(p,fieldPoint(p.x+x,p.n+n));
}
function movement(){
  const axis=(key,arrow)=>Number(keys.has(key)||keys.has(arrow));
  return {x:axis('KeyD','ArrowRight')-axis('KeyA','ArrowLeft')+joy.x,
    y:axis('KeyW','ArrowUp')-axis('KeyS','ArrowDown')-joy.y};
}
function enterMarket(wind){
  if(!wind){reset();stand=1;mode='walk'}
  manual();clearInput();say('');walking=false;speed=0;
  if(!street)street=makeStreet(scene,pavilion,monk,shadow,textures.soil);
  beat.start(wind);street.begin(wind);
  yaw=0;pitch=.16;zoom=1;showControls();
}
function updateMarket(dt){
  const before=beat.phase;
  const {x,y}=movement();
  beat.step(dt,x*cos(yaw)-y*sin(yaw),-y*cos(yaw)-x*sin(yaw));
  if(before!==beat.phase){
    if(beat.explore)clearInput();
    showControls();
  }
  if(!beat.inside){field.update(dt,clock.value);return}
  if(!street.root.visible){
    village.visible=field.root.visible=false;street.root.visible=true;
    scene.fog=streetFog;sky.material.uniforms.storm.value=0;
    skyLight.color.setHex(0xfff6ec);skyLight.groundColor.setHex(0xd4cabb);skyLight.intensity=1.72;
    sun.color.setHex(0xffebd4);sun.intensity=2.36;
    sun.position.set(11,26,8);sun.target.position.set(0,9,0);
    const v=shadow.geometry.attributes.position;
    for(let i=0;i<v.count;i++)v.setZ(i,0);
    v.needsUpdate=true;shadow.visible=true;shadeDirty=true;
  }
  animation+=dt;
  monk.root.position.set(beat.x,9,beat.z);monk.root.rotation.y=beat.facing;
  monk.update(animation,beat.moving,0,null,0,beat.pose);
  shadow.position.set(beat.x,9.014,beat.z);
  jolt=impact(dt,beat.events);
  street.tick(beat,clock.value,dt);
  if(beat.moving||(!beat.available&&!beat.finished)||beat.afterHit<.6)shadeDirty=true;
  const silent=beat.count===3;
  const tone=silent&&!reduced&&beat.afterHit<.14?'grayscale(.9) contrast(1.52)':'';
  if($('game').style.filter!==tone)$('game').style.filter=tone;
  $('call').hidden=!beat.finished||beat.elapsed>3.2;
}
function update(dt){
  if(beat.on){updateMarket(dt);return}
  const p=player;
  let moved=0,across=0,forward=0;
  if(mode==='rise'){
    stand=Math.min(1,stand+dt/1.35);
    p.x=mix(seat.x,standPoint.x,smooth(posture(stand*1.23)));
    p.n=mix(seat.n,standPoint.n,smooth(posture((stand-.26)/.74)));
    p.dir=mix(-.52,-.39,smooth(stand));
    if(stand===1){
      mode='walk';arm=5.8;yaw=.46;pitch=.355;zoom=1;showControls();
      if(!auto)say(touch?'左侧摇杆行走，滑动右侧环顾':'W A S D 行走　·　拖动环顾　·　点地前往',4200);
    }
  }
  if(mode==='walk'&&fight.phase!=='smoke'){
    const x0=p.x,n0=p.n;
    const {x,y}=movement();
    const f=hypot(x,y);
    let advance=false;
    if(f>.05){
      across=y*cos(yaw)+x*sin(yaw);
      forward=y*sin(yaw)-x*cos(yaw);
      manual();const s=dt*(keys.has('ShiftLeft')?4.1:2.72)/Math.max(1,f);
      walk(p,(x*cos(yaw)-y*sin(yaw))*s,(y*cos(yaw)+x*sin(yaw))*s);
    }else{
      if(auto&&queue.length===0){
        goal=tour.shift();
        if(goal)queue=pathTo(p,goal);
        else{
          auto=false;showControls();
          say(arrival[targetMode]);targetMode='';
        }
      }
      if(queue.length){
        let q=queue[0], u=q.x-p.x,v=q.n-p.n,d=hypot(u,v);
        const ds=Math.min(d,dt*(auto?(targetMode==='home'?3.45:targetMode==='enter'?3.16:2.24):2.68));
        if(d>.001)walk(p,u*ds/d,v*ds/d);
        advance=d<ds+.018||hypot(x0-p.x,n0-p.n)<.0001;
      }
    }
    if(fight.phase==='field'&&p.x<field.root.position.x-5.8){enterMarket(true);return}
    if(!fight.field)patrol.step(dt);
    if(!fight.field&&patrol.intercept(p,x0,n0,clear)){
      manual();
      if(!patrol.notified){
        say('巡山僧拦住去路。点「再上石阶」跳过交手。');
        patrol.notified=true;
      }
    }
    const wasOpen=gate.opened,before=gate.swing;
    const held=!fight.field&&gate.step(p,dt);
    if(advance&&!held)queue.shift();
    if(gate.swing!==before){shadeDirty=true;previousReach=-1}
    if(wasOpen!==gate.opened)showControls();
    if(held)p.dir=-PI*.5;
    moved=hypot(x0-p.x,n0-p.n);
    if(moved>.0001){
      const heading=Math.atan2(p.x-x0,p.n-n0);
      p.dir+=Math.atan2(sin(heading-p.dir),cos(heading-p.dir))*(1-Math.exp(-12*dt));
      if(auto&&!drag&&time>turning){
        const [desired,tilt]=guideCamera(p.x,p.n,targetMode,goal);
        yaw+=Math.atan2(sin(desired-yaw),cos(desired-yaw))*(1-Math.exp(-2.6*dt));
        pitch+=(tilt-pitch)*(1-Math.exp(-2.6*dt));
      }
    }
    if(!fight.field&&(leg(n0,x0)!==leg(p.n,p.x)||locationName(n0,x0)!==locationName(p.n,p.x)))showControls();
  }
  const before=fight.phase,wasField=fight.field,score=fight.defeated,x1=p.x,n1=p.n;
  const held=keys.has('KeyJ')||punchPointer!==null;
  fight.step(dt,p,gate.opened,{attack:attackBuffer>0||held,held,step:stepBuffer>0,
    moving:moved>.0001,x:across,n:forward});
  if(fight.punch)attackBuffer=0;
  if(fight.stepTime)stepBuffer=0;
  attackBuffer=Math.max(0,attackBuffer-dt);stepBuffer=Math.max(0,stepBuffer-dt);
  moved+=hypot(x1-p.x,n1-p.n);
  if(before!==fight.phase||wasField!==fight.field||score!==fight.defeated){
    if(fight.phase==='rush'){
      if(targetMode!=='enter')manual();
      say('');
    }
    if(fight.active&&before!==fight.phase){
      manual();
      say(touch?'按住出拳连打，踏步避棍':'按住 J 连打　·　K 踏步避棍',2900);
    }
    if(fight.phase==='smoke'&&before!=='smoke'){
      manual();clearInput();say('');shadeDirty=true;
    }
    showControls();
  }
  if(fight.ready&&!drag&&time>turning){
    pitch=mix(pitch,.57,1-Math.exp(-dt*2.2));
  }
  if(fight.phase==='smoke'){
    // Ease the gaze back to the ridge; preserve bearing and lens across
    // the actual swap under dense smoke.
    const w=1-Math.exp(-dt*3.6*posture((fight.since-.18)/.34));
    pitch=mix(pitch,.096,w);zoom=mix(zoom,1,w);
    yaw+=Math.atan2(cos(yaw),sin(yaw))*w;
    if(!fight.punch)p.dir+=Math.atan2(-cos(p.dir),-sin(p.dir))*w;
  }
  walking=moved>.0001;
  speed+=(clamp(moved/Math.max(.001,dt*2.48),0,1)-speed)*(1-Math.exp(-dt*13));
  animation+=dt*(speed>.01?clamp(moved/(dt*2.5),.2,1.5):1);
  const sit=1-smooth(posture(stand*1.86)), h=fight.field?9:height(p.x,p.n);
  monk.root.position.set(p.x,h,-p.n);monk.root.rotation.y=mode==='walk'?PI-p.dir:p.dir;
  if(mode==='rise')monk.root.rotation.y=mix(p.dir,-PI+.39,smooth(posture((stand-.56)*2.3)));
  const shove=gate.force;
  // His weight runs on for two unsteady steps as the doors give way.
  const stumble=smooth(posture((gate.strike-.61)/.16))*smooth(posture((1-gate.strike)/.23));
  if(stumble>0&&!reduced)monk.root.rotation.y+=.13*stumble;
  if(shove>0){monk.root.position.x-=.31*shove;monk.root.rotation.y-=.31*shove}
  const a=monk.root.rotation.y;
  monk.update(animation,speed,sit,(x,z)=>{
    const east=p.x+x*cos(a)+z*sin(a), north=p.n+x*sin(a)-z*cos(a);
    return fight.field?0:footHeight(east,north)-h;
  },shove+.46*stumble,fight.locked?fight.pose:undefined);
  // Keep moving shadows with the runners while the player stands still.
  jolt=impact(dt,fight.events);
  if(fight.field!==field.root.visible){
    if(fight.field)field.root.position.set(p.x,9,-p.n);
    field.root.visible=fight.field;village.visible=!fight.field;shadeDirty=true;
    scene.fog=fight.field?fieldFog:dayFog;
    previousReach=-1;
  }
  sky.material.uniforms.storm.value=smooth(posture((fight.smoke-.16)/1.25));
  if(fight.field)field.update(dt,clock.value);
  else if(temple.update(p,dt)||fight.punch||fight.hurt)shadeDirty=true;
  placeShadow(p,h);
  if(fight.field){
    skyLight.color.setHex(0xb2b6c4);skyLight.groundColor.setHex(0x956d53);skyLight.intensity=1.42;
    sun.intensity=2.9;sun.color.setHex(0xffdfac);
    sun.target.position.set(p.x,h,-p.n);sun.position.set(p.x-11,h+9,-p.n+8);
  }else{
    sun.color.setHex(0xffedd9);mountainLight(p,h);
    sun.intensity*=1-.66*sky.material.uniforms.storm.value;
  }
}
// Move the shadow volume with the climb. Colour is based on position so
// backtracking and direct views have exactly the same exposure.
const lightDir=new T.Vector3(-10.1,17,9.5),courtLight=new T.Vector3(11,16,8.3);
const porcelain=new T.Color(0xf0f3ff),inkBlue=new T.Color(0xc1d8ed);
const straw=new T.Color(0xdfd6cc),greenStone=new T.Color(0xa5b2b4);
function mountainLight(p,h){
  const follow=smooth(clamp((p.n-6)/8,0,1));
  const shade=smooth(clamp((p.n-9)/11,0,1))*(1-.68*smooth(clamp((p.n-22)/7,0,1)));
  skyLight.color.copy(porcelain).lerp(inkBlue,shade);
  skyLight.groundColor.copy(straw).lerp(greenStone,shade);
  skyLight.intensity=1.92-.42*shade;
  sun.intensity=2.10-.72*shade;
  sun.target.position.set(p.x*follow,h*follow,-4-(p.n-4)*follow);
  const west=smooth(posture((p.n-36)/6))*smooth(posture((15-p.x)/9));
  const inside=smooth(posture((-p.x-10)/5))*west;
  sun.position.copy(lightDir).lerp(courtLight,west).add(sun.target.position);
  sun.intensity+=.24*west+.18*inside;
  skyLight.intensity+=.11*west+.04*inside;
  scene.fog.density=.017-.0047*west;
}
const look=new T.Vector3(),offset=new T.Vector3();
// Reuse the last collision distance while idle. Only static scenery obstructs the camera.
const previousTarget=new T.Vector3(),previousOffset=new T.Vector3();
let previousReach=-1,limit=0;
function cameraClearance(desired){
  if(previousReach!==desired||!previousTarget.equals(target)||!previousOffset.equals(offset)){
    previousReach=desired;previousTarget.copy(target);previousOffset.copy(offset);
    ray.set(target,offset);ray.near=.11;ray.far=desired+.2;
    const hit=ray.intersectObjects(rocks,false)[0];
    limit=hit?clamp(hit.distance-.28,.74,desired):desired;
  }
  return limit;
}
function camera(dt) {
  if(beat.on){
    if(beat.inside)street.frame(cam,beat,yaw,pitch,zoom,reduced?0:jolt);
    veil(cam,beat.wind*1.75,true);
    return;
  }
  const ratio=cam.aspect;
  const vertical=ratio<1, narrow=clamp((1.63-ratio)/.96,0,1);
  const a=mode==='walk'?1:smooth(stand);
  const closeup=townView&&mode!=='walk';
  let lens=mix(closeup?(18.4+narrow*12)*zoom:38+narrow*14,52+narrow*10,a);
  if(ratio>2&&!closeup)lens-=Math.min(8,(ratio-2)*10);
  const face=player.n>37?posture((12.5-player.x)/4)*posture((player.x+9)/3):0;
  cam.fov=lens+face*6;
  const openYaw=(closeup?1.013+.044*narrow:overlook.yaw-.025*narrow)+twist;
  const theta=mode==='walk'?yaw:mix(openYaw,.46,a), elev=mode==='rise'?mix(pitch,.355,a):pitch;
  const focus=fight.ready?smooth(posture((fight.clock-4.6)/1.42)):
    fight.phase==='smoke'?1-smooth(posture((fight.since-.19)/.66)):0;
  const desired=((vertical?6.18:5.7)+focus*1.56)*zoom;
  target.set(player.x,monk.root.position.y+1.20,-player.n);
  // Give the retreating monks space above the player's shoulder.
  const forward=Math.max(0,sin(theta));
  const reveal=face*forward*forward*posture(1.-Math.abs(elev)*1.7);
  target.y+=reveal*.70;
  target.z-=reveal*.85*posture(1.-Math.abs(player.n-44)/2.8)*(1.-narrow*.68);
  // Frame the first hall between the incense and the player's shoulder.
  // Ease over after the pillars, and leave room for free orbit near the walls.
  const bay=smooth(posture((player.n-25.3)/3.2))*smooth(posture((36-player.n)/3.24))*
    smooth(posture((12-player.x)/4))*smooth(posture((player.x+2.5)/3))*Math.max(0,cos(theta))**2;
  const panorama=T.MathUtils.radToDeg(2*Math.atan(1.05/ratio));
  cam.fov+=bay*Math.max(0,Math.min(73,panorama)-lens)*posture((zoom-.65)/.32);
  const doorway=fight.phase==='smoke'?1-smooth(posture(fight.smoke/.93)):1;
  const throughDoor=!fight.field&&player.n>34?doorway*smooth(posture((-player.x-12.8)/4.2))*smooth(posture((player.x+25)/4.9))*forward**4:0;
  // Open the horizontal framing only once the lintel has passed the
  // camera. Avoid a fisheye on narrow screens and let manual zoom win.
  const wide=T.MathUtils.radToDeg(2*Math.atan(1.30/ratio));
  const extent=throughDoor*smooth(posture((-player.x-15.36)/2.87))*posture((zoom-.6)/.32);
  cam.fov+=Math.max(0,Math.min(78,wide)-lens)*extent;
  target.z+=throughDoor*.84*(1-.58*narrow)*posture(1.4-abs(player.n-44)/6);
  target.y+=throughDoor*.19;
  if(focus){
    cam.fov=mix(cam.fov,vertical?74:57,focus);
    target.y=mix(target.y,.88+monk.root.position.y,focus);
    target.x+=clamp(-22.5-target.x,-.66,.66)*focus;
    target.z=mix(target.z,-player.n,focus);
    target.z+=clamp(-44-target.z,-.7,.7)*focus;
  }
  offset.set(sin(theta)*cos(elev),sin(elev),cos(theta)*cos(elev));
  const base=new T.Vector3(...overlook.eye);
  if(!closeup)base.addScaledVector(new T.Vector3(sin(overlook.yaw)*cos(overlook.pitch),sin(overlook.pitch),cos(overlook.yaw)*cos(overlook.pitch)),(zoom-1)*14);
  look.copy(base).addScaledVector(offset,-14*zoom);
  if(mode!=='sit'){
    const allowed=fight.field?desired:cameraClearance(desired);
    arm=allowed<arm?allowed:mix(arm,allowed,1-Math.exp(-6*dt));
    base.lerp(offset.clone().multiplyScalar(arm).add(target),a);
    look.lerp(target,a);
  }
  if(!reduced&&gate.force>0)base.y-=gate.force*.059;
  if(!reduced&&jolt>0){base.y+=jolt;look.y-=jolt}
  cam.position.copy(base);cam.lookAt(look);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  veil(cam,fight.smoke);
}
function clickMove(x,y){
  if(fight.phase==='smoke')return;
  const v=new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2);
  ray.setFromCamera(v,cam);ray.far=60;ray.near=.08;
  if(beat.explore||fight.field){
    const q=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-9),new T.Vector3());
    if(q&&beat.explore)beat.goal={x:clamp(q.x,-3.22,3.22),z:clamp(q.z,.34,6.45)};
    else if(q){manual();queue=[fieldPoint(q.x,-q.z)]}
    return;
  }
  const hit=ray.intersectObjects(pickables,false)[0];
  if(!hit)return;
  if(temple.leaves.includes(hit.object)&&!gate.opened){
    manual();queue=pathTo(player,{x:-14,n:44});return;
  }
  if(!['step','earth'].includes(hit.object.name))return;
  manual();queue=pathTo(player,{x:hit.point.x,n:-hit.point.z});
}
function resize(){
  cam.aspect=innerWidth/innerHeight;
  const budget=low?980000:touch?1570000:2780000;
  renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(budget/(innerWidth*innerHeight)),2));
  renderer.setSize(innerWidth,innerHeight,false);
}
function frame(now){
  if(paused)return;
  const delta=(now-last)*.001,dt=clamp(delta,.001,.066);
  last=now;time+=dt;clock.value=reduced?0:time;
  update(dt);camera(dt);
  if(shadeDirty||walking||mode==='rise'||Math.floor(time*3)!==Math.floor((time-dt)*3)){
    renderer.shadowMap.needsUpdate=true;shadeDirty=false;
  }
  // Past the crest the outcrops mask the pavilion even looking back.
  // Keep the valley and the two rock silhouettes available at all times.
  pavilion.visible=player.n<27||cam.position.z>-22;
  renderer.render(scene,cam);
  if(first){first=false;$('loading').hidden=true;$('hud').hidden=false;showControls()}
  if(!low&&time>2&&(slow=clamp(slow+(delta>.045?1:-1),0,80))>=50){low=true;resize()}
}
function clearInput(){
  attackBuffer=0;stepBuffer=0;punchPointer=null;
  for(const id of ['punch','step'])$(id).classList.remove('pressed');
  keys.clear();drag=null;joystick=null;joy={x:0,y:0};$('knob').style.transform=''}
function pause(v){
  paused=v;clearInput();
  if(beat.on){if(v)street.pause();else if(beat.count<3)street.start()}
  if(!v){last=performance.now();shadeDirty=true}
}
function setupInput(){
  const board=renderer.domElement;
  addEventListener('pointerdown',enableSound,{once:true});
  addEventListener('keydown',enableSound,{once:true});
  function resumeMarket(){
    if(beat.on&&!paused&&beat.count<3)street.start();
  }
  addEventListener('pointerdown',resumeMarket);
  addEventListener('keydown',resumeMarket);
  function combatPress(id){
    if(beat.on){if(id==='punch'&&beat.available)guide();return}
    if(paused||!fight.ready)return;
    manual();$(id).classList.add('pressed');
    if(id==='punch')attackBuffer=.22;
    else stepBuffer=.18;
  }
  for(const id of ['punch','step']){
    const b=$(id);
    b.onpointerdown=e=>{
      if(e.button!==0)return;
      b.setPointerCapture(e.pointerId);
      if(id==='punch')punchPointer=e.pointerId;
      combatPress(id);
    };
    b.onlostpointercapture=e=>{
      if(e.pointerId===punchPointer)punchPointer=null;
      b.classList.remove('pressed');
    };
    b.onclick=e=>{if(!e.detail){combatPress(id);b.classList.remove('pressed')}};
  }
  const keyList=['KeyA','KeyW','KeyS','KeyD','ShiftLeft','ArrowRight','ArrowDown','ArrowLeft','ArrowUp'];
  addEventListener('resize',resize);addEventListener('blur',clearInput);
  document.addEventListener('visibilitychange',()=>pause(document.hidden||$('guidebook').open));
  addEventListener('keydown',e=>{
    if(paused||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.code==='KeyJ'||e.code==='KeyK'){
      e.preventDefault();keys.add(e.code);
      if(!e.repeat)combatPress(e.code==='KeyJ'?'punch':'step');
    }else if(keyList.includes(e.code)){
      e.preventDefault();keys.add(e.code);standUp();
    }else if(!e.repeat){
      if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();if(mode==='sit')standUp();else guide()}
      if(e.code==='KeyR')reset();
      if(e.code==='KeyH')toggleUI();
      if(e.code==='Escape')manual();
    }
  });addEventListener('keyup',e=>{
    keys.delete(e.code);
    if(e.code==='KeyJ'||e.code==='KeyK')$(e.code==='KeyJ'?'punch':'step').classList.remove('pressed');
  });
  board.addEventListener('pointerdown',e=>{
    if(paused||beat.on&&!beat.explore||fight.phase==='smoke'||mode==='rise'||drag||e.button!==0)return;
    board.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,twist,pitch,travel:0}
  });
  board.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag.travel=Math.max(drag.travel,hypot(dx,dy));
    if(mode==='sit'){
      twist=clamp(drag.twist+dx/innerWidth*1.17,-.32,.8);
      pitch=clamp(drag.pitch-dy/innerHeight*.64,.085,.47);
      showControls();
    }else if(mode==='walk'){
      yaw=drag.yaw+dx/innerWidth*3.8;pitch=clamp(drag.pitch-dy/innerHeight*1.65,-.1,1.05);
      if(beat.explore){yaw=clamp(yaw,-.54,.54);pitch=clamp(pitch,.015,.61)}
      turning=time+4;
    }
  });
  board.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    if(drag.travel<6&&mode==='walk')clickMove(e.clientX,e.clientY);
    drag=null;
  });
  board.addEventListener('lostpointercapture',e=>{if(e.pointerId===drag?.id)drag=null});
  board.addEventListener('wheel',e=>{
    e.preventDefault();
    if(beat.on&&!beat.explore)return;
    if(beat.explore){zoom=clamp(zoom*Math.exp(.0008*e.deltaY),.74,1.23);return}
    zoom=clamp(zoom*Math.exp(.0008*e.deltaY),.56,mode==='sit'?1.14:1.42);showControls();
  },{passive:false});
  const updateJoy=e=>{
    if(joystick!==e.pointerId)return;
    const b=$('joy').getBoundingClientRect(),x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2;
    const dist=Math.max(hypot(x,y),38);
    joy.x=x/dist;joy.y=y/dist;$('knob').style.transform='translate('+joy.x*38+'px,'+joy.y*38+'px)';
  };
  $('joy').onpointerdown=e=>{joystick=e.pointerId;$('joy').setPointerCapture(joystick);updateJoy(e)};
  $('joy').onpointermove=updateJoy;
  $('joy').onlostpointercapture=()=>{joystick=null;joy={x:0,y:0};$('knob').style.transform=''};
  addEventListener('hashchange',()=>openView());
  $('act').onclick=standUp;$('reset').onclick=()=>reset();$('guide').onclick=guide;
  $('book').onclick=()=>{pause(true);$('guidebook').showModal()};
  for(const button of document.querySelectorAll('[data-view]')){
    button.onclick=()=>{$('guidebook').close();openView(button.dataset.view)};
  }
  $('close').onclick=()=>$('guidebook').close();$('guidebook').onclose=()=>pause(false);
  function toggleUI(){
    document.body.classList.toggle('clear');
    $('hide').setAttribute('aria-label',document.body.classList.contains('clear')?'显示界面':'隐藏界面');
  }
  $('hide').onclick=toggleUI;
  board.addEventListener('webglcontextlost',e=>{e.preventDefault();pause(true);say('画面暂停，正在恢复…',10000)});
  board.addEventListener('webglcontextrestored',()=>{say('');pause(false)});
}
async function init(){
  renderer=new T.WebGLRenderer({canvas:$('game'),antialias:true,powerPreference:'high-performance',alpha:false});
  renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFSoftShadowMap;
  scene.background=new T.Color(0xf9f6ef);
  scene.fog=dayFog;
  sun=new T.DirectionalLight(0xffedd9,2.10);
  sun.position.set(-10.1,17,5.5);sun.target.position.set(0,0,-4);
  sun.castShadow=true;sun.shadow.mapSize.setScalar(touch?1024:1536);
  Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.5,far:55});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.022;sun.shadow.bias=-.00023;
  skyLight=new T.HemisphereLight(0xf0f3ff,0xdfd6cc,1.92);
  scene.add(skyLight,sun,sun.target);
  const loading=Promise.all([terrain(scene,clock,textures),valley(scene,clock)]);
  pavilion=makePavilion();scene.add(pavilion);
  monk=makeMonk();scene.add(monk.root);shadow=shadowDisc();scene.add(jar());
  const [cliffs,backdrop]=await loading;sky=backdrop;
  temple=mountTemple(scene,pavilion,clock,gate,patrol,fight);
  for(const child of scene.children.slice()){
    if(![sky,sun,sun.target,skyLight,monk.root,shadow].includes(child))village.add(child);
  }
  scene.add(village);
  field=makeBattlefield(scene);
  veil=makeVeil(scene);impact=makeImpact(scene);
  scene.updateMatrixWorld(true);
  rocks=cliffs.concat(pavilion.children,temple.stops);
  pickables=temple.stops.slice();
  scene.traverse(o=>{
    if(o.isMesh&&['earth','step','cliff'].includes(o.name))pickables.push(o);
  });
  setupInput();resize();openView();
  if(typeof __INSPECT__!=='undefined'&&__INSPECT__)window.readScene=()=>({...player,mode,auto,yaw,pitch,arm,cost:renderer.info.render,zoom,phase:fight.phase,stage:beat.phase,hits:beat.count,down:fight.defeated,smoke:fight.smoke,doors:fight.doors,swing:gate.swing,elapsed:gate.elapsed,strike:gate.strike});
  last=performance.now();if(__INSPECT__&&location.search.includes('step')){
    // Repeatable perspectives for material and silhouette regression tests.
    const views={
      ...viewpoints,
      terrace:[3.05,-2.7,.57,.211,1.12,.45],
      approach:[-4.16,-4.47,-.37,.106,1.05,.11],
      descent:[-4.26,-3.44,-2.6,.413,.91,-2.4],
      bend:[-6.12,-8.17,-1.92,.86,1.2,2.18],
      seat:[-3.31,1.8,-.84,.395,.7,2.97],
      sky:[-5.71,-2.1,1.006,.123,.81,-1.21],
      ledge:[-5.91,-.07,-1.21,.62,1.06,-1.77]
    };
    window.inspectView=name=>{
      if(!Object.hasOwn(views,name))throw new RangeError('Unknown view');
      setView(views[name]);time=3;animation=3;
      return window.stepGame();
    };
    window.stepGame=(n=1)=>{
      for(let i=0;i<n;i++){time+=1/30;update(1/30);if(i===n-1||i%10===0)camera(.033)}
      shadeDirty=true;frame(last+16);return window.readScene();
    };
    window.stepGame();
  }else renderer.setAnimationLoop(frame);
}
init().catch(err=>{
  console.error(err);$('loading').textContent='场景加载失败，请在启用 WebGL 2 的浏览器中重新打开。';
});

