import assert from 'node:assert/strict';
import * as T from 'three';
import {approach,defenders,patrol,EncounterCue,PatrolBlock} from './src/encounters.js';
import {courtLine} from './src/pathSurface.js';
import {itinerary} from './src/guide.js';
import {clear,incense} from './src/route.js';
import {watchmen} from './src/gateMonks.js';
import {buildTempleWood} from './src/templeWood.js';
import {viewpoints} from './src/terrace.js';

const cue=new EncounterCue();
const at=([x,n])=>({x,n});
cue.step({x:6,n:25},false,1);
assert.equal(cue.bay,-1);
cue.step(at(viewpoints.patrol),false,.1);
assert(cue.bay>0&&cue.bay<patrol[1].delay);
cue.reset(at(viewpoints.guardians));
cue.step(at(viewpoints.entry),false,1);
cue.step(at(viewpoints.entry),true,.6);
assert.equal(cue.court,-1);
cue.step(at(viewpoints.entry),true,.2);
assert(cue.court>0);
cue.reset(at(viewpoints.entry));
cue.step(at(viewpoints.entry),true,.02);
assert.equal(cue.court,.02);
cue.reset();
assert.equal(cue.court,-1);

assert.equal(patrol.length,2);
assert.equal(defenders.length,12);

// The same flags guide both the approach and the ascent. A line joining
// the two guards cuts that route, leaving the stair as their backdrop.
const halt=itinerary(at(viewpoints.patrol)).at(-1);
const [left,right]=patrol.map(actor=>approach(actor,3));
const cross=point=>(right.x-left.x)*(point.n-left.n)-(right.n-left.n)*(point.x-left.x);
const exit=courtLine(1);
assert(cross(halt)<0&&cross(exit)>0);
assert(Math.hypot(halt.x-viewpoints.court[0],halt.n-viewpoints.court[1])<.01);
assert(itinerary(halt).some(p=>Math.hypot(p.x-(left.x+right.x)/2,p.n-(left.n+right.n)/2)<.01));
const block=new PatrolBlock();
let attempts=0;
for(let j=-140;j<=60;j++){
  const a=j/100,point=r=>({x:exit.x+r*Math.sin(a),n:exit.n-r*Math.cos(a)});
  const before=point(6),p=point(5.75);
  if(!clear(before.x,before.n)||!clear(p.x,p.n))continue;
  block.reset(at(viewpoints.patrol));
  assert(block.intercept(p,before.x,before.n,clear));
  assert(clear(p.x,p.n));
  const pose=i=>block.pose(i,approach(patrol[i],3),p.x,p.n,1/30);
  const pair=[pose(0),pose(1)];
  for(const q of pair)assert(clear(q.x,q.n));
  assert(Math.hypot(pair[0].x-pair[1].x,pair[0].n-pair[1].n)>2);
  const distance=Math.min(...pair.map(q=>Math.hypot(p.x-q.x,p.n-q.n)));
  assert(distance>1&&distance<1.85,'No one covers the player at '+a);
  assert(!block.intercept(point(6.1),p.x,p.n,clear));
  block.release();
  for(let frame=0;frame<30;frame++){
    block.step(1/30);
    for(const q of [pose(0),pose(1)])assert(clear(q.x,q.n));
  }
  assert.equal(block.open,1);
  assert(!block.intercept(point(4),p.x,p.n,clear));
  attempts++;
}
assert(attempts>140);
block.reset(at(viewpoints.turn));
assert(block.released);
block.reset();
assert(!block.released);
console.log('Both stair mouths, patrol formation,',attempts,'approach angles, retreat and passage OK.');
for(const cast of [patrol,defenders]){
  const models=watchmen(cast);
  for(let frame=0;frame<=270;frame++){
    const positions=[];
    for(const [i,a] of cast.entries()){
      const t=frame/30;
      if(a.delay>t)continue;
      const p=approach(a,t);
      assert(Object.values(p).every(Number.isFinite));
      if(cast===patrol)assert(clear(p.x,p.n));
      else{
        const x=-12.5-p.n,n=44+p.x;
        assert(Math.hypot(x-incense.x,n-incense.n)>2.3);
        if(Math.abs(p.x)<8.59)assert(clear(x,n));
      }
      for(const q of positions)assert(Math.hypot(p.x-q.x,p.n-q.n)>2);
      positions.push(p);
      if(frame===270){
        assert.equal(p.run,0);
        assert.equal(p.face,1);
        const [u,d]=a.route.at(-1);
        assert(Math.hypot(p.x-u,p.n-d)<1e-7);
      }
      if(frame%15===0){
        const {root,brace}=models[i];
        brace(p.distance,p.run,t);
        const box=new T.Box3().setFromObject(root,true);
        assert(Math.abs(box.min.y)<.09&&box.max.y>1.5&&box.max.y<2.2);
        const span=cast===patrol?1.12:.86;
        assert(box.min.x> -span&&box.max.x<span);
      }
    }
  }
}

// Build the real facade. Only the painted sign needs a canvas in Node.
function facade(){
  const before=globalThis.document;
  const paint=new Proxy({},{get:()=>()=>{}});
  globalThis.document={createElement:()=>({getContext:()=>paint})};
  try{return buildTempleWood()}
  finally{
    if(before===undefined)delete globalThis.document;
    else globalThis.document=before;
  }
}
const {shell,closePassages}=facade();
shell.updateMatrixWorld(true);
const ray=new T.Raycaster(),P=([u,d],y)=>new T.Vector3(u,y,-d);
const lanes=new Map(defenders.map(a=>[a.route[0].join(','),a.route]));
assert.equal(lanes.size,4);
for(const [start,portal,end] of lanes.values()){
  const sideGate=start[1]>12;
  const dir=P(end,0).sub(P(start,0)).normalize(),side=new T.Vector3(-dir.z,0,dir.x);
  for(const h of [.093,.8,1.65,2.18])for(let i=-5;i<=5;i++){
    const from=P(start,h).addScaledVector(side,(sideGate?.99:.86)*i/5);
    ray.set(from,dir);ray.far=P(start,0).distanceTo(P(end,0));
    assert(!ray.intersectObjects(shell.children,false).length,'Blocked exit '+start);
  }
  const mouth=P(portal,1.38);
  for(const eye of [P([0,-.8],1.8),P([.15,.24],1.66),P([0,3.05],1.87)]){
    ray.set(eye,mouth.clone().sub(eye).normalize());ray.far=50;
    const hit=ray.intersectObjects(shell.children,false)[0];
    assert(hit&&hit.distance>eye.distanceTo(mouth)+1,'Blocked or unbacked passage '+portal);
  }
}
ray.set(P([0,.2],1.7),P([0,1],0));ray.far=21;
const front=shell.children.find(o=>o.userData.main);assert(front);assert(ray.intersectObject(front,true).length);shell.userData.open=1;closePassages(0);shell.updateMatrixWorld(true);assert(!ray.intersectObject(front,true).length);
console.log('Patrol, 3 ranks of four, 4 open lanes, 12 entrance sightlines and closed hall OK.');
