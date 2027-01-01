// Run alone to validate all three faces, or with the previous cast module
// as argument to compare all skinned vertices and triangles below the head.
import assert from 'node:assert/strict'
import {createActor} from '../../src/cast.js'
import {Vector3 as V} from 'three'
const prev=process.argv[2]&&(await import(process.argv[2])).createActor
function separate(a){
  const mesh=a.root.children[0],geo=mesh.geometry
  const head=mesh.skeleton.bones.findIndex(b=>b.name==='head')
  const {skinIndex,position,skinWeight}=geo.attributes
  let count=0
  while(count<position.count&&skinIndex.getX(count)===head)count++
  for(let i=count;i<position.count;i++)assert.notEqual(skinIndex.getX(i),head)
  const all=geo.index.array
  let off=0
  while(off<all.length&&all[off]<count)off++
  assert(off%3===0)
  const torso=Array.from(all.slice(off),i=>i-count)
  assert(torso.every(i=>i>=0))
  return {geo,count,off,torso}
}
const a=new V(),b=new V(),c=new V()
for(let v=0;v<3;v++){
  const actor=createActor('monk',v),{geo,count,off,torso}=separate(actor)
  const {position,skinWeight,normal}=geo.attributes
  for(const key of Object.keys(geo.attributes))assert(geo.attributes[key].array.every(Number.isFinite),key)
  let area=1,bad=0
  for(let j=0;j<off;j+=3){
    a.fromBufferAttribute(position,geo.index.array[j])
    b.fromBufferAttribute(position,geo.index.array[j+1]).sub(a)
    c.fromBufferAttribute(position,geo.index.array[j+2]).sub(a)
    area=Math.min(area,b.cross(c).length()/2)
  }
  for(let i=0;i<count;i++){
    assert.equal(skinWeight.getX(i),1)
    if(a.fromBufferAttribute(normal,i).lengthSq()<.99)bad++
  }
  console.log({v,headTriangles:off/3,minArea:area,badNormals:bad})
  assert(area>1e-14&&bad===0)
  if(!prev)continue
  const old=separate(prev('monk',v))
  assert.deepEqual(torso,old.torso)
  for(const name of Object.keys(geo.attributes)){
    const x=geo.attributes[name],y=old.geo.attributes[name]
    assert.deepEqual(x.array.slice(x.itemSize*count),y.array.slice(y.itemSize*old.count),name)
  }
}
