// Count connected components and inspect unsewn edges. Positions are
// measured in bone space, before applying the animation.
import assert from 'node:assert/strict'
import {createActor} from '../../src/cast.js'
const previous=process.argv[2]&&(await import(process.argv[2])).createActor
function report(actor,name){
  const m=actor.root.children[0],joint=m.skeleton.bones.findIndex(b=>b.name===name)
  const {skinIndex,position}=m.geometry.attributes,indices=m.geometry.index.array
  const parent=new Map(),edges=new Map()
  function find(v){
    if(!parent.has(v))parent.set(v,v)
    while(parent.get(v)!==v)v=parent.get(v)
    return v
  }
  for(let j=0;j<indices.length;j+=3){
    const a=indices[j]
    if(skinIndex.getX(a)!==joint)continue
    for(let k=0;k<3;k++){
      const v=indices[j+k],w=indices[j+(k+1)%3]
      assert.equal(skinIndex.getX(v),joint)
      const key=Math.min(v,w)*position.count+Math.max(v,w)
      edges.set(key,(edges.get(key)||0)+1)
      parent.set(find(v),find(w))
    }
  }
  let untucked=0,cuffGap=0
  for(const [pair,n] of edges){
    assert(n<=2)
    if(n===1){
      const v=pair%position.count
      if(name.startsWith('wrist')&&position.getY(v)<-.285)continue
      const r=Math.hypot(position.getX(v),position.getZ(v))
      untucked++
      cuffGap=Math.max(cuffGap,r)
    }
  }
  return {pieces:new Set([...parent.keys()].map(find)).size,untucked,cuffGap}
}
for(const create of [previous,createActor].filter(Boolean)){
  let pieces=0,untucked=0,r=0
  for(let v=0;v<3;v++){
    const actor=create('monk',v)
    for(const side of [-1,1])for(const name of ['arm','wrist']){
      const a=report(actor,name+side)
      pieces+=a.pieces
      untucked+=a.untucked
      r=Math.max(r,a.cuffGap)
      if(create===createActor)assert(a.pieces===1&&a.untucked===0)
    }
  }
  console.log(create===createActor?'current':'previous',{pieces,untucked,maxOpenRadius:r})
}
