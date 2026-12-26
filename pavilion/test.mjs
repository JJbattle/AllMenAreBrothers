import './route-test.mjs';
import './encounter-test.mjs';
import './door-test.mjs';
import './fight-test.mjs';
import './market-test.mjs';
import {itinerary,leg} from './src/guide.js';
import assert from "node:assert/strict";
import {clear, height, footHeight, pathTo, translate, end, seat, lane} from "./src/route.js";

import {standPoint as start,atPavilion,jarSpot,returnPoint,practice,viewpoints} from './src/terrace.js';
const turn={x:4.36,n:16.14};
assert(clear(start.x,start.n));
assert(!clear(seat.x,seat.n)); // A seated pose is permitted only during the opening.
assert(!clear(-6.5,1));
const westPost=atPavilion(.2,2.2);
assert(!clear(westPost.x,westPost.n));
assert(!clear(jarSpot.x,jarSpot.n));
assert(clear(.2,2.2)&&clear(-.22,1.59)); // The old pillar and jar are gone.
assert.equal(height(returnPoint.x,returnPoint.n),.08);
import {terraceSoil,soilHeight as dirt} from './src/soil.js';
const ground={p:[],c:[],idx:[],wear:[]};
terraceSoil(ground);
assert.equal(ground.p.length,ground.c.length);
assert.equal(ground.p.length/3,ground.wear.length/2);
for(let i=0;i<ground.idx.length;i+=3){
  const [a,b,c]=ground.idx.slice(i,i+3).map(v=>v*3);
  const at=k=>.22*ground.p[a+k]+.51*ground.p[b+k]+.27*ground.p[c+k];
  assert(Math.abs(dirt(at(0),-at(2))-at(1))<1e-7,'Height disagrees with the terrain triangles');
}
for(const p of [start,jarSpot,seat,returnPoint])assert.equal(dirt(p.x,p.n),0);
for(let i=0;i<=145;i++){
  const x=-7+i/10;
  assert.equal(dirt(x,-5),0);
  assert.equal(dirt(x,6),0);
}
let low=0,high=0;
for(let i=0;i<=practice.width*10;i++)for(let j=0;j<=practice.depth*10;j++){
  const x=practice.x+i/10,n=practice.n+j/10;
  assert(clear(x,n),'Blocked training area '+x+','+n);
  const y=height(x,n);
  low=Math.min(low,y);high=Math.max(high,y);
  assert.equal(footHeight(x,n),y);
  assert.equal(dirt(x,n),y);
  assert(Math.hypot(dirt(x+.01,n)-y,dirt(x,n+.01)-y)<.0016);

}
assert(low>-.05&&low<-.015&&high>.042&&high<.095);
console.log('Terrace soil OK:',ground.idx.length/3,'triangles, range',low.toFixed(3),high.toFixed(3),'m');
for(let i=0;i<=5;i++)for(const x of [4.85,6,7.1])assert(clear(x,5.5+i*.10));
console.log('Terrace OK: 8 × 6 m practice area, clear approach to upper steps.');
assert(!clear(2,7));
assert(clear(4.55,-4.65)&&clear(6,-3.2));
assert(!clear(6,-3.8)&&!clear(7,-2.1));
assert(clear(4.36,end+.1)&&!clear(4.36,47.8));
assert.equal(height(6,6),0);
assert.equal(height(6,10),1.5);
assert(Math.abs(height(6,16)-1.5)<.16);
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
for(const point of [start,returnPoint,{x:-5.74,n:-2.26},{x:-5,n:-7}]){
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
import {uphillBed} from './src/uphill.js';
import {pineBed,courtBed,flags,trailContact} from './src/pathSurface.js';

// Check the bed in isolation. Neither a stray stone nor a grass card should
// mask a hole, even at bends where the route changes width and direction.
const bedVertices=[];
uphillBed(points=>{
  for(const i of [0,1,2,0,2,3]){
    const [x,n,z]=points[i];
    bedVertices.push(x,z,-n);
  }
});
function readBed(bed){
  const batch={p:[],idx:[],c:[],wear:[]};
  bed.draw(batch);
  assert.equal(batch.p.length,batch.c.length);
  assert.equal(batch.p.length/3,batch.wear.length/2);
  for(let i=0;i<batch.idx.length;i+=3){
    const [a,b,c]=batch.idx.slice(i,i+3).map(j=>3*j);
    const at=k=>batch.p[a+k]*.23+batch.p[b+k]*.35+batch.p[c+k]*.42;
    assert(Math.abs(bed.sample(at(0),-at(2))-at(1))<1e-7,'Dirt surface interpolation');
  }
  return batch;
}
const pineMesh=readBed(pineBed);
readBed(courtBed);
for(const i of pineMesh.idx)bedVertices.push(...pineMesh.p.slice(3*i,3*i+3));
const bedGeo=new T.BufferGeometry();
bedGeo.setAttribute('position',new T.Float32BufferAttribute(bedVertices,3));
const bedMesh=new T.Mesh(bedGeo,new T.MeshBasicMaterial());
const down=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
function soilHeight(x,n){
  down.ray.origin.set(x,4,-n);
  const hit=down.intersectObject(bedMesh,false)[0];
  assert(hit,'Missing uphill soil at '+x+','+n);
  return hit.point.y;
}
for(let i=0;i<170;i++){
  const n=6.05+i*.1,[west,east]=lane(n);
  const grade=Math.min(1.5,(n-6)*.375);
  for(const d of [0,.25,.45,.7,1,1.25]){
    for(const x of [west-d,east+d])assert(soilHeight(x,n)>=grade-.036);
  }
}
for(const [x,n] of [[3.433,11.269],[3.756,10.806],[6.525,13.256]]){
  assert(Math.abs(soilHeight(x,n)-pineBed.sample(x,n))<.001);
}
console.log('Uphill bed OK: both shoulders, 2040 downward rays and three formerly exposed spots.');

// Each tilted top and its matching bevel must cover the same footprint
// in both the rendered triangle fan and the contact sampler.
const winding=([x,n],[a,b],[c,d])=>(a-x)*(d-n)-(b-n)*(c-x);
for(const {top,rim,cn} of flags){
  const bed=cn<25?pineBed:courtBed;
  function contact(a,b,c){
    assert(winding(a,b,c)>0,'Folded flagstone');
    const at=k=>a[k]*.15+b[k]*.46+c[k]*.39;
    const x=at(0),n=at(1),z=Math.max(bed.sample(x,n),at(2));
    assert(Math.abs(trailContact(x,n)-z)<1e-7,'Foot not on paving');
  }
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    if(i>=2)contact(top[0],top[i-1],top[i]);
    contact(rim[i],rim[j],top[j]);
    contact(rim[i],top[j],top[i]);
    const [x,n,z]=rim[i];
    assert(z-bed.sample(x,n)<.08,'Exposed stone edge too high');
  }
}
console.log('Surface OK: two continuous beds and',flags.length,'individually set flagstones.');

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

