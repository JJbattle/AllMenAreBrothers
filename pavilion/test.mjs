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

// A horizontal ray from the valley must hit rock under every edge of the
// west terrace. Test the skirt alone so shrubs and loose boulders cannot
// hide a regression.
import * as T from 'three';
import {terraceSkirt} from './src/escarpment.js';
import {stoneRelief} from './src/relief.js';

const positions=[];
let seed=941;
terraceSkirt({
  face(points){
    for(let i=1;i<points.length-1;i++){
      for(const [x,n,z] of [points[0],points[i],points[i+1]])positions.push(x,z,-n);
    }
  }
},(hex,b)=>new T.Color(hex).multiplyScalar(b),
  ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
const geo=new T.BufferGeometry();
geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
const cliff=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));
function westFace(n,z,maxX){
  const ray=new T.Raycaster(new T.Vector3(-20,z,-n),new T.Vector3(1,0,0),0,20+maxX);
  assert(ray.intersectObject(cliff,false).length,'Exposed edge at n='+n+' z='+z);
}
for(let j=0;j<110;j++){
  for(const z of [-.07,-.35,-1.3,-3.7])westFace(-4.95+j*.1,z,-6.98);
}
for(let j=0;j<40;j++)westFace(-8.95+j*.1,-1.7,-6.63);
const relief=stoneRelief();
assert.equal(relief.wrapS,T.RepeatWrapping);
assert.equal(relief.wrapT,T.RepeatWrapping);
assert(relief.generateMipmaps);
const {data,width,height:side}=relief.image;
assert.equal(data.length,width*side*4);
const lo=[255,255,255,255],hi=[0,0,0,0];
for(let i=0;i<data.length;i++){
  lo[i%4]=Math.min(lo[i%4],data[i]);
  hi[i%4]=Math.max(hi[i%4],data[i]);
}
for(let i=0;i<4;i++)assert(hi[i]-lo[i]>20,'Blank relief channel '+i);
console.log('Stone OK: continuous terrace and stair support, four relief channels.');
