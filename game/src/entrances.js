// The second group is visible from the open gate, before it becomes eligible
// for hits. Use the same render slots as the incoming fighters. Never put the
// understudies in Stage.actors: its length controls turn order and cooldowns.
import {smooth,mix,look} from 'app/simulation.js'

export function makeEntrances(){
 const wings=[[-28.13,-36.64],[-26.54,-36.22],[-23.71,-36.46]]
 const reserve=wings.map(()=>({kind:'monk',flag:'reserve',y:9,action:'idle',t:0,duration:1}))
 let cue=null,lastPhase
 const fleeing=new Map()
 function downstage(s){
   // Keep the first runners in the shot until they have turned out of sight.
   // The last departure triggers the original reverse shot on Lu.
   let actors=s.actors
   for(const a of actors){
     if(a.flag==='running'&&a.z< -41.8)
       fleeing.set(a.renderSlot??a.trailSlot,{...a,last:s.time})
   }
   for(const [slot,a] of fleeing){
     const t=s.time-a.last
     if(t<=0)continue
     if(t>1.16){fleeing.delete(slot);continue}
     const k=smooth(t/.34)
     const runner={...a,t:a.t+t,x:a.x-5.1*t*smooth(t/.49),
       z:a.z-.94*Math.sin(Math.min(t/.32,1)*Math.PI/2),yaw:Math.PI+Math.PI*.5*k}
     if(actors===s.actors)actors=s.actors.slice()
     actors.push(runner)
   }
   return actors
 }
 function cast(s){
   if(lastPhase!==s.phase){
     if(lastPhase!=='scouts'||s.phase!=='help')fleeing.clear()
     lastPhase=s.phase
   }
   if(s.phase==='scouts'||s.phase==='help')return downstage(s)
   if(s.phase!=='court1')cue=null
   if(!['ram','enter','court1'].includes(s.phase))return s.actors
   if(s.phase==='court1'&&cue===null&&
      (s.prisoner?.flight?.crash||s.throws===1))cue=s.time
   for(let i=0;i<3;i++){
     const a=reserve[i],[x,z]=wings[i]
     // Start in staggered order when Lu lifts the last man. Reach the old
     // marks before the shortest possible throw and recovery (1.335 s).
     const t=cue===null?-1:s.time-cue-.055*i
     const dx=-27.8+1.8*i,dz=-39-.44*i
     const k=smooth(t/1.12)
     a.x=mix(x,dx,k);a.z=mix(z,dz,k)
     const heading=Math.atan2(dx-x,dz-z)
     let face=look(a,s.hero)
     const turn=(to,u)=>{face+=Math.atan2(Math.sin(to-face),Math.cos(to-face))*smooth(u)}
     turn(heading,t/.19)
     turn(Math.PI/2,(t-.83)/.29)
     a.yaw=face
     const next=t<0||t>=1.12?'idle':'walk'
     a.action=next
     a.t=t<0?s.time+.26*i:next==='walk'?t*1.28:t-1.12
   }
   return s.actors.concat(reserve)
 }
 function pose(s,a){
   // The reserve spearmen take one last step as the dust parts. The old
   // line starts marching at .52. All sockets are then fully authoritative.
   if(s.phase==='army2'&&a.group===2&&a.action==='ready'&&s.elapsed<.5){
     const t=s.elapsed,dx=s.formation.side*.98*(1-smooth(t/.36))
     if(t<.20)return {...a,x:a.x+dx,action:'walk',t,duration:.36}
     // Start the ready pose from its first sample so the spear lowers
     // continuously into line instead of jumping to its final angle.
     return {...a,x:a.x+dx,t:(t-.20)*.5/.30}
   }
   return a
 }
 return {cast,pose}
}
