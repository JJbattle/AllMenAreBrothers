import assert from 'node:assert/strict';
import {clear,end,footHeight,height,onSteps,pathTo,translate} from './src/route.js';
import {returnPoint} from './src/terrace.js';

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
    for(const d of [-1.3,1.3])assert(!clear(x+d,n-.2));
  }
  close(height(x,start+4),base+1.5);
  assert(!onSteps(start+4));
}
assert(onSteps(-7.2));
close(footHeight(-5,-7.2),-.75);
assert(clear(14,end)&&!clear(14,end+.01)&&!clear(12.5,44));
close(height(14,44),4.5);

// Sample the 8 × 6 m encounter area every 10 cm, including the edges.
for(let i=0;i<=80;i++)for(let j=0;j<=60;j++){
  const x=5+i/10,n=28.5+j/10;
  assert(clear(x,n),'Blocked court at '+x+','+n);
  close(footHeight(x,n),3);
}
for(const [x,n] of [[4.5,35.3],[11.8,36.4],[15.55,35.6],[6,35.5],[6.42,36.6],
  [3.2,34.7],[9,35.8],[15.2,31.8],[3,28.6]])assert(!clear(x,n));

function trip(from,to){
  const p={...from};
  for(const q of pathTo(p,to)){
    const steps=Math.max(1,Math.ceil(Math.hypot(q.x-p.x,q.n-p.n)/.025));
    const dx=(q.x-p.x)/steps,dn=(q.n-p.n)/steps;
    for(let i=0;i<steps;i++)translate(p,dx,dn);
    close(p.x,q.x);close(p.n,q.n);
  }
  close(p.x,to.x);close(p.n,to.n);
}
// Long taps in both directions, plus oblique approaches to the two stair
// corners and the narrow gap between the pine and the northeast exit.
for(const [a,b] of [
  [returnPoint,{x:14,n:44}],
  [{x:4.36,n:16.14},{x:13,n:34.5}],
  [{x:6,n:23},{x:14.5,n:30}],
  [{x:5,n:34.5},{x:13.05,n:37.1}],
  [{x:11.78,n:34.78},{x:12.93,n:36.62}]
]){
  trip(a,b);trip(b,a);
}
console.log('Pass OK: three uphill flights, 4941 clear court samples, ten round-trip legs and closed western approach.');
