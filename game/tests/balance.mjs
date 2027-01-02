// Independent scene fixtures. Pass only movement + button inputs to the game.
// Time includes hit stop, locomotion and missed turns but excludes scripted shots.
import {Scene as Stage} from './scene.mjs'
import {dist} from '../src/simulation.js'
import {strict as assert} from 'node:assert'

// Retain R1 target bands as historical reference only. Do not throttle R2.
const fights=[
 ['scouts',18,27],['help',20,30],['gods',60,90],
 ['court1',45,65,'court2'],['army1',50,70,'army2'],['duel',80,120,'struggle']
]
const moves=['punch','hook','stamp','drive','kick','swing','stamp+','drive+']
function chase(h,a){
 const d=dist(h,a)||1
 return {x:(a.x-h.x)/d,z:(a.z-h.z)/d}
}
function controller(style,offset){
 const cues=[.18,.36,.15,.06,.21,.02,.14,.29]
 const read=new WeakMap()
 let opportunity=offset,finisher=offset
 return s=>{
   const h=s.hero,a=s.target
   if(!a||s.duelFinish||s.prisoner)return {}
   if(style==='guard')return {guard:true}
   if(h.action==='charge'){
     if(h.charge>=.98)s.release()
     return {}
   }
   if(!['idle','walk','guard'].includes(h.action))return {}
   const giant=s.phase==='gods'
   if(style==='normal'){
     const incoming=s.foes.filter(b=>b.action==='attack'&&!b.struck)
       .sort((a,b)=>b.t/b.duration-a.t/a.duration)[0]
     if(incoming){
       const b=incoming,prev=read.get(b)
       if(!prev||b.t<prev.last)read.set(b,{early:cues[opportunity++%cues.length]})
       const beat=read.get(b)
       beat.last=b.t
       const left=b.duration*(b.moment??.58)-b.t
       if(left<=beat.early&&dist(h,b)<(b.rush?4.8:b.kind==='red'?4.6:3.6))return {guard:true}
     }
     if(a.disarmReady)return dist(h,a)>2.3?chase(h,a):{}
     const opening=a.exposed>s.time||a.action==='hit'
     if(!opening&&incoming)return {}
     if(giant&&!opening&&!a.pushGuard)return dist(h,a)>(a.kind==='red'?4.25:2.68)?chase(h,a):{}
     if(a.action==='guard'){
       if(dist(h,a)>(giant?1.92:1.67))return chase(h,a)
       s.press('kick')
       return {}
     }
   }
   if(dist(h,a)>(giant?1.86:1.47))return chase(h,a)
   if(style==='jab'&&h.combo)return {}
   if(style==='K')s.press('kick')
   else{
     s.press('attack')
     if(style!=='charge'&&!(style==='normal'&&h.combo===3&&finisher++%2===0))s.release()
   }
   return {}
 }
}

function run([phase,min,max,other],style,offset=0,hz=60){
 const s=new Stage()
 s.setupFight(phase)
 const select=controller(style,offset)
 const uses=Object.fromEntries(moves.map(k=>[k,0]))
 let guardBreaks=0,staffBreaks=0,enemyBlocks=0,downed=0,shoved=0
 let control={},frames=0,received=0,parries=0,blocks=0,protectedHits=0,forced=0,transition=null
 const active=()=>s.phase===phase||s.phase===other
 const cap=180
 for(let n=0;active()&&frames<cap*hz&&n<(cap+35)*hz;n++){
   const combat=s.fighting&&!s.duelFinish&&s.foes.length>0
   if(combat)frames++
   if(style==='demo')control={spectate:true}
   else if(!combat)control={}
   else if(n%(hz/10)===0)control=select(s)
   s.step(1/hz,control)
   for(const e of s.events){
     if(e.type==='hurt'){
       received++
       if(e.protected)protectedHits++
       if(e.kind==='shove')shoved++
     }
     if(e.type==='block'&&e.by){if(e.perfect)parries++;else blocks++}
     if(e.type==='breakGuard'&&e.kind==='kick'){
       guardBreaks++
       if(e.targetKind==='luda'&&!s.disarmed)staffBreaks++
     }
     if(e.type==='block'&&e.targetKind&&!s.rival?.disarmReady)enemyBlocks++
     if(e.type==='knockdown')downed++
     if(e.type==='strike'){
       uses[e.kind+(['stamp','drive'].includes(e.kind)&&e.charge>=.235?'+':'')]++
       if(e.forced)forced++
     }
     if(e.type==='phase'&&e.phase===other)transition=frames/hz
   }
   s.events.length=0
 }
 const seconds=frames/hz
 if(active())assert.equal(seconds,cap,'Unexpected stall outside combat: '+phase)
 return {phase,style,offset,seconds,clear:!active(),inRange:!active()&&seconds>=min&&seconds<=max,
         received,parries,blocks,protectedHits,forced,uses,guardBreaks,staffBreaks,enemyBlocks,downed,shoved,transition,hp:active()?s.foes.map(a=>a.hp):[]}
}

