import * as T from 'three'
import {smooth,clamp,blinkAmount} from 'app/simulation.js'

// The eye, paper and colour passes all use the current live camera.
// Screen coordinates are bottom-up; the burst itself follows the face in world space.
const screen=`
 varying vec2 v;
 void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const noise=`
 float hash(vec2 p){
   vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
   p3+=dot(p3,p3.yzx+33.33);
   return fract((p3.x+p3.y)*p3.z);
 }
 float n(vec2 p){
   vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 float fb(vec2 p){return .53*n(p)+.27*n(p*2.08)+.14*n(p*4.13)+.06*n(p*9.5);}
`
const compose=`
 varying vec2 v;
 uniform sampler2D picture,actors;
 uniform vec2 res,spot;
 uniform float focus,shut,age,hold,clock,quiet,overlap;
 uniform int mode;
 ${noise}
 vec3 rgb(vec2 p){return sqrt(max(texture2D(picture,p).rgb,vec3(0.)));}
 float lum(vec2 p){return dot(rgb(p),vec3(.29,.6,.11));}
 void main(){
   vec2 px=1./res,xy=(v-.5)*vec2(res.x/res.y,1.);
   float r=length(xy);
   vec3 orig=rgb(v);
   if(mode==1){
     // Defocus drifts outward. Only the last blink changes the set.
     float b=focus*mix(.19+.24*smoothstep(.58,1.,focus),1.,smoothstep(.075,.58,r));
     vec2 wave=vec2(.018*sin(clock*4.+v.y*3.),.008*cos(clock*3.3+v.x*4.))*quiet;
     vec2 p=v+b*wave;vec3 col=vec3(0.);
     for(int i=0;i<12;i++){
       float a=float(i)*2.4;
       vec2 q=b*vec2(cos(a),sin(a))*sqrt(float(i)+.2)*vec2(res.y/res.x,1.)*.0046;
       col+=rgb(p+q)*.68+rgb(p+q-b*wave*2.4)*.32;
     }
     col/=12.;
     if(overlap>0.){
       // Only the face and jaw drift through. The officer's collar and
       // the sand stay underneath until the third blink hides the cut.
       vec2 axis=xy-vec2(0.,.035);
       float edge=1.-smoothstep(.185,.338,length(axis*vec2(1.06,.85)));
       vec2 delta=vec2(res.y/res.x,1.)*vec2(.007+.01*sin(clock*5.),.003)*quiet;
       vec4 ghost=vec4(0.);
       for(int i=0;i<6;i++){
         float a=float(i)*2.4;
         vec2 q=vec2(cos(a)*res.y/res.x,sin(a))*.0033*sqrt(float(i)+.1);
         ghost+=texture2D(actors,p+q+delta);
       }
       ghost/=6.;
       vec3 face=sqrt(max(ghost.rgb/max(ghost.a,.01),vec3(0.)));
       col=mix(col,face,edge*overlap*ghost.a);
     }
     col*=1.-b*smoothstep(.12,.72,r)*.55;
     float gap=.84*(1.-shut)-.1*shut;
     float lid=abs(xy.y+.044*shut)+shut*.18*xy.x*xy.x;
     gl_FragColor=vec4(col*(1.-smoothstep(gap-.05,gap+.05,lid)),1.);return;
   }
   vec2 paper=xy*740.;
   float fleck=hash(floor(gl_FragCoord.xy))-.5;
   float fibre=fb(paper*vec2(.14,.7))-.5;
   float wet=fb(paper*.043)-.5;
   float dry=fb(paper*.49)-.5;
   vec2 q=v+(vec2(dry,fb(paper*.48+52.)-.5)*2.6+wet*.85)*px*max(1.,res.y/640.);
   vec2 dx=vec2(max(1.,res.y*.002),0.)*px,dy=vec2(0.,max(1.,res.y*.002))*px;
   float base=lum(q),u=lum(q+dy),d=lum(q-dy),l=lum(q-dx),rr=lum(q+dx);
   float grad=length(vec2(l-rr,u-d));
   float edge=clamp(grad*.88+abs(base-.25*(l+rr+u+d))*.8,0.,1.);
   float mask=texture2D(actors,q).r;
   float outside=max(max(texture2D(actors,q+dx).r,texture2D(actors,q-dx).r),
                     max(texture2D(actors,q+dy).r,texture2D(actors,q-dy).r));
   float wash=.57*base+.1075*(l+rr+u+d)+wet*.11+dry*.08;
   vec3 parchment=vec3(.984,.956,.898)+.062*wet+.056*fibre+.04*fleck;
   float density=(1.-smoothstep(.04,.87,wash))*.295+.17*edge;
   vec3 bg=parchment*(1.-density);
   float ink=smoothstep(.045,.708,wash);
   ink=mix(ink,floor(ink*6.+.45)/6.,.27);
   vec3 fg=mix(vec3(.044,.041,.039),vec3(.89,.869,.809),ink);
   fg*=1.-min(.81,edge*1.84);
   fg+=.084*fibre+.045*fleck+.081*wet;
   vec3 result=mix(bg,fg,mask);
   result=mix(result,vec3(.085,.076,.061),.69*max(0.,outside-mask));
   float restore=smoothstep(hold-.016,hold+.11,age+.046*length(v-spot));
   gl_FragColor=vec4(mix(result,orig,restore),1.);
 }
`

export function createMemory(renderer,scene,camera,hero){
 const rt=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
 const mask=new T.WebGLRenderTarget(1,1)
 const flat=new T.MeshBasicMaterial({color:0xffffff,fog:false})
 const quadCam=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const u={}
 for(const [key,value] of Object.entries({picture:rt.texture,actors:mask.texture,depthMap:rt.depthTexture,
   res:new T.Vector2(),spot:new T.Vector2(),focus:0,overlap:0,shut:0,clock:0,age:0,hold:0,mode:0,
   quiet:matchMedia('(prefers-reduced-motion: reduce)').matches?0:1}))u[key]={value}
 const plane=new T.PlaneGeometry(2,2)
 const post=new T.Mesh(plane,new T.ShaderMaterial({uniforms:u,vertexShader:screen,fragmentShader:compose,depthWrite:false,depthTest:false}))
 post.frustumCulled=false
 const effects=makeBurst(u,plane)
 let actor,still
 // Reuse the existing mask buffer and the same live model that later
 // appears at the market. The matching camera scales about the eye socket.
 const vision=new T.Scene(),otherEye=new T.PerspectiveCamera()
 const lamp=new T.DirectionalLight(0xffe3c7,2.15)
 lamp.position.set(7,15,6)
 vision.add(new T.HemisphereLight(0xfff4e3,0xc39779,1.57),lamp)
 function doubleExposure(s,zheng){
   const a=s.rival
   const old=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
   const root=zheng.root
   vision.add(root);root.visible=true
   zheng.update({...a,kind:'zheng',t:.8,duration:.8,read:.6,recoil:0,round:0},0)
   otherEye.copy(camera,false)
   otherEye.position.sub(a.eyePoint).multiplyScalar(1/1.21).add(zheng.point('eyes'))
   renderer.setClearColor(0,0);renderer.setRenderTarget(mask)
   renderer.render(vision,otherEye)
   renderer.setClearColor(old,alpha)
   root.visible=false;scene.add(root)
 }
 function draw(s,zheng,overlap){
   const t=s.elapsed,p=s.phase,pov=p==='daze'||p==='recognize'
   const blur=pov||p==='awaken'&&t>2.7&&t<3.83
   const blow=p==='final'&&s.hitAge!=null&&s.punches===s.rival.round&&s.punches<=2
   if(!blur&&(!blow||s.hitAge>1.19)){still=null;return false}
   const age=s.hitAge||0,hold=s.hitHold||.4
   const live=blow&&age<hold+.11
   if(!live&&!blur){
     renderer.render(scene,camera)
     if(s.punches===1)effects.stain(renderer,age)
     return true
   }
   renderer.getDrawingBufferSize(u.res.value)
   const {x:w,y:h}=u.res.value
   if(rt.width!==w||rt.height!==h){rt.setSize(w,h);mask.setSize(w,h);still=null}
   u.mode.value=blur?1:2;u.clock.value=t
   u.overlap.value=overlap
   const drunk=smooth((t-.34)/.52)*(.57+.43*blinkAmount(s))+.16*smooth((t-1.95)/.35)
   u.focus.value=p==='daze'?clamp(drunk):p==='recognize'?1-smooth((t-.09)/.58):.58*smooth((t-2.7)/.38)*(1-smooth((t-3.45)/.38))
   u.shut.value=blinkAmount(s)
   u.age.value=age;u.hold.value=hold
   const key=blow&&s.lag>0?s.punches:null
   if(!key||key!==still){
     if(pov)hero.firstPerson(true)
     renderer.setRenderTarget(rt);renderer.render(scene,camera)
     if(pov)hero.firstPerson(false)
     if(overlap)doubleExposure(s,zheng)
     if(live){
       if(actor!==zheng){
         actor=zheng
         for(const root of [hero.root,zheng.root])root.traverse(o=>o.layers.enable(9))
       }
       const saved=camera.layers.mask,bg=scene.background,old=renderer.getClearColor(new T.Color())
       camera.layers.set(9);scene.background=null;scene.overrideMaterial=flat
       renderer.setClearColor(0);renderer.setRenderTarget(mask);renderer.render(scene,camera)
       renderer.setClearColor(old);scene.overrideMaterial=null;scene.background=bg;camera.layers.mask=saved
       if(key||still==null)effects.pin(s.rival.facePoint,hero.point('right'),camera)
     }
     renderer.setRenderTarget(null)
     still=key
   }
   renderer.render(post,quadCam)
   if(live){
     renderer.autoClear=false
     effects.draw(renderer,camera,s.punches,age/hold)
     renderer.autoClear=true
     if(s.punches===1)effects.stain(renderer,age)
   }
   return true
 }
 return {draw}
}

// One geometry per thrown sheet. The vertices ride an unfolding spine; the
// direction normal to the cloth rotates past the eye so a fold can hide itself.
const sheetVertex=`
 uniform vec4 route;
 uniform vec4 flow;
 uniform float age,hold;
 varying vec2 v;
 varying float light,fade;
 void main(){
   v=uv;
   float q=uv.x,w=uv.y*2.-1.;
   float t=clamp((age/hold-flow.z)/(1.-flow.z),0.,1.);
   float fly=smoothstep(.36,.95,t),open=1.-pow(1.-min(1.,t*1.82),2.);
   float a=route.x,R=route.y,D=route.z,b=flow.x;
   vec3 dir=vec3(cos(a),sin(a),0.),side=vec3(-sin(a),cos(a),0.);
   float front=smoothstep(.52,1.,q);
   float phase=(q-.52)*16.6+b-t*5.;
   float roll=sin(phase)*front;
   float travel=R*((q*.98+.014)*open+fly*(1.43-.7*q));
   vec3 point=dir*(travel+R*front*.078*sin(phase+1.)*open);
   point+=side*(R*flow.y*open*(roll+.075*q*sin(phase*.64)));
   point.z=D*travel+.1*sin(phase+1.6)*front*open;
   point.y-=.085*t*t*q;
   float twist=.49*sin(b+4.*q)+front*1.67*cos(phase+.31);
   float width=route.w*open*(.16+.84*smoothstep(0.,.67,q))*(1.+.12*sin(phase*1.33));
   point+=width*w*(side*cos(twist)+vec3(0.,0.,sin(twist)));
   point.z+=.013*(1.-w*w)+.02;
   light=.78+.18*cos(2.7*twist+.36)+.17*roll+.08*sin(q*12.+b)+.105*cos(w*4.+q*9.);
   fade=smoothstep(.0,.085,t)*(1.-smoothstep(.65,.99,t));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
 }
`
const sheetFrag=`
 varying vec2 v;
 varying float light,fade;
 uniform sampler2D depthMap;
 uniform vec2 res;
 uniform vec3 dye;
 uniform vec4 flow;
 ${noise}
 void main(){
   if(fade<.01||gl_FragCoord.z>texture2D(depthMap,gl_FragCoord.xy/res).x+.000035)discard;
   float q=v.x,w=v.y*2.-1.;
   float scratch=fb(v*vec2(21.,94.));
   float thread=hash(floor(v*vec2(23.,197.)));
   float edge=abs(w)+.13*(scratch-.44);
   float dry=smoothstep(.84,1.,q);
   if(edge>.985||q>.927+.07*sin(w*3.1+flow.x)+.13*(thread-.43)+.09*(scratch-.5))discard;
   if(edge>.91&&thread<.34)discard;
   // Gold double selvage, ochre weft, repeating eight-petal medallions.
   float trim=1.-smoothstep(.013,.035,abs(edge-.768));
   trim+=.7*(1.-smoothstep(.01,.021,abs(edge-.85)));
   vec2 p=vec2(fract(q*5.5+flow.x)-.5,w*.61);
   float phi=atan(p.y,p.x),r=length(p);
   float petals=abs(r-(.168+.102*cos(phi*8.)));
   float damask=(1.-smoothstep(.014,.032,petals))+(1.-smoothstep(.01,.021,abs(r-.303)))*.7;
   vec3 gold=vec3(1.,.739,.362);
   vec3 body=dye*(.83+.31*scratch)+.082*(thread-.5)+.067*(fb(v*vec2(48.,11.))-.48);
   body=mix(body,gold,.56*trim+.39*damask);
   body*=1.-.48*smoothstep(.81,.956,edge);
   body*=.63+.37*smoothstep(.0,.084,v.y);
   float tooth=hash(gl_FragCoord.xy)-.5;
   gl_FragColor=vec4(body*light+tooth*.085,fade*flow.w*(1.-dry*.29));
 }
`

// The first wave is a perforated, stretched liquid sheet rather than rays.
// Different throws share a gravity term, but separate folds and break-up times.
const fluidVertex=`
 uniform vec4 flow;
 uniform float age,hold;
 varying vec2 v;
 varying float t;
 void main(){
   v=uv;
   t=clamp((age/hold-flow.w)/(1.-flow.w),0.,1.);
   float q=uv.x,a=flow.x;
   float rush=1.-pow(1.-min(t/.73,1.),2.);
   float run=(q*rush+.67*pow(t,2.7))*flow.y;
   float fan=(uv.y-.5)*flow.z*rush*(.05+1.35*q);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(
     run*cos(a)-fan*sin(a),run*sin(a)+fan*cos(a)-.24*t*t*q,
     .028+run*(.14+.17*cos(a*5.))+.09*fan,1.);
 }
`
const fluidFrag=`
 varying vec2 v;
 varying float t;
 uniform sampler2D depthMap;
 uniform vec2 res;
 uniform vec4 flow;
 ${noise}
 void main(){
   if(t<.006||gl_FragCoord.z>texture2D(depthMap,gl_FragCoord.xy/res).x+.000025)discard;
   vec2 p=vec2(v.x,v.y-.5);
   float seed=flow.x*28.;
   float f=fb(p*vec2(13.,6.)+seed+t*.51);
   float wobble=fb(p*vec2(46.,18.)+seed)-.5;
   p.y+=.17*(f-.5)+.115*wobble;
   float wet=fb(vec2(p.x*6.-t*1.55,p.y*10.)+seed);
   float beads=fb(p*vec2(26.,15.)+seed+t*.52);
   float edge=abs(p.y)*1.12+max(0.,p.x-.61)*.88;
   float holes=smoothstep(.18,.88,t)*.155+smoothstep(.47,.98,t)*.29;
   float fill=.75*wet+.56*beads+.16*wobble-.432-edge-holes-.061*p.x;
   if(fill<.0)discard;
   float oil=clamp((f-.37)*2.1+.19*sin(flow.x*4.)+wobble*.29,0.,1.);
   vec3 colour=mix(vec3(.202,.105,.066),vec3(.735,.405,.181),oil);
   colour+=vec3(.29,.24,.136)*smoothstep(.65,.82,beads);
   colour*=.61+.39*smoothstep(0.,.036,fill);
   colour+=.073*(hash(gl_FragCoord.xy)-.5);
   gl_FragColor=vec4(colour,(1.-smoothstep(.58,.89,t))*.985);
 }
`
const splash=`
 varying vec2 v;
 uniform vec2 res,spot;
 uniform float age,hold;
 uniform int film;
 ${noise}
 float drop(vec2 p,float size,float key,float t){
   float k=smoothstep(.0,.09,t);
   vec2 q=p/(size*max(.01,k));
   float a=atan(q.y,q.x);
   float rag=smoothstep(.014,.079,size);
   q.x+=q.y*(key==0.?-.56:.32);
   q.y*=1.05-.26*t;
   float shape=.715+(.18+.26*rag)*(fb(q*3.7+key)-.5)+rag*(.077*sin(6.*a+key)+.064*sin(9.*a-key));
   shape+=rag*pow(max(0.,cos(a*6.+key+sin(2.*a))),21.)*.22;
   return shape-length(q);
 }
 void main(){
   vec2 uv=(v-spot)*vec2(res.x/res.y,1.);
   float k=age/hold;
   if(film==1){
     // Stains sit on the lens, independent of the moving shot and camera depth.
     vec2 p=v*vec2(res.x/res.y,1.);
     float blot=-2.;
     for(int i=0;i<23;i++){
       float id=float(i);
       vec2 centre=i==0?vec2(.905,.817):i==1?vec2(.215,-.018):i==2?vec2(.982,.28):
         vec2(.57+.43*hash(vec2(id,37.)),hash(vec2(4.,id)));
       centre.x*=res.x/res.y;
       float size=i==0?.111:i==1?.109:i==2?.093:.004+.022*pow(hash(vec2(4.,id)),2.);
       float t=age-.11-.095*hash(vec2(id,2.));
       centre.y-=max(0.,t)*(.017+size*.4);
       vec2 q=p-centre;
       if(t>0.&&length(q)<size*1.43)blot=max(blot,drop(q,size,id,t));
     }
     if(blot<0.)discard;
     vec3 col=mix(vec3(.244,.102,.047),vec3(.733,.447,.227),smoothstep(.0,.27,blot));
     col+=.21*(fb(p*56.)-.5)+.08*(hash(gl_FragCoord.xy)-.5);
     gl_FragColor=vec4(col,(.97-.44*blot)*(1.-smoothstep(.55,1.135,age)));return;
   }
   float r=length(uv);
   if(r>.27||k>.76)discard;
   float a=atan(uv.y,uv.x);
   float flash=1.-smoothstep(.055,.60,k);
   float grit=hash(floor(gl_FragCoord.xy));
   float jag=fb(vec2(uv.x,uv.y)*109.);
   float brush=pow(abs(sin(a*5.+.9*sin(3.*a)+.6)),21.);
   float ray=pow(abs(cos(a*10.+jag*.63)),19.);
   float reach=(.033+.091*brush+.07*ray+.083*pow(abs(cos(a-.31)),60.))*flash;
   float ring=abs(r-.052*(.32+k*2.)-.018*(jag-.5));
   float alpha=max(1.-smoothstep(reach*.67,reach+.009,r+.033*(jag-.4)),(1.-smoothstep(.0,.006,ring))*(.23+jag)*flash);
   vec3 fire=mix(vec3(.88,.526,.18),vec3(1.,.999,.94),clamp(flash*1.2+grit*.32-r*6.,0.,1.));
   gl_FragColor=vec4(fire,alpha*(1.-smoothstep(.38,.63,k)));
 }
`
function makeBurst(u,plane){
 const stage=new T.Scene(),fan=new T.Group(),spray=new T.Group()
 stage.add(fan,spray)
 const strips=new T.PlaneGeometry(1,1,86,5)
 const screenCam=new T.OrthographicCamera(-1,1,1,-1,0,2)
 function mesh(parent,geo,vs,fs,uniforms){
   const mat=new T.ShaderMaterial({uniforms:{...u,...uniforms},vertexShader:vs,fragmentShader:fs,
     transparent:true,side:T.DoubleSide,depthWrite:false,depthTest:false})
   mat.forceSinglePass=true
   const m=new T.Mesh(geo,mat)
   m.frustumCulled=false
   if(parent)parent.add(m)
   return m
 }
 const flare=mesh(null,plane,screen,splash,{film:{value:0}})
 const lens=mesh(null,plane,screen,splash,{film:{value:1}})
 const red=[.868,.302,.125],blue=[.156,.421,.432],plum=[.602,.254,.224],gold=[.91,.572,.244],indigo=[.255,.334,.403]
 // bearing, length, depth slope, half width, colour, fold, curve, delay, opacity
 const bands=[
   [.58,1.77,-.37,.093,indigo,3.4,.16,.055,.74],
   [.26,2.46,-.73,.059,gold,1.4,.109,.071,.64],
   [-.04,1.63,-.19,.045,red,4,.157,.07,.84],
   [.81,1.44,.23,.163,red,4.13,.182,.0,1],
   [.92,1.29,.035,.044,gold,3.3,.119,.013,.94],
   [.22,1.89,.14,.136,plum,.96,.125,.025,1],
   [-.28,1.42,.24,.115,blue,1.42,.134,.04,1],
   [-.52,1.14,.11,.041,indigo,5.7,.125,.061,.87],
   [-1.83,.69,.36,.072,red,3.9,.18,.037,.99],
   [-2.64,1.09,1.04,.167,gold,1.1,.16,.01,1],
   [2.72,1.33,.88,.10,blue,4.62,.114,.028,.95],
   [2.91,1.18,1.10,.027,gold,1.41,.105,.033,.9],
   [3.09,1.24,1.07,.076,plum,.83,.122,.047,.98],
   [-.19,1.31,.64,.031,gold,3.21,.119,.018,.92]
 ]
 for(const [i,[a,r,d,w,col,fold,bend,lag,opacity]] of bands.entries()){
   const m=mesh(fan,strips,sheetVertex,sheetFrag,{route:{value:new T.Vector4(a,r,d,w)},
    dye:{value:new T.Vector3(...col)},flow:{value:new T.Vector4(fold,bend,lag,opacity)}})
   m.renderOrder=i
 }
 for(const flow of [[.41,1.86,1.28,0],[.68,1.45,.68,.017],[.24,1.55,.66,.044],[.02,1.39,.48,.04],[-2.49,.98,.28,.016],[.91,1.08,.39,.061]]){
   mesh(spray,strips,fluidVertex,fluidFrag,{flow:{value:new T.Vector4(...flow)}})
 }
 const drops=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({transparent:true,depthWrite:false}),240)
 drops.frustumCulled=false;drops.renderOrder=21
 stage.add(drops)
 const m=new T.Object3D(),tint=new T.Color()
 const rng=i=>Math.abs(Math.sin(i*78.243)*5642.96)%1
 function specks(t,liquid){
   for(let i=0;i<drops.count;i++){
     const f=rng(i+2),a=i<64?i*2.4:i<82?-2.55+.3*(f-.5):.41+(f-.5)*1.07
     const g=rng(i+853),q=clamp((t-rng(i+6)*.16)*1.7),speed=i<64?.13+.43*g:.64+1.27*g
     const d=speed*q*(1.73-.74*q)*(liquid?1:.54)
     const r=(.002+.012*Math.pow(rng(i+23),5))*(liquid?1:.68)*smooth(q*12)*(1-smooth((t-.47)/.48))
     m.position.set(Math.cos(a)*d,Math.sin(a)*d-t*t*(liquid?.42:.18),.054+d*rng(i+7)*.46)
     m.rotation.set(0,.36*i,a-t*.48)
     m.scale.set(r*(2.64-q*1.5),r,r);m.updateMatrix()
     drops.setMatrixAt(i,m.matrix)
     tint.setHex(i<64&&f>.35?0xf4bd55:g<.55?0x4a2a17:0xa25c22)
     drops.setColorAt(i,tint)
   }
   drops.instanceMatrix.needsUpdate=true;drops.instanceColor.needsUpdate=true
 }
 return {
   pin(face,fist,camera){
     const origin=face.clone().lerp(fist,.57),p=origin.clone().project(camera)
     u.spot.value.set(.5+.5*p.x,.5+.5*p.y)
     stage.position.copy(origin)
     stage.quaternion.copy(camera.quaternion)
     stage.scale.setScalar(2*Math.tan(camera.fov*Math.PI/360)*camera.position.distanceTo(origin)/2.28)
   },
   draw(renderer,camera,round,t){
     fan.visible=round===2;spray.visible=round===1
     specks(t,round===1)
     renderer.render(stage,camera);renderer.render(flare,screenCam)
   },
   stain(renderer,age){
     if(age<.15||age>1.135)return
     u.age.value=age
     renderer.autoClear=false;renderer.render(lens,screenCam);renderer.autoClear=true
   }
 }
}
