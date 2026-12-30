import * as T from 'three'

// World units are metres. Site plans use (east, north, elevation).
const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos
const saturate = t => Math.max(0, Math.min(1, t))
const mix = (a,b,t) => a + (b-a)*t
const color = value => (value instanceof T.Color ? value : new T.Color(value))
const scaled = (value,l) => color(value).clone().multiplyScalar(l)
function generator(seed) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296)
}
function paper(w,h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d',{willReadFrequently:true})
}
function texture(ctx,repeat=true,srgb=false) {
  const map = new T.CanvasTexture(ctx.canvas)
  if (repeat) map.wrapS=map.wrapT=T.RepeatWrapping
  if (srgb) map.colorSpace = T.SRGBColorSpace
  map.anisotropy=4
  return map
}

// Water stains, fine grains, dry-brush marks. All the scales tile at the boundaries.
function wash(kind) {
  const n=512, c=paper(n,n), r=generator(2761)
  const img=c.createImageData(n,n)
  const bands=[]
  for (let size=4;size<=128;size*=2) {
    const w=size, h=kind==='timber' ? Math.max(2,size/8) : size
    const values=Float32Array.from({length:w*h},()=>r()-.5)
    const grid=(x,y)=>values[(x%w)+(y%h)*w]
    bands.push((u,v)=>{
      const X=u*w/n, Y=v*h/n, x=X|0,y=Y|0
      return mix(mix(grid(x,y),grid(x+1,y),X-x),mix(grid(x,y+1),grid(x+1,y+1),X-x),Y-y)
    })
  }
  for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
    let g=0
    for (let b=0;b<bands.length;b++) g+=bands[b](x,y)*(1-b*.105)
    let p=(y*n+x)*4, k=kind==='rock'?78:kind==='timber'?46:34
    const l=218+g*k+(r()-.5)*28
    img.data[p]=l+g*10
    img.data[p+1]=l
    img.data[p+2]=l-g*15
    img.data[p+3]=255
  }
  c.putImageData(img,0,0)
  if (kind==='pave') {
    for(let row=0;row<5;row++)for(let col=-1;col<4;col++) {
      const x=(col+row%2*.5)*n/4, y=row*n/5
      c.fillStyle='rgba(255,248,234,'+(r()*.32)+')'
      c.fillRect(x,y,n/4,n/5)
      c.lineWidth=1.7
      c.strokeStyle='rgba(45,40,35,.36)'
      c.strokeRect(x,y,n/4,n/5)
      c.strokeStyle='rgba(255,255,255,.75)'
      c.lineWidth=1.25
      c.strokeRect(x+2,y+2,n/4-3,n/5-3)
      for (let j=0;j<27;j++) {
        c.fillStyle=r()>.4?'#66594c52':'#fcf8ec8a'
        const xx=r(), yy=r()
        c.fillRect(x+xx*n/4,y+(r()>.5?0:n/5)+yy*4-2,r()*8,1+r()*2)
      }
    }
  } else if (kind==='tile') {
    for(let i=0;i<12;i++){
      const w=n/12, x=i*w
      const gradient=c.createLinearGradient(x,0,x+w,0)
      for (const [t,v] of [[0,'#090e15b5'],[.25,'#f6f7f961'],[.53,'#1d263080'],[.65,'#05070a93'],[.92,'#edf1f421'],[1,'#05070a55']]) gradient.addColorStop(t,v)
      c.fillStyle=gradient
      c.fillRect(x,0,w,n)
      for(let j=0;j<9;j++){
        c.fillStyle='#151c2590'
        c.fillRect(x,j*n/9,w,3)
        c.fillStyle='#ffffff55'
        c.fillRect(x,j*n/9+3,w,2)
      }
    }
  } else {
    for(let i=0;i<2200;i++){
      const x=r()*n,y=r()*n,l=r()**3*87,dx=kind==='timber'?0:-l*.43
      c.strokeStyle=r()<.52?'#362e242e':'#ffffff2f'
      c.lineWidth=r()**3*(kind==='rock'?5:2)+.4
      c.beginPath()
      c.moveTo(x,y)
      c.lineTo(x+dx*.4+2*r(),y+l*.45)
      c.lineTo(x+dx,y+l)
      c.stroke()
    }
  }
  return texture(c)
}

function pineSpray() {
  const c=paper(256,128),r=generator(17)
  for(let k=0;k<130;k++) {
    const a=TAU*r(), b=Math.sqrt(r())
    const x=128+b*105*cos(a),y=68+b*42*sin(a)+Math.sin(x/13)*5
    const v=140+r()*110|0
    c.fillStyle=c.strokeStyle='rgba('+v+','+v+','+v+',.84)'
    c.beginPath();c.ellipse(x,y,6+8*r(),4+6*r(),r(),0,TAU);c.fill()
    for(let i=0;i<22;i++){
      const s=r()*4+3, l=r()*15+5
      c.lineWidth=r()*2+.5
      c.beginPath();c.moveTo(x,y);c.lineTo(x+cos(s)*l,y+sin(s)*l);c.stroke()
    }
  }
  return texture(c,false)
}

