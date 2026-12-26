import assert from 'node:assert/strict';
import {Boxing} from './src/boxing.js';
import {response,offer,burstContact} from './src/defense.js';
import {makeMonk} from './src/monk.js';
const rig=makeMonk(),left=rig.root.getObjectByName('左手');
const free=()=>{},right=Math.PI/2;
let minSpread=Infinity,maxBlock=0;
const distances=[];
for(const rate of [16,24,30,60,90,120]){
 const dt=1/rate;
 function setup(stage='road',spots=[[0,1.24]]){
  const b=new Boxing(stage,spots,free),h={x:0,n:0,dir:0},a=b.enemies[0];
  b.volley=b.age=100;
  for(const foe of b.enemies)foe.rest=100;
  const tick=(input={})=>b.tick(dt,h,input);
  const wait=(seconds,input)=>{for(let i=0;i<seconds*rate;i++)tick(input)};
  const swing=(dir=Math.PI)=>Object.assign(a,{swing:.619,variant:0,dir,advance:0});
  return {b,h,a,tick,wait,swing};
 }
 for(const follow of ['burst','hook','expire']){
  const {b,h,a,tick,wait,swing}=setup();
  swing();tick({guard:true});
  assert.equal(response(b),'迸发');
  assert(b.hp===12&&b.braced>0&&b.events[0].type==='block');
  assert(b.events[0].z<-.25);
  rig.update(b.time,0,0,null,0,b.pose);
  maxBlock=Math.max(maxBlock,left.position.x-rig.palm.position.x);
  while(b.freeze>0)tick({guard:true});
  if(follow==='burst'){
   const start=b.time;
   let count=0;
   for(let j=0;j<rate*.62;j++){
    tick({guard:true,attack:j===0});
    rig.update(b.time,0,0,null,0,b.pose);
    if(b.time-start<burstContact-1e-6)assert.equal(a.hp,3);
    if(b.events.some(e=>e.type==='burst')){
     assert(b.time-start<burstContact+dt+.00001);
     minSpread=Math.min(minSpread,left.position.x-rig.palm.position.x);
     count++;
    }
   }
   distances.push(a.n);
   assert(count===1&&a.hp===2&&a.n>2&&!b.resume&&!b.pressure);
  }else{
   tick();assert.equal(response(b),'左摆');
   if(follow==='expire'){wait(5);assert.equal(response(b),'')}
   tick({attack:true});
   assert.equal(b.beat,follow==='expire'?0:1);
   assert(!b.replyTime&&!b.pressure);
  }
 }
 // Only the first overlapping thrust gets a block sound and displacement.
 {
  const {b,h,tick}=setup('line',[[0,1.4],[0,1.4]]);
  b.enemies.forEach(a=>Object.assign(a,{swing:.619,dir:Math.PI,advance:0}));
  tick({guard:true});
  assert.deepEqual(b.events.map(e=>e.type),['block']);
  assert(Math.abs(h.n+.09)<1e-6&&b.hp===12);
 }
 for(const stage of ['road','line','duel'])for(const sign of [-1,1]){
  for(const aimed of [false,true]){
   const {b,h,tick,swing}=setup(stage);
   swing(aimed?Math.PI:0);
   tick({step:true,move:sign*right});
   assert(b.hp===12);
   assert.equal(b.events.filter(e=>e.type==='dodge').length,aimed?1:0);
   while(b.step)tick();
   assert(Math.abs(h.x-sign*1.192)<1e-6);
   assert.equal(response(b),aimed?'踏击':'');
   tick({attack:true});assert.equal(b.beat,aimed?2:0);
  }
 }
 {
  const {b,h,a,tick}=setup('line');
  Object.assign(a,{swing:.62-.13/1.3,dir:Math.PI,variant:0,advance:0});
  tick({step:true,move:right});
  while(a.swing<.62)tick();
  assert(h.x>.48&&b.resume===2&&b.hp===12);
 }
 // The same hit must not both interrupt a charge and leave a follow-up.
 {
  const {b,h,a,swing,tick,wait}=setup();
  offer(b,2,.78);tick({attack:true,held:true});wait(.32,{held:true});
  assert(b.power&&b.charge>.23);
  const n=h.n;a.n=7;wait(1.5,{held:true});
  assert.equal(h.n,n);
  a.n=h.n+1.2;swing();tick({held:true});
  assert(!b.punch&&!b.power&&!b.charge&&!b.resume&&b.hp===11);
  wait(.4);assert.equal(a.hp,3);
  tick({attack:true});assert.equal(b.beat,0);
 }
 for(const expire of [false,true]){
  const {a,b,tick,wait}=setup();
  a.swing=.10;a.dir=Math.PI;
  tick({heavy:true});wait(.8);
  assert(a.hp===1&&response(b)==='冲拳');
  if(expire)wait(1);
  tick({attack:true});assert.equal(b.beat,expire?0:3);
 }
 // Do not carry a guard reward or charged attack across the staff contest.
 {
  const {a,b,tick}=setup('duel');
  a.hp=12;offer(b,2,.8);b.pressure=.5;b.braced=.23;tick({guard:true});
  assert(b.clash&&!b.replyTime&&!b.pressure&&!b.braced&&response(b)==='');
 }
}
assert(minSpread>1.46&&maxBlock<.4);
console.log('Six rates: block, release, expiry, dodge lanes, charge break, counter and contest. Wrist span (m)',maxBlock.toFixed(3),minSpread.toFixed(3));

const variance=Math.max(...distances)-Math.min(...distances);
assert(variance<.02);
console.log('Burst end position range (m)',Math.min(...distances).toFixed(4),Math.max(...distances).toFixed(4));
