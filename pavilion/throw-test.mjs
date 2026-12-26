import assert from 'node:assert/strict';
import {Boxing} from './src/boxing.js';
import {aimThrow,flight} from './src/throws.js';

const free=()=>{},right=Math.PI/2;
const hero=()=>({x:0,n:0,dir:0});
const rates=[16,24,30,60,90,120];
for(const rate of rates){
 const dt=1/rate;
 function grab(b,h){
  for(let i=0;i<rate&&!b.grapple;i++)b.tick(dt,h,{grab:i===0,holdGrab:true});
  const a=b.enemies[0];
  assert(b.grapple===a&&a.held);
  const old=a.n;
  b.tick(dt,h,{holdGrab:true});
  assert(a.n<old&&a.n-h.n>.77,'catch must pull in over several frames');
  for(let i=0;i<.19*rate;i++)b.tick(dt,h,{holdGrab:true,move:right});
  assert(Math.abs(a.n-h.n-.77)<1e-6&&b.aim.dir===right);
 }
 for(const stage of ['road','reinforce','court','line','flank']){
  for(const wall of [false,true]){
   const h=hero(),limit=wall?p=>p.x=Math.min(1.27,p.x):free;
   const b=new Boxing(stage,[[0,1.39]],limit),a=b.enemies[0];
   a.hp=2;
   grab(b,h);
   const {length}=b.aim;
   assert(Math.abs(length-(wall?1.27:3.76))<.00004);
   const log=[];
   for(let j=0;j<rate&&!b.done;j++){
    const old=a.x;
    b.tick(dt,h,{});
    log.push(...b.events.map(e=>e.type));
    assert(!a.hp&&a.x>=old&&a.x-old<=dt*8+1e-6&&a.x<=length+1e-6);
    assert(!a.swing&&(!a.fly||b.landing&&!b.done));
   }
   assert(b.done&&!a.fly&&!a.path&&a.down>=.87&&Math.abs(a.x-length)<1e-6);
   assert.deepEqual(log,wall?['down','block','land']:['down','land']);
  }
 }
 // A full-health target survives the quick toss. Do not let it queue a
 // thrust, pop upright or get caught again on the way down.
 {
  const b=new Boxing('line',[[0,1.28]],free),a=b.enemies[0],h=hero();
  b.volley=.63;
  for(let i=0;i<rate&&!a.fly;i++)b.tick(dt,h,{grab:i===0,move:right});
  assert(a.fly&&a.hp===1);
  let lands=0,down=false;
  for(let j=0;j<rate*2;j++){
   b.tick(dt,h,{grab:true,holdGrab:true});
   lands+=b.events.filter(e=>e.type==='land').length;
   assert(!a.pending&&!a.swing&&!a.held&&!b.done);
   if(a.grounded){down=true;assert(a.down>0&&!a.fly)}
   if(down&&!a.grounded)break;
  }
  assert(down&&!a.down&&lands===1);
 }
 for(const slam of [false,true]){
  const b=new Boxing('road',[[0,1.42],[1.7,.2]],free),h=hero(),[a,other]=b.enemies;
  other.rest=10;
  grab(b,h);
  b.tick(dt,h,{heavy:slam,attack:!slam});
  assert(b.windup&&!b.aim&&a.hp===3);
  other.swing=.619;other.dir=Math.atan2(-other.x,-other.n);
  b.tick(dt,h);
  assert(!b.grapple&&!b.windup&&!b.slam&&!a.held&&!a.down&&b.hp===11);
  for(let i=0;i<rate*.45;i++)b.tick(dt,h);
  assert(a.hp===3&&!a.fly&&!a.grounded);
 }
 // Two fingers released together, and automatic aim after centring.
 for(const manual of [true,false]){
  const b=new Boxing('road',[[0,1.27],[-1.7,1.2]],free),h=hero();
  grab(b,h);
  if(!manual)b.tick(dt,h,{holdGrab:true,move:null});
  const shown=b.aim.dir;
  b.tick(dt,h);
  assert(b.enemies[0].forceDir===shown&&(manual?shown===right:shown<0));
 }
}
const urn={x:0,n:2.2};
const block=p=>{if(Math.hypot(p.x-urn.x,p.n-urn.n)<1.36)p.x+=1};
const path=aimThrow({limit:block},hero(),hero(),0,[]);
assert(Math.abs(path.length-.84)<.00004);
assert.equal(flight,.47);
console.log('Six rates: 60 lethal throws, edge stops, recoveries, interrupted strike/slam, aim and burner clearance verified.');

// The same right fist must draw back and deliver the short punch.
// Measure in upper-body coordinates so torso rotation cannot fake a draw.
const {makeMonk}=await import('./src/monk.js');
const rig=makeMonk(),left=rig.root.getObjectByName('左手');
const h=hero(),b=new Boxing('road',[[0,1.2]],free);
function hands(){
 rig.update(b.time,0,0,null,0,b.pose);
 return [rig.palm.position.z,left.position.z];
}
for(let j=0;j<42;j++)b.tick(1/60,h,{grab:j===0,holdGrab:true});
const hold=hands();
for(let j=0;j<5;j++)b.tick(1/60,h,{attack:j===0});
const draw=hands();
for(let j=0;j<5;j++)b.tick(1/60,h);
const strike=hands();
assert(hold[0]-draw[0]>.2&&Math.abs(draw[1]-hold[1])<.001);
assert(strike[0]-draw[0]>.26&&!b.enemies[0].hp);
console.log('Right-hand clinch, draw and contact depth (m)',[hold,draw,strike].map(p=>p[0].toFixed(3)));
// A fighting counter can also be the last hit. The officer lands just
// once and must never straighten between touch-down and the next shot.
for(const rate of [16,24,30,60,90,120]){
 const h=hero(),b=new Boxing('duel',[[0,1.26]],free),a=b.enemies[0];
 b.bare=true;a.hp=4;a.swing=.09;a.dir=Math.PI;
 let last=0,lands=0,airborne=false;
 for(let j=0;j<rate*2&&!b.done;j++){
  b.tick(1/rate,h,{grab:j===0});
  airborne||=a.fly>0;
  assert(a.down>=last);last=a.down;
  lands+=b.events.filter(e=>e.type==='land').length;
 }
 assert(airborne&&b.done&&a.down===1&&lands===1,JSON.stringify({rate,airborne,last,lands,hp:a.hp}));
}
console.log('Lethal officer counter throws: six frame rates, one landing each.');
