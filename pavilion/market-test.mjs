import assert from 'node:assert/strict';
import {MarketBeat} from './src/marketBeat.js';

const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`Expected ${b}, got ${a}`);
const beat=new MarketBeat();
const position=()=>[beat.x,beat.z,beat.bx,beat.bz];
const start=position();
function checkReset(){
  assert.deepEqual(position(),start);
  assert(!beat.goal&&!beat.moving&&!beat.count&&!beat.finished);
  assert(!beat.pose.ready&&beat.pose.carry&&!beat.pose.throwing&&!beat.pose.punch);
  assert.deepEqual(beat.foe,{hit:0,count:0,down:0,alarm:0,splatter:0});
  assert.deepEqual(beat.events,[]);
}
assert(!beat.on&&!beat.inside&&!beat.act());
beat.step(.03,1,1);
checkReset();

// Direct #bazaar entry and the fade out of the battlefield end at the
// same spot. Movement and a leftover attack must not leak through the fade.
function run(hz,field){
  const dt=1/hz;
  beat.start(field);
  checkReset();
  assert.equal(beat.inside,!field);
  if(field){
    let revealed=false;
    for(let i=0;i<hz*2&&!beat.explore;i++){
      assert.equal(beat.phase,'wind');
      assert(!beat.available&&!beat.act());
      beat.step(dt,1,-1);
      if(!revealed&&beat.inside){
        assert(beat.age>=.77&&beat.age<.77+dt+1e-8);
        assert(!beat.explore);
        revealed=true;
      }
      assert.equal(beat.inside,revealed);
      checkReset();
    }
    assert(revealed&&beat.age>=1.9&&beat.age<1.9+dt+1e-8);
  }
  assert(beat.on&&beat.inside&&beat.explore&&beat.available);
  assert.equal(beat.label,'泼肉末');
  if(field){
    beat.goal={x:beat.x,z:beat.z};
    beat.step(0);
    checkReset();
    // Click travel ends exactly at the destination. Keyboard input takes
    // precedence and diagonal movement uses the same speed as straight.
    beat.goal={x:.82,z:1.22};
    for(let i=0;i<hz;i++)beat.step(dt);
    near(beat.x,.82);near(beat.z,1.22);
    assert(!beat.goal&&!beat.moving);
    beat.goal={x:-1,z:1};
    beat.step(dt,1,1);
    assert(!beat.goal&&beat.moving>0);
    near(Math.hypot(beat.x-.82,beat.z-1.22),dt*2.86);
    for(const sign of [-1,1]){
      for(let i=0;i<4*hz;i++)beat.step(dt,sign,sign);
      near(beat.x,sign*3.22);near(beat.z,sign<0?.34:6.45);
      assert(!beat.moving);
      near(Math.cos(beat.facing-Math.atan2(beat.bx-beat.x,beat.bz-beat.z)),1);
      near(Math.cos(beat.enemyYaw-beat.facing),-1);
    }
    beat.goal={x:0,z:2};
  }
  assert(beat.act()&&!beat.goal);
  const events=[];
  function play(phase){
    assert.equal(beat.phase,phase);
    for(let i=0;i<2*hz&&beat.phase===phase;i++){
      assert(!beat.available&&!beat.act());
      const before=beat.down;
      beat.step(dt,-1,1);
      assert(beat.down>=before&&beat.down<=1);
      for(const e of beat.events){
        events.push(e.type);
        if(e.type==='miss')assert(!beat.pose.carry&&beat.foe.alarm&&!beat.foe.splatter);
        else if(e.type==='slap')near(beat.foe.splatter,1);
        else {
          assert.equal(phase,'strike');
          assert(beat.punch>=.46&&beat.punch<.46+dt/.59+1e-8);
          assert([e.x,e.y,e.z].every(Number.isFinite));
          assert(Math.hypot(e.x-beat.bx,e.z-beat.bz)<.5);
        }
      }
      assert.equal(beat.count,Math.max(0,events.length-2));
      if(beat.count<3)assert.equal(beat.down,0);
    }
    assert.notEqual(beat.phase,phase);
  }
  play('approach');
  near(beat.x,start[0]);near(beat.z,start[1]);
  play('throw');
  assert.deepEqual(events,['miss','slap']);
  play('advance');
  for(const [n,label] of ['第一拳','第二拳','第三拳'].entries()){
    assert.equal(beat.phase,'guard');
    assert.equal(beat.label,label);
    assert(beat.pose.ready&&beat.available);
    near(Math.hypot(beat.bx-beat.x,beat.bz-beat.z),1.28);
    // A pause here must never deliver the next punch on its own.
    const resting=position();
    for(let i=0;i<2*hz;i++){
      beat.step(dt,1,1);
      assert(!beat.events.length&&beat.phase==='guard');
    }
    assert.deepEqual(position(),resting);
    assert(beat.act());
    assert.equal(beat.count,n);
    assert.equal(beat.pose.combo,n);
    play('strike');
    assert.equal(beat.foe.count,Math.min(2,n+1));
  }
  assert.equal(beat.punch,.41);
  assert.deepEqual(events,['miss','slap','punch','punch']);
  assert.equal(beat.foe.down,0);
  assert(beat.finished&&!beat.pose.ready&&!beat.act());
  assert.equal(beat.label,'');
  const end=position();
  for(let i=0;i<hz;i++){
    beat.step(dt,1,1);
    assert(beat.finished&&!beat.events.length&&beat.count===2);
  }
  assert.deepEqual(position(),end);
}
for(const hz of [16,24,30,60,90,144])for(const field of [false,true])run(hz,field);
// Restart on the release frame before the meat hits the butcher.
beat.start();
assert(beat.act());
for(let i=0;i<90&&!beat.alarm;i++)beat.step(1/60);
assert.equal(beat.events[0]?.type,'miss');
beat.start();
checkReset();
for(let i=0;i<120;i++)beat.step(1/60);
assert(beat.explore);
checkReset();
beat.reset();
assert(!beat.on&&!beat.inside&&!beat.available);
checkReset();
console.log('Market OK: direct and wind entry, walking, throw, two hits, interrupted third, echo and replay at six frame rates.');

