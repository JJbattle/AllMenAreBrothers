import assert from 'node:assert/strict';
import {clear,end,footHeight,height,incense,onSteps,pathTo,translate,lane} from './src/route.js';
import {courtLine} from './src/stoneCourt.js';
import {returnPoint} from './src/terrace.js';
import {GateEvent,sentries,withdrawal} from './src/gateEvent.js';

const close=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} expected ${b}`);
for(const [x,start,base] of [[6,6,0],[6,23,1.5],[14,37,3]]){
  close(height(x,start),base);
  assert(!onSteps(start-.01));
  for(let i=1;i<=10;i++){
    const n=start+.4*i;
    assert(onSteps(n-.2));
    close(footHeight(x,n-.2),base+.15*i);
    close(footHeight(x,n),base+.15*i);
    assert(height(x,n)>height(x,n-.4));
    for(const d of [-1.1,1.1])assert(clear(x+d,n));
    for(const d of [-1.3,1.3])assert.equal(clear(x+d,n-.2),start!==6);
    for(const d of [-1.43,1.43])assert(!clear(x+d,n-.2));
  }
  close(height(x,start+4),base+1.5);
  assert(!onSteps(start+4));
}
// Keep the full dirt shoulders in the walkable strip, even at the bends.
for(let j=0;j<=190;j++){
  const n=12+.05*j,[a,b]=lane(n);
  assert(b-a>=4.4-1e-8&&b-a<=5.1+1e-8);
  for(const x of [a+.33,b-.33])assert(clear(x,n));
  for(const x of [a+.26,b-.26])assert(!clear(x,n));
}
for(const [t,x,n] of [[0,6,27],[1,14,37]]){
  close(courtLine(t).x,x);close(courtLine(t).n,n);
}
close(courtLine(.5).x,10);
close(courtLine(.5).n,32);
function checkSupport(x,n,level){
  const h=height(x,n),sole=footHeight(x,n);
  assert(sole>level-.07&&sole<level+.16);
  assert(Math.abs(sole-h)<.09);
  for(const [u,v] of [[x+.05,n],[x,n+.05]]){
    if(!onSteps(v))assert(Math.abs(height(u,v)-h)<.018,'Abrupt change in body support');
  }
}
for(let j=0;j<260;j++){
  const n=10+.05*j,[l,r]=lane(n);
  for(let x=l+.33;x<=r-.33;x+=.1)checkSupport(x,n,1.5);
}
for(let j=0;j<=300;j++){
  const {x,n,acrossX,acrossN}=courtLine(j/300);
  for(const offset of [-1.37,0,1.37]){
    const u=x+offset*acrossX,v=n+offset*acrossN;
    assert(clear(u,v));checkSupport(u,v,3);
  }
}
assert(onSteps(-7.2));
close(footHeight(-5,-7.2),-.75);
assert(clear(14,end)&&!clear(14,end+.01)&&clear(12.5,44));
close(height(14,44),4.5);

// The turn swaps the longitudinal and lateral axes. On either side of
// the 3 m flare, check the tread tops independently of body interpolation.
function westWidth(x,half){
  for(const sign of [-1,1]){
    assert(clear(x,44+sign*(half-.001)), 'Narrow west route at '+x);
    assert(!clear(x,44+sign*(half+.001)), 'Open margin at '+x);
  }
}
for(const [start,base,count,half] of [[12.5,4.5,10,1.18],[5.5,6,20,3.65]]){
  close(height(start,44),base);
  for(let i=1;i<=count;i++){
    const x=start-.4*i;
    westWidth(x+.2,half);
    for(const n of [44-half+.01,44,44+half-.01]){
      assert(onSteps(n,x+.2));
      close(footHeight(x+.2,n),base+.15*i);
      close(footHeight(x,n),base+.15*i);
      assert(height(x,n)>height(x+.4,n));
    }
  }
  close(height(start-.4*count,44),base+.15*count);
  assert(!onSteps(44,start-.4*count));
}
for(let i=0;i<=30;i++){
  const x=8.5-i/10;
  westWidth(x,1.18+(3.65-1.18)*i/30);
  close(footHeight(x,44),6);
  assert(!onSteps(44,x));
}
for(const [x,half] of [[-2.85,3.65],[-2.87,6.32],[-8.11,6.32],
  [-8.13,1.49],[-10.5,1.49],[-12.84,1.49],[-12.86,8.59],[-32.08,8.59]]){
  westWidth(x,half);
  close(height(x,44),9);
  close(footHeight(x,44),9);
  assert(!onSteps(44,x));
}
assert(!clear(-32.09,44));
assert(!clear(incense.x,incense.n));
for(const sign of [-1,1]){
  assert(!clear(incense.x,incense.n+sign*(incense.r+.33)));
  assert(clear(incense.x,incense.n+sign*(incense.r+.35)));
}

// The common floor straddles the whole diagonal, including both stair axes.
for(let i=0;i<=110;i++)for(let j=0;j<=70;j++){
  const x=4.5+i/10,n=28.5+j/10;
  assert(clear(x,n),'Blocked court at '+x+','+n);
  checkSupport(x,n,3);
}
for(const [x,n] of [[3.34,35.62],[11.66,36.95],[17.39,36.03],[5.14,36.35],[6.42,36.6],
  [2.56,31.1],[3.29,33.3],[9,36.3],[15.99,29.53],[17.1,32]])assert(!clear(x,n));

let legs=0;
function trip(from,to,side=0){
  const p={...from};
  for(const q of pathTo(p,to)){
    const steps=Math.max(1,Math.ceil(Math.hypot(q.x-p.x,q.n-p.n)/.025));
    const dx=(q.x-p.x)/steps,dn=(q.n-p.n)/steps;
    for(let i=0;i<steps;i++){
      translate(p,dx,dn);
      assert(clear(p.x,p.n));
      if(side&&Math.abs(p.x-incense.x)<.025)assert(side*(p.n-incense.n)>incense.r+.33);
    }
    close(p.x,q.x);close(p.n,q.n);
  }
  close(p.x,to.x);close(p.n,to.n);
  legs++;
}
// Long taps in both directions, plus oblique approaches to the two stair
// corners and the narrow gap between the pine and the northeast exit.
for(const [a,b] of [
  [returnPoint,{x:14,n:44}],
  [{x:6,n:26.5},{x:4.5,n:28.5}],
  [{x:4.5,n:35.5},{x:14,n:37.6}],
  [{x:5.58919,n:-2.40690},{x:-6.34616,n:.08868}],
  [{x:2.23,n:14},{x:7.69,n:20}],
  [{x:5.04,n:33.78},{x:14.34,n:29.43}],
  [{x:4.36,n:16.14},{x:13,n:34.5}],
  [{x:6,n:23},{x:14.5,n:30}],
  [{x:5,n:34.5},{x:13.05,n:37.1}],
  [{x:11.78,n:34.78},{x:12.93,n:36.62}],
  [returnPoint,{x:-31.9,n:44}],
  [{x:14.9,n:41.1},{x:5.51,n:47.6}],
  [{x:8.45,n:42.8},{x:-7.97,n:50.29}],
  [{x:-3,n:37.7},{x:-7.98,n:50.3}],
  [{x:-10.3,n:42.53},{x:-12.74,n:45.48}]
]){
  trip(a,b);trip(b,a);
}
for(const side of [-1,1]){
  const a={x:incense.x+2,n:incense.n+side*.65},b={...a,x:incense.x-2};
  trip(a,b,side);trip(b,a,side);
  const apron={x:-3.1,n:44-side*6.29};
  for(const x of [-13.05,-32.06]){
    const corner={x,n:44+side*8.57};
    trip(apron,corner);trip(corner,apron);
  }
}

// Trigger only after rounding the bend. The leaves hinge at local z=4
// and sweep 2 m inward. Check the monks clear them before they close.
const gate=new GateEvent();
for(const p of [returnPoint,{x:6,n:32},{x:4.5,n:35.5},{x:8.01,n:44}]){
  assert(!gate.step(p,.1));
  assert.equal(gate.elapsed,-1);
  close(gate.swing,1);
}
const approach={x:8,n:44};
assert(!gate.step(approach,0));
close(gate.elapsed,0);
assert.equal(sentries.length,3);
for(const actor of sentries){
  const wait=withdrawal(actor,0),turned=withdrawal(actor,.6);
  close(wait.z,actor.z);close(wait.u,actor.u);close(wait.turn,0);
  close(turned.turn,1);
  assert(turned.z<wait.z);
  for(let i=0;i<=202;i++){
    const {u,z}=withdrawal(actor,i/100);
    if(z>=0&&z<=4)assert(Math.abs(u)<1.49);
  }
  assert(withdrawal(actor,2.02).z<2);
  assert(withdrawal(actor,2.6).z<0);
}
gate.step(approach,2.02);
close(gate.swing,1);
const p={x:-8,n:44.2};
assert(gate.step(p,.29));
assert(gate.swing>0&&gate.swing<1);
assert.equal(gate.strike,-1);
close(p.x,-7.85);close(p.n,44.2);
assert(gate.step(p,.3));
close(gate.swing,0);close(gate.strike,0);
assert(gate.step(p,.23));
close(gate.force,1);
assert(gate.step(p,.44));
assert(!gate.opened);
assert(!gate.step(p,.02));
assert(gate.opened);
translate(p,-1,0);
assert(!gate.step(p,.4));
close(p.x,-8.85);close(gate.swing,1);close(gate.force,0);
gate.step(approach,1);
assert(gate.opened,'Returning through the entrance should not replay the event');

gate.reset({x:-20,n:44});
assert(gate.opened);close(gate.swing,1);
gate.reset({x:-4,n:44});
assert(!gate.opened);close(gate.swing,0);
for(const start of [returnPoint,undefined]){
  gate.reset(start);
  assert(!gate.opened);close(gate.swing,1);close(gate.elapsed,-1);close(gate.strike,-1);
  gate.step(approach,.05);
  close(gate.elapsed,.05);
}
console.log('Pass OK: five flights (60 steps), 3 m flare, 7881 clear stone court samples, '+
  legs+' route legs through the pass, terrace, gate and first court, both incense detours. '+
  'Gate OK: approach, three retreats, closing, impact, passage and reset.');
