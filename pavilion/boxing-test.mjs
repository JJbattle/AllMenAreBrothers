import assert from 'node:assert/strict';
import {Boxing} from './src/boxing.js';

// A punch cannot tow the player across the yard. Freeze the practice
// partner so its own advance cannot be mistaken for movement assistance.
for(const rate of [16,30,60,120]){
 for(const [action,d,cap] of [['attack',1.47,.14],['heavy',1.74,.23],['heavy',5,0]]){
  const h={x:0,n:0,dir:0},b=new Boxing('road',[[0,d]],()=>{});
  const a=b.enemies[0];a.rest=100;
  let impact=false;
  for(let i=0;i<rate;i++){
   a.x=0;a.n=d;
   b.tick(1/rate,h,{[action]:!i});
   assert(h.n<=cap+.00001);
   if(b.events.some(e=>e.type==='punch'||e.type==='down')){
    assert.equal(b.punch,.46);impact=true;
   }
  }
  assert.equal(impact,d<2);assert.equal(b.missed,!impact);
 }
 const b=new Boxing('road',[[0,-1],[.06,1.27]],()=>{});
 const h={x:0,n:0,dir:0};
 b.tick(1/rate,h,{heavy:true});
 assert.equal(b.foe.i,1);
 const c=new Boxing('road',[[-1.2,0]],()=>{});
 c.tick(1/rate,h,{heavy:true});
 assert(Math.abs(h.dir)<.6);
}
console.log('Attack assistance caps, target direction, misses and contact frames verified.');
for(const rate of [16,30,60,120]){
 const dt=1/rate,h={x:0,n:0,dir:0},free=()=>{};
 function advance(b,t,input){for(let i=0;i<t*rate;i++)b.tick(dt,h,input)}
 const block=new Boxing('road',[[0,1.2]],free);
 advance(block,1.13,{guard:true});
 assert(block.pressure>0&&block.hp===12);
 advance(block,.16,{guard:true,attack:true});
 assert(block.burst>0&&block.enemies[0].hp===2);
 const toss=new Boxing('road',[[0,1],[0,3.1]],free);
 advance(toss,.76,{grab:true});
 assert(toss.enemies[1].hp===1);
 const grip=new Boxing('duel',[[0,1.1]],free);
 grip.enemies[0].hp=12;
 advance(grip,1,{attack:true});assert(grip.clash>0&&!grip.bare);
 advance(grip,1.5,{});assert(grip.bare&&grip.enemies[0].hp===12);
 const death=new Boxing('duel',[[0,1]],free);
 advance(death,30,{});assert(death.lost);
 const dodge=new Boxing('road',[[h.x,h.n+1]],free);
 dodge.enemies[0].swing=.54;advance(dodge,.14,{step:true,move:Math.PI/2});assert.equal(dodge.hp,12);
}
console.log('Guard, burst, throw collision, staff contest, loss and footwork verified.');
for(let end=1;end<=3;end++){
 const h={x:0,n:0,dir:0},b=new Boxing('road',[[0,1]],()=>{});
 const foe=b.enemies[0];foe.hp=100;foe.rest=100;
 function frame(attack=false,held=false){b.tick(1/60,h,{attack,held})}
 frame(true,true);
 for(let j=0;j<34;j++)frame(false,true);
 assert(!b.punch&&b.beat===0&&foe.hp===99);
 for(let i=1;i<=end;i++){
  frame(true,true);
  if(i===end){
   for(let j=0;j<28;j++)frame(false,true);
   assert.equal(b.beat,end);assert(b.power&&b.punch<=.201);
  }
  for(let j=0;j<41;j++)frame();
 }
 assert(!b.chain&&!b.punch);
 if(end===2)assert(foe.rest>.4&&foe.n<1.5);
 if(end===3)assert(foe.n>2);
}
console.log('Charged swing, stamp and driving punch verified.');
for(const key of ['attack','heavy','release']){
 const b=new Boxing('road',[[0,1]],()=>{}),h={x:0,n:0,dir:0};
 const foe=b.enemies[0];foe.hp=8;
 for(let j=0;j<36;j++)b.tick(1/60,h,{grab:j===0,holdGrab:true});
 assert(b.grapple===foe&&foe.held&&!foe.swing);
 b.tick(1/60,h,{[key]:true,move:Math.PI/2});
 if(key!=='release'){
  assert(b.grapple&&b.windup&&foe.hp===8);
  for(let j=0;j<20&&b.grapple;j++)b.tick(1/60,h);
 }
 assert(!b.grapple&&!foe.held);
 assert.equal(foe.hp,key==='heavy'?4:key==='attack'?5:6);
 if(key==='release')assert(foe.fly>0&&foe.x>0);
 if(key==='heavy')assert(foe.grounded&&foe.down);
}
console.log('Clinch to close strike, slam and directional release verified.');
{
 const h={x:0,n:0,dir:0},b=new Boxing('road',[[0,1],[2,1]],()=>{});
 b.enemies.forEach(a=>a.rest=10);
 for(const expected of [0,1,undefined]){b.tick(1/60,h,{lock:true});assert.equal(b.lock?.i,expected)}
 b.chain=.5;
 for(let i=0;i<18;i++)b.tick(1/60,h,{attack:i===0,held:true});
 assert(b.power);
 b.tick(1/60,h,{step:true});
 assert(!b.charge&&!b.punch&&b.step);
 for(let i=0;i<20;i++)b.tick(1/60,h);
 b.tick(1/60,h,{attack:true});assert.equal(b.beat,1);
}
console.log('Unlock and charge cancel to sidestep verified.');
for(const action of ['heavy','attack']){
 const h={x:0,n:0,dir:0},b=new Boxing('duel',[[0,1]],()=>{}),foe=b.enemies[0];
 foe.rest=100;
 for(const move of ['heavy','heavy',action]){
  foe.rest=100;foe.swing=0;
  for(let i=0;i<48;i++)b.tick(1/60,h,{[move]:i===0});
 }
 assert.equal(foe.hp,action==='heavy'?20:19);
}
console.log('Officer reads repeated heavy strikes, mixed attack breaks through.');

// Against any edge the two characters separate gradually and remain
// inside the arena, including when the last hit was a disarming throw.
for(const rate of [16,30,60,120])for(const sign of [-1,1])for(const swap of [false,true]){
 const limit=p=>{for(const k of ['x','n'])p[k]=Math.max(-4.4,Math.min(4.4,p[k]))};
 const h={x:sign*(swap?4.4:3.7),n:sign*(swap?4.4:3.7)};
 const d=sign*(swap?3.7:4.4);
 const b=new Boxing('duel',[[d,d]],limit),a=b.enemies[0];
 Object.assign(a,{hp:12,fly:.47,swing:.3});
 const events=[];
 for(let i=0;i<3*rate&&!b.bare;i++){
  const old=[a,h].map(p=>[p.x,p.n]);
  b.tick(1/rate,h,{attack:true,step:true,heavy:true});
  events.push(...b.events.map(e=>e.type));
  for(const [index,p] of [a,h].entries()){
   assert(Math.abs(p.x)<=4.4&&Math.abs(p.n)<=4.4);
   assert(Math.hypot(p.x-old[index][0],p.n-old[index][1])<4/rate);
  }
 }
 assert.deepEqual(events,['block','miss','drum']);
 assert(b.bare&&a.hp===12&&b.hp===12&&!a.fly&&!a.swing);
 assert(Math.abs(Math.hypot(a.x-h.x,a.n-h.n)-2.01)<1e-6);
}
console.log('Corner contest, release and paired retreat verified at four frame rates.');
