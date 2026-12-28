import {reaction,response,canStep} from './defense.js';
import {ranks,frameRanks,flankEntry} from './formation.js';
import {frameGate,finishGuardians,finisherCamera,duration as finishTime} from './guardians.js';
import {ramp,release,resetTime} from './contest.js';
import {Boxing,rules} from './boxing.js';
import {company} from './company.js';
import {MarketBeat,stoppedPose} from './marketBeat.js';
import {wakePose,callEnd,clearSmoke,echoSmoke,fallen,frameWake,frameFall} from './wake.js';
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
let temple,sky,field,impact,veil,jolt=0,specialBuffer=0,attackBuffer=0,stepBuffer=0;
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
let initialCourt,team,boxing=null,finish=0,ending=0,broken=0,saved=null;
const flags=new Set(),taps=new Set(),buttons={KeyJ:'punch',KeyK:'step',KeyU:'heavy',KeyI:'grab',KeyL:'guard',KeyQ:'lock'};
const controls=Object.values(buttons), fingers=new Map();
function begin(stage){
  manual();clearInput();say('');finish=0;
  const p=player,o=field.root.position;
  const x=o.x,n=-o.z;
  const flank=stage==='flank'?flankEntry(p,x,n):null;
  const spots={
    drill:[[-5.05,.8]],post:[[-5.05,.8]],road:[[10.55,34.29],[12.34,31.84]],
    reinforce:[[12,35],[13,34],[14,33]],giants:[[-6.94,41.59],[-6.94,46.41]],
    court:fight.cast.filter(a=>a.role==='fighter').map(a=>[-a.n-12.5,a.x+44]),
    line:ranks('line',x,n),flank:flank?.spots,
    duel:[[x-2.85,n]]
  };
  const boxes={drill:[-5.6,-3.8,-1.35,-.18],post:[-5.6,-3.8,-1.35,-.18],
   road:[6,15,28.5,35.64],giants:[-7.65,-2.56,40,48],court:[-31.7,-13.65,35.7,52.3]};
  const r=stage==='duel'?4.4:7.32;
  const [l,u,b,t]=boxes[stage==='reinforce'?'road':stage]||[x-r,x+r,n-r,n+r];
  const limit=a=>{
    if(a!==player&&['post','drill'].includes(stage))return;
    a.x=clamp(a.x,l,u);a.n=clamp(a.n,b,t);
    if(stage==='court'){
      const d=hypot(a.x+23.5,a.n-41.8);
      if(d<1.36){a.x=-23.5+(d?(a.x+23.5)/d:1)*1.36;a.n=41.8+(d?(a.n-41.8)/d:0)*1.36}
    }
  };
  if(stage==='road'||stage==='reinforce')patrol.cleared=true;
  if(stage==='duel')Object.assign(p,{x:x+.9,n,dir:-PI/2});
  limit(p);
  saved={stage,x:p.x,n:p.n,dir:p.dir};
  boxing=new Boxing(stage,spots[stage],limit);
  if(stage==='court'){
    boxing.cast=fight.cast.filter(a=>a.role==='fighter');
    if(flags.has('courtStart'))boxing.enemies.forEach((e,i)=>Object.assign(e,initialCourt[i]));
    else{initialCourt=boxing.enemies.map(({x,n})=>({x,n}));flags.add('courtStart')}
  }
  if(stage==='post')boxing.lock=null;
  if(stage==='drill'){yaw=.46;pitch=.355}
  if(stage==='giants'||fight.field)yaw=flank?.yaw??PI/2;
  if(stage==='road')yaw=-.83;
  showControls();
}
function setReply(label=''){
 const text=$('reply');
 if(text.textContent!==(label||'出拳'))text.textContent=label||'出拳';
 $('punch').classList.toggle('reply',!!label);
}
function battleUI(){
  const a=boxing;
  document.body.classList.remove('changing');
  $('title').classList.add('sm');
  $('title').querySelector('h1').textContent=fight.field?'边疆战场':locationName(player.n,player.x);
  $('guide').hidden=!a.lost;$('guide').textContent='再战';
  $('fight').hidden=a.lost||!!finish||!!a.clash;
  $('joy').classList.toggle('show',touch&&!a.lost&&!finish&&!a.clash);
  $('reset').hidden=false;$('act').hidden=true;
  $('tally').hidden=false;
  const alive=a.enemies.filter(e=>e.hp);
  const info={
   drill:'点按 J · 连出三招',post:a.lock?'U 重拳 · 震塌亭柱':'Q 锁定亭柱',
   giants:alive.some(e=>e.open)?'失衡 · 追击': '举拳时用 U 破招',
   duel:a.clash?(a.clash>release?'脱手':'夺棒'):alive[0]?.repeat>=2?'变招破架':a.bare?'徒手':'持棒',
   line:'避开红线 · 贴身破阵',flank:'左戳 · 右戳 · 中路劈'
  };
  if(touch){
    info.drill='连点出拳 · 演练长拳';info.post=a.lock?'重拳震亭':'锁定亭柱';
    info.giants=alive.some(e=>e.open)?'失衡 · 追击':'举拳时重击破招';
  }
  setReply(response(a));
  let status;
  if(a.lost)status='力竭 · 再战';
  else if(finish)status=a.finale?.label||'破';
  else if(a.windup)status=a.windup.slam?'摔':'抓打';
  else if(a.grapple)status=touch?'出拳抓打 · 重拳摔 · 松手投':'J 抓打 · U 摔 · 松 I 投';
  else if(a.charge>.23)status=['','左摆 · 松手横扫','踏步 · 松手震地','冲拳 · 松手击飞'][a.beat];
  else if(!a.clash&&!a.landing)status=reaction(a);
  const progress=info[a.stage]||((a.enemies.length-alive.length)+' / '+a.enemies.length);
  const label=status||a.title+'　'+progress;
  if($('tally').textContent!==label)$('tally').textContent=label;
  $('health').hidden=['drill','post'].includes(a.stage);
  $('blood').style.width=a.hp/12*100+'%';
  $('enemy').style.width=a.enemies.reduce((s,e)=>s+e.hp,0)/(a.enemies.length*rules[a.stage][1])*100+'%';
  $('lock').classList.toggle('pressed',!!a.lock);
}
function battleTick(dt,moved){
 const a=boxing,p=player,stage=a?.stage;
 if(!a)return;
 const {x,y}=movement();
 const held=keys.has('KeyJ')||fingers.has('punch');
 const input={attack:attackBuffer>0,held,guard:keys.has('KeyL')||fingers.has('guard'),
  grab:taps.has('grab'),holdGrab:keys.has('KeyI')||fingers.has('grab'),heavy:taps.has('heavy'),step:stepBuffer>0,lock:taps.has('lock'),
  move:hypot(x,y)>.1?Math.atan2(x*cos(yaw)-y*sin(yaw),y*cos(yaw)+x*sin(yaw)):null};
 if(stage==='post'){
  input.attack=input.grab=false;
  if(!a.lock)input.heavy=false;
 }
 if(stage==='giants'&&a.time<1.62){
  a.time+=dt;
  for(const e of a.enemies)e.dir=Math.atan2(p.x-e.x,p.n-e.n);

 }else if(!finish){
  if(stage==='giants')$('game').style.filter='';
  const contestBefore=a.clash;
  a.tick(dt,p,input);
  if(a.clash&&!contestBefore){clearInput();turning=0}
  if(a.done){finish=.001;if(a.finale){clearInput();turning=0}}
 }
 if(!a.freeze)specialBuffer=Math.max(0,specialBuffer-dt);
 if(!specialBuffer||a.clash||stage==='post'&&!a.lock){
   taps.delete('heavy');taps.delete('grab');
 }
 if(!a.freeze)taps.delete('lock');
 if(a.consumed){attackBuffer=0;taps.delete('grab');taps.delete('heavy')}
 if(a.step)stepBuffer=0;
 if(a.lost||a.landing||finish)Object.assign(p,a.still??={x:p.x,n:p.n});
 for(const e of a.events)e.y=(fight.field?9:height(e.x,-e.z))+(['stamp','land','dodge'].includes(e.type)?.055:1.24);
 fight.events.push(...a.events);a.events=[];
 if(finish){
  finish+=dt;
  a.slam=Math.max(0,(a.slam||0)-dt*2.2);
  for(const e of a.enemies){
   if(stage==='duel'){
    const last=e.down;
    e.down=Math.max(last,ramp(finish,.04,.67));
    if(last<1&&e.down===1){
     fight.events.push({type:'land',x:e.x-sin(e.dir),z:-e.n+cos(e.dir),y:9.055});
    }
    a.burst=Math.max(0,a.burst-dt);
   }else if(e!==a.finale?.foe)e.down=min1(e.down+dt*1.9);
  }
  if(a.finale)finishGuardians(a,p,finish);
  else if(stage==='duel'){
   if(a.punch&&(a.punch+=dt*1.92)>=1)a.punch=0;
  }else a.punch=a.punch&&finish<.23?Math.min(1,a.punch+dt*2.4):0;
  if(stage==='post'){
    if(!broken)broken=1;
    const back = ramp(finish,.19,.64);
    p.x=mix(a.still.x,standPoint.x,back);
    p.n=mix(a.still.n,standPoint.n,back);
  }
  if(stage==='giants'&&!reduced){
    const ink=smooth(posture(finish/.45))*(1-smooth(posture((finish-1.08)/.38)));
    $('game').style.filter='grayscale('+ink+') contrast('+(1+ink*.81)+') brightness('+(1+ink*.13)+')';
  }
 }
 if(stage==='court'){
  for(const e of fight.cast)if(e.role==='extra'){
   e.cheer=(.5+.5*sin(time*4+e.i))**4;
   const dx=e.x+44-p.n,dn=e.n+12.5+p.x,d=hypot(dx,dn);
   e.yaw=Math.atan2(-dx,dn);
   if(d<1.54&&d>.001){
    e.x=clamp(e.x+dx/d*dt*2.8,-8.22,8.22);
    e.n=clamp(e.n+dn/d*dt*2.8,1,18.6);
   }
  }
 }
 const clay=team.draw(a,p,time);
 if(clay)fight.events.push(clay);
 shadeDirty=true;
 if(!drag&&time>turning&&!(stage==='duel'&&finish)){
  const foe=a.lock||a.enemies.filter(e=>e.hp).sort((u,v)=>hypot(p.x-u.x,p.n-u.n)-hypot(p.x-v.x,p.n-v.n))[0];
  let desired=stage==='giants'?PI/2:stage==='road'||stage==='reinforce'?-.83:stage==='duel'?1.04:yaw;
  const practice=stage==='drill'||stage==='post';
  if(practice)desired=cam.aspect<1?.69:.98;
  else if(foe&&(a.lock||stage==='duel'))desired=-Math.atan2(foe.x-p.x,foe.n-p.n)+(stage==='duel'?.65:0);
  const delta=Math.atan2(sin(desired-yaw),cos(desired-yaw));
  yaw+=clamp(delta*(1-Math.exp(-dt*3)),-2.25*dt,2.25*dt);
  pitch=mix(pitch,stage==='giants'?.20:stage==='duel'?.23:practice?.265:.51,1-Math.exp(-dt*3));
 }
 battleUI();
 if(finish>(stage==='giants'?finishTime:stage==='duel'?1.46:.64)){
  flags.add(stage);boxing=null;finish=0;clearInput();
  // Keep the defeated captain in the last battlefield frame until sand
  // actually covers it. Clear both actors together at the street cut.
  if(stage!=='duel')team.clear();
  $('game').style.filter='';$('health').hidden=true;
  const next={drill:'post',road:'reinforce',line:'flank',flank:'duel'}[stage];
  if(next){begin(next);return}
  if(stage==='reinforce'){
    patrol.release();
    if(!clear(p.x,p.n))Object.assign(p,{x:10,n:32})
  }
  if(stage==='court'){fight.defeated=6;fight.change('smoke')}
  if(stage==='duel'){enterMarket(true);return}
  if(stage==='post')Object.assign(player,standPoint);
  showControls();
 }
}
const min1=x=>Math.min(1,x);
let stopped;
function awaken(){
 stopped=beat.finished?beat.pose:stoppedPose();
 reset();mode='walk';stand=1;ending=.001;
 Object.assign(player,{x:-22.02,n:42.65,dir:-1.98});
 gate.reset(player);fight.cue.court=12;fight.doors=1;
 for(const [i,a] of fight.cast.entries()){
  const [x,n,yaw]=fallen[i];
  Object.assign(a,{x,n,yaw,down:1,run:0,distance:0,face:1});
 }
 $('call').hidden=false;
 $('guide').hidden=$('act').hidden=$('fight').hidden=$('health').hidden=$('tally').hidden=true;
 $('joy').classList.remove('show');$('title').querySelector('h1').textContent='文殊寺';
 $('title').classList.add('sm');$('reset').hidden=false;
 updateWake(0);
}
function updateWake(dt){
 ending+=dt;
 const pose=wakePose(ending,stopped);
 player.dir=PI-pose.yaw;
 team.wake(ending);temple.update(player,dt);temple.smoke.visible=false;
 monk.root.position.set(player.x,9,-player.n);monk.root.rotation.y=pose.yaw;
 animation+=dt;
 monk.update(animation,0,0,null,0,pose);placeShadow(player,9);
 $('call').hidden=ending>2.7;shadeDirty=ending<4.9;
 mountainLight(player,9);sun.color.setHex(0xffedd9);sky.material.uniforms.storm.value=0;
 if(ending>4.8&&$('guide').hidden){$('guide').textContent='重回半山';$('guide').hidden=false}
}

