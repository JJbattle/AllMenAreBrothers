import assert from 'node:assert/strict';
import {CourtFight,fighterCount} from './src/courtFight.js';
import {defenders} from './src/encounters.js';
import {clear,incense} from './src/route.js';
import {viewpoints} from './src/terrace.js';

const attack={attack:true,held:true};
const player=([x,n,,,,dir])=>({x,n,dir});
const fight=new CourtFight();
const events=type=>fight.events.filter(e=>e.type===type).length;
assert.equal(fighterCount,6);
assert.equal(fight.cast.length,12);
assert.equal(fight.cast.filter(a=>a.role==='extra').length,6);
const mouths=defenders.map(a=>a.route[0].join(','));
assert.equal(new Set(mouths).size,4);
for(const gate of new Set(mouths))assert.equal(mouths.filter(m=>m===gate).length,3);

// Holding attack during the entrance must not skip the last runner or
// deal damage through an open door. Test both idle and evasive responses
// to the very same first staff swing.
for(const evade of [false,true]){
  const p=player(viewpoints.entry);
  fight.reset(p);
  fight.step(1/60,p,false,attack);
  assert.equal(fight.phase,'waiting');
  let partial=false,dodged=false;
  for(let i=0;i<60*10&&!fight.active;i++){
    const before=fight.doors;
    fight.step(1/60,p,true,attack);
    assert(fight.doors>=before&&fight.doors<=1);
    if(fight.doors>0){
      assert(fight.cast.every(a=>Math.abs(a.x)<8.59));
      if(fight.doors<1)partial=true;
    }
    assert.equal(fight.punch,0);
    assert(fight.cast.every(a=>!a.swing&&!a.hurt&&!a.down));
    assert(fight.events.every(e=>e.type==='doors'));
  }
  assert(partial&&fight.active&&fight.doors===1&&events('doors')===1);
  let first;
  for(let i=0;i<60*10;i++){
    const step=evade&&!dodged&&fight.cast.some(a=>a.swing>.46);
    fight.step(1/60,p,true,{step,x:1,n:0});
    if(step){dodged=true;assert(fight.pose.step>0)}
    if(!first&&fight.events.length){
      first=fight.events[0].type;
      assert.equal(fight.hurt>0,!evade);
    }
    assert.equal(fight.defeated,0);
    assert(fight.active);
  }
  assert.equal(first,evade?'miss':'staff');
}

// Real input only. Pause at five to distinguish a defeat trigger from a
// timer. Repeat with the burner obstructing several lines of approach.
function win(p,hz,pause=false){
  fight.reset(p);
  assert(!fight.field&&!fight.locked&&!fight.doors&&!fight.defeated&&!fight.smoke);
  const extras=fight.cast.filter(a=>a.role==='extra');
  const fighters=fight.cast.filter(a=>a.role==='fighter');
  assert(fighters.every(a=>a.hp>0&&!a.down));
  let heldAtFive=0,fallen=0,drums=0,doors=0,curtain=false;
  for(let i=0;i<hz*35&&fight.phase!=='field';i++){
    const wait=pause&&fight.defeated===5&&heldAtFive<hz*4;
    if(wait)heldAtFive++;
    fight.step(1/hz,p,true,wait?{}:attack);
    fallen+=events('down');drums+=events('drum');doors+=events('doors');
    assert.equal(fallen,fight.defeated);
    assert.equal(fallen,fighters.filter(a=>a.hp===0).length);
    assert(extras.every(a=>a.hp===null&&!a.swing&&!a.hurt&&!a.down));
    assert(!fight.target||fighters.includes(fight.target));
    if(fallen<6)assert(!fight.smoke&&!drums&&!fight.field&&fight.phase!=='smoke');
    if(fight.field)assert(curtain&&drums>0&&fallen===6);
    if(fight.phase==='smoke'&&fight.smoke>0)curtain=true;
    assert(clear(p.x,p.n));
    for(const a of fight.cast)if(a.face===1)assert(clear(-12.5-a.n,44+a.x));
  }
  if(pause)assert.equal(heldAtFive,hz*4);
  assert.equal(doors,1);
  assert.equal(fallen,6);
  assert.equal(fight.phase,'field');
  assert(!fight.locked);
  fight.step(1/hz,p,true,attack);
  assert.equal(fight.events.length,0);
}
win(player(viewpoints.entry),60,true);
for(const hz of [24,30,60,90])for(let i=0;i<8;i++){
  const dir=i*Math.PI/4;
  win({x:incense.x+1.36*Math.cos(dir),n:incense.n+1.36*Math.sin(dir),dir},hz);
}
fight.reset();
assert.equal(fight.phase,'waiting');
assert(!fight.field&&!fight.defeated&&!fight.doors&&!fight.smoke);
console.log('Court OK: 12 arrivals, four doors, staff and evasive step, 6 fighters + 6 extras, 33 victories and reset.');