// Sample the non-playable extension on both sides of the turn. It must
// provide a real landing before the first transverse step drops away.
import {lowerBend,landings,flights} from './src/descent.js';
import {Batch} from './src/terrainBatch.js';
import {carvedFlight} from './src/oldStairs.js';
import {upperRuns} from './src/pass.js';
import {flightWidth} from './src/route.js';
const staircase={
  earth:new Batch(),paving:new Batch(),mul:(v,k)=>new T.Color(v).multiplyScalar(k),
  ground:{stain(){}},grass(){},plant(){},block(){},range:(a,b)=>(a+b)/2
};
lowerBend(staircase);
const runs=[[-6.5,-9,-1.5,3],[4.5,6,0,3],...upperRuns.map(run=>[...run,flightWidth])];
for(const run of runs)carvedFlight(staircase,...run);
carvedFlight(staircase,12.5,42.5,4.5,3,10,'W');
const stairs=[staircase.earth,staircase.paving].map(batch=>{
  assert(batch.p.every(Number.isFinite)&&batch.c.every(Number.isFinite));
  return batch.mesh(new T.MeshBasicMaterial({side:T.DoubleSide}),'step');
});
function level(x,n){
  down.ray.origin.set(x,10,-n);
  return down.intersectObjects(stairs,false)[0]?.point.y;
}
// Accept worn lips and recessed earth in a joint. Keep flight origins exact.
function tread(x,n,z){
  const y=level(x,n);
  assert(Math.abs(y-z)<.04,`Expected support at ${x},${n},${z}, got ${y}`);
}
for(const [x,n,z,w] of runs)for(let i=0;i<10;i++){
  for(const u of [.38,w/2,w-.38])tread(x+u,n+.4*i+.2,z+.15*(i+1));
}
for(let i=0;i<10;i++)for(const v of [.38,1.5,2.62])tread(12.3-.4*i,42.5+v,4.5+.15*(i+1));
// Trace the three-metre-wide scenic road from the foot of the playable
// stair. Each landing has to meet the previous flight at its actual level.
let cornerX=-6.5,cornerN=-12,grade=-1.5;
const near=(a,b)=>assert(Math.abs(a-b)<.001,`${a} should be close to ${b}`);
assert.equal(landings.length,flights.length);
assert(flights.length>=2);
for(const [i,[x,n,z,count,dir]] of flights.entries()){
  const east=i%2===0;
  assert.equal(dir,east?'E':'S');
  near(x,cornerX+(east?3:0));near(n,cornerN);near(z,grade);
  for(const [u,v] of [[.53,1.85],[1.49,1.5],[2.61,1.31],[.48,1.1]])tread(cornerX+u,cornerN+v,grade);
  for(const off of [.38,1.46,2.62]){
    for(let j=0;j<count;j++){
      const along=(j+.5)*.4;
      const u=x+(east?along:off),v=n+(east?off:-along);
      tread(u,v,grade-.15*(j+1));
      assert(!clear(u,v));
    }
  }
  cornerX=east?x+count*.4:x;
  cornerN=east?n:n-count*.4-3;
  grade-=count*.15;
}
for(const x of [-6.12,-5,-3.88]){
  assert(clear(x,-8.25)&&!clear(x,-8.26));
  const p={x,n:-8.25};
  for(let i=0;i<120;i++)translate(p,0,-.04);
  assert.equal(p.n,-8.25);
  for(const q of pathTo(p,{x,n:-10.5}))assert(q.n>=-8.25);
}
for(const [x,n] of Object.values(viewpoints)){
  assert(clear(x,n));
  walk({x,n},start);
}
console.log('Lower bend OK: continuous scenic flights, walking and click targets stop above the first turn.');

// Exercise the same tour as the five guide button presses. Also check
// restarting from a viewpoint partway up the climb or on the top landing.
function guided(p){
  const route=itinerary(p);
  assert(route.length);
  for(const dest of route){
    if(dest.x!==p.x||dest.n!==p.n)walk(p,dest);
    p=dest;
  }
  return p;
}
let pos=start;
for(const target of ['elbow','gate','enter','home','ascent']){
  pos=guided(pos);
  assert.equal(leg(pos.n,pos.x),target);
}
assert.deepEqual(pos,returnPoint);
for(const [x,n] of Object.values(viewpoints))guided({x,n});
console.log('Guided walk OK: pavilion to court, upper turn, temple, inner court, return and all viewpoint starts.');