// Texture sheets for the highland horizon. A second curved scrim samples only
// the distant, western part of the approved opening painting.
function horizon(scene, url) {
  const group=new T.Group()
  scene.add(group)
  const w=4096,h=1024,c=paper(w,h),r=generator(87)
  const sky=c.createLinearGradient(0,0,0,h)
  for(const [p,v] of [[0,'#8eb5cc'],[.26,'#bfdae6'],[.48,'#fbf7ed'],[.76,'#e6e5da'],[1,'#f0eee2']]) sky.addColorStop(p,v)
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  const bank=paper(256,64)
  bank.scale(128,32)
  const g=bank.createRadialGradient(1,1,0,1,1,1)
  g.addColorStop(0,'#fffbf5')
  g.addColorStop(1,'#fffbf500')
  bank.fillStyle=g;bank.fillRect(0,0,2,2)
  function cloud(x,y,s,l) {
    c.globalAlpha=l
    c.drawImage(bank.canvas,x-s,y-s*.15,s*2,s*.30)
    c.globalAlpha=1
  }
  for(let i=0;i<130;i++) cloud(w*r(),h*(.17+.35*r()),30+r()*460,.12+r()*.52)
  for(let band=0;band<5;band++){
    const y0=405+band*53,arr=[],tone=['#aec2cb','#9ab0bb','#89a6ad','#79969b','#64848a'][band]
    const freq=[4,11,18,29,61,105,250,480]
    const phase=freq.map(()=>TAU*r())
    for(let i=0;i<=w;i++){
      let y=y0
      for(let j=0;j<freq.length;j++) y+=sin(TAU*(freq[j]+band*2)*i/w+phase[j])*44*.59**j
      arr.push(y)
    }
    const gradient=c.createLinearGradient(0,y0-105,0,y0+100)
    gradient.addColorStop(0,tone);gradient.addColorStop(1,'#eef0eaff')
    c.beginPath();c.moveTo(0,h)
    arr.forEach((y,x)=>c.lineTo(x,y))
    c.lineTo(w,h);c.closePath();c.fillStyle=gradient;c.fill()
    for(let i=0;i<3600;i++){
      const x=r()*w|0,y=arr[x]+4+r()**2*175,l=r()**3*58
      c.strokeStyle=r()>.4?'#ffffff0b':'#18333e07';c.lineWidth=1+r()*6
      const xx=Math.max(0,x-l*.6)
      if(y+l<arr[xx|0]+2)continue
      c.beginPath();c.moveTo(x,y);c.lineTo(xx,y+l);c.stroke()
    }
    for(let i=0;i<3600;i++){
      const x=r()*w|0, y=arr[x], len=(band+1)*r()*2.4
      c.fillStyle=tone+'80'
      c.fillRect(x,y-len,1+r()*2,len+3)
    }
    for(let i=0;i<78;i++) cloud(w*r(),y0+68+r()*110,60+r()*295,.31+r()*.61)
  }
  const m=new T.MeshBasicMaterial({map:texture(c,false,true),side:T.BackSide,fog:false,depthWrite:false,toneMapped:false,transparent:true})
  // Keep the same westward view on the battlefield. Only the light and dust
  // change. The sun stays behind the banners irrespective of the lens.
  const battleLight={value:0}
  m.onBeforeCompile=shader=>{
    shader.uniforms.battleLight=battleLight
    shader.fragmentShader='uniform float battleLight;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      if(battleLight>0.){
        vec2 delta=(vMapUv-vec2(.787,.585))*vec2(6.283,1.677);
        float d=length(delta);
        float halo=1.-smoothstep(.025,.27,d);
        float disc=1.-smoothstep(.034,.037,d);
        diffuseColor.rgb+=vec3(.39,.125,.044)*halo;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.782,.442),disc);
        diffuseColor.a=mix(1.-battleLight,.91,disc);
      }
    `)
  }
  // Extend the paper above and below the original panorama for steep
  // portrait views. Preserve the painted skyline and the sun's UV.
  const skyHeight=292
  m.map.repeat.y=skyHeight/104
  m.map.offset.y=(1-m.map.repeat.y)/2
  const skyMesh=new T.Mesh(new T.CylinderGeometry(62,62,skyHeight,96,1,true),m)
  skyMesh.renderOrder=-30
  group.add(skyMesh)
  let lake
  if (url) {
    const map = new T.TextureLoader().load(url)
    map.colorSpace=T.SRGBColorSpace
    map.repeat.set(.50,.74);map.offset.set(0,.26)
    const mask=paper(256,256),img=mask.createImageData(256,256)
    for(let x=0;x<256;x++) for(let y=0;y<256;y++){
      const k=4*(x+y*256)
      img.data[k+1]=255*saturate(Math.min(x/38,(256-x)/57,y/40,(256-y)/27,(281-y-x*.33)/32))
      img.data[k+3]=255
    }
    mask.putImageData(img,0,0)
    const film=new T.MeshBasicMaterial({map,alphaMap:texture(mask,false),fog:false,transparent:true,depthWrite:false,toneMapped:false})
    const strip=new T.PlaneGeometry(51,42)
    // North is -Z. Plane front faces back towards the terrace.
    lake=new T.Mesh(strip,film)
    lake.position.set(-47,13,-23.8)
    lake.rotation.y=1.08
    lake.renderOrder=-28
    scene.add(lake)
  }
  return (cam, visible, alpha, tint,fieldDust)=>{
    if(cam)group.position.copy(cam.position)
    m.color.copy(tint)
    battleLight.value=fieldDust
    if(lake){lake.visible=visible&&alpha>.01;lake.material.opacity=alpha}
  }
}

// Static geometry shares one draw per surface family and zone. No material
// switches are needed for the original per-stone colour variations.
class Batch {
  constructor(parent,materials) {
    this.node=new T.Group()
    parent.add(this.node)
    this.materials=materials
    this.parts=new Map()
    this.hinge=0
    this.ranges=[]
  }
  face(vertices,shade,family='grit',uv=null) {
    if(!this.parts.has(family))this.parts.set(family,{p:[],uv:[],c:[]})
    const batch=this.parts.get(family), C=color(shade)
    if(this.hinge){
      const parts=batch.ranges??=[]
      let last=parts.at(-1)
      if(last?.hinge!==this.hinge||last.end!==batch.p.length){
        last={hinge:this.hinge,start:batch.p.length}
        parts.push(last)
      }
      last.end=batch.p.length+9*(vertices.length-2)
    }
    let a,b,s=1
    if(!uv){
      const [p,q,r]=vertices
      const x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2]
      const X=r[0]-p[0],Y=r[1]-p[1],Z=r[2]-p[2]
      const A=Math.abs(y*Z-z*Y),B=Math.abs(x*Z-z*X),D=Math.abs(x*Y-y*X)
      a=A>D?2:0;b=1
      if(B>Math.max(A,D)&&family!=='tile'){a=0;b=2}
      if(family==='tile'){a=A>D?2:0;b=A>D?0:2}
      s=family==='pave'?4.8:family==='tile'?2.1:family==='timber'?1.3:3.7
    }
    for(let i=2;i<vertices.length;i++)for(const j of [0,i-1,i]){
      const point=vertices[j]
      batch.p.push(...point)
      batch.c.push(C.r,C.g,C.b)
      if(uv) batch.uv.push(...uv[j])
      else batch.uv.push(point[a]/s,point[b]/s)
    }
  }
  box(x,y,z,w,h,d,v,f='grit') {
    const a=x-w/2,b=x+w/2,low=y-h/2,top=y+h/2,l=z-d/2,u=z+d/2
    const p=[[a,low,l],[a,low,u],[b,low,u],[b,low,l],[a,top,l],[a,top,u],[b,top,u],[b,top,l]]
    for(const face of [[4,5,6,7],[3,2,1,0],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]){
      this.face(face.map(i=>p[i]),v,f)
    }
  }
  rod(a,b,r,R,v,f='timber',sides=6) {
    const A=new T.Vector3(...a), B=new T.Vector3(...b)
    const axis=B.clone().sub(A).normalize()
    const right=axis.clone().cross(Math.abs(axis.y)<.9?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize()
    const up=axis.clone().cross(right)
    const u=[],v2=[]
    for(let i=0;i<sides;i++){
      const n=right.clone().multiplyScalar(cos(i*TAU/sides)).addScaledVector(up,sin(i*TAU/sides))
      u.push(A.clone().addScaledVector(n,r).toArray())
      v2.push(B.clone().addScaledVector(n,R).toArray())
    }
    for (let i=0;i<sides;i++) {
      const j=(i+1)%sides
      this.face([u[i],u[j],v2[j],v2[i]],v,f)
    }
    this.face(v2,v,f)
    this.face(u.reverse(),v,f)
  }
  finish() {
    for(const [key,data] of this.parts) {
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(data.p,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2))
      g.setAttribute('color',new T.Float32BufferAttribute(data.c,3))
      g.computeVertexNormals()
      const mesh=new T.Mesh(g,this.materials[key])
      if(data.ranges){
        const {position,normal}=g.attributes
        position.setUsage(T.DynamicDrawUsage)
        normal.setUsage(T.DynamicDrawUsage)
        for(const {hinge,start,end} of data.ranges){
          this.ranges.push({hinge,start,end,position,normal,
            p:position.array.slice(start,end),n:normal.array.slice(start,end)})
        }
        // The roof may pivot outside its initial bounds during the collapse.
        mesh.frustumCulled=false
      }
      this.node.add(mesh)
    }
    this.parts.clear()
  }
  // Move rigid pieces around their physical joints without splitting draws.
  pose(matrices){
    for(const {hinge,start,end,position,normal,p,n} of this.ranges){
      const m=matrices[hinge].elements,A=position.array,B=normal.array
      for(let j=start,i=0;j<end;j+=3,i+=3){
        for(let k=0;k<3;k++){
          A[j+k]=p[i]*m[k]+p[i+1]*m[k+4]+p[i+2]*m[k+8]+m[k+12]
          B[j+k]=n[i]*m[k]+n[i+1]*m[k+4]+n[i+2]*m[k+8]
        }
      }
      position.needsUpdate=normal.needsUpdate=true
    }
  }
}

const flatUV=[[0,0],[1,0],[1,1],[0,1]]
function materials() {
  const out={}
  const player={value:new T.Vector3(0,0,0)}, radius={value:0},pathRadius={value:0}
  const cut = shader=>{
    shader.uniforms.inkPlayer=player;shader.uniforms.inkRadius=radius
    shader.vertexShader='varying vec3 inkPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n inkPosition=(modelMatrix * vec4(transformed,1.)).xyz;')
    shader.fragmentShader='varying vec3 inkPosition;uniform vec3 inkPlayer; uniform float inkRadius;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      vec3 viewSegment = inkPlayer - cameraPosition;
      vec3 cameraToPoint = inkPosition - cameraPosition;
      float tInk = dot(cameraToPoint,viewSegment)/max(.01,dot(viewSegment,viewSegment));
      if (tInk<.9 && tInk>0. && inkPosition.y>inkPlayer.y-.97 &&
          length(cameraToPoint - viewSegment*tInk)<inkRadius*(1.35-.6*tInk)) discard;
    `)
  }
  for(const name of ['rock','pave','grit','tile','timber','leaf']) {
    const leaf=name==='leaf'
    const m=leaf
      ?new T.MeshBasicMaterial({map:pineSpray(),vertexColors:true,side:T.DoubleSide,alphaTest:.38})
      :new T.MeshLambertMaterial({map:wash(name),vertexColors:true,side:T.DoubleSide})
    if(name!=='pave') m.onBeforeCompile=cut
    out[name]=m
  }
  const c=paper(128,128)
  const shadow=c.createRadialGradient(64,64,0,64,64,64)
  shadow.addColorStop(0,'#18181282');shadow.addColorStop(.52,'#22252859');shadow.addColorStop(1,'#1d1c1500')
  c.fillStyle=shadow;c.fillRect(0,0,128,128)
  out.shadow=new T.MeshBasicMaterial({map:texture(c,false,true),depthWrite:false,transparent:true,side:T.DoubleSide,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1})
  out.shade=new T.MeshBasicMaterial({map:branchShade(),side:T.DoubleSide,vertexColors:true,transparent:true,depthWrite:false})
  out.shade.forceSinglePass=true
  out.shadow.forceSinglePass=true
  out.pathRadius=pathRadius
  out.update=(hero,enabled)=>{
    player.value.set(hero.x,hero.y+1,hero.z)
    radius.value=enabled?1.48:0
    pathRadius.value=enabled?.68:0
  }
  return out
}

