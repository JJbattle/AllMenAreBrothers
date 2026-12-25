import assert from "node:assert/strict";
import {clear, height, pathTo, translate, end, seat} from "./src/route.js";

const start={x:-1.22,n:1.26};
const turn={x:4.36,n:16.14};
assert(clear(start.x,start.n));
assert(!clear(seat.x,seat.n)); // A seated pose is permitted only during the opening.
assert(!clear(-6.5,1));
assert(!clear(.2,2.2));
assert(!clear(-.22,1.59));
assert(!clear(2,7));
assert(!clear(4.36,end+.1));
assert.equal(height(6,6),0);
assert.equal(height(6,10),1.5);
assert.equal(height(6,16),1.5);
for(let i=1;i<=10;i++){
  const n=6+.4*i;
  assert(height(6,n)>height(6,n-.4));
  assert(clear(4.85,n)&&clear(7.1,n));
}
function walk(from,to) {
  const path=pathTo(from,to);
  assert(path.length>0);
  const p={...from};
  for(const q of path) {
    const count=Math.ceil(Math.hypot(q.x-p.x,q.n-p.n)/.04);
    const dx=(q.x-p.x)/count,dn=(q.n-p.n)/count;
    for(let i=0;i<count;i++){
      translate(p,dx,dn);
      assert(clear(p.x,p.n));
    }
    assert(Math.hypot(p.x-q.x,p.n-q.n)<.001);
  }
  assert(Math.hypot(p.x-to.x,p.n-to.n)<.001);
}
for(const point of [start,{x:1.94,n:3.7},{x:-4.46,n:2.5},{x:-5,n:-7}]){
  walk(point,turn);
  walk(turn,point);
}
console.log("Route OK: 10 uphill steps, boundaries and bench / pillar / jar collisions, 8 journeys.");
