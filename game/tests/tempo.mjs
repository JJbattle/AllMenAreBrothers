import assert from 'node:assert/strict'
import {Scene} from './scene.mjs'
import {dist,look} from '../src/simulation.js'

function fixture(phase,hz){
 const s=new Scene()
 s.setupFight(phase)
 const h=s.hero
 if(phase==='help')while(!s.foes.length&&s.elapsed<8)s.step(1/hz)
 const a=s.foes[0]
 // Leave one opponent. Movement, guard decisions and hit reactions remain live.
 if(phase!=='gods')s.actors=[a]
 if(a.kind==='soldier'){
   a.order=null;a.action='idle';s.elapsed=s.formation.until+.1
 }
 function setRange(d){
   a.x=h.x;a.z=h.z-d;a.yaw=look(a,h)
 }
 setRange(1.35)
 const frame=(input={})=>s.step(1/hz,input)
 const wait=(fn,max=3)=>{
   for(let i=0;i<hz*max&&!fn();i++)frame()
   assert.ok(fn(),phase+' '+hz+' '+h.action+' vs '+a.action+' '+a.hp)
 }
 function parry(){
   s.press('guard')
   s.receive(a,{x:h.x,z:h.z,y:h.y+1,yaw:a.yaw})
   assert.equal(a.action,'stagger')
 }
 function tap(){s.press('attack');s.release()}
 return {s,h,a,frame,wait,parry,tap,setRange}
}

for(const hz of [30,60,120]){
 for(const phase of ['scouts','help','court1','court2','army1','army2']){
   for(const early of [true,false]){
     const {a,h,s,tap,wait,parry,frame}=fixture(phase,hz)
     const soldier=a.kind==='soldier'
     assert.equal(a.hp,soldier?65:55)
     parry()
     tap()
     for(const [i,kind] of ['punch','hook','stamp','drive'].entries()){
       wait(()=>h.action===kind&&h.struck)
       assert.equal(a.hp,a.max-[10,22,35,55][i])
       if(i===3)break
       if(early){
         tap()
         assert.ok(s.buffer,'a clean hit accepts a single follow-up')
       }else{
         wait(()=>h.action==='idle')
         for(let j=0;j<hz*.22;j++)frame()
         assert.ok(dist(h,a)<1.55&&a.action!=='guard')
         tap()
       }
     }
     if(!soldier){
       assert.equal(a.hp,0)
       assert.ok(a.action==='fall'||s.prisoner===a)
     }else{
       assert.ok(a.action==='fall'&&a.knockdown)
       wait(()=>h.action==='idle')
       if(!early)wait(()=>a.action==='down')
       tap()
       assert.ok(h.aim.ground)
       wait(()=>!a.hp)
       assert.equal(s.events.filter(e=>e.type==='knockdown').length,1)
       assert.ok(s.events.filter(e=>e.type==='hit').at(-1).y<h.y+.95)
     }
   }
 }
 for(const phase of ['court1','army1','duel']){
   for(const method of ['guard','kick']){
     const {a,h,s,wait,frame,setRange,parry}=fixture(phase,hz)
     if(method==='guard'){
       setRange(2.58)
       parry()
     }else{
       a.cooldown=a.kind==='luda'?0:.75
       wait(()=>a.action==='guard')
       s.press('kick')
       wait(()=>a.action==='stagger')
       assert.equal(a.hp,a.max-8)
       wait(()=>h.action==='idle')
     }
     for(let n=0;n<hz*.28;n++)frame()
     const before=a.hp,end=a.exposed
     s.press('attack')
     wait(()=>h.charge===1)
     s.release()
     wait(()=>h.struck)
     assert.ok(s.time<end)
     assert.equal(before-a.hp,28,phase+' '+method+' charged follow-up')
   }
 }
 for(const [d,loaded,damage] of [[1.95,false,0],[1.95,true,28],[2.45,true,0]]){
   const {s,h,a,setRange,wait}=fixture('scouts',hz)
   setRange(d);s.enemies=()=>{}
   const from={...h}
   s.press('attack')
   if(loaded)wait(()=>h.charge===1)
   assert.equal(dist(h,from),0)
   s.release()
   wait(()=>h.struck)
   assert.equal(a.max-a.hp,damage)
   assert.ok(dist(h,from)<.62)
 }
 {
   const {s,a,wait}=fixture('gods',hz)
   const red=s.actors.find(b=>b.kind==='red')
   assert.equal(a.kind,'blue')
   assert.equal(red.flag,'statue')
   a.hp=a.max/2+5
   s.impact(a,10,'punch')
   assert.equal(a.hp,a.max/2)
   assert.deepEqual(s.foes,[a])
   assert.equal(red.flag,'statue')
   s.impact(a,10,'punch')
   assert.equal(red.flag,'joining')
   assert.deepEqual(s.foes,[a])
   wait(()=>red.flag==='enemy')
   assert.equal(s.events.filter(e=>e.type==='stoneLand'&&e.god==='red').length,1)
   assert.ok(dist(red,s.hero)>3&&dist(red,a)>2.5)
   wait(()=>red.action==='attack')
   assert.ok(dist(red,s.hero)>3&&red.reach>a.reach)
 }
}
console.log('Four clean links, fifth punch, charged punish, limited advance and staggered guardian entry passed')