// Compare the deformed pose in world space, not just the absence of damage.
// A separating plane perpendicular to the punch must remain between the
// forward knuckles and every vertex of Zheng Tu's head through the call.
import {makeMonk} from './src/monk.js';
import {makeButcher} from './src/butcher.js';
import {Vector3} from 'three';
const monk=makeMonk(),butcher=makeButcher();
const fist=monk.root.getObjectByName('右手'),face=butcher.root.getObjectByName('郑屠头部');
function extent(root,dir){
 const v=new Vector3();
 let far=-Infinity;
 root.traverseVisible(m=>{
  if(!m.geometry)return;
  const pos=m.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);
   far=Math.max(far,v.dot(dir));
  }
 });
 return far;
}
let smallest=Infinity,largest=0;
for(const hz of [16,24,30,60,90,144]){
 beat.start();
 for(let i=0;i<10*hz&&!beat.finished;i++){
  if(beat.available)beat.act();
  beat.step(1/hz);
 }
 assert(beat.finished);
 for(let i=0;i<=.81*hz;i++){
  monk.root.position.set(beat.x,0,beat.z);monk.root.rotation.y=beat.facing;
  monk.update(beat.age,0,0,null,0,beat.pose);
  butcher.root.position.set(beat.bx,0,beat.bz);butcher.root.rotation.y=beat.enemyYaw;
  butcher.update(beat.age,beat.foe);
  for(const rig of [monk,butcher])rig.root.updateMatrixWorld(true);
  const dir=new Vector3(Math.sin(beat.facing),0,Math.cos(beat.facing));
  const gap=-extent(fist,dir)-extent(face,dir.negate());
  assert(gap>.04&&gap<.12,'interrupted punch gap '+gap);
  smallest=Math.min(smallest,gap);largest=Math.max(largest,gap);
  beat.step(1/hz);
 }
}
console.log('Interrupted third, projected fist-to-face clearance (cm)',(smallest*100).toFixed(2),(largest*100).toFixed(2));
