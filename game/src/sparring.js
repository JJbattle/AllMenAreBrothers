// Spectator drives the same buttons and movement as the player. Decisions use
// the visible windup, stance and distance. No changes to HP or AI timers.
const distance=(h,a)=>Math.hypot(a.x-h.x,a.z-h.z)
const impactIn=a=>a.duration*(a.moment??.58)-a.t
function direction(h,a){
 const d=distance(h,a)||1
 return {x:(a.x-h.x)/d,z:(a.z-h.z)/d}
}

export function spectate(s){
 const h=s.hero,foes=s.foes
 if(!foes.length||s.prisoner||s.duelFinish)return {}
 if(h.action==='charge'){
   if(h.charge>=.99)s.release()
   return {}
 }
 if(!['idle','walk','guard'].includes(h.action))return {}
 const incoming=foes.filter(a=>a.action==='attack'&&!a.struck)
   .sort((a,b)=>impactIn(a)-impactIn(b))[0]
 // Meet his first long drive with a loaded fist. The collision releases
 // the charge, leaving later drives available to demonstrate a parry.
 if(incoming?.rush&&incoming.sequence===0&&incoming.hp===incoming.max){
   if(impactIn(incoming)<=.39)s.press('attack')
   return {}
 }
 // Show the difference between bracing early and deflecting at contact.
 // Let the mirror opponent finish his first four-beat combination on guard.
 if(s.disarmed&&s.phase==='duel'&&s.rival.sequence<=4&&!s.rival.rush&&
    (s.rival.sequence===0||s.rival.action==='attack'))return {guard:true}
 const exposed=foes.find(a=>a.id===s.lock&&a.exposed>s.time)
 const a=exposed||incoming||s.target
 const d=distance(h,a),giant=s.phase==='gods'
 const follow=a.exposed>s.time||a.action==='hit'
 if(incoming&&impactIn(incoming)<.175&&distance(h,incoming)<(incoming.rush?4.8:incoming.kind==='red'?4.6:3.6)){
   return {guard:true}
 }
 if(a.disarmReady)return d>2.3?direction(h,a):{}
 if(!follow&&incoming&&a===incoming&&d>1.5)return {}
 // Demonstrate the first catch on each weapon and beat its next brace
 // with a kick. Do not spend a sword parry or the staff bind on this.
 if(a.pushGuard&&!incoming){
   if(a.id!==s.target.id){s.press('lock');return {}}
   if(d>(giant?1.82:1.43))return direction(h,a)
   if(a.t<.22)return {}
   if(a.braces===1){s.press('attack');s.release()}
   else s.press('kick')
   return {}
 }
 if(giant&&!follow)return d>(a.kind==='red'?4.25:2.68)?direction(h,a):{}
 if(!follow&&a.action==='attack'&&!a.struck)return {}
 if(a.id!==s.target.id){s.press('lock');return {}}
 if(a.action==='guard'){
   if(d>1.64)return direction(h,a)
   s.press('kick')
   return {}
 }
 if(d>(giant?1.86:1.47))return direction(h,a)
 if(h.t<.084&&h.action==='idle')return {}
 s.press('attack')
 if(h.combo!==3||a.hp<=20)s.release()
 return {}
}
