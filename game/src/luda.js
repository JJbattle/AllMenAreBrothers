// Lu Da before ordination. Reuse the grey robe's bind-pose head, including
// the original UVs, painted colours, shadowing, eyelids and beard. No skin
// or uniforms are copied from the officer back to the player.
import * as T from 'three'

const portraits=new WeakMap()
const parts=['Head','Eyes','Brow','Jaw']
function template(hero){
  const cached=portraits.get(hero)
  if(cached)return cached
  let clay
  hero.root.traverse(o=>{if(o.isSkinnedMesh&&o.material.name==='clay')clay=o})
  if(!clay)throw Error('Lu Da needs the grey robe clay mesh')
  const {geometry:src,skeleton:rig}=clay
  const ids=parts.map(name=>rig.bones.findIndex(b=>b.name===name))
  if(ids.includes(-1))throw Error('Grey robe face rig is incomplete')
  const {skinIndex,skinWeight}=src.attributes
  // Exclude the shoulder and neckline. Some of those vertices also have
  // Head weight, but never have all their weight on the four face bones.
  const keep=new Uint8Array(skinIndex.count)
  const joints=new Uint8Array(4*skinIndex.count)
  for(let i=0;i<keep.length;i++){
    keep[i]=1
    for(let k=0;k<4;k++){
      if(skinWeight.getComponent(i,k)===0)continue
      const j=ids.indexOf(skinIndex.getComponent(i,k))
      if(j<0){keep[i]=0;break}
      joints[4*i+k]=j
    }
  }
  const ix=[],tri=src.index.array
  for(let i=0;i<tri.length;i+=3){
    if(keep[tri[i]]&&keep[tri[i+1]]&&keep[tri[i+2]])ix.push(tri[i],tri[i+1],tri[i+2])
  }
  if(!ix.length)throw Error('Lu Da needs the full grey robe before first-person masking')
  const geometry=new T.BufferGeometry()
  for(const attr of ['position','normal','uv','color','skinWeight'])geometry.setAttribute(attr,src.getAttribute(attr))
  geometry.setAttribute('skinIndex',new T.BufferAttribute(joints,4))
  geometry.setIndex(ix)
  // A plain copy of clay keeps the shared texture, without the player's
  // body-only ink shader. The soldier's animation has its own small rig.
  const material=clay.material.clone()
  material.name='LuDaPortrait'
  const rest=ids.map(i=>rig.boneInverses[i].clone().invert())
  const item={geometry,material,rest}
  portraits.set(hero,item)
  return item
}

export function fitPortrait(head,hero){
  const {geometry,material,rest}=template(hero)
  const face=new T.SkinnedMesh(geometry,material)
  face.name='LuDaPortrait'
  const bones=rest.map((matrix,i)=>{
    const b=new T.Bone()
    b.name='LuDa'+parts[i]
    matrix.decompose(b.position,b.quaternion,b.scale)
    face.add(b)
    return b
  })
  face.updateMatrixWorld(true)
  face.bind(new T.Skeleton(bones))
  face.castShadow=face.receiveShadow=true
  face.frustumCulled=false
  // Retain the existing eye socket used at the cut to Zheng. Compensate
  // the officer's larger parent rig, without moving his head or eye target.
  const [,eyes,brow,jaw]=bones
  const offset=new T.Vector3(0,.004,.110)
  face.scale.set(.825,.81,.799)
  face.position.copy(offset).sub(eyes.position.clone().multiply(face.scale))
  head.add(face)
  const browY=brow.position.y
  // Restrained expression. Derive the pose entirely from the existing
  // action clock, so pauses, replays and hit-stop cannot desynchronise it.
  return a=>{
    const t=a.t||0,u=Math.min(1,t/(a.duration||1))
    const cut=(p,c,w)=>Math.exp(-(((p-c)/w)**2))
    const hurt=a.action==='hit'?cut(u,.25,.175):a.action==='fall'?cut(u,.29,.19):0
    const blink=['idle','guard','walk'].includes(a.action)?cut(t%3.76,1.53,.054):0
    const press=a.action==='attack'?cut(u,.45,.173):0
    eyes.scale.y=(1-.963*Math.max(blink,hurt))*(1-.115*press)
    brow.position.y=browY-.0027*press-.0038*hurt
    jaw.rotation.x=.030*press+.050*hurt
  }
}