const csv=process.argv.includes('--csv')
const labels={scouts:'巡山僧',help:'增援僧人',gods:'哼哈二将',court1:'首院两阵',army1:'边军两阵',duel:'鲁提辖'}
const styles={normal:'正常',demo:'观战',jab:'单直拳',J:'只连拳',K:'单蹬',charge:'连续蓄力',guard:'站桩防御'}
if(csv)console.log('\uFEFF战斗,打法,节奏偏移,通关,实战秒,首阵或持棒秒,受击,精准招架,普通架挡,迸发承击,强制释放,直拳,摆拳,踏步,冲拳,正蹬,蓄力摆拳,蓄力踏地,蓄力冲拳,正蹬破防,其中持棒鲁提辖破防,敌方挡拳,冲拳击倒后存活,未通关时在场敌人余血,横架推倒鲁智深')
for(const fight of fights){
 const samples=Array.from({length:8},(_,i)=>run(fight,'normal',i)).sort((a,b)=>a.seconds-b.seconds)
 const results=[...samples,...['demo','jab','J','K','charge','guard'].map(style=>run(fight,style))]
 const demo=results[8],guard=results.at(-1)
 assert.ok(samples.every(s=>s.clear)&&demo.clear)
 assert.ok(!guard.clear&&!guard.received&&!guard.parries&&guard.blocks>0)
 assert.ok(!results[9].uses.hook&&!results[9].uses.swing,'jab only')
 if(fight[0]==='duel'){
   for(const result of results.slice(9))assert.ok(!result.clear&&result.hp[0]>=200)
 }
 for(const base of [demo,samples.find(s=>s.offset===0)]){
   for(const hz of [30,120]){
     const actual=run(fight,base.style,0,hz)
     const {seconds,transition,...counts}=base
     const {seconds:t,transition:switchAt,...repeat}=actual
     assert.deepEqual(repeat,counts,fight[0]+' '+hz+' Hz')
     assert.ok(Math.abs(seconds-t)<.05&&Math.abs(transition-switchAt)<.05)
   }
 }
 if(csv){
   for(const r of results){
     console.log([labels[r.phase],styles[r.style],r.style==='normal'?r.offset:'',r.clear?'是':'否',
       r.seconds.toFixed(3),r.transition?.toFixed(3)??'',r.received,r.parries,r.blocks,r.protectedHits,r.forced,
       ...moves.map(k=>r.uses[k]),r.guardBreaks,r.staffBreaks,r.enemyBlocks,r.downed,r.hp.join(' / '),r.shoved].join(','))
   }
 }else if(process.argv.includes('--json'))console.log(JSON.stringify(results))
 else{
   const short=r=>(r.clear?r.seconds.toFixed(1):'>'+r.seconds)+'/'+r.received+'/'+r.parries
   console.log(fight[0],samples.map(short).join(' '),' :: ',results.slice(8).map(r=>r.style+' '+short(r)).join(' '))
 }
}