// Sunlight filtered by a wind-shaped pine, baked once into a ground decal.
function branchShade(){
  const c=paper(512,512),r=generator(613)
  c.lineCap='round';c.strokeStyle=c.fillStyle='#313843'
  function fork(x,y,angle,len,width,depth){
    const xx=x+len*cos(angle),yy=y+len*sin(angle)
    c.lineWidth=width;c.globalAlpha=.23
    c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke()
    if(depth>0){
      for(let k of [-1,0,1])fork(xx,yy,angle+k*(.43+r()*.61),len*(.48+r()*.25),width*.57,depth-1)
    }else{
      for(let k=0;k<20;k++){
        c.globalAlpha=.024+r()*.058
        c.beginPath();c.ellipse(xx+r()*54-27,yy+r()*41-20,3+r()*13,2+r()*8,angle,0,TAU);c.fill()
      }
    }
  }
  fork(527,387,-2.81,156,22,4)
  fork(397,535,-1.52,174,18,3)
  const result=paper(512,512)
  result.filter='blur(2px)'
  result.drawImage(c.canvas,0,0)
  return texture(result,false,true)
}

function shade(b,x,y,z,w,d,side=1){
  const a=x+side*w*.5,l=x-side*w*.5,o=z+side*d*.5,v=z-side*d*.5
  b.face([[l,y+.006,o],[a,y+.006,o],[a,y+.006,v],[l,y+.006,v]],0xffffff,'shade',flatUV)
}

// A single canopy projection across the two flights, winding path and
// rock faces. The breaks in the pine shade stay registered across risers.
function trailMaterials(mat){
  const c=paper(512,1024),r=generator(914)
  c.fillStyle='white';c.fillRect(0,0,512,1024)
  const cast=(x,y,w,h,a,ink)=>{
    c.save();c.translate(x,y);c.rotate(a);c.scale(w,h)
    const g=c.createRadialGradient(0,0,.12,0,0,1)
    g.addColorStop(0,ink);g.addColorStop(1,'#28364600')
    c.fillStyle=g;c.fillRect(-1,-1,2,2)
    c.restore()
  }
  // The road disappears into a cool hollow beyond the woodcutter.
  cast(151,251,327,85,-.48,'#26394ea8')
  cast(249,555,318,241,.44,'#233445a4')
  cast(349,751,283,101,-.53,'#25343ea3')
  cast(110,866,266,58,-.31,'#23334082')
  const spray=mat.shade.map.image
  for(const [x,y,s,a] of [[378,103,278,-.51],[146,241,375,2.85],[393,336,350,-.37],
    [134,485,391,2.74],[369,563,356,.31],[190,663,339,-2.6],[315,805,355,-.81],[139,886,325,2.72]]){
    c.save();c.translate(x,y);c.rotate(a)
    c.drawImage(spray,-s*.65,-s*.57,s,s)
    c.drawImage(spray,-s*.65,-s*.57,s,s)
    for(let i=0;i<17;i++){
      cast((r()-.64)*s,(r()-.59)*s*.66,37+r()*62,11+r()*35,r()-.5,'#28354048')
    }
    c.restore()
  }
  const image=texture(c,false)
  const result={...mat}
  for(const key of ['pave','rock','grit','timber']){
    const m=result[key]=mat[key].clone()
    m.customProgramCacheKey=()=>'pineShade-'+key
    m.onBeforeCompile=shader=>{
      mat[key].onBeforeCompile(shader)
      // A wide cutaway exposes the hollow inside of the rock at the bend.
      // On this narrow path only clear the direct sightline to the torso.
      if(key!=='pave')shader.uniforms.inkRadius=mat.pathRadius
      shader.uniforms.pines={value:image}
      shader.vertexShader='varying vec3 trailPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ntrailPoint=position;')
      shader.fragmentShader='uniform sampler2D pines; varying vec3 trailPoint;\n'+
        shader.fragmentShader.replace('#include <color_fragment>',[
          '#include <color_fragment>',
          'float d=-trailPoint.z;',
          'float h=trailPoint.y-1.5*(clamp((d-6.)*.25,0.,1.)+clamp((d-23.)*.25,0.,1.));',
          'vec2 uvPine=vec2((trailPoint.x+.5)/12.,1.-(d-5.)/24.);',
          'float sun=texture2D(pines,uvPine+vec2(.038,.022)*h).r;',
          'float k=smoothstep(5.9,7.2,d)*(1.-smoothstep(26.,27.,d))*(1.-smoothstep(1.5,5.,h));',
          'vec3 light=mix(vec3(.34,.45,.57),vec3(1.27,1.15,1.06),smoothstep(.16,1.,sun));',
          key==='rock'?'light*=mix(.56,1.,smoothstep(.0,1.1,h));':'',
          'diffuseColor.rgb*=mix(vec3(1.),light,k);'
        ].join('\n'))
    }
  }
  return result
}

function oval(b,x,y,z,w,d) {
  b.face([[x-w,y+.009,z+d],[x+w,y+.009,z+d],[x+w,y+.009,z-d],[x-w,y+.009,z-d]],0xffffff,'shadow',flatUV)
}
function readModel(obj,mtl,batches) {
  const vertices=[null], colors={}
  let current,part='',mat=''
  for(const line of mtl.split(/\r?\n/)){
    const [token,key,g,b]=line.split(/\s+/)
    if(token==='newmtl')current=key
    if(token==='Kd') colors[current]=new T.Color(+key,+g,+b)
  }
  for(const line of obj.split(/\r?\n/)){
    if(!line) continue
    const [type,...items]=line.split(/\s+/)
    if(type==='v') vertices.push([+items[0],+items[2],-items[1]])
    if(type==='o') part=items[0]
    if(type==='usemtl') mat=items[0]
    if(type!=='f'||part.startsWith('C_Guard_')||part.endsWith('Pines')||part==='A_Roof')continue
    const family=mat.replace(/^D_/,'')
    if(part==='A_Edge'&&(family.startsWith('Pine')||family==='Wood')) continue
    const pos=items.map(i=>vertices[parseInt(i,10)])
    // The animated drinking pose carries its own west bench.
    if(part==='A_Seat'&&pos.every(v=>v[0]<.9))continue
    let k=part.split('_')[0],offset=null
    // Both flights must exist even when the distant stone terrace is culled.
    if(part==='A_UpperStair'||part==='B_In')k='AB'
    if(part==='A_Timber'){
      k='posts'
      const [x,,z]=pos[0]
      // Each original solid is either an anchored stone foot, a column,
      // a capital or the long lintel which carries the eaves.
      batches.posts.hinge=family==='Plinth'?0:
        pos.every(p=>p[1]===2.75||p[1]===3.01)?5:columnId(x,z)
    }
    if(part==='C_Door'){
      if(family==='Shadow')continue
      const left=pos[0][2]>-44
      k=left?'left':'right';offset=[-8.5,9,left?-42:-46]
    }
    if(part==='D_Censer'){k='burner';offset=[-23.5,9.96,-41.8]}
    if(part==='D_Pedestal')k='base'
    if(offset)for(const i in pos)pos[i]=pos[i].map((n,j)=>n-offset[j])
    if(part==='C_Door')for(const p of pos)if(Math.abs(p[2])>1.975)p[2]*=1.0105
    let map='grit'
    if(/^(Pave|PineShade|DeepShade)/.test(family))map='pave'
    if(/^(Rock|High)/.test(family))map='rock'
    if(/Wood|Chestnut|Red|Lacquer/.test(family))map='timber'
    if(/Roof|Tile/.test(family))map='tile'
    batches[k].face(pos,colors[mat],map)
  }
}

