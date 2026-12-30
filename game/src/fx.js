import {innX,innZ,furnace} from 'app/simulation.js'
import * as T from 'three'

const TAU=2*Math.PI, {sin,cos}=Math, clip=x=>Math.min(1,Math.max(0,x))
const ink=[0x211f1b,0x372d28,0x262724,0x473e35]
const mud=[0x785c42,0xbc8e64,0x736961,0x92785e]
const glaze={
  red:[0xbd4029,0xe0643c,0x8b2b1c,0xad3521,0xd39655],
  blue:[0x385aa4,0x527dba,0x2e4588,0x293c74,0xcc9e5e]
}
const plaster=[0xe2cfb3,0xbca688,0xc6bda7,0xd5c6ab]
const stains=[0x463731,0x342e29,0x675241]
const tile=[0x615b51,0x596163,0x8e9898,0x534035]
const timber=[0x744237,0x915843,0xb79062,0x5b392d]
const lacquer=[0x8a3d28,0x673023,0x9b5240,0xc59565]
const gold=[0xffd591,0xfde8ae,0xe3973d]
const oil=[0x55361b,0xc68123,0x493120,0x98621e,0xf0b943]
const silk=[0x117e80,0xf3bb54,0x51447d,0xd86e42,0x6dafaa,0xf9dfac]
const ember=[0xffcb79,0xff9a39,0xffedc6]
const loess=[0xbb8352,0xd69e67,0xd9b37a,0xa96b43]
const grit=[0xc4b69a,0xddcbb0,0x948773,0xbaa583]
const heelFan=[-.51,.31,-1.05,.78,-.16,1.19]
const knuckleFan=[-.73,.27,1.12,-1.46,-.14,.66]
const brawling=phase=>phase==='learn'||phase==='scouts'||phase==='help'||phase==='court1'||phase==='court2'
function randomSequence(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

// Washes, brush strokes and woven strips share one transparent draw call.
function makeBrushes(){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=1024
  const c=canvas.getContext('2d',{willReadFrequently:true}),r=randomSequence(501)
  function fog(x,y,radius,alpha){
    const g=c.createRadialGradient(x,y,0,x,y,radius)
    g.addColorStop(0,'rgba(255,255,255,'+alpha+')')
    g.addColorStop(.46,'rgba(255,255,255,'+alpha*.48+')')
    g.addColorStop(1,'rgba(255,255,255,0)')
    c.fillStyle=g;c.fillRect(x-radius,y-radius,radius*2,radius*2)
  }
  fog(128,128,124,.5)
  for(let i=0;i<114;i++){
    const a=r()*TAU,l=Math.sqrt(r())*72
    fog(128+l*cos(a),128+l*sin(a),10+r()*39,.04+.15*r())
  }
  // Dry brush, broad ink fleck, luminous dust.
  for(let i=0;i<125;i++){
    c.lineWidth=r()**2*11+1
    const x=278+44*r(),y=128+(r()-.5)*128
    c.strokeStyle='rgba(255,255,255,'+(.12+.8*r())+')'
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(384,125+(y-128)*.43,500-96*r()**2,128+(r()-.5)*29);c.stroke()
  }
  for(let i=0;i<133;i++){
    const a=r()*TAU,l=i<95?r()*49:r()*111
    c.fillStyle='rgba(255,255,255,'+(.24+.7*r())+')'
    c.beginPath()
    c.ellipse(128+l*cos(a),384+l*sin(a),i<95?8+36*r():3+8*r(),4+9*r(),a,0,TAU);c.fill()
  }
  fog(384,384,122,.3);fog(384,384,62,.75);fog(384,384,27,1)
  // A loaded, curving brush runs out of ink. A second, drier texture
  // branches into short scrapes radiating from the metal on the paving.
  for(let i=0;i<92;i++){
    const y=(r()+r()-1)*83,t=r()**1.6
    c.lineWidth=.8+6*r()**2;c.strokeStyle='rgba(255,255,255,'+(.11+.58*r())+')'
    c.beginPath();c.moveTo(7+38*r()**2,700+y*.57)
    c.bezierCurveTo(80,648+y*1.49,105,686+y,246-116*t,536+129*t+y*.18)
    c.stroke()
  }
  for(let i=0;i<21;i++){
    const d=1-r()*.82,y=(r()-.5)*156
    c.lineWidth=1+6*r()**2
    c.strokeStyle='rgba(255,255,255,'+(.3+.61*r())+')'
    c.beginPath();c.moveTo(262+r()*28,640+(r()-.5)*26)
    c.lineTo(270+90*d,640+y*.26)
    c.lineTo(270+162*d,640+y*.54+r()*48-24)
    c.lineTo(270+233*d,640+y);c.stroke()
  }
  // A bead pulled out of the oil wash. Small glints are painted separately.
  const stain=c.createRadialGradient(154,903,8,148,900,115)
  stain.addColorStop(0,'#fff');stain.addColorStop(.64,'#ccc');stain.addColorStop(1,'#777')
  c.fillStyle=stain;c.beginPath();c.moveTo(10,897)
  c.bezierCurveTo(89,877,101,806,158,806)
  c.bezierCurveTo(276,806,261,989,151,985)
  c.bezierCurveTo(87,978,96,918,10,897);c.fill()
  // Selvedges and thread grain for the second strike's silk washes.
  const weave=c.createLinearGradient(0,772,0,1020)
  for(const [y,v] of [[0,'#555'],[.05,'#fff'],[.09,'#555'],[.15,'#bbb'],[.42,'#fff'],[.9,'#999'],[.95,'#fff'],[1,'#555']]){
    weave.addColorStop(y,v)
  }
  c.fillStyle=weave;c.fillRect(259,772,250,248)
  c.lineWidth=5;c.strokeStyle='#3e38335e'
  for(let i=0;i<6;i++){
    const x=282+41*i
    c.beginPath();c.moveTo(x,813);c.lineTo(x+19,896)
    c.lineTo(x,979);c.lineTo(x-19,896);c.closePath();c.stroke()
  }
  for(let i=0;i<180;i++){
    c.fillStyle=r()>.5?'#fff3':'#2222'
    c.fillRect(259+r()*46,772+r()*244,107+r()*94,1+r()*2)
  }
  const texture=new T.CanvasTexture(canvas)
  texture.generateMipmaps=true
  return texture
}

function brushPool(scene,capacity) {
  const g=new T.BufferGeometry()
  const add=(name,count)=>{
    const b=new T.BufferAttribute(new Float32Array(capacity*4*count),count)
    b.setUsage(T.DynamicDrawUsage)
    g.setAttribute(name,b)
    return b
  }
  const pos=add('position',3),uv=add('uv',2),tint=add('color',4),height=add('dustHeight',1),idx=[]
  for(let i=0;i<capacity*4;i+=4)idx.push(i,i+1,i+2,i,i+2,i+3)
  g.setIndex(idx)
  const m=new T.MeshBasicMaterial({map:makeBrushes(),vertexColors:true,transparent:true,
    depthWrite:false,alphaTest:.004,side:T.DoubleSide,fog:false,toneMapped:false})
  m.forceSinglePass=true
  // The foot of each upright dust brush dissolves into the ground
  // rather than cutting a hard, straight line through the earth.
  m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float dustHeight; varying float elevation;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n elevation=dustHeight;')
    shader.fragmentShader='varying float elevation;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',
      'diffuseColor.a*=smoothstep(.0,.21,elevation);\n#include <alphatest_fragment>')
  }
  const mesh=new T.Mesh(g,m)
  mesh.frustumCulled=false;mesh.renderOrder=6;scene.add(mesh)
  const rx=new T.Vector3(),uy=new T.Vector3(),toward=new T.Vector3()
  let n=0,floor=null
  function begin(camera,ground){
    n=0;floor=ground
    rx.set(1,0,0).applyQuaternion(camera.quaternion)
    uy.set(0,1,0).applyQuaternion(camera.quaternion)
    toward.set(0,0,-1).applyQuaternion(camera.quaternion)
  }
  function draw(p,alpha,angle,w,h,camera){
    if(n>=capacity)return
    const depth=(p.x-camera.position.x)*toward.x+(p.y-camera.position.y)*toward.y+(p.z-camera.position.z)*toward.z
    alpha*=clip((depth-.34)/(p.shape===0?1.8:.65))
    if(alpha<.012)return
    const basis=n++*4
    const a=cos(angle)*w*.5,b=sin(angle)*w*.5,c=-sin(angle)*h*.5,d=cos(angle)*h*.5
    const u=.005+(p.shape%2)*.5,v=1-(Math.floor(p.shape/2)+.99)/4
    for(let j=0;j<4;j++){
      const s=j===1||j===2?1:-1,t=j>1?1:-1
      const x=a*s+c*t,y=b*s+d*t
      if(p.ground)pos.setXYZ(basis+j,p.x+x,p.y,p.z+y)
      else pos.setXYZ(basis+j,p.x+x*rx.x+y*uy.x,p.y+x*rx.y+y*uy.y,p.z+x*rx.z+y*uy.z)
      height.setX(basis+j,floor!==null&&p.shape===0&&!p.ground?pos.getY(basis+j)-floor:1)
      tint.setXYZW(basis+j,p.color.r,p.color.g,p.color.b,alpha)
      uv.setXY(basis+j,s>0?u+.49:u,t>0?v+.98/4:v)
    }
  }
  // Consecutive sections share their two edge positions. A turning strip
  // narrows, shows its darker reverse and flutters away from the blow.
  function ribbon(origin,p,angle,t,alpha){
    const steps=16
    if(n+steps>capacity||alpha<.012)return
    const length=p.length*(.55+.45*clip(t*11))
    const advance=.2+2.85*t-2.4*t*t,fall=2.7*t*t
    const a=cos(angle),b=sin(angle),color=p.color
    function write(i,x,y,z,q,s,light){
      pos.setXYZ(i,x,y,z)
      height.setX(i,1)
      tint.setXYZW(i,color.r*light,color.g*light,color.b*light,alpha)
      uv.setXY(i,.511+.478*q,s>0?.243:.007)
    }
    for(let j=0;j<=steps;j++){
      const q=j/steps,d=advance+length*q
      const phase=p.wave+q*6.2-t*12
      const curl=sin(phase)*p.bend*q
      const twist=cos(phase*.73+q)
      const w=p.width*(.2+.8*Math.abs(twist))*(.85+.15*sin(q*5))
      const edge=angle+Math.atan2((6.2*q*cos(phase)+sin(phase))*p.bend,length)
      const light=.76+.34*twist
      for(let s=-1;s<=1;s+=2){
        const x=a*d-b*curl-s*w*sin(edge),y=b*d+a*curl+s*w*cos(edge)-fall
        const depth=.085*sin(phase)-.13
        const X=origin.x+x*rx.x+y*uy.x+depth*toward.x
        const Y=origin.y+x*rx.y+y*uy.y+depth*toward.y
        const Z=origin.z+x*rx.z+y*uy.z+depth*toward.z
        // One boundary is shared by the preceding and following quad.
        const start=(n+j)*4
        if(j>0)write(start-(s<0?3:2),X,Y,Z,q,s,light)
        if(j<steps)write(start+(s<0?0:3),X,Y,Z,q,s,light)
      }
    }
    n+=steps
  }
  function finish(){
    g.setDrawRange(0,n*6)
    for(const attr of [pos,uv,tint,height]) {
      attr.clearUpdateRanges()
      if(n>0)attr.addUpdateRange(0,n*4*attr.itemSize)
      attr.needsUpdate=true
    }
  }
  return {begin,draw,ribbon,finish,rx,uy,toward}
}

