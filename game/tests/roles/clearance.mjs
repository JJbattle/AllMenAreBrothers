import {createActor} from '../../src/cast.js'
import {Vector3,Matrix4} from 'three'
// Sample actual head vertices against simplified grip, shaft and rim volumes.
// This is a conservative pose check. It does not prove triangle separation.
const a=createActor('red'),o=a.root.children[0],geo=o.geometry,{skinIndex,position}=geo.attributes
const id=o.skeleton.bones.findIndex(b=>b.name==='head'),head=o.skeleton.bones[id]
const w=o.skeleton.bones.find(b=>b.name==='weapon'),v=new Vector3(),m=new Matrix4()
const headVerts=[]
for(let i=0;i<position.count;i++)if(skinIndex.getX(i)===id)headVerts.push(i)
let worst=10,progress=0
for(let j=0;j<=480;j++){
 const u=j/480
 a.update({id:'red',x:0,y:0,z:0,yaw:0,action:'attack',duration:1.68,t:u*1.68},1/120)
 a.root.updateMatrixWorld(true)
 m.copy(w.matrixWorld).invert().multiply(head.matrixWorld)
 const lift=o.morphTargetInfluences[0]
 const span=.5*a.point("palm1").distanceTo(a.point("palm-1"))/1.97;let shaft=5,edge=5,hand=5
 for(const i of headVerts){
  v.fromBufferAttribute(position,i).applyMatrix4(m)
  const r=Math.hypot(v.x,v.z)
  shaft=Math.min(shaft,Math.hypot(r,Math.max(0,-.295-v.y,v.y-1.04))-.035)
  for(const s of [1,-1]){

   const y=s*span
   hand=Math.min(hand,Math.hypot(r,v.y-y)-.078)
  }
  const d=Math.min(Math.hypot(r-.26*(1+.58*lift),v.y-(.36+.015*lift))-.026,Math.hypot(Math.max(0,r-.283*(1+.58*lift)),Math.max(0,.429+.015*lift-v.y,v.y-1.04)))
  edge=Math.min(edge,d)
 }
 if(Math.min(edge,shaft,hand)<worst){worst=Math.min(edge,shaft,hand);progress=u}
 if(j%12===0&&u>.28&&u<.60) console.log(u.toFixed(3),...[shaft,edge,hand].map(v=>(v*197).toFixed(1)))
}
console.log('minimum clearance cm',197*worst,'progress',progress)


if(!(worst>0))throw Error('Estimated crown clearance failed')