function rock(batch,r,x,y,z,a,h,d) {
  const n=7, rings=[]
  const drift=r()*.45-.22
  const around=Array.from({length:n},(_,i)=>TAU*(i+r()*.37)/n)
  const tone=new T.Color().lerpColors(color(0x68767a),color(0xb0aca2),r())
  for(let j=0;j<3;j++){
    const ring=[]
    for(let i=0;i<n;i++){
      const v=around[i]+j*.04
      const w=(j===0?1:j===1?.91:.61)*(.8+.28*r())
      ring.push([x+a*(cos(v)*w+drift*j), y+h*(j===0?-.14:j===1?.42+.2*r():.85+.15*r()), z+d*sin(v)*w])
    }
    rings.push(ring)
  }
  for(let i=0;i<n;i++){
    const l=(i+1)%n
    for(let j=0;j<2;j++){
      const s=rings[j],t=rings[j+1]
      batch.face([s[l],s[i],t[i]],scaled(tone,.85+r()*.3),'rock')
      batch.face([t[i],t[l],s[l]],scaled(tone,.8+r()*.35),'rock')
    }
    batch.face([rings[2][l],rings[2][i],[x+drift*a*2,y+h,z]],scaled(tone,1.26),'rock')
  }
}
function tuft(batch,r,x,y,z,size) {
  for(let k=0;k<14;k++) {
    const a=r()*TAU, l=(r()*.53+.35)*size, w=.038*size
    const px=x+w*(r()-.5)*7,pz=z+w*(r()-.5)*7
    const v=r()>.44?0xbfa569:0x7e875c
    const A=[px+w*cos(a),y,pz-w*sin(a)],B=[px-w*cos(a),y,pz+w*sin(a)]
    const C=[px+l*.32*sin(a),y+l*.65,pz+l*.32*cos(a)]
    const D=[C[0]+w*cos(a),C[1],C[2]-w*sin(a)]
    batch.face([A,B,C,D],v)
    batch.face([D,C,[px+l*.8*sin(a),y+l*.85,pz+l*.8*cos(a)]],scaled(v,1.19))
  }
}
function crown(b,r,x,y,z,s,c) {
  for(let k=0;k<10;k++){
    const a=r()*TAU, w=s*(.44+.54*r()), h=w*(.25+r()*.2)
    const u=x+s*(r()-.5)*1.4,v=y+s*(r()-.5)*.42,t=z+s*(r()-.5)*1.2
    const ax=cos(a)*w,az=sin(a)*w, tilt=r()*.82,dx=sin(a)*tilt*h,dz=-cos(a)*tilt*h
    b.face([[u-ax-dx,v-h,t-az-dz],[u+ax-dx,v-h,t+az-dz],[u+ax+dx,v+h,t+az+dz],[u-ax+dx,v+h,t-az+dz]],
      scaled(c,.84+r()*.48),'leaf',flatUV)
  }
}
function pine(b,r,x,y,z,s,lean=0,autumn=false) {
  const warm=autumn?0xd7b467:0x719080, dark=autumn?0xab8039:0x34534e
  const p=(u,h,v)=>[x+s*(u+lean*h),y+s*h,z+s*v]
  const trunk=[p(0,-.2,0),p(.15,1.4,.13),p(-.2,2.65,.18),p(.15,3.45,-.18),p(-.22,4.1,.12),p(.15,4.54,.1)]
  const wood=0x635046
  for(let k=1;k<trunk.length;k++)b.rod(trunk[k-1],trunk[k],s*(.28-k*.042),s*(.24-k*.042),wood)
  for(let k=0;k<5;k++){
    const a=TAU*k/5
    b.rod(p(0,.42,0),p(.66*sin(a),.02,.48*cos(a)),.14*s,.035*s,wood)
  }
  for(let k=0;k<9;k++){
    const a=k*2.37,v=2.3+k*.26,l=2.1-k*.143
    const base=trunk[Math.min(4,2+(k/3|0))]
    const elbow=p(.52*l*cos(a),v-.16,.52*l*sin(a))
    const end=p(l*cos(a),v+.24,l*sin(a))
    b.rod(base,elbow,.083*s,.057*s,wood,'timber',5)
    b.rod(elbow,end,.06*s,.023*s,wood,'timber',5)
    const twig=p(l*.84*cos(a+.53),v+.32,l*.84*sin(a+.53))
    b.rod(elbow,twig,.04*s,.014*s,wood,'timber',4)
    const shade=new T.Color().lerpColors(color(dark),color(warm),k/11+.17*r())
    crown(b,r,...end,s*(.72+.4*r()),shade)
    crown(b,r,...twig,s*.68,shade)
  }
}

// Raised eave corners follow the ridge. Joists and braces are separate
// silhouettes, so that a low camera can read the roof from underneath too.
const columnId=(x,z)=>1+(x>2?1:0)+(z<-4?2:0)
function pavilion(roof,posts,b,r) {
  // The painted shadow follows the same late-morning light as the tile ridges.
  const dark=paper(512,512)
  dark.beginPath()
  dark.moveTo(20,70)
  dark.lineTo(429,23);dark.lineTo(497,430);dark.lineTo(92,493);dark.closePath()
  dark.fillStyle='#32384549';dark.fill()
  const soft=paper(512,512)
  soft.filter='blur(5px)';soft.drawImage(dark.canvas,0,0)
  b.materials.eaves=new T.MeshBasicMaterial({map:texture(soft,false,true),transparent:true,depthWrite:false,side:T.DoubleSide})
  b.materials.eaves.forceSinglePass=true
  b.face([[.11,.007,-.88],[6.05,.007,-.88],[6.05,.007,-5.99],[.11,.007,-5.99]],0xffffff,'eaves',flatUV)
  const tile=0x65717a,cap=0x98a1a1,bracket=0x8c533e
  const profile=(side,t,k)=>{
    const width=mix(2.72,.48,t), depth=mix(2.72,.02,t)
    const x=side%2===0 ? width*k : depth
    const z=side%2===0 ? depth : width*k
    const h=.11+1.54*(t*.5+.5*t*t)+.46*(1-t)**2*k**6
    return [(side>=2?-1:1)*x,h,(side>=2?-1:1)*z]
  }
  for(let side=0;side<4;side++){
    roof.hinge=side+1
    // End gables meet the same short, east-west ridge as the long slopes.
    const point=(t,k)=>{
      const p=profile(side,t,k)
      if(side%2){p[0]=Math.sign(p[0])*mix(2.72,.48,t);p[2]=Math.sign(p[2])*Math.abs(k)*mix(2.72,.02,t)}
      return p
    }
    for(let i=0;i<24;i++){
      const k=i/12-1,l=k+1/12
      for(let j=0;j<4;j++){
        const t=j/4,q=t+.25,A=point(t,k),B=point(t,l),C=point(q,l),D=point(q,k)
        roof.face([A,B,C,D],scaled(tile,.87+r()*.3),'tile')
        roof.rod(A,D,.025,.021,scaled(cap,.9),'grit',4)
      }
      const a=point(0,k),c=point(0,l)
      roof.rod(a,c,.079,.079,cap,'grit')
      roof.rod([a[0],a[1]-.126,a[2]],[c[0],c[1]-.126,c[2]],.095,.095,bracket)
      if(i%2===0)roof.rod([a[0],a[1]-.13,a[2]],[a[0]*.54,.43,a[2]*.54],.051,.073,0x675041)
    }
    for(let j=0;j<4;j++)roof.rod(point(j/4,-1),point(j/4+.25,-1),.086,.07,0x8e9998,'grit')
    const pt=point(0,-1)
    roof.rod(pt,[pt[0]*1.04,pt[1]+.29,pt[2]*1.04],.094,.045,cap,'grit')
  }
  roof.hinge=5
  roof.rod([-.63,1.67,0],[.63,1.67,0],.135,.135,cap,'grit',8)
  for(let i of [-1,1]){
    roof.rod([i*.53,1.64,0],[i*.68,1.91,0],.126,.091,cap,'grit',8)
    roof.rod([i*.68,1.91,0],[i*.52,1.99,0],.093,.034,cap,'grit',8)
    for(let j of [-1,1]){
      const x=2+1.8*i,z=-4+1.8*j
      posts.hinge=columnId(x,z)
      posts.rod([x,.18,z],[x,.25,z],.149,.14,0xbd9e6c,'grit',12)
      for (let k=0;k<3;k++) {
        const w=.56+k*.19
        posts.box(x,2.62+k*.185,z,w,.12,.23,k===1?0x795644:bracket,'timber')
        posts.box(x,2.68+k*.185,z,.24,.13,w,bracket,'timber')
      }
      posts.rod([x,2.26,z],[x-i*.57,2.8,z],.075,.1,bracket)
      posts.rod([x,2.26,z],[x,2.8,z-j*.57],.075,.1,bracket)
      oval(b,x,0,z,.54,.54)
    }
  }
  oval(b,3.5,0,-3.87,.7,1.66)
  oval(b,2.05,0,-5.48,1.82,.61)
}

