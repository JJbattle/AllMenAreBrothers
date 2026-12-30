import * as T from 'three'
import {makePavilion} from '../../pavilion/src/architecture.js'

// The C study batches by pigment. Recover the closed parts before assigning
// joints so a roof tile, rafter or post always moves as a rigid piece, even
// where its corners cross the diagonal between two slopes.
function split(mesh,frames){
  const {geometry:g,material,name}=mesh
  const p=g.attributes.position,indices=g.index.array
  const links=Int32Array.from({length:p.count},(_,i)=>i)
  function root(i){
    while(links[i]!==i){links[i]=links[links[i]];i=links[i]}
    return i
  }
  for(let i=0;i<indices.length;i+=3){
    const a=root(indices[i])
    links[root(indices[i+1])]=a
    links[root(indices[i+2])]=a
  }
  const pieces=new Map(),q=new T.Vector3()
  for(let i=0;i<p.count;i++){
    const id=root(i)
    if(!pieces.has(id))pieces.set(id,new T.Box3())
    pieces.get(id).expandByPoint(q.fromBufferAttribute(p,i))
  }
  const joints=new Int8Array(p.count)
  for(const [id,box] of pieces){
    const {min,max}=box
    const {x,y,z}=box.getCenter(q)
    if(name==='石座与屋脊'&&max.y<1){
      // The grey robe's animated GLB owns the stool at (.57, -3.9)
      // and the jar. Remove the overlapping west bench and the study's
      // extra seat on the exit route. Keep the north and east benches.
      if(z> -1.8 || (max.y>.09&&min.x>.35&&max.x<.78))
        joints[id]=-1
    }else if(min.y<2.45){
      joints[id]=1+(x>2?1:0)+(z< -4?2:0)
    }else if(y<3.13 && Math.max(Math.abs(x-2),Math.abs(z+4))<2.5){
      // Short rafter end caps below the drip line travel with the tiles.
      joints[id]=5
    }else if(min.y>4.58 && Math.abs(x-2)<.19){
      joints[id]=10
    }else{
      const dx=x-2,dz=z+4
      joints[id]=Math.abs(dz)>Math.abs(dx)?(dz>0?6:8):(dx>0?7:9)
    }
  }
  const groups=frames.map(()=>[])
  for(let i=0;i<indices.length;i+=3){
    const id=joints[root(indices[i])]
    if(id>=0)groups[id].push(indices[i],indices[i+1],indices[i+2])
  }
  // Preserve the original four materials, UVs and names. Temple timbers and
  // market stalls use their texture maps, and the wash attaches ink strokes
  // as children of each mesh so they follow the collapsing roof.
  groups.forEach((ids,i)=>{
    if(!ids.length)return
    const geo=new T.BufferGeometry()
    for(const [key,attribute] of Object.entries(g.attributes))geo.setAttribute(key,attribute)
    geo.setIndex(ids)
    const part=new T.Mesh(geo,material)
    part.name=name
    part.castShadow=part.receiveShadow=true
    frames[i].add(part)
  })
}

// The original grey animation drives the uprights first. The ridge tears
// loose once the frame has begun to tilt. All pivots use local metres.
function collapse(frames,b){
  const clamp=T.MathUtils.clamp
  const near=clamp(b/.79,0,1)**.87,far=clamp((b-.19)/.75,0,1)**1.27
  const lip=Math.cos(near*1.51),back=Math.cos(far*1.48)
  const pitch=(back-lip)*.62+b*.05
  const level=.24+1.32*(lip+back)+.056*Math.sin(Math.PI*clamp((b-.94)/.06,0,1))
  const pivot=new T.Matrix4(),euler=new T.Euler()
  function turn(node,x,y,z,rx,ry,rz,order='YXZ'){
    return node.matrix.makeRotationFromEuler(euler.set(rx,ry,rz,order)).setPosition(x,y,z)
  }
  for(let i=0;i<4;i++){
    const x=i%2?3.8:.2,z=i<2?-2.2:-5.8
    const t=i<2?near:far
    turn(frames[i+1],x,.246,z,i<2?-1.51*t:1.48*t,(i%2?-.19:.19)*t,.095*t)
      .multiply(pivot.makeTranslation(-x,-.246,-z))
  }
  turn(frames[5],2+.12*b,level,-4-.62*b,pitch,.11*b,.065*b)
    .multiply(pivot.makeTranslation(-2,-2.88,4))
  const roof=new T.Matrix4().makeRotationFromEuler(euler.set(pitch,.11*b,.065*b,'XYZ'))
    .setPosition(2-.04*b,level+.26,-4-.84*b)
  const k=clamp((b-.48)/.51,0,1)
  const tear=[
    [-.09,-.21,.23,.042,-.12,.19],
    [.16,-.12,-.08,-.05,-.025,-.19],
    [.08,-.13,-.22,-.14,.08,.043],
    [-.16,-.085,.02,-.014,.13,.117],
    [-.19,-.63,-.58,.45,.28,.23]
  ]
  pivot.makeTranslation(-2,-3.14,4)
  for(const [i,offset] of tear.entries())
    turn(frames[6+i],...offset.map(v=>v*k)).multiply(pivot).premultiply(roof)
  for(const frame of frames)frame.matrixWorldNeedsUpdate=true
}

export async function buildPavilion(scene,clock,textures){
  const pavilion=makePavilion()
  // Set C's dressed paving 16 mm above the soil, just below the soles'
  // contact shadows. The hero, jar and seat all keep their zero datum.
  pavilion.position.y=-.064
  const frames=Array.from({length:11},()=>{
    const frame=new T.Group()
    frame.matrixAutoUpdate=false
    return frame
  })
  for(const original of [...pavilion.children]){
    split(original,frames)
    pavilion.remove(original)
  }
  pavilion.add(...frames)
  scene.add(pavilion)
  let previous=0
  function update(state,camera){
    pavilion.visible=state.environment==='mountain'&&state.hero.z> -24
    const b=T.MathUtils.clamp(state.broken||0,0,1)
    if(previous===b)return
    collapse(frames,b)
    previous=b
  }
  return {pavilion,update}
}
