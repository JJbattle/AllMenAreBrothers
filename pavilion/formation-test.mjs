import assert from 'node:assert/strict';
import * as T from 'three';
import {Boxing} from './src/boxing.js';
import {ranks,flankEntry,contact,commit,inLane,remaining,reach} from './src/formation.js';
import {spearMarks} from './src/spearMarks.js';
import {watchmen} from './src/gateMonks.js';

const free=()=>{},hero=()=>({x:0,n:0,dir:-Math.PI/2});
const wave=stage=>new Boxing(stage,ranks(stage,0,0),free);
for(const rate of [16,24,30,60,90,120]){
 const dt=1/rate;
 for(const stage of ['line','flank']){
  const b=wave(stage),h=hero(),beats=[],hits=[],starts=new Map();
  const scene=new T.Scene(),marks=spearMarks(scene);
  for(let i=0;i<4*rate;i++){
   const prev=b.enemies.map(a=>a.swing);
   b.tick(dt,h);
   marks.clear();
   for(const a of b.enemies){
    marks.show(a);
    const mark=scene.children[a.i];
    assert.equal(mark.visible,a.swing>0&&a.swing<contact);
    if(a.swing>=commit&&a.swing<contact){
     const tip=mark.localToWorld(new T.Vector3(0,0,1));
     if(!starts.has(a))starts.set(a,tip);
     assert(tip.distanceTo(starts.get(a))<1e-6,'red lane drifted');
     assert(Math.abs(mark.scale.z-reach-remaining(a))<1e-6);
    }
    if(prev[a.i]<contact&&a.swing>=contact)beats.push({i:a.i,t:b.time,move:a.variant,n:a.n});
   }
   hits.push(...b.events.filter(e=>e.type==='staff'));
  }
  assert.equal(starts.size,4);
  assert.deepEqual(beats.map(a=>a.i),[0,1,2,3]);
  assert.equal(hits.length,stage==='line'?1:3);
  assert.equal(12-b.hp,hits.length);
  if(stage==='line'){
   assert(beats.every(a=>a.move===0&&a.t===beats[0].t));
   assert(Math.abs(Math.hypot(h.x,h.n)-.33)<1e-6);
  }else{
   assert.deepEqual(beats.map(a=>a.move),[0,0,2,2]);
   assert(beats[0].n<0&&beats[1].n>0);
   assert(Math.abs(beats[1].t-beats[0].t-.49)<dt+.001);
   assert(Math.abs(beats[2].t-beats[0].t-.98)<dt+.001);
   assert.equal(beats[2].t,beats[3].t);
  }
 }
 // Move sideways after commitment without granting any invulnerability.
 const b=wave('flank'),h=hero(),a=b.enemies[0];
 while(a.swing<commit)b.tick(dt,h);
 const dir=a.dir;
 h.x+=Math.cos(dir)*.83;h.n-=Math.sin(dir)*.83;
 while(a.swing<contact)b.tick(dt,h);
 assert.equal(b.hp,12);assert.equal(a.dir,dir);assert(!inLane(a,h));
 // Cancel the second thrust and one central attack. The first and the
 // remaining central soldier still strike on their scheduled beats.
 const c=wave('flank'),p=hero(),order=[];
 while(!c.volleyCount)c.tick(dt,p);
 for(const i of [1,2])c.hit(c.enemies[i],p,i===1?1:3,0);
 for(let j=0;j<2.4*rate;j++){
  const old=c.enemies.map(e=>e.swing);
  c.tick(dt,p);
  for(const e of c.enemies)if(old[e.i]<contact&&e.swing>=contact)order.push(e.i);
 }
 assert.deepEqual(order,[0,3]);
}
console.log('Six rates: four parallel tips, left-right-chop, one impulse, fixed markers, sidestep and interrupted beats.');