function say(msg,duration=3300){
  clearTimeout(sleeper);$('hint').textContent=msg;$('hint').hidden=!msg;
  if(msg)sleeper=setTimeout(()=>$('hint').hidden=true,duration);
}
function showControls(){
  if(ending)return;
  if(boxing){battleUI();return}
  setReply();
  $('health').hidden=true;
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
  team.reset();boxing=null;flags.clear();patrol.cleared=false;ending=finish=broken=0;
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
  if(id==='wake')awaken();
  else if(id==='duel'){openView('battlefield');begin('duel')}
  else if(id==='bazaar')enterMarket(false);
  else if(id==='battlefield'){
    setView(viewpoints.entry);field.root.position.set(player.x,9,-player.n);
    fight.change('field');fight.smoke=3.33;showControls();
  }
  else if(Object.hasOwn(viewpoints,id))setView(viewpoints[id]);
  else reset(id==='market');
}
function guide(){
  if(paused)return;
  if(ending){if(!$('guide').hidden)reset();return}
  if(boxing){if(boxing.lost){Object.assign(player,{x:saved.x,n:saved.n,dir:saved.dir});begin(saved.stage)}return}
  if(beat.on){
    if(beat.finished)return;
    else if(beat.act()){clearInput();showControls()}
    return;
  }
  if(fight.phase==='field')return;
  if(fight.locked)return;
  if(auto){manual();say('');return}
  if(mode==='sit')standUp();
  say('');
  auto=true;targetMode=leg(player.n,player.x);tour=itinerary(player);
  if(targetMode==='elbow'&&flags.has('reinforce'))patrol.release();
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
  if(!street)street=makeStreet(scene,pavilion,monk,shadow,textures.soil,reduced);
  beat.start(wind);street.begin(wind);
  if(!paused)street.start();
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
    team.clear();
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
  const silent=beat.finished;
  const tone=silent&&!reduced?'grayscale(.9) contrast(1.52)':'';
  if($('game').style.filter!==tone)$('game').style.filter=tone;
  $('call').hidden=!beat.finished;
  if(beat.finished&&beat.elapsed>=callEnd)awaken()
}
function update(dt){
  if(ending){updateWake(dt);return}
  team.road(player,dt);
  if(broken&&broken<2.35){
    const before=broken;
    broken=Math.min(2.35,broken+dt);pavilion.collapse(broken-1);
    if(before<1.79&&broken>=1.79)impact(0,[{type:'land',x:-4.6,y:.115,z:-.86}]);
    shadeDirty=true;previousReach=-1;
  }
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
      begin('drill');
    }
  }
  if(mode==='walk'&&fight.phase!=='smoke'){
    const x0=p.x,n0=p.n;
    // Sample stick direction in battleTick, but never apply walking on
    // the first frame of a step or again during its committed travel.
    const planted=boxing&&(boxing.clash||boxing.lost||boxing.landing||finish||
      boxing.step||boxing.burst||boxing.guard||boxing.grapple||boxing.charge||
      stepBuffer>0&&canStep(boxing,dt));
    const {x,y}=planted?{x:0,y:0}:movement();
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
    if(!boxing&&!fight.field){
      if(!flags.has('reinforce')&&p.n>=30.24&&p.n<36.68&&p.x>2&&p.x<17.1)begin('road');
      if(!flags.has('giants')&&p.n>39&&p.x<=-3.3&&p.x> -7.85&&!gate.opened)begin('giants');
    }
    if(!fight.field)patrol.step(dt);
    if(!boxing&&!fight.field&&patrol.intercept(p,x0,n0,clear)){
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
    if(wasOpen!==gate.opened){
      showControls();
      if(gate.opened)impact(0,[{type:'tide'}]);
    }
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
  const held=keys.has('KeyJ')||fingers.has('punch');
  if(!boxing)fight.step(dt,p,gate.opened,{attack:attackBuffer>0||held,held,step:stepBuffer>0,
    moving:moved>.0001,x:across,n:forward});
  else fight.events=[];
  if(!boxing&&fight.active)begin('court');
  if(!boxing&&fight.phase==='field'&&!flags.has('duel'))begin('line');
  battleTick(dt,moved);
  if(beat.on)return;
  if(fight.punch)attackBuffer=0;
  if(fight.stepTime)stepBuffer=0;
  attackBuffer=Math.max(0,attackBuffer-dt);stepBuffer=Math.max(0,stepBuffer-dt);
  // A planted punch already compensates for its own step on the rig.
  if(!boxing?.punch)moved+=hypot(x1-p.x,n1-p.n);
  if(before!==fight.phase||wasField!==fight.field||score!==fight.defeated){
    if(fight.phase==='rush'){
      if(targetMode!=='enter')manual();
      say('');
    }
    if(fight.active&&before!==fight.phase){
      manual();
      say(touch?'点按出拳接招，踏步避棍':'点按 J 接拳　·　K 踏步避棍',2900);
    }
    if(fight.phase==='smoke'&&before!=='smoke'){
      manual();clearInput();say('');shadeDirty=true;
    }
    showControls();
  }
  if(!boxing&&fight.ready&&!drag&&time>turning){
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
  animation+=dt;
  const sit=1-smooth(posture(stand*1.86)), h=fight.field?9:height(p.x,p.n);
  monk.root.position.set(p.x,h,-p.n);monk.root.rotation.y=mode==='walk'?PI-p.dir:p.dir;
  if(mode==='rise')monk.root.rotation.y=mix(p.dir,-PI+.39,smooth(posture((stand-.56)*2.3)));
  const shove=gate.force;
  // His weight runs on for two unsteady steps as the doors give way.
  const stumble=smooth(posture((gate.strike-.61)/.16))*smooth(posture((1-gate.strike)/.23));
  if(stumble>0&&!reduced)monk.root.rotation.y+=.13*stumble;
  if(shove>0){monk.root.position.x-=.31*shove;monk.root.rotation.y-=.31*shove}
  const a=monk.root.rotation.y;
  const pose=boxing?boxing.pose:fight.locked?fight.pose:undefined;
  if(boxing?.stage==='post'){
    const up=finish?1:ramp(boxing.punch,.05,.43);
    pose.bench=up*(1-ramp(finish,.19,.64));
  }
  monk.update(animation,speed,sit,(x,z)=>{
    const east=p.x+x*cos(a)+z*sin(a), north=p.n+x*sin(a)-z*cos(a);
    return fight.field?0:footHeight(east,north)-h;
  },shove+.46*stumble,pose);
  // Keep moving shadows with the runners while the player stands still.
  if(boxing?.punch&&!boxing.grapple&&!boxing.finale){
    const hand=monk.root.getObjectByName(boxing.combo===1?'左手':'右手');
    const knuckle=hand.localToWorld(new T.Vector3(0,-.089,0));
    for(const event of fight.events){
      if(['punch','down'].includes(event.type)&&!pose.stamp){
        event.x=knuckle.x;event.y=knuckle.y;event.z=knuckle.z;
      }
    }
  }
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
    // Check the centre and both sides of the near plane at narrow
    // passages. The probes stay parallel so side walls do not zoom us
    // in when we are looking along a wall.
    const side=new T.Vector3(offset.z,0,-offset.x).normalize();
    limit=desired;
    const width=clamp(.065*cam.aspect,.055,.15);
    for(const w of [0,-width,width]){
      ray.set(target.clone().addScaledVector(side,w),offset);
      ray.near=.09;ray.far=limit+.26;
      const hit=ray.intersectObjects(rocks,false)[0];
      if(hit)limit=clamp(hit.distance-.24,.48,limit);
    }
  }
  return limit;
}
function camera(dt) {
  if(ending){
    frameWake(cam,ending,reduced);
    veil(cam,clearSmoke(ending));return
  }
  if(beat.on){
    if(beat.inside)street.frame(cam,beat,yaw,pitch,zoom,reduced?0:jolt);
    if(beat.finished)veil(cam,echoSmoke(beat.elapsed),false,true);
    else veil(cam,beat.wind*1.75,true);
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
  let desired=((vertical?6.18:5.7)+focus*1.56)*zoom;
  target.set(player.x,monk.root.position.y+1.20,-player.n);
  // Give the retreating monks space above the player's shoulder.
  const forward=Math.max(0,sin(theta));
  const reveal=face*forward*forward*posture(1.-Math.abs(elev)*1.7);
  target.y+=reveal*.70;
  target.z-=reveal*.85*posture(1.-Math.abs(player.n-44)/2.8)*(1.-narrow*.68);
  if(boxing?.stage==='drill'||boxing?.stage==='post'){
    desired*=vertical?.94:.87;
    target.z-=.43;
    target.y-=.14;
  }
  if(boxing?.stage==='giants'){
    const handsOn=!!drag||turning>time||!!boxing.lock;
    const fresh=!boxing.gateView;
    const radius=frameGate(boxing,player,temple.art,cam,target,dt,handsOn);
    desired=radius*Math.max(zoom,vertical&&!handsOn?1:0);
    if(fresh&&vertical&&!handsOn)arm=desired;
  }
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
  if(boxing?.stage==='line'||boxing?.stage==='flank'){
    desired=frameRanks(boxing,player,theta,cam,target,dt,drag||time<turning||boxing.lock,desired);
  }
  if(boxing&&['road','reinforce','court'].includes(boxing.stage)){
    const lock=boxing.lock;
    const near=boxing.enemies.filter(e=>e.hp&&!e.fly&&hypot(e.x-player.x,e.n-player.n)<4.2);
    const weight=drag||turning>time?0:lock?.29:.21;
    const group=lock?[lock]:near;
    const frame=boxing.center??={x:0,z:0};
    let x=0,z=0;
    for(const e of group){
      const w=weight/group.length;
      x+=clamp(e.x-player.x,-3,3)*w;z+=clamp(player.n-e.n,-3,3)*w;
    }
    frame.x=mix(frame.x,x,1-Math.exp(-4*dt));
    frame.z=mix(frame.z,z,1-Math.exp(-4*dt));
    target.x+=frame.x;target.z+=frame.z;
    desired+=narrow*1.08*posture((near.length-1)*.5);
  }
  offset.set(sin(theta)*cos(elev),sin(elev),cos(theta)*cos(elev));
  const base=new T.Vector3(...overlook.eye);
  if(!closeup)base.addScaledVector(new T.Vector3(sin(overlook.yaw)*cos(overlook.pitch),sin(overlook.pitch),cos(overlook.yaw)*cos(overlook.pitch)),(zoom-1)*14);
  look.copy(base).addScaledVector(offset,-14*zoom);
  if(mode!=='sit'){
    const allowed=fight.field?desired:cameraClearance(desired);
    arm=allowed<arm?allowed:mix(arm,allowed,1-Math.exp(-3.8*dt));
    base.lerp(offset.clone().multiplyScalar(arm).add(target),a);
    look.lerp(target,a);
  }
  // Frame the space between the two faces. Keep the side consistent with
  // the normal duel orbit. Retreat before releasing the controls.
  if(boxing?.stage==='duel'){
    const foe=boxing.enemies[0],v=boxing.clash||0;
    const cut=reduced?0:ramp(v,0,.42)*(1-ramp(v,release+.04,resetTime));
    const follow=drag||turning>time?0:.44;
    const center=new T.Vector3((player.x+foe.x)/2,10.2,-(player.n+foe.n)/2);
    const shift=center.clone().sub(target).multiplyScalar(follow);
    base.add(shift);look.add(shift);
    if(finish&&!reduced&&follow)frameFall(cam,base,look,theta,player,foe,finish);
    if(cut){
      // Orbit in polar coordinates so an opposite manual view cannot
      // interpolate straight through the combatants.
      const delta=-boxing.axis+1.16-theta;
      const angle=theta+cut*Math.atan2(sin(delta),cos(delta));
      const distance=mix(arm*cos(elev),Math.max(2.85,1.04/(ratio*Math.tan(cam.fov*PI/360))),cut);
      look.lerp(center,cut);
      base.set(sin(angle)*distance,mix(arm*sin(elev),.53,cut),cos(angle)*distance).add(look);
    }
  }
  if(!reduced&&gate.force>0)base.y-=gate.force*.059;
  if(boxing?.finale&&!reduced)finisherCamera(boxing.finale,cam,base,look,theta);
  if(!reduced&&jolt>0){base.y+=jolt;look.y-=jolt}
  cam.position.copy(base);cam.lookAt(look);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  veil(cam,fight.smoke);
}
function clickMove(x,y){
  if(boxing||ending)return;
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
  previousReach=-1;
  cam.aspect=innerWidth/innerHeight;
  const budget=low?980000:touch?1570000:2780000;
  renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(budget/(innerWidth*innerHeight)),2));
  renderer.setSize(innerWidth,innerHeight,false);
}
function focusVision(){
  const edge=$('fringe');
  let amount=0,blur=0;
  if(!reduced){
    if(ending){
      amount=.82*(1-ramp(ending,.14,1.62));
      blur=2.7*sin(PI*ramp(ending,.11,1.22));
    }else if(!beat.on&&!fight.field){
      const climb=ramp(player.n,6,37);
      amount=mode==='sit'?0:mode==='rise'?.52*ramp(stand,0,.29):
        .37+.32*climb+.18*ramp(-player.x,4,14)*climb;
      if(mode==='rise')blur=1.65*sin(PI*ramp(stand,.04,.81));
      if(boxing?.stage==='giants'&&boxing.time<1.62)blur=4*sin(PI*boxing.time/1.62);
      if(fight.phase==='smoke')amount*=1-ramp(fight.smoke,.22,1.33);
    }
  }
  const alpha=amount.toFixed(2);
  if(edge.style.opacity!==alpha)edge.style.opacity=alpha;
  const game=$('game');
  if(blur>0)game.style.filter='blur('+blur.toFixed(2)+'px)';
  else if(game.style.filter?.startsWith('blur('))game.style.filter='';
}
function frame(now){
  if(paused)return;
  const delta=(now-last)*.001,dt=clamp(delta,.001,.066);
  last=now;time+=dt;clock.value=reduced?0:time;
  update(dt);camera(dt);focusVision();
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
  taps.clear();fingers.clear();
  specialBuffer=attackBuffer=stepBuffer=0;
  for(const id of controls)$(id).classList.remove('pressed');
  keys.clear();drag=null;joystick=null;joy={x:0,y:0};$('knob').style.transform=''}