function pavilionMotion(roof,posts,eaves){
  const hinges=Array.from({length:6},()=>new T.Matrix4())
  const euler=new T.Euler()
  const transform=(id,rx,ry,rz,x,y,z)=>{
    const m=hinges[id]
    m.makeRotationFromEuler(euler.set(rx,ry,rz,'YXZ'))
    return m.setPosition(x,y,z)
  }
  const pivot=new T.Matrix4()
  let previous=-1
  return broken=>{
    if(broken===previous)return
    previous=broken
    const b=broken
    // The two supports nearest the strike buckle first. The lintel tilts
    // toward the terrace while the far corners are still carrying its weight.
    const near=saturate(b/.79)**.87,far=saturate((b-.19)/.75)**1.27
    const recoil=Math.sin(PI*saturate((b-.94)/.06))
    const lip=cos(near*1.51),back=cos(far*1.48)
    const pitch=(back-lip)*.62+b*.05
    const level=.24+1.32*(lip+back)+.056*recoil
    for(let i=0;i<4;i++){
      const x=i%2?3.8:.2,z=i<2?-2.2:-5.8
      const t=i<2?near:far
      transform(i+1,i<2?-1.51*t:1.48*t,(i%2?-.19:.19)*t,.095*t,x,.17,z)
        .multiply(pivot.makeTranslation(-x,-.17,-z))
    }
    transform(5,pitch,.11*b,.065*b,2+.12*b,level,-4-.62*b)
      .multiply(pivot.makeTranslation(-2,-2.88,4))
    posts.pose(hinges)
    // Crack the hips apart, then let the ridge drop through the gap.
    const k=saturate((b-.48)/.51)
    transform(1,.042*k,-.12*k,.19*k,-.09*k,-.21*k,.23*k)
    transform(2,-.05*k,-.025*k,-.19*k,.16*k,-.12*k,-.08*k)
    transform(3,-.14*k,.08*k,.043*k,.08*k,-.13*k,-.22*k)
    transform(4,-.014*k,.13*k,.117*k,-.16*k,-.085*k,.02*k)
    transform(5,.45*k,.28*k,.23*k,-.19*k,-.63*k,-.58*k)
    roof.pose(hinges)
    roof.node.rotation.set(pitch,.11*b,.065*b)
    roof.node.position.set(2-.04*b,level+.26,-4-.84*b)
    eaves.opacity=1-.38*b
  }
}

// Fit the stone to the surveyed edges, including the changing width at
// the bend. The large faces lean uphill and break into plates at the foot.
const songTrail=[[10,6,3],[12,5.3,3.6],[14,4.15,3.3],[16,4.35,3],[18,5.15,2.75],[20,5.85,2.5],[21,6,2.5],[23,6,3]]
function trailEdge(d,side){
  let i=1
  while(i<songTrail.length-1&&songTrail[i][0]<d)i++
  const l=songTrail[i-1],h=songTrail[i],f=saturate((d-l[0])/(h[0]-l[0]))
  return mix(l[1]+side*l[2]/2,h[1]+side*h[2]/2,f)
}
function ledge(b,r,d,y,side,span,h,reach){
  const tones=side===1?[0x827f74,0x948d80,0xb1aca2]:[0x596469,0x707b7a,0x878f8d]
  const point=(u,v,w)=>{
    const t=d+u*span
    return [trailEdge(t,side)+side*w,y+v*h,-t]
  }
  const tilt=(r()-.5)*.51
  const edges=[]
  const scratches=generator(Math.floor(d*1041))
  function seam(a,tip,edge,light){
    // Three points on one facet, with a narrow wedge of dry ink.
    const p=(u,v)=>a.map((q,i)=>q+(tip[i]-q)*u+(edge[i]-q)*v-(i===0?side*.004:0))
    const start=scratches()*.44,t=scratches()*.33
    const w=.006+scratches()*.033
    const end=1-t-.04*scratches()
    b.face([p(start,t),p(start+.05,t+w),p(end,t)],light?0xb2ae99:0x524f47,'rock')
  }
  for(const u of [-1,-.61,-.14,.42,.8,1]){
    const lip=.69+u*tilt*.75+r()*.22
    const w=.53*Math.abs(u)**3-reach
    edges.push([
      point(u,-.17,w+.04*r()),
      point(u+.08*r(),.24+u*.13+.11*r(),w-.03*r()),
      point(u-tilt*.73,lip,w+.09+.23*r()),
      point(u-tilt,lip+.11+.19*r(),w+.62+.23*r()),
      point(u-tilt,lip+.04,w+1.85)
    ])
  }
  for(let i=1;i<edges.length;i++){
    const l=edges[i-1],q=edges[i]
    for(let k=0;k<4;k++){
      const c=k>1?0xb1b1a3:tones[(r()*3)|0]
      b.face([l[k],q[k],l[k+1]],scaled(c,.83+.39*r()),'rock')
      b.face([q[k],q[k+1],l[k+1]],scaled(c,.78+.42*r()),'rock')
      if(k<2){
        seam(l[k],l[k+1],q[k],false)
        if(scratches()<.72)seam(q[k+1],q[k],l[k+1],side>0)
      }
    }
  }
  for(const e of [edges[0],edges.at(-1)])b.face(e,tones[0],'rock')
}
function trailDetails(b){
  const r=generator(1747)
  for(const side of [-1,1]){
    for(const [d,h,w] of [[7.34,1.94,1.61],[9.47,1.76,1.3],[11.53,1.53,1.39],
      [13.94,3.27,1.71],[16.27,2.38,1.49],[18.42,3.28,1.68],[20.69,2.83,1.74],
      [22.57,3.69,1.46],[24.77,3.65,1.68],[26.6,2.15,1.05]]){
      const height=h*(side<0&&d<16?.62:.8+r()*.43)
      const base=1.5*saturate((d-w-6)/4)+1.5*saturate((d-w-23)/4)
      ledge(b,r,d,base-.08,side,w,height,.085+r()*.105)
    }
  }
  // The inner shoulder catches the long sightline from the pavilion.
  // Keep the root below the high lip, well beyond the passing lane.
  ledge(b,r,14.04,1.42,1,1.01,3.73,.29)
  ledge(b,r,19.64,1.41,-1,1.31,4.12,.23)
  for(let i=0;i<124;i++){
    const d=6.02+r()*20.95,side=i%2===0?-1:1
    const x=trailEdge(d,side)-side*(.14+.18*r())
    const y=.15*Math.ceil((Math.min(4,d-6)+Math.max(0,d-23))/.4)
    const s=.064+.16*r()
    rock(b,r,x,y-.048,-d,s,.07+.14*r(),s*1.44)
    if(i%3===0)tuft(b,r,x,y,-d,.22+.41*r())
    if(i%4===0)crown(b,r,x,y+.064,-d,.17+r()*.25,i%8?0x828863:0xa18b57)
  }
  for(const [d,side,h] of [[8.75,-1,1.23],[10.93,1,1.89],[12.56,-1,2.29],[14.4,1,3.89],
    [16.21,-1,2.05],[18.51,1,2.73],[20.66,-1,2.25],[23.23,1,2.67],[25.11,-1,3.22]]){
    const root=[trailEdge(d,side)+side*.23,h-.34,-d]
    for(let i=0;i<4;i++){
      const t=d+r()*1.43-.71
      const x=trailEdge(t,side)+side*(r()*.26-.11),tip=[x,h+r()*.29,-t]
      const elbow=[x-side*.067,tip[1]-.16,mix(-d,-t,.69)]
      b.rod(root,elbow,.031,.016,0x62513c,'timber',4)
      b.rod(elbow,tip,.017,.005,0x716246,'timber',4)
      crown(b,r,...tip,.23+.34*r(),i===3?0xb29a56:i===2?0x727d62:0x4b645a)
    }
  }
  // Chips and dark seams ground the cut edges of the pale limestone.
  for(const [start,base] of [[6,0],[23,1.5]]){
    for(let i=0;i<10;i++){
      const y=base+.15*(i+1),z=-start-i*.4
      for(const side of [-1,1]){
        const x=6+side*1.54
        b.box(x,y-.27,z-.19,.39,.57,.4,0x938e80,'rock')
        oval(b,x,y,z-.2,.53+r()*.36,.29)
      }
      b.box(6,y-.019,z-.007,3.01,.039,.023,scaled(0xe1d3bf,.87+.18*r()))
      b.box(6,y-.141,z+.0015,3,.019,.004,0x90867a)
      const x=5.24+1.52*r()
      b.face([[x,y+.002,z],[x+.013,y+.002,z],[x+.021,y+.002,z-.4],[x+.013,y+.002,z-.4]],0xaba08c)
    }
  }
}

