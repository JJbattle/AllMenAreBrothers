import assert from 'node:assert/strict';
import {Boxing} from './src/boxing.js';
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
