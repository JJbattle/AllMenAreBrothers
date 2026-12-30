import * as T from 'three';
import {setup} from './scene.js';
const $=id=>document.getElementById(id);
const {max,min,hypot}=Math,clamp=T.MathUtils.clamp;
const views=[...document.querySelectorAll('nav button')];
const styles=[...document.querySelectorAll('.bar button')];
const labels=['原景','浅绛','皴染'];
const frames=JSON.parse($('frames').textContent);
$('frames').remove();
const param=new URLSearchParams(location.hash.slice(1));
const choice=k=>'ABC'.indexOf(param.get(k));
const checkedIndex=(k,fallback)=>/^[ABC]$/.test(param.get(k))?choice(k):fallback;
let active=checkedIndex('mode',2),left=checkedIndex('left',active?0:2);
let view=/^[0-3]$/.test(param.get('view'))?Number(param.get('view')):0;
let split=param.has('split'),cut=.5,live=false,pending=false,queued=false;
if(left===active)left=active?0:2;
const pos={yaw:0,pitch:0,zoom:1};
const pointers=new Map();
let renderer,bundle,lost=false,broken=false,timer;
const compare=$('compare');
let previousLeft='',busyGPU=false,settle,warmed=false;
function msg(s,time=2000){
  clearTimeout(timer);
  $('status').textContent=s;$('status').hidden=false;
  if(time)timer=setTimeout(()=>$('status').hidden=true,time);
}
const pressed=(button,state)=>button.setAttribute('aria-pressed',String(state));
function divider(){
  $('stage').style.setProperty('--cut',(100*cut)+'%');
  $('stage').dataset.place=cut*innerWidth<132?'left':(1-cut)*innerWidth<132?'right':'';
  $('cut').setAttribute('aria-valuenow',String(Math.round(100*cut)));
}
function paintLabels(){
  for(const [i,b] of styles.entries())pressed(b,active===i);
  for(const [i,b] of views.entries())pressed(b,view===i);
  pressed($('split'),split);
  pressed($('live'),live||pending);
  $('divider').hidden=!split;
  $('before').textContent='ABC'[left]+' '+labels[left];
  $('after').textContent='ABC'[active]+' '+labels[active];
  $('live').querySelector('span').textContent=live?'定帧':'转镜';
  $('live').setAttribute('aria-label',live?'返回定帧':'实时转镜');
  $('live').title=live?'返回定帧':'启用三维，拖动转镜，滚轮或双指缩放';
  divider();
}
function plate(){
  const id=(innerWidth/innerHeight<.81?'p':'')+view;
  $('still').src=frames[id+'ABC'[active]];
  if(split)$('base').src=frames[id+'ABC'[left]];
  $('base').hidden=!split;
}
function size(){
  const w=innerWidth,h=innerHeight;
  const scale=Math.min(devicePixelRatio,2,Math.sqrt(2480000/(w*h)));
  if(renderer.getPixelRatio()!==scale)renderer.setPixelRatio(scale);
  renderer.setSize(w,h,false);
  previousLeft='';
}
function refresh(){
  paintLabels();
  if(live)requestFrame();else plate();
}
function still(){
  live=false;pending=false;
  compare.hidden=$('canvas').hidden=true;$('still').hidden=false;
  home();paintLabels();plate();
}
function draw(){
  if(!live||lost||document.hidden)return;
  const {scene,cam,pose,style}=bundle;
  pose(view,innerWidth/innerHeight,pos.yaw,pos.pitch,pos.zoom);
  // Cache the full left view. CSS can now slide the divider over the two
  // surfaces without submitting any more geometry or changing projection.
  const started=performance.now();
  if(split){
    const key=[view,pos.yaw,pos.pitch,pos.zoom,left].join('/');
    if(previousLeft!==key){
      const source=renderer.domElement;
      if(compare.width!==source.width)compare.width=source.width;
      if(compare.height!==source.height)compare.height=source.height;
      style.value=left;renderer.render(scene,cam);
      compare.getContext('2d',{alpha:false}).drawImage(source,0,0);
      previousLeft=key;
    }
  }
  style.value=active;renderer.render(scene,cam);
  if(warmed)busyGPU=performance.now()-started>140;
  warmed=true;
  if(broken)throw Error('Ink shader failed to link');
  compare.hidden=!split;
  $('canvas').hidden=false;$('base').hidden=$('still').hidden=true;
}
function fallback(e){
  console.warn(e);broken=true;still();msg('实时转镜不可用，已保留四组定帧对照。',3200);
}
function requestFrame(){
  if(queued||!live)return;
  queued=true;requestAnimationFrame(()=>{
    queued=false;try{draw()}catch(e){fallback(e)}
  });
}
function lighting(){
  warmed=false;busyGPU=false;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  renderer.debug.onShaderError=()=>{broken=true};
  size();
}
async function enter(){
  if(live||pending)return;
  if(broken||lost){msg('当前设备请用定帧对照。');return}
  pending=true;paintLabels();msg('正在载入三维场景…',0);
  try{
    if(!renderer){
      const canvas=$('canvas');
      renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
      canvas.addEventListener('webglcontextlost',e=>{
        e.preventDefault();lost=true;still();msg('三维暂停，已切回定帧。');
      });
      canvas.addEventListener('webglcontextrestored',()=>{lost=false;lighting()});
      lighting();
    }
    bundle??=await setup();
    if(lost||!pending)return;
    live=true;pending=false;size();paintLabels();draw();
    msg('拖动转镜，滚轮或双指缩放',1800);
  }catch(err){fallback(err)}
}
function home(){
  pos.yaw=0;pos.pitch=0;pos.zoom=1;
  pointers.clear();requestFrame();
}
function transform(yaw,pitch,zoom){
  // Keep every view within the dressed part of the set.
  const orbit=[.29,.55,.54,.65][view];
  pos.yaw=clamp(pos.yaw+yaw,-orbit,orbit);
  pos.pitch=clamp(pos.pitch+pitch,-[.125,.18,.17,.23][view],[.22,.31,.26,.32][view]);
  pos.zoom=clamp(pos.zoom*zoom,.89,2.65);
  if(!live)enter();
  else if(busyGPU){
    // Coalesce drag events on slow drivers instead of queuing stale poses.
    clearTimeout(settle);settle=setTimeout(requestFrame,100);
  }else requestFrame();
}
function choose(i){
  if(left===i)left=active;
  active=i;refresh();
}
function selectView(i){view=i;home();refresh()}
function toggle(){split=!split;refresh()}
views.forEach((b,i)=>b.onclick=()=>selectView(i));
styles.forEach((b,i)=>b.onclick=()=>choose(i));
$('split').onclick=toggle;
$('before').onclick=()=>{left=3-active-left;refresh()};
$('after').onclick=()=>choose(3-active-left);
$('live').onclick=()=>{
  if(pending)return;
  if(live){still();msg('已返回定帧',1000)}else enter();
};
$('reset').onclick=()=>{cut=.5;home();refresh();if(!live)msg('已复原机位',900)};
$('reference').onclick=()=>$('drawing').showModal();
$('drawing').onclick=()=>$('drawing').close();
const clean=()=>document.body.classList.toggle('clean');
$('hide').onclick=$('show').onclick=clean;
function moveCut(value){
  cut=clamp(value,.05,.95);
  divider();
}
$('cut').onpointerdown=e=>{
  $('cut').setPointerCapture(e.pointerId);
  moveCut(e.clientX/innerWidth);
};
$('cut').onpointermove=e=>{
  if($('cut').hasPointerCapture(e.pointerId))moveCut(e.clientX/innerWidth);
};
$('cut').onkeydown=e=>{
  if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
    e.preventDefault();e.stopPropagation();
    moveCut(({ArrowLeft:cut-.035,ArrowRight:cut+.035,Home:.05,End:.95})[e.key]);
  }
};
const pad=$('gesture');
pad.onpointerdown=e=>{
  pad.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
};
pad.onpointermove=e=>{
  const id=e.pointerId,from=pointers.get(id);
  if(!from)return;
  const x=e.clientX,y=e.clientY,dx=x-from[0],dy=y-from[1];
  if(!live&&!pending&&hypot(dx,dy)<4)return;
  pointers.set(id,[x,y]);
  if(pointers.size===2){
    const [u,v]=[...pointers].find(p=>p[0]!==id)[1];
    transform(0,0,hypot(x-u,y-v)/max(1,hypot(from[0]-u,from[1]-v)));
  }else if(pointers.size===1)transform(-dx*.0025/pos.zoom,dy*.0023/pos.zoom,1);
};
pad.onpointerup=pad.onlostpointercapture=pad.onpointercancel=e=>pointers.delete(e.pointerId);
pad.onwheel=e=>{
  e.preventDefault();transform(0,0,Math.exp(clamp(-e.deltaY*(e.deltaMode?.028:.0015),-.4,.4)));
};
pad.ondblclick=home;
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||$('drawing').open||e.repeat)return;
  const key=e.key.toUpperCase();
  if(/^[ABC]$/.test(key))choose('ABC'.indexOf(key));
  if(/^[1-4]$/.test(key))selectView(+key-1);
  if(key==='H')clean();
  if(key==='R')$('reset').click();
  if(key==='S')toggle();
  if(key==='V')$('live').click();
  if(key==='ESCAPE')document.body.classList.remove('clean');
});
addEventListener('resize',()=>{if(live)size();refresh()});
addEventListener('pageshow',()=>requestFrame());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestFrame()});
refresh();