function landscape(z,r) {
  const {A,AB,B,BC,C,D}=z
  shade(A,3.57,0,1.2,7.8,7.3)
  shade(A,-3.67,0,-2.22,6.6,7.48,-1)
  shade(B,6.14,3,-32,8.25,10,-1)
  shade(B,12.97,3,-32,6.05,10)
  shade(C,-5.47,9,-47.2,5.7,7.4,-1)
  shade(D,-19.12,9,-49,9.4,7.97,-1)
  shade(D,-27.14,9,-38.44,10.62,6.8)
  pine(A,r,-8,-2.26,-3.68,.83,-.21)
  pine(A,r,8.95,1.4,-6.36,1.6,-.27)
  pine(A,r,3.32,1.5,-9.45,.97,-.18)
  for(let i=0;i<44;i++){
    const x=-6.8+14.29*r(),k=i%3
    const a=k===0?-7.5-r()*.87:k===1?7.87+r()*1.3:x
    const d=k<2?r()*10-5:-6.5-r()*1.3
    if(k===2&&a>=4)continue
    rock(A,r,a,-2.3,d,.6+r(),k===0?2+r():k===1?2.8+2*r():2.4+r(),.8+r())
    tuft(A,r,k===0?-6.62:k===1?7.35:a,0,k<2?d:-5.85,.3+r()*.54)
  }
  for(let i=0;i<22;i++){
    const x=i%2===0?4.43:7.57,d=6+r()*3.9
    const y=(Math.floor((d-6)/.4)+1)*.15
    tuft(AB,r,x,y,-d,r()*.5+.2)
    rock(AB,r,x,y-.29,-d,.22,.37+r()*.32,.37)
  }
  // Place contact shadows on horizontal stones, with patches of scattered light.
  for(let j=0;j<9;j++)oval(A,6.65+r(),0,-j*.6,1+r(),.3+r()*.73)
  for(let i=0;i<12;i++)oval(A,-6.5+r()*.65,0,4.45-r()*9,1.12,.25+r()*.89)
  const trail=songTrail
  trailDetails(AB)
  for(let i=1;i<trail.length;i++){
    const lower=trail[i-1],upper=trail[i]
    for(let n=0;n<6;n++){
      const f=n/6,d=mix(lower[0],upper[0],f)
      for(let k of [-1,1]){
        const x=mix(lower[1],upper[1],f)+k*mix(lower[2],upper[2],f)/2
        const slab=.5+.5*cos(4.35*d+k)
        rock(AB,r,x+k*.26,1.31,-d,.47,.43+r()*(.65+slab*1.31),.6)
        tuft(AB,r,x-k*.09,1.5,-d,.29+r()*.5)
        if(r()>.57)oval(AB,x,1.5,-d,.6+r(),.3+r()*.6)
      }
    }
  }
  for(const tree of [[.6,.1,-12.6,1.06,.13],[7.1,3,-14.4,.87,-.17],[1.66,2.2,-15.1,.82,-.1],
    [3.23,3.37,-19.2,1.31,.09],[8.32,5.27,-21,1.29,-.21],[2.35,4.7,-25,1.45,.23]])pine(AB,r,...tree)
  for(const tree of [[4.5,3,-35.1,1.4,-.1],[11.8,3,-36.4,1.08,-.2],[15.88,3,-35.6,1.15,-.14],
    [2.5,6.14,-28,1.5,.28],[16.88,6.5,-31,1.52,-.17]])pine(B,r,...tree)
  oval(B,4.52,3,-35.1,1.16,1.06)
  oval(B,6,3,-35.5,.81,.73)
  oval(B,11.8,3,-36.4,1.03,1.11)
  for(let i=0;i<66;i++){
    const k=i%3,x=k===0?1.7:k===1?16.4:2+r()*10.3, d=k<2?27+r()*10:37.18
    rock(B,r,x,2.95,-d,.76+r()*.64,1+r()**2*7,.66+r()*.62)
    tuft(B,r,x+(k===0?1:k===1?-1:0),3,-d+(k===2?.87:0),.52+r()*.62)
    oval(B,x,3,-d,1.2+r()*.8,1.4+r())
    if(i%3)rock(B,r,x,7,-d,1+r()*.79,2.6+r()*4,1+r()*.83)
  }
  // Extend outcrops off the edge of the original blocking solids.
  for(let i=0;i<14;i++) {
    const a=r()*11+3
    rock(B,r,a,7,-38.1,2.2,r()*4+5,1.58)
    rock(BC,r,16.85,2.1,-37-i/2,1,1+r()*5,1)
  }
  for(let s of [-1,1]){
    for(let j=0;j<9;j++) {
      const x=5.5-j
      rock(C,r,x,5.8,-44+s*5.63,1.53,2+r()*2.6,1.32)
      tuft(C,r,x,6.15+j*.37,-44+s*4.45,.6+r())
      if(j%3===0)pine(C,r,x,7.66,-44+s*6.62,.89+r()*.42,-.12,j===3)
    }
    for(let x of [-15.5,-27.38,-35,-41,-53.5]){
      pine(D,r,x,9,-44+s*(x===-15.5?11:9.89),1.6+r()*.55,.14,x===-27.38)
    }
    for(let j=0;j<10;j++){
      const x=-13.32-j*1.97,k=-44+s*8.9
      oval(D,x,9,k,.82+r(),.99+r())
      if((s===1&&x<-19)||(s===-1&&x>-24)){
        tuft(D,r,x,9,k,.38+r()*.42)
        rock(D,r,x,9,k,.24,.14,.23)
      }
    }
  }
  for(let j=0;j<17;j++){
    let x=2.6+r()*9.3
    if(Math.abs(x-6)<1.2)x+=1.8
    const d=-35.89+r()*.48
    rock(B,r,x,2.95,d,.63+r()*.65,.35+r()**2*2.16,.63+r()*.34)
    tuft(B,r,x,3,d+.69,.36+r()*.6)
    if(j%3===0)crown(B,r,x,3.57,d+.23,.55,0x8e9361)
    oval(B,x,3,d,1.18,1.33)
  }
  for(let j=0;j<14;j++){
    const x=7.36+r()*.57,d=4.4-j*.7
    rock(A,r,x,-.3,d,.39+r()*.67,.51+r()**2*2.42,.7+r()*.48)
    if(j%3===0)crown(A,r,x,.47,d,.66,0x9b9257)
  }
  for(let j=0;j<23;j++) {
    const x=-5+r()*9,d=r()*4
    const a=r()*TAU,w=.027+r()*.076
    A.face([[x,.007,d],[x+w*sin(a),.007,d+w*cos(a)],[x+w*cos(a)*.4,.007,d-w*sin(a)*.4]],
        pickLeaf(r))
  }
  pine(A,r,9.41,1.6,-1.2,1.32,-.13)
  pine(A,r,10.2,1.3,2.71,1.26,-.2,true)
}

function pickLeaf(r){return r()<.53?0xc59759:0x9d8463}

function plaque(batch,label,x,y,z,w,h,name,background='#392e29',ink='#ebc783'){
  const c=paper(384,128)
  c.fillStyle=background;c.fillRect(0,0,384,128)
  c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(6,6,372,116)
  c.fillStyle=ink;c.font='bold 85px "KaiTi", "STKaiti", "Noto Serif CJK SC", serif'
  c.textBaseline='middle';c.textAlign='center';c.fillText(label,192,68,350)
  batch.materials[name]=new T.MeshBasicMaterial({map:texture(c,false,true),side:T.DoubleSide})
  batch.face([[x,y-h/2,z+w/2],[x,y-h/2,z-w/2],[x,y+h/2,z-w/2],[x,y+h/2,z+w/2]],0xffffff,name,flatUV)
}

function detail(z,r) {
  const {C,D,burner,left,right}=z
  plaque(C,'寺 殊 文',-8.18,13.62,-44,2.63,.79,'gate')
  plaque(D,'殿 寶 雄 大',-59.06,17.92,-44,2.47,.91,'distant')
  for(let s of [-1,1]){
    const leaf=s===1?left:right
    for(let j=0;j<5;j++)leaf.box(.003,2.1,s*(-.2-j*.4),.012,4.18,.018,0x5b2e22)
    const u=-s*1.6
    leaf.rod([0,1.87,u],[.095,1.87,u],.17,.12,0xbd8f51,'grit',10)
    for(let i=0;i<14;i++){
      const v=t=>[.117,1.68+.173*cos(t),u+.173*sin(t)]
      leaf.rod(v(TAU*i/14),v(TAU*(i+1)/14),.028,.028,0xa07942,'grit',5)
    }
    for(let j=0;j<12;j++){
      const d=-44+s*(2.4+j*.379)
      C.rod([-8.36,13.91,d],[-7.57,14.24,d],.07,.086,0x764337)
    }
    for(let j=0;j<6;j++)oval(C,-7.7,9,-44+s*(.47+j*1.18),1.74,1.15)
    for(let j=0;j<5;j++)oval(D,-32.2,9,-44+s*(2.67+j*1.32),1.88,1.58)
  }
  for(let i=0;i<40;i++){
    const a=i*TAU/40
    const x=.691*cos(a),t=.691*sin(a)
    burner.rod([x,.126,t],[x*1.05,.126,t*1.05],.033,.019,0xad8251,'grit',5)
  }
  oval(D,-23.5,9,-41.8,1.84,1.49)
}

