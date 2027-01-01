// Spot-check concealment at full closure by casting local rays at the
// eyelid strips, including from the brightest portions of both eyes.
import {createActor} from '../../src/cast.js'
import {Vector3 as V,Ray} from 'three'
import assert from 'node:assert/strict'
const mesh=createActor('zheng',0).root.children[0],g=mesh.geometry
const {skinIndex,position,color}=g.attributes
const [,close,,gaze]=g.morphAttributes.position
const index=g.index.array,rims=[],whites=[]
for(let i=0;i<position.count;i++){
  if(skinIndex.getX(i)!==2)continue
  const x=Math.abs(position.getX(i)),y=position.getY(i),z=position.getZ(i)
  const cornea=x<.067&&x>.019&&y>-.009&&y<.017&&z>.078
  if(cornea&&(color.getZ(i)>.31||gaze.getX(i)!==0))whites.push(i)
}
for(let j=0;j<index.length;j+=3){
  const idx=index.subarray(j,j+3)
  if(idx.some(i=>close.getY(i)!==0))rims.push(Array.from(idx))
}
const point=new V(),work=new V(),hit=new V(),ray=new Ray()
let total=0,hidden=0
const stats=[]
for(const glance of [0,.5,1]){
  const at=(i,v)=>v.fromBufferAttribute(position,i)
    .addScaledVector(work.fromBufferAttribute(close,i),1)
    .addScaledVector(work.fromBufferAttribute(gaze,i),glance)
  const tris=rims.map(ids=>ids.map(i=>at(i,new V())))
  const results=[]
  for(const [horizontal,vertical] of [[0,0],[0,.12],[0,-.12],[.23,.08],[-.23,.08]]){
    ray.direction.set(horizontal,vertical,1).normalize()
    let count=0
    for(const i of whites){
      ray.origin.copy(at(i,point))
      const covered=tris.some(([a,b,c])=>ray.intersectTriangle(a,b,c,false,hit))
      if(covered)count++
    }
    results.push(whites.length-count)
    hidden+=count
    total+=whites.length
  }
  stats.push([glance,...results])
}
console.log({whites:whites.length,rims:rims.length,stats,hidden,total})
assert(whites.length>500&&rims.length>1200&&hidden===total)
