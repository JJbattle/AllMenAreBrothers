import {Stage,look,besideFurnace,furnace,officerHP} from '../src/simulation.js'
const PI=Math.PI,west=-PI/2

export class Scene extends Stage {
 // Direct scene fixture for tests and shot review only.
 setupFight(name){
   const h=this.hero
   this.guardDown=false;this.prisoner=null;this.remainder=0;h.strain=0;h.impactT=99;this.buffer=null;this.disarmed=false
   this.duelFinish=this.staffDrop=h.bind=null;this.heldFor=h.round=0;this.punches=0
   Object.assign(h,{x:name==='gods'?-4.3:name==='scouts'||name==='help'?7:name.startsWith('army')?-18.8:-17.6,y:name==='scouts'||name==='help'?3:9,z:name==='scouts'||name==='help'?-29.3:-44,yaw:name==='scouts'||name==='help'?PI:west,war:['army1','army2','duel'].includes(name),face:'normal',charge:0})
   this.actors=[];this.broken=1;this.fallen=false;this.smoke=0;this.dust=name==='duel'?1:name==='army2'?.5:0
   this.door=+(name==='gods');this.lag=0;this.chargeHeld=false
   this.thrown=[];this.defeated=[];this.ring=null
   this.throws=h.war?2:name==='court2'?1:0;this.kills=name==='duel'?6:name==='army2'?3:0
   this.environment=h.war?'battle':name.startsWith('court')?'temple':'mountain'
   // Restore the first group in the second wave, or all six for the return to
   // the courtyard. Keep these actors off the battlefield until the cut.
   for(let slot=0;slot<this.throws*3;slot++){
     const dst=besideFurnace(slot)
     const a=this.actor('monk',dst.x,dst.z,look(furnace,dst),0,'body',9)
     a.slot=slot
     a.unarmed=a.settled=true;Object.assign(a,{action:'roll',duration:1.6});this.defeated.push(a)
     if(slot%3===2)this.thrown.push(a)
   }
   if(h.war)this.actors=[]
   if(name==='court2'){this.smoke=.49;this.spectators()}
   if(name.startsWith('army')){this.dust=.06+.94*this.kills/6;this.spectators('soldier')}
   if(name==='duel'){this.rival=this.actor('luda',-26,-44,PI/2,officerHP);this.disarmed=false}
   if(name==='gods'){
     this.statues()
     const a=this.actors.find(b=>b.kind==='blue')
     a.x=-7.1;a.y=9;a.z=-46.8;a.yaw=look(a,h)
   }
   this.go(name)
 }
}
