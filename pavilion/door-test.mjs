import assert from 'node:assert/strict';
import * as T from 'three';
import {defenders} from './src/encounters.js';
import {buildTempleWood} from './src/templeWood.js';

// The name tablet is the only part of the shell that paints to a canvas.
function build(){
  const before=globalThis.document;
  const paint=new Proxy({},{get:()=>()=>{}});
  globalThis.document={createElement:()=>({getContext:()=>paint})};
  try{return buildTempleWood()}
  finally{
    if(before===undefined)delete globalThis.document;
    else globalThis.document=before;
  }
}
const {shell,doors,closePassages}=build();
const lanes=new Map(defenders.map(a=>[a.route[0].join(','),a.route]));
assert.equal(lanes.size,4);
const ray=new T.Raycaster(),at=([u,d])=>new T.Vector3(u,0,-d);
for(const t of [0,.5,1,0]){
  closePassages(t);
  shell.updateMatrixWorld(true);
  for(const [start,,end] of lanes.values()){
    const from=at(start),axis=at(end).sub(from);
    ray.far=axis.length();
    axis.normalize();
    const side=new T.Vector3(-axis.z,0,axis.x);
    const corner=start[1]>12;
    for(const h of [.093,.8,1.06,1.65,2.18]){
      for(const offset of [-1,-.5,0,.5,1]){
        const origin=from.clone().addScaledVector(side,(corner?.99:.86)*offset);
        ray.set(origin.setY(h),axis);
        const hit=ray.intersectObject(shell,true)[0];
        // At half swing both margins are swept. The middle is still clear.
        if(!t||t===.5&&!offset)assert(!hit,'Obstructed opening '+start);
        else assert.equal(hit?.object.name,corner?'角门木作':'禅房门木作');
      }
    }
  }
  // The abbot's doors stay shut and the separate mountain gate is unaffected.
  ray.set(new T.Vector3(0,1.7,-16),new T.Vector3(0,0,-1));
  ray.far=6;
  assert.equal(ray.intersectObject(shell,true)[0]?.object.name,'首院木作');
  assert(doors.every(leaf=>leaf.rotation.y===0));
}
console.log('Four courtyard passages clear, swinging, shut and reset OK.');