function setupInput(){
  // Mobile browsers can restore a GL context while the page is still
  // hidden. A single resume event must not clear the other pause reasons.
  let contextLost=false,pageAway=false;
  function syncPause(){
    const blocked=!!(contextLost||pageAway||document.hidden||$('guidebook').open);
    if(blocked===paused)return;
    paused=blocked;clearInput();
    if(paused){
      if(beat.on)street.pause();
      return;
    }
    last=performance.now();shadeDirty=true;
    if(beat.on&&!beat.finished)street.start();
  }
  const board=renderer.domElement;
  addEventListener('pointerdown',enableSound,{once:true});
  addEventListener('keydown',enableSound,{once:true});
  function resumeMarket(){
    if(beat.on&&!paused&&!beat.finished)street.start();
  }
  addEventListener('pointerdown',resumeMarket);
  addEventListener('keydown',resumeMarket);
  function combatPress(id){
    if(paused)return;
    if(beat.on){if(id==='punch'&&beat.available)guide();return}
    if(!boxing||boxing.lost||finish||boxing.clash)return;
    manual();$(id).classList.add('pressed');
    if(['punch','heavy','grab'].includes(id)){
      taps.delete('heavy');taps.delete('grab');
      attackBuffer=id==='punch'?.32:0;
      specialBuffer=id==='punch'?0:.32;
      if(specialBuffer)taps.add(id);
    }
    else if(id==='step')stepBuffer=.18;else if(id==='lock')taps.add(id);
  }
  for(const id of controls){
    const b=$(id);
    b.onpointerdown=e=>{
      if(e.button!==0||fingers.has(id)||paused||boxing?.clash)return;
      fingers.set(id,e.pointerId);
      b.setPointerCapture(e.pointerId);
      combatPress(id);
    };
    b.onpointercancel=b.onpointerup=b.onlostpointercapture=e=>{
      if(fingers.get(id)!==e.pointerId)return;
      fingers.delete(id);
      if(![...keys].some(k=>buttons[k]===id))b.classList.remove('pressed');
    };
    b.onclick=e=>{if(!e.detail){combatPress(id);b.classList.remove('pressed')}};
  }
  const keyList=['KeyA','KeyW','KeyS','KeyD','ShiftLeft','ArrowRight','ArrowDown','ArrowLeft','ArrowUp'];
  addEventListener('resize',resize);addEventListener('blur',clearInput);
  document.addEventListener('visibilitychange',syncPause);
  addEventListener('pagehide',()=>{pageAway=true;syncPause()});
  addEventListener('pageshow',()=>{pageAway=false;syncPause()});
  addEventListener('keydown',e=>{
    if(paused||e.metaKey||e.ctrlKey||e.altKey)return;
    if(boxing?.clash&&(buttons[e.code]||keyList.includes(e.code)))return;
    if(buttons[e.code]){
      e.preventDefault();keys.add(e.code);
      if(!e.repeat)combatPress(buttons[e.code]);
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
    if(buttons[e.code]&&!fingers.has(buttons[e.code]))$(buttons[e.code]).classList.remove('pressed');
  });
  board.addEventListener('pointerdown',e=>{
    if(paused||ending||finish||boxing?.clash||beat.on&&!beat.explore||fight.phase==='smoke'||mode==='rise'||drag||e.button!==0)return;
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
  const cancelDrag=e=>{if(e.pointerId===drag?.id)drag=null};
  board.addEventListener('pointercancel',cancelDrag);
  board.addEventListener('lostpointercapture',cancelDrag);
  board.addEventListener('wheel',e=>{
    e.preventDefault();
    if(paused||ending||beat.on&&!beat.explore)return;
    if(beat.explore){zoom=clamp(zoom*Math.exp(.0008*e.deltaY),.74,1.23);return}
    zoom=clamp(zoom*Math.exp(.0008*e.deltaY),.56,mode==='sit'?1.14:1.42);showControls();
  },{passive:false});
  const updateJoy=e=>{
    if(joystick!==e.pointerId)return;
    const b=$('joy').getBoundingClientRect(),x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2;
    const dist=Math.max(hypot(x,y),38);
    joy.x=x/dist;joy.y=y/dist;$('knob').style.transform='translate('+joy.x*38+'px,'+joy.y*38+'px)';
  };
  $('joy').onpointerdown=e=>{if(paused||joystick!==null||e.button!==0)return;joystick=e.pointerId;$('joy').setPointerCapture(joystick);updateJoy(e)};
  $('joy').onpointermove=updateJoy;
  $('joy').onpointerup=$('joy').onpointercancel=$('joy').onlostpointercapture=e=>{if(e.pointerId!==joystick)return;joystick=null;joy={x:0,y:0};$('knob').style.transform=''};
  addEventListener('hashchange',()=>openView());
  $('act').onclick=standUp;$('reset').onclick=()=>reset();$('guide').onclick=guide;
  $('book').onclick=()=>{$('guidebook').showModal();syncPause()};
  for(const button of document.querySelectorAll('[data-view]')){
    button.onclick=()=>{$('guidebook').close();openView(button.dataset.view);syncPause()};
  }
  $('close').onclick=()=>$('guidebook').close();$('guidebook').onclose=syncPause;
  function toggleUI(){
    document.body.classList.toggle('clear');
    $('hide').setAttribute('aria-label',document.body.classList.contains('clear')?'显示界面':'隐藏界面');
  }
  $('hide').onclick=toggleUI;
  board.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;syncPause();say('画面暂停，正在恢复…',10000)});
  board.addEventListener('webglcontextrestored',()=>{contextLost=false;say('');syncPause()});
  syncPause();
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
  field=makeBattlefield(scene);team=company(scene,temple,pavilion);
  veil=makeVeil(scene);impact=makeImpact(scene);
  scene.updateMatrixWorld(true);
  rocks=cliffs.concat(pavilion.children.filter(o=>!o.isInstancedMesh),temple.stops);
  pickables=temple.stops.slice();
  scene.traverse(o=>{
    if(o.isMesh&&['earth','step','cliff'].includes(o.name))pickables.push(o);
  });
  setupInput();resize();openView();
  if(typeof __INSPECT__!=='undefined'&&__INSPECT__)window.readScene=()=>({...player,mode,auto,yaw,pitch,arm,cost:renderer.info.render,zoom,boxing:boxing?.stage,clash:boxing?.clash,finish,finisher:boxing?.finale?.kind,guard:boxing?.guard,grapple:!!boxing?.grapple,beat:boxing?.beat,burst:boxing?.burst,charge:boxing?.charge,hp:boxing?.hp,foes:boxing?.enemies.map(e=>e.hp),bare:boxing?.bare,ending,phase:fight.phase,stage:beat.phase,hits:beat.count,down:fight.defeated,smoke:fight.smoke,doors:fight.doors,swing:gate.swing,elapsed:gate.elapsed,strike:gate.strike});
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
      if(paused)return window.readScene();
      for(let i=0;i<n;i++){time+=1/30;update(1/30);if(i===n-1||i%10===0)camera(.033)}
      shadeDirty=true;frame(last+16);return window.readScene();
    };
    window.stepGame();
  }else renderer.setAnimationLoop(frame);
}
init().catch(err=>{
  console.error(err);$('loading').textContent='场景加载失败，请在启用 WebGL 2 的浏览器中重新打开。';
});

