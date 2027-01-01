import {createActor} from '../../src/cast.js'
import {Vector3,Matrix4} from 'three'
const a=createActor('red'),mesh=a.root.children[0],w=a.root.getObjectByName('weapon')
// Hand and skull landmarks from the 29th edition running the normal spectator guard.
// Coordinates are relative to the pivot of the red guardian. Each radius is in metres.
const hand=[-.017,1.381,1.711,.086],elbow=[-.313,1.222,1.974,.107]
const probes=[hand,[-.165,1.301,1.843,.108],elbow,[.236,1.427,2.173,.142],[.105,1.109,2.283,.228]]
const m=new Matrix4(),p=new Vector3()
function gaps(lift){
 m.copy(w.matrixWorld).invert()
 return probes.map(([x,y,z,r])=>{
 p.set(x,y,z).applyMatrix4(m)
 const rad=Math.hypot(p.x,p.z)
 let d=5
 for(const [sy,sr] of [[.36,.26],[.44,.267],[.48,.277],[.532,.241],[.65,.191],[.862,.107],[1,.081],[1.08,.098],[1.24,.01]]){
  const k=Math.min(1,Math.max(0,(.984-sy)/.52))
  d=Math.min(d,Math.hypot(Math.max(0,rad-sr*(1+.58*k*k*lift)),p.y-sy-.015*k*lift))
 }
 return Math.round((d*1.97-r)*100)
 })
}
// A pose regression for this one frontal guard. No runtime collision changes.
let minimum=Infinity
for(let i=0;i<=150;i++){
 const u=.61+i*.0002
 a.update({action:'attack',duration:1.68,t:u*1.68},.000336)
 a.root.updateMatrixWorld(true)
 const g=gaps(mesh.morphTargetInfluences[0])
 minimum=Math.min(minimum,g[3],g[4])
}
if(!(minimum>0))throw Error('Head or chest proxy overlap on approach')
console.log('Minimum head and chest proxy gap on approach, cm:',minimum)
for(const u of [.627,.631,.635,.639]){
 a.update({action:'attack',duration:1.68,t:u*1.68},.01667)
 const start=mesh.morphTargetInfluences[0]
 for(const t of [0,.017,.033,.05,.067,.1]){
   a.update({action:'stagger',duration:.94,t,z:-t*1.8},1/60)
   a.root.updateMatrixWorld(true)
   const g=gaps(mesh.morphTargetInfluences[0])
   if(!(g[3]>0&&g[4]>0))throw Error('Head or chest proxy overlap on check')
   if(t===0){
     if(mesh.morphTargetInfluences[0]!==start)throw Error('Snap in folds')
     if(Math.min(...g.slice(0,3).map(Math.abs))>3)throw Error('Missed guard')
     console.log('Guard probe gaps (cm) at',u,g.join(','))
   }
 }
}