// The origin remains the four-hand grip. The centre of mass is 46 mm
// farther along local +Y. Local -Y points towards the shorter butt.
const staffHalf=1.211, gripOffset=.046, staffFloor=9.035
const flightTime=.88, gravity=9.81
function staffModel() {
  const staff=new T.Group()
  const wood=new T.MeshLambertMaterial({color:0x573622}),bronze=new T.MeshLambertMaterial({color:0xbd8b4e})
  const shaft=new T.Mesh(new T.CylinderGeometry(.029,.029,staffHalf*2,10),wood)
  shaft.position.y=gripOffset
  staff.add(shaft)
  const collar=new T.CylinderGeometry(.035,.035,.0235,10)
  for(const y of [-1.153,-1.109,1.172,1.225]){
    const band=new T.Mesh(collar,bronze)
    band.position.y=y;staff.add(band)
  }
  staff.visible=false
  return staff
}

export function createFX(scene,model) {
  const r=randomSequence(376),pick=a=>a[(r()*a.length)|0]
  const capacity=292, maxChips=76
  const billboards=brushPool(scene,capacity)
  const dust=[],chips=[],spare=[]
  const stone=new T.DodecahedronGeometry(1),splinter=new T.BoxGeometry(2,2,1.54)
  // A slanting fracture and one chipped corner keep roof fragments angular.
  // The same mesh narrows to torn strips of timber under the post impact.
  const corners=splinter.attributes.position
  for(let i=0;i<corners.count;i++){
    const x=corners.getX(i),y=corners.getY(i),z=corners.getZ(i)
    corners.setXYZ(i,x-.22*z-.16*x*y,y,z*(x>0?.68:1))
  }
  splinter.computeVertexNormals()
  const shard=new T.InstancedMesh(stone,new T.MeshLambertMaterial({flatShading:true}),maxChips)
  const shardShade={shape:0,ground:true,color:new T.Color(0x4b3426),y:.009}
  shard.frustumCulled=false;shard.count=0;scene.add(shard)
  const temp=new T.Object3D(),chipColor=new T.Color(),contactRay=new T.Vector3()
  const staff=staffModel()
  scene.add(staff)
  const colors=new Map()
  let thrown,stage=null,env=null,phase='',mist=0,wind=0,flecks=0,feet=0,rafters=-1
  let finish=null,blow=null
  const trails=[null,null]
  const spears=new WeakMap()
  let stamp=null,lastBlow=-1
  const sockets={swing:'left',hook:'left',kick:'foot',drive:'right',punch:'right',stamp:'stamp'}
  // Sample the animated limb in world space. Keep the leading knuckles
  // clear. A held pose and hit stop leave no new brushwork.
  function sweep(h,dt,slot){
    const move=slot?(h?.action==='attack'&&h.unarmed&&h.move):h.action
    const name=sockets[move]
    const p=name&&(slot?h.fist?.clone():model?.point(name)),prev=trails[slot]
    if(!p){trails[slot]=null;return}
    const u=h.t/h.duration
    trails[slot]={move,p,u}
    if(prev?.move!==move||u>.68)return
    const travel=p.clone().sub(prev.p),d=travel.length()
    if(!slot&&brawling(phase)){
      const kick=move==='kick',arc=move==='swing',load=clip(h.charge||0)
      // The planted shoe kicks dust backwards before the raised leg
      // straightens. The arm winds up in silence on the way back.
      if(kick&&prev.u<.22&&u>=.22){
        const toe=model.point('stamp')
        scuff(toe.x,h.y,toe.z,h.yaw+Math.PI,.72,5)
      }
      const end=kick?.514:arc?.365:move==='drive'?.4:.442
      if(u>end||d<dt*5.1||d>.92||move==='stamp'&&travel.y>=0)return
      const w=d*(arc?2.03:1.74),opacity=arc?.42+.31*load:kick?.5:.37
      const {x,y,z}=prev.p
      sprite(1,x,y,z,travel.x,travel.y,travel.z,0,w,arc?.16:kick?.114:.076,
        -.36,opacity,0x352c26,arc?.113:.079).tracked=true
      if((arc||kick)&&d>.13)sprite(1,x,y+.027,z,travel.x,travel.y,travel.z,
        0,w,.038,-.55,.83,0xffebbf,.077).tracked=true
      return
    }
    if(d<dt*4.6||d>.65||move==='stamp'&&travel.y>=0)return
    const broad=move==='swing'||move==='drive'||move==='kick'
    const w=d*1.75,sz=broad?.14:.077
    const {x,y,z}=prev.p
    if(phase==='duel'&&stage.disarmed){
      // The same two brush edges follow both renditions of the form.
      // Sweep just above the sleeve rather than painting over the fist.
      const rise=move==='stamp'?.06:broad?.19:.144
      sprite(4,x,y+rise,z,travel.x,travel.y,travel.z,0,w*1.18,broad?.24:.138,-.48,
        broad?.76:.59,0x39281d,broad?.128:.091)
      sprite(1,x,y+rise+.016,z,travel.x,travel.y,travel.z,0,w,.047,-.5,
        broad?.92:.63,0xffe6af,broad?.112:.078)
      return
    }
    sprite(1,x,y,z,travel.x,travel.y,travel.z,0,w,sz,-.48,broad?.47:.27,
      env==='battle'?0x49372a:0x2e3231,broad?.107:.072)
    if(broad&&d>.12){
      sprite(1,x,y+.048,z,travel.x,travel.y,travel.z,0,w*1.23,.036,-.65,.63,0xf6e7bf,.084)
    }
  }
  const at=(x,y,z)=>({x,y,z})
  function sprite(shape,x,y,z,vx,vy,vz,gravity,w,h,growth,a,color,life,spin=0,air=false){
    if(dust.length>=capacity){
      if(air)return
      spare.push(dust.shift())
    }
    const p=spare.pop()||{}
    if(!colors.has(color))colors.set(color,new T.Color(color))
    Object.assign(p,{shape,x,y,z,vx,vy,vz,gravity,w,h,growth,a,color:colors.get(color),life,spin,air,age:0,
      angle:r()*TAU,ground:false,tracked:false})
    dust.push(p)
    return p
  }
  function puff(e,n,scale=1,pigment=0xcdb79c){
    for(let i=0;i<n;i++){
      const a=r()*TAU,v=r()*scale*2.7,w=scale*(1+r())
      sprite(0,e.x+.23*cos(a),e.y+.21,e.z+.23*sin(a),v*cos(a),.21+.36*r(),v*sin(a),0,w,w*.75,1.1,
        .27,pigment,.52+r()*.84,.44)
    }
  }
  function marks(e,palette,n,power,shape=null){
    const a=e.yaw??-Math.PI*.5
    for(let i=0;i<n;i++){
      const theta=a+(r()-.5)*4.65,v=(1.5+r()*4.7)*power,y=(r()-.32)*6.5*power
      const s=shape??(r()>.45?1:2)
      const w=(s===1?.38+r()*.95:.07+r()**2*.28)*power
      const vx=sin(theta)*v,vz=cos(theta)*v
      sprite(s,e.x+vx*.032,e.y+y*.034,e.z+vz*.032,vx,y,vz,7.3,w,s===1?w*(.04+r()*.21):w,
        -.6,.75+r()*.21,pick(palette),.24+r()*.37,(r()-.5)*4.2)
    }
  }
  // A thin layer of limestone powder slides out along the paving. Small
  // stones leave the ground, but their flight ends at the next footfall.
  function scuff(x,y,z,yaw,size,count,circle=false){
    for(let i=0;i<count;i++){
      const a=yaw+(circle?TAU*(i+r()*.48)/count:(r()-.5)*2.48)
      const u=sin(a),v=cos(a),speed=(1.13+2.3*r())*size,w=(.45+.58*r())*size
      const edge=circle?.19+.12*size:.13
      const p=sprite(0,x+u*edge,y+(circle?.158:.11),z+v*edge,u*speed,.21+r()*.27,v*speed,
        .83,w,w*.47,1.12,circle?.54:.42,pick(grit),.31+r()*.35,.11)
      p.angle=.22*(r()-.5)
      const lift=.93+1.03*r(),d=.041+.071*r()
      sprite(2,x+u*.071,y+.048,z+v*.071,u*speed,lift,v*speed,12,
        d,d*.66,-.54,.89,pick(stains),lift*.16)
      if(circle&&i%2===0){
        const length=size*(.28+r()*.57)
        const broad=size>1&&i%6===0
        const q=sprite(broad?5:1,x+u*(length*.5+.09),y+.019,z+v*(length*.5+.09),
          0,0,0,0,length,broad?.31:.125,.28,.68,pick(stains),.26+.15*r())
        q.ground=true;q.angle=Math.atan2(v,u)
      }
    }
  }
  function bodyBlow(e){
    const kind=e.kind,load=clip(e.charge??0),yaw=e.yaw??0
    const kick=kind==='kick',arc=kind==='swing',drive=kind==='drive'
    const floor=e.floor??stage?.hero.y??0
    const main=lastBlow!==stage?.time
    lastBlow=stage?.time
    if(kind==='stamp'){
      // The main impulse belongs to the planted left sole.
      scuff(e.x,floor,e.z,yaw,.58,3)
      return
    }
    const power=(kick?1:arc?.8+.39*load:drive?.9+.21*load:.66)*(main?1:.56)
    const {rx,uy,toward}=billboards
    const fx=sin(yaw),fz=cos(yaw)
    const side=fx*rx.x+fz*rx.z<0?-1:1
    // Keep the middle of the hit open. The short strokes start beyond the
    // knuckles, with a flatter spray off a shoe and a falling fan off a hook.
    const rays=main?(kick||arc||drive?6:4):3
    for(let i=0;i<rays;i++){
      const a=(kick?heelFan:knuckleFan)[i]+(r()-.5)*.21
      const lateral=side*cos(a),lift=sin(a)
      const x=lateral*rx.x+lift*uy.x,y=lateral*rx.y+lift*uy.y,z=lateral*rx.z+lift*uy.z
      const speed=(1.21+r()*1.86)*power
      const vx=speed*x+fx*.92,vy=speed*y,vz=speed*z+fz*.92
      const length=(.143+r()*.225)*power*(kick?1.23:1)
      const d=(kick?.201:.136)+length*.51
      const bias=kick?.194:.13
      const X=e.x+x*d-toward.x*bias,Y=e.y+y*d-toward.y*bias,Z=e.z+z*d-toward.z*bias
      if(kick||i!==2)sprite(1,X,Y,Z,vx,vy,vz,5.15,length,.049+.056*r(),
        -.67,.91,i%3?pick(ink):0xffedca,.102+r()*.075)
      if(i%2===0||i===3){
        const k=(.048+r()*.065)*power
        sprite(2,X,Y,Z,vx*1.37,vy*1.29,vz*1.37,9.81,k,k*.89,-.43,.87,
          i===2?0xe5d1a6:pick(ink),.22+.11*r())
      }
    }
    if(main&&(kick||drive||arc)){
      scuff(e.x,floor,e.z,yaw,kick?.96:.77,5)
      for(let i=0;i<3;i++){
        const d=i-1
        sprite(0,e.x+fz*d*.19,e.y-(arc?.27:.08),e.z-fx*d*.19,fx*1.45+fz*d*1.74,
          .45+d*.38,fz*1.45-fx*d*1.74,.76,.47,.33,1.18,arc?.17:.28,pick(grit),.25+.14*r())
      }
    }
  }
  // Flat, low fans of grit leave the oncoming shafts readable at eye level.
  function kickSand(e,n,power,side=0,yaw=e.yaw??0,step=0){
    const fx=sin(yaw),fz=cos(yaw),x=e.x+side*fz+step*fx,z=e.z-side*fx+step*fz
    for(let i=0;i<n;i++){
      const spread=(r()-.5)*3.6*power,drag=(.63+1.32*r())*power
      const vx=fz*spread-fx*drag,vz=-fx*spread-fz*drag
      const w=(.68+r()*.78)*power
      const p=sprite(0,x+vx*.083,e.y+.139,z+vz*.083,vx,.16+.34*r(),vz,.37,
        w,.43*w,1.15,.53,pick(loess),.45+.42*r(),.18)
      p.angle=(r()-.5)*.25
      if(i%3===0)sprite(2,x,e.y+.057,z,vx,1.1+.68*r(),vz,gravity,
        .088,.062,-.7,.76,pick(mud),.24+.048*r())
    }
  }
  function formation(s){
    for(const a of s.actors||[]){
      if(a.kind!=='soldier'||a.flag&&a.flag!=='enemy')continue
      let sample=spears.get(a)
      if(!sample){
        sample={tip:new T.Vector3()}
        spears.set(a,sample)
      }
      const u=a.t/a.duration,attack=a.action==='attack',march=a.action==='march'
      const next=sample.action!==a.action||sample.t>a.t
      if(next){sample.beat=0;sample.live=false}
      sample.action=a.action;sample.t=a.t
      // Planted feet in marchStep are keyed by distance, not by time.
      const travel=u*u*(3-2*u)
      const beat=march?Number(travel>=.166)+Number(travel>=.419)+Number(travel>=.656)+Number(travel>=.935)
        :a.action==='walk'?Math.floor(a.t*2.52+.32)
        :attack&&u>.5?1:0
      if(beat>sample.beat){
        sample.beat=beat
        kickSand(a,march?4:2,march?.92:attack?.74:.46,beat%2?-.174:.174,a.yaw,march?.34:.18)
      }
      if(!attack||!a.tip||u>.66)continue
      const chop=a.move==='chop',tip=a.tip,old=sample.tip
      if(sample.live&&u>.345&&u<(chop?.65:.6)){
        const dx=tip.x-old.x,dy=tip.y-old.y,dz=tip.z-old.z
        const d=Math.hypot(dx,dy,dz)
        // Sample by distance so high frame rates do not stack extra ink.
        if(d<.056)continue
        if(d<.88&&(chop?dy<0:dx*sin(a.yaw)+dz*cos(a.yaw)>.036)){
          const w=d*2.04,h=chop?.15:.094
          const x=old.x+.38*dx,y=old.y+.38*dy,z=old.z+.38*dz
          sprite(1,x,y,z,dx,dy,dz,0,w,h,-.23,.82,0x472d23,.107).tracked=true
          sprite(1,x,y+.012,z,dx,dy,dz,0,w,.044,-.28,.96,0xffebbc,.089).tracked=true
        }
      }
      old.copy(tip);sample.live=true
    }
  }
  function spearImpact(e){
    if(!e.hit)return
    const chop=e.kind==='chop',guard=e.blocked
    const side=cos(e.yaw),forward=sin(e.yaw)
    // A parry scatters short gold strokes sideways. A clean hit carries
    // dark dry pigment through the thrust, or downwards with the chop.
    for(let i=0;i<(guard?12:8);i++){
      const lateral=(i%2?-1:1)*(1.4+2.85*r()),drive=guard?-r()*2:chop?.54:1.46+r()*2.5
      const x=side*lateral+forward*drive,z=-forward*lateral+side*drive
      const y=guard?6*r()-1.4:chop?-2.86*r():4*r()-1.57
      const k=.26+.42*r()
      sprite(1,e.x+.061*x,e.y+.061*y,e.z+.061*z,x,y,z,7.1,k,
        guard?.061:.083,-.68,.94,guard?pick(gold):pick(ink),.158+.14*r())
    }
    if(guard)sprite(3,e.x,e.y,e.z,0,0,0,0,.57,.44,-.77,.97,0xffebbe,.105)
    else marks(e,stains,5,.69,2)
  }
  const steel={shape:3,color:new T.Color(0xffedc3)}
  function spearGlints(s,camera){
    for(const a of s.actors||[]){
      if(a.kind!=='soldier'||a.action!=='attack'||!a.tip)continue
      const u=a.t/a.duration
      if(u<=.3||u>=.56)continue
      const pulse=sin(Math.PI*(u-.3)/.26)
      const {x,y,z}=a.tip
      steel.x=x;steel.y=y;steel.z=z
      billboards.draw(steel,.92*pulse,.38,.37*pulse,.082,camera)
      billboards.draw(steel,.65*pulse,0,.13,.16,camera)
    }
  }
  // Overlapping sheets cross the march at different depths. The high
  // dust lets the cap and eyes emerge before the low layer parts.
  const haze=[0xc58b58,0xdba46b,0xe0b27c,0xb67a4e].map(tone=>({shape:0,color:new T.Color(tone)}))
  function reveal(s,camera){
    const t=s.elapsed,a=s.rival
    if(!a||t>=2.88)return
    for(let i=0;i<16;i++){
      const low=i>=9,p=haze[i%4],v=i*2.4
      p.x=-28.88+(i%5)*.54
      p.y=(low?9.26:10.33)+(low?.16:.61)*cos(v)+.07*sin(t*3+v)
      p.z=-44+sin(v)*2.62+(1.41+.76*cos(v))*t
      const gap=clip((p.x-a.x-.32)/.9),fade=clip(((low?2.31:1.58)-t)/1.21)
      const alpha=(low?.65:.53)*gap*fade
      billboards.draw(p,alpha,.08*cos(v+t),8.13+1.42*sin(v),low?1.32:3.52,camera)
    }
    // A rim of pale blowing sand stays behind the dark armour.
    for(let i=0;i<4;i++){
      const p=haze[2]
      p.x=a.x-1.42-i*.29;p.y=9.72+.46*sin(i*4.1+t)
      p.z=-48.4+i*1.8+1.13*t
      billboards.draw(p,.57*clip((2.88-t)*3),-.078,5.27,1.8,camera)
    }
  }
  // The rear rank follows the dust kicked up by the last falling soldier.
  // Only the strip of earth around the three new lanes is obscured.
  function rankDust(s,camera){
    let t,x,z,side
    if(s.phase==='army1'&&s.kills===3){
      const last=s.actors.filter(a=>a.action==='fall')
      if(!last.length)return
      t=Math.min(...last.map(a=>a.t-a.duration))
      side=s.hero.x< -24.6?1:-1
      x=Math.max(-29.25,Math.min(-15.9,s.hero.x+side*6))
      z=Math.max(-49.36,Math.min(-38.64,s.hero.z))
    }else if(s.phase==='army2'&&s.elapsed<.69){
      t=s.elapsed
      ;({x,z,side}=s.formation)
    }else return
    const fade=clip((t+.55)/.42)*clip((.53-t)/.47)
    for(let i=0;i<18;i++){
      const p=haze[i%4],v=i*2.4
      const dz=(i%6-2.5)*.96+.48*sin(v)+1.2*t
      p.x=x-side*(.58+.57*cos(v)+t*.35)
      p.y=9.82+.38*sin(v*3)+.34*t;p.z=z+dz
      billboards.draw(p,fade*.69,.05*cos(v+t),4.75+sin(v),3.32+.52*sin(v),camera)
    }
  }
  function debris(e,n,scale){
    for(let i=0;i<n;i++){
      if(chips.length>=maxChips)chips.shift()
      const a=r()*TAU,v=(r()*3.5+.74)*scale, k=(.014+r()**2*.102)*scale
      chips.push({x:e.x+sin(a)*.4,y:e.y+.35*((r()-.5)*scale),z:e.z+cos(a)*.4,
        vx:v*sin(a),vy:(1.15+r()*3.37)*scale,vz:v*cos(a),floor:9,age:0,life:1.7+r(),k,
        turn:r()*15+3,wide:.63+r(),v:pick(mud)})
    }
  }
  // Narrow splinters leave the split column in the direction of the blow.
  // Flat pieces of grey roof tile slide off the lip, then skid on the paving.
  function fragments(x,y,z,n,wood,span=0){
    const post=wood&&!span
    for(let i=0;i<n;i++){
      if(chips.length>=maxChips)chips.shift()
      const size=r()**2,k=wood?.013+.031*size:.039+.097*size
      const vx=(r()-.5)*(post?7.2:3.41),vz=post?-.53-r()*3.37:.63+r()*1.9
      const vy=post?4.91*r()-1.38:y>2?-1.48-r()*2.3:.84+r()*2.73
      chips.push({x:x+(r()-.5)*span,y:y+(r()-.5)*.18,z:z+(r()-.5)*.27,
        vx,vy,vz,floor:0,age:0,life:2.15+r(),k,roll:r()*TAU,
        turn:(i%2?1:-1)*(5+14*r()),wide:wood?1.9+r()*2.47:.88+.78*r(),
        thin:wood?.53:.167+r()*.17,v:pick(wood?timber:tile)})
    }
  }
  function plasterDust(x,y,z,n,span,size){
    for(let i=0;i<n;i++){
      const w=(.68+r()*.84)*size
      const p=sprite(0,x+(r()-.5)*span,y+r()*.23,z+(r()-.5)*.51,
        (r()-.5)*3.8,.21+r()*.87,.61+r()*1.67,.35,w,w*(.44+.32*r()),1.43,
        .48,pick(plaster),.76+r()*.91,(r()-.5)*.29)
      p.angle=(r()-.5)*.46
    }
  }
  // Same impact beats as the wood and clay sounds in audio.js. Only the
  // lightest flakes hang in the air before the first hip hits the floor.
  const collapse=[
    [1.00,()=>{
      fragments(innX+2.65,2.82,innZ-1.49,14,false,4.34)
      plasterDust(innX+2.61,2.58,innZ-1.65,6,3.8,.64)
    }],
    [1.29,()=>{
      fragments(innX+1.61,.36,innZ-1.61,17,false,4.84)
      plasterDust(innX+1.53,.16,innZ-1.52,15,4.75,1.32)
    }],
    [1.55,()=>{
      fragments(innX+2.14,.39,innZ-1.93,13,true,4.66)
      plasterDust(innX+2.36,.22,innZ-2.12,14,4.08,1.67)
      plasterDust(innX+4.68,.32,innZ-4.38,8,1.1,1.71)
    }],
    [1.69,()=>{
      fragments(innX+3.31,.33,innZ-1.74,11,false,2.83)
      plasterDust(innX+1.16,.2,innZ-1.31,7,2.73,1.06)
    }]
  ]
  // Thin flakes of mineral paint tumble among the heavier, unpainted clay.
  // Leave the striking surface clear: shed material from either side of it.
  function clay(e,count,power,ground=false){
    const palette=glaze[e.god]||mud
    for(let i=0;i<count;i++){
      if(chips.length>=maxChips)chips.shift()
      const flake=i%3!==0,side=i%2===0?1:-1
      const a=e.yaw+side*(ground?.2+r()*2.8:.71+r()*1.32)
      const x=sin(a),z=cos(a),v=(1.3+r()*3)*power*(flake?1.26:.78)
      const k=(.021+.056*r()**2)*power
      chips.push({x:e.x+x*.23,y:e.y+(ground?.09:.31*(r()-.5)),z:e.z+z*.23,
        vx:v*x,vy:(ground?.52+r()*2.4:(r()-.29)*6.2)*power,vz:v*z,
        floor:9,age:0,life:1.12+r()*.87,k,turn:side*(8+r()*13),wide:flake?1.72:1.1,
        thin:flake?.18:.69,v:pick(flake?palette:mud)})
    }
  }
  // The two leaves clap together under the lintel. Only old dust falls
  // from the join. The crossbar and its splinters come loose much later.
  function closeGate(){
    for(let i=0;i<17;i++){
      const z=(r()-.5)*3.92,w=.31+.75*r()
      const p=sprite(0,-8.29,13.14-r()*.13,-44+z,.29+r()*.62,-r()*1.84,z*.26,2.21,
        w,.84*w,1.13,.35,pick(plaster),.68+.66*r(),.16)
      p.angle=(r()-.5)*1.07
      sprite(2,-8.28,13.1,-44+z,.25+r()*.43,-.84*r(),z*.39,gravity,
        .081,.057,-.44,.83,pick(timber),.48+.39*r(),5)
    }
    for(let i=0;i<7;i++){
      const y=10.31+i*.39
      sprite(0,-8.32,y,-44,.63+r()*.61,-.51*r(),(r()-.5)*1.45,1.8,
        .43,.68,.97,.31,pick(plaster),.49+r()*.24)
    }
  }
  function breach(){
    // Split the bar on the inner face, retaining a clear path through the
    // middle of the doors. Longer fibres fly inwards, the powder rebounds.
    chips.length=0
    for(let i=0;i<24;i++){
      const side=i%2?1:-1,k=.011+r()**2*.031,face=i%3===0
      chips.push({x:face?-8.3:-8.56,y:10.26+r()*.37,z:-44+side*r()*.24,
        vx:face?.47+r()*1.3:-2.3-r()*4.7,vy:3.88*r()-.91,vz:side*((face?3.16:1.17)+2.21*r()),
        floor:9,age:0,life:1.31+r()*.8,k,roll:r()*TAU,turn:side*(4+13*r()),
        wide:1.49+r()*3.8,thin:.56,v:pick(i%3?timber:lacquer)})
      if(i<12){
        const rise=r()*5.6-1.83,across=side*(2.76+r()*3.6)
        sprite(1,-8.22,10.39+rise*.072,-44+across*.089,.45,rise,across,8.4,
          .18+.65*r(),.066,-.51,.89,pick(lacquer),.17+.18*r())
      }
      const edge=i<12,w=edge?.79+.63*r():.39+.56*r()
      sprite(0,-8.14,edge?9.13+r()*.19:10.18+r()*.53,-44+side*(.19+r()*(edge?1.53:.55)),
        edge?1.46:-1.73,edge?.14+r()*.65:2.2*r()-.83,side*(1.38+r()*1.97),.95,
        w,w*.58,1.28,edge?.36:.32,pick(plaster),.55+r()*.54,.17)
    }
  }
  function statueDust(e,landing){
    const red=e.god==='red',angle=red?2.09:1.05
    // Shed painted clay from high on the shoulders while breaking free.
    // At landing, dust travels out along the stone before lifting.
    if(!landing){
      clay({...e,y:e.y+1.89,yaw:angle},15,.93)
      clay({...e,yaw:angle},9,.7,true)
    }else clay({...e,yaw:angle},20,1.14,true)
    const n=landing?17:12
    for(let i=0;i<n;i++){
      const a=TAU*(i+.67*r())/n,x=sin(a),z=cos(a)
      const speed=landing?1.63+2.6*r():.61+1.48*r(),w=(landing?.99:.73)*(.81+r())
      const pigment=i%3?pick(plaster):red?0xc09478:0x9ea8a8
      const p=sprite(0,e.x+x*.38,e.y+.13,e.z+z*.38,
        x*speed,.25+.72*r(),z*speed,landing?.76:1.78,
        w,w*(landing?.44:.62),1.16,landing?.64:.48,pigment,.52+r()*.65,.125)
      p.angle=(r()-.5)*.37
      if(landing&&i%3===0){
        const length=.69+.63*r()
        const mark=sprite(5,e.x+x*(.27+length*.5),e.y+.024,e.z+z*(.27+length*.5),
          0,0,0,0,length,.39,.15,.61,pick(stains),.83+r()*.33)
        mark.ground=true;mark.angle=Math.atan2(z,x)
      }
    }
  }
  function slam(e){
    if(e.god==='blue'){
      // The blue cudgel crosses at belt height from local +X to -X.
      const x=cos(e.yaw),z=-sin(e.yaw)
      clay(e,13,.76)
      for(let i=0;i<8;i++){
        const d=.57+r()*.76,h=e.y+.41*d+(r()-.5)*.23
        const v=3.7+r()*2.9
        sprite(1,e.x+x*d,h,e.z+z*d,-v*x,-v*.37,-v*z,0,
          .61+r()*.54,i===0?.16:.026+r()*.057,-.6,.57,i%2?0x353840:0xeedfbf,.14+r()*.064)
        if(i%2===0)sprite(0,e.x+x*d,h,e.z+z*d,-2*x,-.97,-2*z,1.1,
          .46,.47,1.29,.24,pick(plaster),.45+r()*.21)
      }
      return
    }
    clay(e,24,1.1,true)
    for(let i=0;i<15;i++){
      const a=e.yaw+(i+r()*.53)*TAU/15,x=sin(a),z=cos(a)
      const v=2+2.73*r(),w=.75+r()*.91
      sprite(0,e.x+x*.29,e.y+.1,e.z+z*.29,x*v,.19+r()*.31,z*v,.63,
        w,w*(.3+.35*r()),1.28,.54,pick(plaster),.39+r()*.49,.27)
      if(i%3===0){
        // The scuff stays on the paving while the low dust outruns it.
        const l=.43+.87*r(),d=.054+l*.5
        const p=sprite(5,e.x+x*d,e.y+.024,e.z+z*d,0,0,0,0,
          l,.33+r()*.34,.12,.73,pick(stains),.94+r()*.51)
        p.ground=true;p.angle=Math.atan2(z,x)
      }
      sprite(1,e.x+x*.32,e.y+.1,e.z+z*.32,v*x,.45+r()*.92,v*z,5.2,
        .42+r()*.35,.034,-.53,.79,pick(i%3?mud:gold),.15+r()*.17)
    }
  }
  // The final spray is composed around a clear centre in the plane of the
  // contact. It can be occluded by the nearer fist, unlike a screen overlay.
  function shatter(e){
    clay(e,36,1.13)
    const dots=[],stomp=e.kind==='stamp'
    const add=(shape,angle,d,w,h,tone,a)=>dots.push({shape,angle,d,w,h,color:new T.Color(tone),a})
    const lift=stomp?1.28:e.kind==='hook'?.87:e.kind==='kick'?.34:.54
    for(const [angle,length] of [[lift,1.32],[lift+.44,.88],[lift-.39,1.13],
      [stomp?2.55:-.69,.83],[stomp?.17:2.06,.72]]){
      const l=length*(.78+r()*.41)
      add(4,angle,.28+l*.5,l,.37*l,0x151311,.96)
      add(4,angle+.07,.34+l*.5,l*.9,.105*l,0xfff4d8,.49)
      add(4,angle+.11,.37+l*.46,l*.86,.139*l,0x221e1b,.92)
      for(let i=0;i<11;i++){
        const d=.37+l*(.21+r()),k=.045+.19*r()**3
        add(2,angle+(r()-.5)*.65,d,k*1.26,k,pick(ink),.66+.33*r())
      }
    }
    finish={...e,dots,t:0}
  }
  function paintFinish(camera){
    const {rx,uy}=billboards,{yaw,t}=finish
    const spread=.25+.75*(1-(1-clip(t/.18))**2)+.54*Math.max(0,t-.18)
    const alpha=clip(t/.042)*clip((.48-t)/.26)
    if(!alpha)return
    finish.side??=sin(yaw)*rx.x+cos(yaw)*rx.z<0?-1:1
    for(const p of finish.dots){
      const angle=finish.side===1?p.angle:Math.PI-p.angle
      const d=p.d*spread,x=d*cos(angle),y=d*sin(angle)-2.9*Math.max(0,t-.16)**2
      p.x=finish.x+rx.x*x+uy.x*y
      p.y=finish.y+rx.y*x+uy.y*y
      p.z=finish.z+rx.z*x+uy.z*y
      billboards.draw(p,p.a*alpha,angle,p.w*spread,p.h,camera)
    }
  }
  // Oil falls heavily in little arcs. Silk unfurls high, then loses tension.
  function marketBlow(e){
    blow=null
    if(e.round!==1&&e.round!==2)return
    const cloth=e.round===2,threads=[],drops=[]
    const angles=cloth?[.31,.69,.02,-.27,2.95,3.46]:[.1,.42,.68,-.29,2.92,3.48]
    for(const [i,angle] of angles.entries()){
      const length=(i===0?1.08:i===1?.83:.51+r()*.27)*(i>=4?.74:1)
      const color=new T.Color(cloth?silk[i]:oil[i%oil.length])
      threads.push({angle,length,color,width:i<2?.058:.033,wave:i*2.12,bend:.071+.046*r(),shape:4})
      for(let j=0;j<(cloth?4:9);j++){
        const size=.014+.067*r()**2
        drops.push({angle:angle+(r()-.5)*.39,d:.22+length*(.15+r()*.79),
          speed:1.46+r()*3.36,size,shape:cloth?1:6,color:new T.Color(pick(cloth?silk:oil)),
          spin:(r()-.5)*12,life:.26+r()*.23})
      }
    }
    blow={...e,cloth,threads,drops,t:0,glint:{shape:3,color:new T.Color(0xffedaa)}}
  }
  function paintBlow(dt,camera){
    const {rx,uy,toward}=billboards,{threads,drops,glint,cloth}=blow
    const t=blow.t+=dt
    if(t>=.49){blow=null;return}
    const yaw=blow.yaw??-Math.PI/2
    blow.right??=sin(yaw)*rx.x+cos(yaw)*rx.z>=0
    const place=(p,x,y)=>{
      p.x=blow.x+rx.x*x+uy.x*y-.12*toward.x
      p.y=blow.y+rx.y*x+uy.y*y-.12*toward.y
      p.z=blow.z+rx.z*x+uy.z*y-.12*toward.z
    }
    for(const p of threads){
      const a=blow.right?p.angle:Math.PI-p.angle
      if(cloth){
        billboards.ribbon(blow,p,a,t,.95*clip((.42-t)/.21))
      }else{
        const w=p.length*.78,d=.18+w*.5+3*t
        place(p,d*cos(a),d*sin(a)-5.6*t*t)
        billboards.draw(p,.87*clip((.19-t)/.16),a,w,.23*w,camera)
        place(p,.79*d*cos(a-.065),.79*d*sin(a-.065)-5.6*t*t)
        billboards.draw(p,.73*clip((.15-t)/.11),a-.065,w*.58,.043*w,camera)
      }
    }
    for(const p of drops){
      const alpha=clip((p.life-t)*9)
      if(!alpha)continue
      const a=blow.right?p.angle:Math.PI-p.angle,d=p.d+t*p.speed
      const x=d*cos(a),y=d*sin(a)-(cloth?3.3:6.8)*t*t
      place(p,x,y)
      const k=p.size
      if(cloth){
        billboards.draw(p,alpha,a+t*p.spin,k*2.05,k*.47,camera)
      }else{
        const theta=Math.atan2(p.speed*sin(a)-13.6*t,p.speed*cos(a))
        billboards.draw(p,alpha,theta,k*(1+clip(1-t*6)),k,camera)
        if(k>.038){
          place(glint,x+.13*k*cos(theta),y+.16*k)
          billboards.draw(glint,alpha,0,k*.57,k*.32,camera)
        }
      }
    }
  }
  const staffShade={shape:0,ground:true,color:new T.Color(0x341e0f),y:9.013}
  function launchStaff(e){
    const {yaw}=e,axis=e.axis||{x:cos(yaw),y:0,z:-sin(yaw)}
    const bearing=Math.atan2(axis.x,axis.z)
    const pitch=Math.atan2(axis.y,Math.hypot(axis.x,axis.z))
    const start=e.y-gripOffset*sin(pitch)
    // The shorter end climbs past vertical, then strikes the earth first.
    // Solve the ballistic arc for that end's height on the landing beat.
    const end=Math.PI+.34,land=staffFloor+staffHalf*Math.abs(sin(end))
    const vy=(land-start)/flightTime+.5*gravity*flightTime
    thrown={time:e.time??stage?.time??0,bearing,pitch,vy,start,end,land,
      x:e.x-gripOffset*axis.x,z:e.z-gripOffset*axis.z,
      vx:3.66*cos(yaw)+1.24*sin(yaw),vz:-3.66*sin(yaw)+1.24*cos(yaw),
      spin:(end-pitch)/flightTime}
    staff.visible=true
    staff.position.set(e.x,e.y,e.z)
    staff.rotation.set(-Math.PI/2-pitch,bearing,0,'YXZ')
  }
  function staffImpact(f,travel,arm){
    const x=f.x+f.vx*travel+arm*sin(f.bearing),z=f.z+f.vz*travel+arm*cos(f.bearing)
    const first=f.hits===0
    f.hits++
    for(let i=0;i<(first?10:5);i++){
      const angle=r()*TAU,speed=(.5+r()*1.83)*(first?1:.67),w=.43+r()*.42
      const vx=sin(angle)*speed+f.vx*.19,vz=cos(angle)*speed+f.vz*.19
      sprite(0,x,9.105,z,vx,.26+r()*.46,vz,.92,w,w*.48,1.36,.42,
        pick([0xd7ab72,0xb88954,0xe2bf8f]),.35+r()*.42,.34)
      if(first&&i%2===0)sprite(2,x,9.058,z,vx,1.19+r()*.66,vz,gravity,.078,.055,-.45,.85,pick(mud),.26)
    }
  }
  function moveStaff(time){
    const f=thrown,t=Math.max(0,time-f.time)
    let angle=f.pitch+f.spin*t,height=f.start+t*(f.vy-.5*gravity*t)
    const slide=u=>flightTime+.66*u*(1-u/.96)
    const after=Math.min(.48,t-flightTime+1e-8)
    let travel=t
    if(after>=0){
      travel=slide(after)
      if(!f.bounce){
        f.hits=0
        f.bounce={y:f.land,v:f.vy-gravity*flightTime,p:f.end,w:f.spin,t:0}
      }
      const b=f.bounce
      // A normal impulse at the lower end transfers linear momentum into
      // rotation. I/m = L²/3 for a thin rod of half-length L.
      const invI=3/(staffHalf*staffHalf),step=1/300
      while(b.t<=after+1e-8){
        const limit=staffFloor+staffHalf*Math.abs(sin(b.p))
        if(b.y<=limit){
          b.y=limit
          const arm=(sin(b.p)<0?1:-1)*staffHalf*cos(b.p)
          const speed=b.v+b.w*arm
          if(speed<0){
            if(speed<-2&&f.hits<2)staffImpact(f,slide(b.t),arm)
            const impulse=-1.24*speed/(1+arm*arm*invI)
            b.v+=impulse;b.w+=arm*impulse*invI
          }
        }
        b.angle=b.p;b.height=b.y
        b.p+=b.w*step;b.y+=step*(b.v-.5*gravity*step)
        b.v-=gravity*step;b.t+=step
      }
      angle=after<.48?b.angle:Math.PI
      height=after<.48?b.height:staffFloor
    }
    const x=f.x+f.vx*travel,z=f.z+f.vz*travel
    staff.position.set(x+gripOffset*cos(angle)*sin(f.bearing),height+gripOffset*sin(angle),
      z+gripOffset*cos(angle)*cos(f.bearing))
    staff.rotation.set(-Math.PI/2-angle,f.bearing,0,'YXZ')
    staffShade.x=x;staffShade.z=z;staffShade.height=height-staffFloor
    staffShade.width=.32+3.22*Math.abs(cos(angle))
  }
  function reset(){
    spare.push(...dust);dust.length=chips.length=0
    trails.fill(null)
    stamp=null;lastBlow=-1
    thrown=finish=blow=null;staff.visible=false;rafters=-1
    mist=wind=flecks=feet=0
  }
  function event(e){
    switch(e.type) {
      case 'phase':
        phase=e.phase
        if(['drink','front','recognize','halt','wake'].includes(phase))reset()
        break
      case 'hit':
        if(glaze[e.god]){
          const light=e.kind==='punch'||e.kind==='hook'
          clay(e,light?7:13,light?.67:.83)
          marks(e,mud,light?5:8,light?.52:.73,1)
          puff(e,3,.43,0xd5c8ac)
          break
        }
        if(!e.stone&&!e.by&&brawling(phase)){bodyBlow(e);break}
        marks(e,e.stone?mud:ink,e.kind==='punch'?10:18,e.kind==='punch'?.73:1)
        if(e.stone){debris(e,13,.64);puff(e,4,.6)}
        break
      case 'deitySlam':slam(e);break
      case 'breakGuard':
        if(e.targetKind==='monk'){
          marks(e,ink,13,.84);marks(e,gold,5,.52,1)
          kickSand({...e,y:e.floor},7,.85)
          break
        }
        clay(e,16,.97)
        marks(e,gold,7,.83,1)
        marks(e,glaze[e.god]||mud,9,.94,2)
        break
      case 'shatter':shatter(e);break
      case 'march':kickSand(e,6,1.03);break
      case 'spear':spearImpact(e);break
      case 'block':if(!e.group)marks(e,gold,11,.72,1);break
      case 'stamp':
        if(!e.by&&brawling(phase)){stamp=e;break}
        puff(e,e.heavy?13:6,e.heavy?.89:.56)
        for(let i=0;i<(e.heavy?17:8);i++){
          const a=r()*TAU,v=(1.25+r()*2.6)*(e.heavy?1.24:.74)
          sprite(1,e.x,e.y+.054,e.z,sin(a)*v,.31+r()*.28,cos(a)*v,1.77,
            .46,.074,-.72,.72,pick(mud),.21+r()*.11)
        }
        break
      case 'hurt':if(!e.group)marks(e,[0xb98c63,0x692b26,0x594537],9,.74);break
      case 'blow':marketBlow(e);break
      case 'setJar':
        plasterDust(e.x,.038,e.z,4,.23,.32)
        break
      case 'crack':
        if(phase==='break'||e.y<5) {
          if(rafters!==-1)break
          fragments(e.x,e.y,e.z,19,true)
          plasterDust(e.x,e.y-.13,e.z,4,.21,.48)
          marks({...e,yaw:Math.PI-.24},timber,10,.65,1)
          rafters=0
        } else {debris(e,33,1.13);puff(e,13,1.08)}
        break
      case 'door':if(phase==='ram')breach();else closeGate();break
      case 'latch':
        for(const z of [-43.6,-44.4])puff(at(-8.34,10.52,z),3,.31)
        break
      case 'rumble':
        for(const z of [-39.5,-48.5])puff(at(-10,9.73,z),6,.68)
        break
      case 'stoneWake':statueDust(e,false);break
      case 'stoneLand':statueDust(e,true);break
      case 'bronze':{
        // The flight event tracks the monk's centre. Cast the strike
        // marks onto the lower eave and kick ash out through the open bay.
        const dx=e.x-furnace.x,dz=e.z-furnace.z
        const k=.354/Math.max(.01,Math.hypot(dx,dz))
        puff(at(furnace.x,furnace.y+.67,furnace.z),14,1.48,0xdddcd1)
        marks(at(furnace.x+k*dx,furnace.y+1.09,furnace.z+k*dz),gold,18,.77,3)
        break
      }
      case 'thud':puff(e,8,.75);break
      case 'sand':
        kickSand(e,11,1.53,0,stage?Math.atan2(stage.hero.x-e.x,stage.hero.z-e.z):0)
        break
      case 'disarm':
        launchStaff(e)
        marks(e,gold,5,.45,1)
        break
      case 'whoosh':
        if(stage?.hero&&e.kind==='kick'&&!brawling(phase))puff(stage.hero,5,.52)
        break
    }
  }
  function ambient(s,dt) {
    const h=s.hero,time=s.time
    if(env==='temple'&&s.smoke>0&&!s.fallen){
      mist+=(6+17*s.smoke)*dt
      while(mist>=1){
        mist--
        const q=s.smoke,w=(.32+1.43*q)*(.76+r()*.68)
        sprite(0,furnace.x+(r()-.5)*.17,furnace.y+.82,furnace.z+(r()-.5)*.17,
          -.23+(r()-.5)*q*1.94,.72+r()*.72,(r()-.5)*q*1.63+.13*sin(time*3.5),
          -.086,w,w*1.66,2.2,.41+q*.16,pick([0xb0b9b7,0xe9ede7,0xc8d2cf,0xf5eee0]),2.66+r(),.46,true)
      }
    }
    if(env==='battle'){
      const q=s.dust
      wind+=dt*(6+30*q)
      while(wind>=1){
        wind--
        const x=-19-r()*15,z=-50+r()*11,w=1.92+q*3.38
        sprite(0,x,9.11+r()*(.75+q*1.35),z,.65+r()*.77,.08+r()*.43,2+r()*2,
          0,w,w*(.38+r()*.48),1.05,.25,pick([0xc29b6a,0xc3996c,0xedc694]),1.7+r(),.12,true)
      }
    }
    flecks+=dt*(env==='battle'?15:7)
    while(flecks>=1){
      flecks--
      const x=h.x+r()*12-6,z=h.z+r()*12-6,y=h.y+.35+r()*4
      const war=env==='battle',w=war?.068+r()*.13:.049+r()*.076
      sprite(3,x,y,z,.063+r()*.12,war?.48+r()*.46:-.09-r()*.17,war?.94+r()*.6:.11+r()*.13,
        0,w,w*1.23,0,.86,war?pick(ember):0xffedbd,1.4+r()*2.2,0,true)
    }
    if(h.speed>1){
      feet+=h.speed*dt
      if(feet>.96){feet=0;puff(h,2,env==='battle'?.62:.36)}
    }
  }
  function update(s,dt,camera) {
    stage=s;phase=s.phase
    // Cross the same physical threshold; keep the door splinters in flight.
    const crossing=env==='mountain'&&s.environment==='temple'&&phase==='enter'
    if(env&&((env!==s.environment&&!crossing)||s.phase==='intro'&&(dust.length||chips.length)))reset()
    env=s.environment
    if(stamp){
      // The simulation posts contact before the rig has posed this frame.
      const foot=model?.point('stamp')??stamp
      scuff(foot.x,stamp.floor??stamp.y,foot.z,stamp.yaw??0,
        stamp.heavy?1.22:.81,stamp.heavy?15:9,true)
      stamp=null
    }
    if(finish){
      if(phase==='ink'){
        // Brushwork and flying plaster share the body's stop and release.
        const time=s.hero.finish?.t??finish.t+dt
        dt=Math.max(0,time-finish.t)
        if(finish.origin&&finish.t<.49&&time>=.49){
          const {origin,yaw}=finish
          puff(at(origin.x+.82*sin(yaw),origin.y,origin.z+.82*cos(yaw)),10,.89,0xcbbca7)
        }
        finish.t=time
      }else if(phase!=='gods')finish=null
    }
    if(phase==='halt'||phase==='final'&&s.punches>=3){
      if(blow||dust.length||chips.length)reset()
    }else if(dt>0){
      ambient(s,dt)
      if(phase==='army1'||phase==='army2')formation(s)
      sweep(s.hero,dt,0)
      sweep(s.phase==='duel'?s.rival:null,dt,1)
    }
    if(phase==='break'&&rafters>=0){
      while(rafters<collapse.length&&s.elapsed>=collapse[rafters][0])collapse[rafters++][1]()
    }
    if(thrown){
      if(env!=='battle'||phase==='duel'&&s.disarmed===false){
        staff.visible=false;thrown=null
      }else moveStaff(s.time)
    }
    if(chips.length){
      shard.geometry=chips[0].roll===undefined?stone:splinter
      for(let i=chips.length-1;i>=0;i--){
        const p=chips[i]
        if((p.age+=dt)>=p.life){chips.splice(i,1);continue}
        p.vy-=dt*15
        p.x+=p.vx*dt;p.z+=p.vz*dt
        p.y+=p.vy*dt
        if(p.roll!==undefined){
          const rest=p.floor+p.k*p.thin
          p.roll+=p.turn*dt
          if(p.y<rest){
            p.y=rest;p.vx*=.63;p.vz*=.63;p.vy=p.vy<-.85?-p.vy*.28:0;p.turn*=.32
          }
        }else if(p.y<p.floor+p.k*.51){
          p.y=p.floor+p.k*.51;p.vx*=.59;p.vz*=.59;p.vy=Math.abs(p.vy)*.33;p.turn*=.6
        }
      }
      const clear=finish?clip((.43-finish.t)/.17):0
      if(clear)contactRay.subVectors(finish,camera.position).normalize()
      for(let i=0;i<chips.length;i++){
        const p=chips[i]
        let k=p.k*clip((p.life-p.age)*3)
        // Keep a sightline to the knuckles / heel even in a tight closeup.
        if(clear&&p.thin){
          const x=p.x-finish.x,y=p.y-finish.y,z=p.z-finish.z
          const proj=x*contactRay.x+y*contactRay.y+z*contactRay.z
          const distance=Math.sqrt(Math.max(0,x*x+y*y+z*z-proj*proj))
          k*=1-clear*clip((.33-distance)/.2)
        }
        temp.position.set(p.x,p.y,p.z)
        if(p.roll!==undefined){
          const lift=clip((p.y-p.floor-p.k*p.thin)/.23)
          temp.rotation.set(sin(p.roll)*lift*1.39,p.roll*.59,cos(p.roll)*lift*.88)
        }else if(p.thin)temp.rotation.set(p.turn*p.age,p.age*5+p.turn,p.turn*.32)
        else temp.rotation.set(p.turn*p.age,p.age*3,.7)
        temp.scale.set(k*p.wide,k*(p.thin??.59),k)
        temp.updateMatrix();shard.setMatrixAt(i,temp.matrix);shard.setColorAt(i,chipColor.setHex(p.v))
      }
      shard.instanceMatrix.needsUpdate=true
      if(shard.instanceColor)shard.instanceColor.needsUpdate=true
    }
    shard.count=chips.length
    const upper=phase==='awaken'||phase==='ram'||phase==='enter'||phase==='gods'
    const ground=brawling(phase)?s.hero.y:env==='battle'||upper?9:env==='mountain'?0:null
    billboards.begin(camera,ground)
    if(shard.geometry===splinter){
      for(const p of chips){
        const h=p.y-p.floor
        if(h>.83)continue
        const k=p.k*clip((p.life-p.age)*3)
        shardShade.x=p.x-.1*h;shardShade.y=p.floor+.009;shardShade.z=p.z
        billboards.draw(shardShade,.82/(1+h*7),-p.roll*.59,3.4*p.wide*k+h*.35,3.2*k+h*.45,camera)
      }
    }
    if(thrown){
      const h=staffShade.height
      billboards.draw(staffShade,.75/(1+3*h),Math.PI/2-thrown.bearing,staffShade.width,.28+h*.39,camera)
    }
    const {rx,uy}=billboards
    const line=phase==='army1'||phase==='army2'||phase==='front'
    const emerge=phase==='rival'&&s.elapsed<2.88
    const clearPair=env==='battle'&&s.rival&&!emerge
    const eye=camera.position,ray=billboards.toward
    const depth=p=>(p.x-eye.x)*ray.x+(p.y-eye.y)*ray.y+(p.z-eye.z)*ray.z
    let near=clearPair?Math.max(depth(s.hero),depth(s.rival))+ray.y*1.15:0
    if(emerge&&s.rival)near=depth(s.rival)+ray.y*1.35
    if(line){
      near=depth(s.hero)+ray.y*1.15
      for(const a of s.actors||[])if(a.kind==='soldier'&&(!a.flag||a.flag==='enemy')){
        near=Math.max(near,depth(a)+ray.y*1.15,a.tip?depth(a.tip):0)
      }
    }
    let write=0
    for(let i=0;i<dust.length;i++){
      const p=dust[i]
      p.age+=dt
      if(p.age>=p.life){spare.push(p);continue}
      dust[write++]=p
      const u=p.age/p.life,k=1+p.growth*u
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=p.gravity*dt
      let alpha=p.a*(p.air?sin(Math.PI*u):clip((1-u)*1.64))
      // Keep the windblown wall behind the pair. An individual cloud
      // between the lens and a fist must never wash out its silhouette.
      if(p.air&&p.shape===0&&(clearPair||line||emerge)){
        const front=line?.064:.13
        alpha*=front+(1-front)*clip((depth(p)-near+.51)/1.67)
      }
      if(line&&p.air&&p.shape===3)alpha*=.26+.74*clip((depth(p)-2.7)/2.21)
      const theta=(p.shape===1||p.shape===4)&&!p.ground?Math.atan2(p.vx*uy.x+p.vy*uy.y+p.vz*uy.z,p.vx*rx.x+p.vy*rx.y+p.vz*rx.z):p.angle
      // A thrust towards the camera foreshortens to a glint, never a
      // long sideways stripe. The descending blade still draws a full arc.
      let width=p.w*k
      if(p.tracked){
        const length=Math.hypot(p.vx,p.vy,p.vz)
        const along=(p.vx*ray.x+p.vy*ray.y+p.vz*ray.z)/length
        width*=Math.sqrt(Math.max(.076,1-along*along))
      }
      billboards.draw(p,alpha,theta+p.spin*p.age,width,p.h*k,camera)
    }
    dust.length=write
    if(line)spearGlints(s,camera)
    if(phase==='army1'||phase==='army2')rankDust(s,camera)
    if(emerge)reveal(s,camera)
    if(finish&&phase==='ink')paintFinish(camera)
    if(blow&&phase==='final')paintBlow(dt,camera)
    billboards.finish()
  }
  return {event,update,staff}
}