function battlefield(b,r){
  const earth=0xb88a65,wood=0x603f2b
  // UV.x is the distance from the mast, and UV.y runs down the cloth.
  // A single uniform keeps every banner and its torn ends on simulation time.
  const gust={value:0}
  const cloth=b.materials.cloth=new T.MeshLambertMaterial({
    side:T.DoubleSide,map:b.materials.timber.map,vertexColors:true
  })
  cloth.onBeforeCompile=shader=>{
    shader.uniforms.gust=gust
    shader.vertexShader='uniform float gust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=position.x*.49+position.z*.21-uv.x*8.3+gust;
      float ripple=uv.x*(.196*sin(phase)+.084*sin(1.8*phase+uv.y*2.));
      transformed.xz+=ripple*vec2(.75,.66);
      transformed.y+=uv.x*(.075*sin(phase-.34)+.08*cos(phase*1.52+uv.y));
    `)
  }
  b.box(-23,8.88,-44,114,.24,100,earth,'rock')
  for(let i=0;i<148;i++){
    const a=TAU*i/148,d=16+r()*9,x=-23+d*cos(a),z=-44+d*sin(a)
    if(i%3===0)rock(b,r,x+5*cos(a),8.7,z+5*sin(a),3+r()*5,1+r()*2.6,3+r()*5)
    if(i%6===0){
      const h=3.7+r()*2.9
      const u=x-4*cos(a),v=z-4*sin(a)
      b.rod([u,8.97,v],[u-.32,9+h,v],.09,.046,wood)
      b.rod([u-.32,9+h,v],[u-.34,9.39+h,v],.095,.003,0x786b54,'grit')
      const tone=i%4===0?0x982e21:0x4a2927
      const point=([j,t])=>[u-.31-j*.175,8.83+h-j*.061-t+sin(j*.87)*.055,v+sin(j*1.1)*.14+j*.198]
      const panel=(points,shade)=>b.face(points.map(point),shade,'cloth',points.map(([j,t])=>[j*.1,t/1.3]))
      for(let j=0;j<10;j++){
        for(const [lo,hi,v] of [[0,.13,tone],[.13,.21,0xc7a363],[.21,1.3,tone]]){
          panel([[j,lo],[j,hi],[j+1,hi],[j+1,lo]],v)
        }
      }
      for(let q=0;q<6;q++)panel([[10,q*.21],[10,q*.21+.19],[12+r()*2,q*.21+.1]],tone)
    }
    if(i%2===1) {
      const m=13+r()*3,xx=-23+m*cos(a),zz=-44+m*sin(a)
      b.rod([xx,8.81,zz-1.03],[xx+.4,10.48,zz+1.03],.16,.046,wood)
      b.rod([xx,8.81,zz+1.03],[xx-.4,10.48,zz-1.03],.16,.046,wood)
      oval(b,xx,9,zz,1.47,1.12)
    }
  }
  for(let i=0;i<130;i++){
    const a=r()*TAU,d=7+r()*12,x=-23+d*cos(a),z=-44+d*sin(a)
    if(i%2===0)tuft(b,r,x,9,z,.42+r()*.26)
    else rock(b,r,x,9,z,r()*.37,.08+r()*.12,r()*.3)
  }
  return gust
}
function stallDecor(b,r,x,z,sign){
  const c=paper(192,384)
  c.fillStyle='#933f30';c.fillRect(0,0,192,384)
  c.strokeStyle='#e3c083';c.lineWidth=4;c.strokeRect(8,8,176,368)
  c.textAlign='center';c.textBaseline='middle'
  c.fillStyle='#f2d69e';c.font='bold 123px "KaiTi", "STKaiti", "Noto Serif CJK SC", serif'
  for(const [i,letter] of [...sign].entries())c.fillText(letter,96,108+i*169,157)
  const mode='stall'+sign
  b.materials[mode]=new T.MeshBasicMaterial({side:T.DoubleSide,map:texture(c,false,true)})
  b.face([[x+.344,9.86,z],[x-.344,9.86,z],[x-.344,11.13,z],[x+.344,11.13,z]],0xffffff,mode,flatUV)
  b.box(x,11.14,z,.84,.055,.07,0x593424)
  b.box(x,9.84,z,.76,.05,.054,0x593424)
  for(let s of [-1,1]){
    b.rod([x+s*.321,11.16,z],[x+s*.321,11.93,z],.012,.012,0x84543a)
    b.rod([x+s*.321,9.86,z],[x+s*.321,9.69,z],.018,.04,0xc0863c)
  }
  const v=z+.13
  b.box(x-1.47,10.69,v,2.43,1.16,.15,0x573d32)
  for(let k=0;k<10;k++)b.box(x-2.59+k*.25,10.69,v-.092,.06,1.14,.038,0x9b7045)
  for(let k=0;k<4;k++)b.box(x-1.47,10.13+k*.37,v-.11,2.4,.038,.045,0x855437)
  for(let k=0;k<6;k++){
    const xx=x+k*.32-2.52,d=z+.41
    b.rod([xx,10.8,d],[xx,11.7,d],.011,.011,0x8f734c)
    for(let i=0;i<9;i++){
      const u=xx+.038*sin(i*2.8),t=10.72+.056*i
      b.rod([u,t,d],[u-.025,t+.082,d],.021,.065,pickLeaf(r),'timber',6)
    }
  }
}
function populateMarket(b,r){
  b.box(-23,8.9,-44,70,.2,70,0xd1c3ac,'pave')
  const wood=0x764931
  for(let s of [-1,1]){
    for(let j=0;j<5;j++){
      const x=-37+j*7,z=-44+s*8.14,h=4.5+r()*2
      b.box(x,9+h*.5,z,6.72,h,4.2,0xdbc3a6)
      for(let k=0;k<4;k++){
        const d=x-3.15+k*2.1
        b.box(d,9+h*.5,z-s*2.15,.145,h,.18,wood,'timber')
        if(k!==3)b.box(d+1.05,9+h-.96,z-s*2.12,1.55,1.26,.12,0x52382b)
      }
      b.box(x,11.87,z-s*2.15,6.93,.2,.26,wood)
      for(let g of [-1,1]){
        b.face([[x-3.6,9+h,z-g*2.66],[x+3.6,9+h,z-g*2.66],[x+3.6,10.36+h,z],[x-3.6,10.36+h,z]],0x566366,'tile')
      }
      const t=j%3===0?0x985c45:j%3===1?0x596b6d:0xbd965d
      b.face([[x-3.2,11.93,z-s*2.28],[x+3.2,11.93,z-s*2.28],[x+3.2,11.32,z-s*4.24],[x-3.2,11.32,z-s*4.24]],t,'timber')
      b.box(x,11.21,z-s*4.2,6.4,.23,.06,t)
      for(let dx of [-3.13,3.13])b.rod([x+dx,9,z-s*4.21],[x+dx,11.42,z-s*4.21],.062,.058,wood)
      b.box(x,9.76,z-s*3.24,4.26,.17,1.4,wood)
      for(let dx of [-1.82,1.82])b.box(x+dx,9.36,z-s*3.24,.18,.72,1.15,wood)
      oval(b,x,9,z-s*3.13,3.71,2.21)
      for(let q=0;q<6;q++){
        const u=x+q*.63-1.61,w=z-s*3.26
        b.rod([u,9.84,w],[u,10.02,w],.19,.28,0x97603a,'timber',9)
        b.rod([u,10.025,w],[u,10.064,w],.265,.225,0xb28c62,'grit',10)
        for(let i=0;i<11;i++){
          const a=i*2.4,v=i*.017,h=10.12-v*.35
          const xx=u+v*cos(a),zz=w+v*sin(a)
          const tone=scaled(q%3===0?0xb84c31:q%3===1?0x929344:0xc18949,.72+r()*.46)
          b.rod([xx,h-.04,zz],[xx,h+.024,zz],.051,.069,tone,'grit',5)
          b.rod([xx,h+.024,zz],[xx,h+.076,zz],.069,.029,tone,'grit',5)
        }
      }
    }
  }
  const x=-31
  b.box(x,11.5,-44,4,5,7.9,0xccb79a)
  b.box(x+2,11,-44,.14,4,6.18,0x533530)
  b.box(x+2.4,13.65,-44,1.67,.39,8.76,0x4c585b,'tile')
  for(let i=-3;i<=3;i++)b.box(x+2.11,11,-44+i,.2,4,.17,wood,'timber')
  b.box(x+2.27,12.89,-44,.15,1.15,3.59,0xb28750)
  plaque(b,'鋪肉記鄭',x+2.38,12.9,-44,3.39,1,'butcher')
  b.box(x+3,9.43,-44,1.19,.86,6.14,wood,'timber')
  stallDecor(b,r,-19.32,-38.39,'菜市')
  stallDecor(b,r,-26.93,-38.39,'茶湯')
  shade(b,-22,9,-41.1,7.12,7)
}

// Rock the bronze casting on its actual feet. The stone plinth stays still.
function censerMotion(node,plinth,grit) {
  const body=node.children.find(mesh=>mesh.material===grit)
  const bronze=new T.MeshPhongMaterial({
    map:grit.map,vertexColors:true,side:T.DoubleSide,specular:0x826745,shininess:26
  })
  const strike={value:new T.Vector4(0,0,0,0)}
  bronze.onBeforeCompile=shader=>{
    grit.onBeforeCompile(shader)
    shader.uniforms.censerHit=strike
    shader.vertexShader='varying vec3 bronzePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n bronzePoint=position;')
    shader.fragmentShader='varying vec3 bronzePoint; uniform vec4 censerHit;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float impact=1.-smoothstep(.025,.46,length(bronzePoint-censerHit.xyz));
      float lip=1.-smoothstep(.02,.10,abs(bronzePoint.y-.52));
      outgoingLight+=vec3(.68,.385,.122)*censerHit.w*(.78*impact+.18*lip);
      #include <opaque_fragment>
    `)
  }
  body.material=bronze
  // Shade the stone under the bowl and each foot in the moving casting's
  // coordinates. As a foot lifts, its contact shadow fades off the stone.
  for(const mesh of plinth.children){
    const stone=mesh.material
    mesh.material=stone.clone()
    mesh.material.onBeforeCompile=shader=>{
      stone.onBeforeCompile(shader)
      shader.uniforms.censerPose={value:node.matrixWorld}
      shader.fragmentShader='uniform mat4 censerPose;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 pCenser=(inkPosition-censerPose[3].xyz)*mat3(censerPose);
        pCenser.z=abs(pCenser.z);
        float feetDistance=min(length(pCenser-vec3(.48,-.71,0.)),length(pCenser-vec3(-.24,-.71,.416)));
        outgoingLight*=mix(.59,1.,smoothstep(.64,1.10,length(pCenser)));
        outgoingLight*=mix(.28,1.,smoothstep(.06,.23,feetDistance));
        #include <opaque_fragment>
      `)
    }
  }
  const positions=body.geometry.attributes.position, feet=[], axis=new T.Vector3()
  body.geometry.computeBoundingBox()
  const height=-body.geometry.boundingBox.min.y
  for(let i=0;i<positions.count;i++){
    if(positions.getY(i)<-height+.001)feet.push(positions.getX(i),positions.getZ(i))
  }
  function rock(t,start,duration,peak) {
    const u=saturate((t-start)/duration)
    return 4*peak*u*(1-u)
  }
  return state=>{
    node.position.set(-23.5,9.96,-41.8)
    node.quaternion.identity()
    strike.value.w=0
    if(state.fallen){
      node.position.set(-24.22,9.75,-41.8)
      node.rotation.z=1.58
      return
    }
    const hit=state.ring
    if(!hit||state.environment!=='temple')return
    const t=state.time-hit.time
    if(!(t>=0&&t<.67))return
    const x=hit.x,z=hit.z
    strike.value.set(.73*x,.52,.73*z,Math.exp(-14*t))
    // Each landing reverses the rotation around the opposite support.
    const angle=(state.throws>=6?1.13:1)*(rock(t,0,.28,.12)-rock(t,.28,.185,.046)
      +rock(t,.465,.121,.016)-rock(t,.586,.084,.0045))
    const c=cos(angle),s=sin(angle)
    let pivot=0
    for(let i=0;i<feet.length;i+=2){
      const d=x*feet[i]+z*feet[i+1]
      if(d*s<pivot*s)pivot=d
    }
    const shift=pivot*(1-c)-height*s
    node.position.set(-23.5+x*shift,9.96+height*(c-1)-pivot*s,-41.8+z*shift)
    node.quaternion.setFromAxisAngle(axis.set(-z,0,x),angle)
  }
}

export function createWorld(scene,assets) {
  const r=generator(824), mat=materials()
  const zones={}
  for(const name of ['A','AB','B','BC','C','D','roof','posts','left','right','burner','base','battle','market']){
    zones[name]=new Batch(scene,name==='AB'?trailMaterials(mat):mat)
    zones[name].node.name=name
  }
  readModel(assets.wutai,assets.wutaiMtl,zones)
  readModel(assets.court,assets.courtMtl,zones)
  const {roof,posts,A,AB,B,BC,C,D,left,right,burner,base,battle,market}=zones
  pavilion(roof,posts,A,r)
  landscape(zones,r)
  detail(zones,r)
  const gust=battlefield(battle,r)
  populateMarket(market,r)
  for(const batch of Object.values(zones)) batch.finish()
  const ring=censerMotion(burner.node,base.node,mat.grit)
  const collapse=pavilionMotion(roof,posts,mat.eaves)
  left.node.position.set(-8.5,9,-42)
  right.node.position.set(-8.5,9,-46)
  const sun=new T.DirectionalLight(0xffe5bd,2.16)
  sun.position.set(-7,12,6)
  const fill=new T.DirectionalLight(0xd9e6fa,.69)
  fill.position.set(4,5,-8)
  const hemi=new T.HemisphereLight(0xf5f8ff,0xd2b99c,1.82)
  scene.add(sun,fill,hemi)
  const backdrop=horizon(scene,assets.landscape)
  scene.background=new T.Color(0xece9de)
  const fog=new T.FogExp2(0xf6efe5,.018)
  scene.fog=fog
  const tint=new T.Color()
  const clear=new T.Color(0xf5f1e9),sand=new T.Color(0xc38b65),smog=new T.Color(0xf5ebd6)
  const hollow=new T.Color(0x8c9993)
  function update(state,dt,camera) {
    const {hero,environment:env}=state
    const lower=env==='mountain',temple=env==='temple',field=env==='battle'
    const door=saturate(state.door||0), b=saturate(state.broken||0)
    const dust=saturate(state.dust||0), smoke=saturate(state.smoke||0)
    A.node.visible=roof.node.visible=posts.node.visible=lower&&hero.z>-24
    AB.node.visible=lower&&hero.z>-37
    B.node.visible=lower&&(hero.z<-10||state.phase==='trail')
    BC.node.visible=lower&&hero.z<-10
    C.node.visible=left.node.visible=right.node.visible=temple||(lower&&hero.z<-35)
    D.node.visible=base.node.visible=burner.node.visible=C.node.visible
    battle.node.visible=field;market.node.visible=env==='market'
    if(market.node.visible){
      // Move the street around the pair, preserving both hands through
      // the cut even when the duel finished in a corner of the arena.
      const yaw=hero.yaw+PI*.5,c=cos(yaw),s=sin(yaw)
      market.node.rotation.y=yaw
      market.node.position.set(hero.x+22.27*c+41.8*s,0,hero.z-22.27*s+41.8*c)
    }
    if(field)gust.value=(state.time||0)*5.38
    // The two door hinges are at opposite jambs, both leaves swing inwards.
    left.node.rotation.y=PI*.5*(1-door)
    right.node.rotation.y=-left.node.rotation.y
    if(A.node.visible)collapse(b)
    ring(state)
    mat.update(hero,hero.z<-6||b>0||!lower)
    fog.color.copy(clear).lerp(field?sand:smog,field?.72+dust*.28:smoke)
    fog.density=field?.019+dust*.033:temple?.013+smoke*.049:lower?.020:.032
    if(state.phase==='gate')fog.density=.020-.005*saturate(state.elapsed/.62)*saturate((1.98-state.elapsed)/.41)
    // A cooler veil in the hollow loses distant steps in the rocks, then
    // lifts as the camera turns towards the sunlit terrace.
    if(state.phase==='trail'){
      const depth=saturate(state.elapsed/.54)*saturate((hero.z+20)/7)
      fog.color.lerp(hollow,depth)
      fog.density+=.038*depth
    }
    scene.background.copy(fog.color)
    tint.setHex(field?0xe68a6d:0xffffff)
    backdrop(camera,lower,saturate((hero.z+18)/9),tint,field?.26+.25*dust:0)
    sun.color.setHex(field?0xffb58c:0xffe5bd)
    sun.intensity=field?2.04-dust*.52:2.16
    hemi.intensity=field?1.5:1.82
  }
  return {update}
}