// Sample both mirrored grips and actual skinned weapon bones at contact.
const cast=watchmen(Array.from({length:7},(_,i)=>({height:1.045+.009*i,role:'fighter',soldier:i<4,robe:0x742e22})));
let min=Infinity,max=0,worst=0;
for(const [i,m] of cast.entries())for(const variant of [0,1,2]){
 const staff=m.root.getObjectByName(i<4?'长枪':'木棍');
 const mesh=m.root.children.find(o=>o.isSkinnedMesh);
 assert(mesh.skeleton.bones.includes(staff));
 for(let j=0;j<=100;j++){
  const swing=j/100;
  m.brace(swing*2,1,swing,{variant,swing,ready:true});
  m.root.updateMatrixWorld(true);
  const tip=staff.localToWorld(new T.Vector3(0,i<4?1.42:1.005,0));
  assert(tip.y>0,'tip below ground');
  for(const [index,sign] of [[3,-1],[5,1]]){
   const lower=staff.parent.children[index];
   const hand=lower.localToWorld(new T.Vector3(0,1,0));
   const grip=staff.localToWorld(new T.Vector3(0,sign*.214,0));
   worst=Math.max(worst,hand.distanceTo(grip));
   assert(lower.scale.y<.38);
  }
  if(j===62){
   assert(Math.abs(tip.x)<.09&&tip.y>.88&&tip.y<1.43&&tip.z>1.40);
   if(i<4&&variant===0){min=Math.min(min,tip.z);max=Math.max(max,tip.z)}
  }
 }
}
assert(worst<.001);
console.log('Thrust tip depth (m)',min.toFixed(3),max.toFixed(3),'max wrist gap (mm)',(worst*1000).toFixed(3));

// Charge and release a real third input against full-health troops.
// An interrupted rank cannot be rearmed by the drum during stun.
for(const stage of ['road','reinforce','court','line','flank']){
 const b=new Boxing(stage,[[0,1.32],[.95,1.34],[-1.1,1.34]],free),h=hero();
 b.enemies.forEach(a=>a.rest=5);
 b.resume=2;
 for(let j=0;j<24;j++)b.tick(1/60,h,{attack:j===0,held:true});
 assert(b.power&&b.beat===2);
 b.enemies[0].swing=.08;b.enemies[1].pending=.7;
 for(let j=0;j<12;j++)b.tick(1/60,h);
 const positions=b.enemies.map(a=>[a.x,a.n]);
 for(const a of b.enemies)assert(a.hp===2&&a.stun>1&&!a.pending&&!a.swing);
 b.volley=.04;
 for(let j=0;j<55;j++)b.tick(1/60,h);
 assert.deepEqual(b.enemies.map(a=>[a.x,a.n]),positions);
 assert(b.enemies.every(a=>!a.swing&&!a.pending));
 assert.equal(b.hp,12);
}
{
 // Throw one soldier across a delayed attacker. Collision precedes the
 // pending strike and cancels that order even if the victim survives.
 const h=hero(),b=new Boxing('flank',[[0,1],[0,3.14]],free);
 b.enemies[1].pending=.69;
 for(let j=0;j<80;j++)b.tick(1/60,h,{grab:j===0,move:0});
 const struck=b.enemies[1];
 assert(struck.hp===1&&!struck.pending&&!struck.swing&&b.hp===12);
}
console.log('Charged stomp holds the nearby group, throw collision cancels delayed thrust.');
for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
 const h={x:i*.61,n:j*.61}, {yaw,spots}=flankEntry(h,0,0);
 for(const [k,[x,n]] of spots.entries()){
  assert(Math.abs(x)<=7.32&&Math.abs(n)<=7.32);
  assert(Math.hypot(x-h.x,n-h.n)>3.9,'spawn too close '+JSON.stringify({h,spots}));
  const side=(x-h.x)*Math.cos(yaw)+(n-h.n)*Math.sin(yaw);
  assert(k%2?side>0:side<0);
 }
}
console.log('625 flank entries, both sides and arena bounds verified.');
