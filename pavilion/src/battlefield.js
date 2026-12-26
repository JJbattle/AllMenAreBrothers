// The ridge is still painted by valley.js. The ranks and the four moving
// curtains of dust below it stay in world space as the player circles them.
import * as T from 'three';
import {stoneRelief} from './relief.js';

const {sin,cos,PI,hypot,max,abs}=Math;
const ink=0x29282b, oxide=0x604536, brass=0xc0975b, linen=0xe2bf80;
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
function bed(x,z){
  const edge=smooth(11,15,hypot(x,z));
  const wind=sin(z*.9+x*.28)+.53*sin(z*2.08-x*.71)+.22*sin(z*4+x*1.7);
  return .008*wind+edge*(.22*wind+.28)+smooth(12,28,hypot(x,z))*(1.3+.58*sin(x*.43+z*.34));
}

function earth(root,grain){
  const g=new T.PlaneGeometry(86,86,120,120).rotateX(-PI/2),p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,bed(p.getX(i),p.getZ(i)));
  g.computeVertexNormals();
  const mat=new T.MeshLambertMaterial();
  mat.onBeforeCompile=s=>{
    s.uniforms.grain={value:grain};
    s.fragmentShader='uniform sampler2D grain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      vec2 q=(vUv-.5)*vec2(86.,-86.);
      vec4 soil=texture2D(grain,q*vec2(.13,.22));
      vec4 grit=texture2D(grain,q*.52+soil.rg*.009);
      float light=texture2D(grain,q*.045).a;
      float track=q.y+.29*q.x+.52*sin(q.x*.57)+.09*soil.a;
      float rut=1.-smoothstep(.03,.14,abs(abs(track)-.66));
      float scratch=smoothstep(.04,.28,1.-min(soil.b,grit.b));
      float fold=.27*(soil.g+grit.g-1.)+.27*(soil.a-.5)+.22*(grit.a-.5);
      vec3 pigment=mix(vec3(.198,.112,.067),vec3(.75,.485,.262),.58*light+.42*soil.a);
      diffuseColor.rgb=pigment*(1.+fold-.46*scratch-.37*rut*grit.a);
    `);
  };
  mat.defines={USE_UV:''};
  const sand=new T.Mesh(g,mat);
  sand.receiveShadow=true;root.add(sand);
}

// Sweep short rings for the helmets, pauldrons and shields. Batch each layer
// once, keeping a flex weight for the men, the spear shafts and the silk.
function shapes(root,clock,grain){
  const xyz=[],colors=[],indices=[],wind=[],up=new T.Vector3(0,1,0);
  const origin=new T.Vector3(),rot=new T.Quaternion(),v=new T.Vector3(),tone=new T.Color();
  let size=1,phase=0,motion=0,distant=false;
  function place(x,z,yaw=0,scale=1,pulse=0){
    origin.set(x,bed(x,z),z);rot.setFromAxisAngle(up,yaw);
    size=scale;phase=pulse;
  }
  function vertex(x,y,z,col,f=1,flex=motion){
    v.set(x,y,z).multiplyScalar(size).applyQuaternion(rot).add(origin);
    xyz.push(v.x,v.y,v.z);
    tone.set(col).multiplyScalar(f);
    colors.push(tone.r,tone.g,tone.b);
    wind.push(flex,phase,origin.x,origin.z);
  }
  function quad(a,b,c,d){indices.push(a,b,c,a,c,d)}
  function pipe(col,from,to,r,end=r,n=6,depth=1){
    if(distant)n=Math.min(n,5);
    const k=xyz.length/3,A=new T.Vector3(...from),B=new T.Vector3(...to);
    const axis=B.clone().sub(A).normalize();
    const spin=new T.Quaternion().setFromUnitVectors(up,axis);
    for(let j=0;j<n;j++){
      const a=2*PI*j/n;
      const dir=new T.Vector3(sin(a),0,cos(a)*depth).applyQuaternion(spin);
      for(const [o,w,f] of [[A,r,.72],[B,end,1]]){
        vertex(o.x+w*dir.x,o.y+w*dir.y,o.z+w*dir.z,col,f);
      }
      const lo=k+j*2,hi=k+((j+1)%n)*2;
      quad(lo,hi,hi+1,lo+1);
      if(j>1)indices.push(k,lo,lo-2,k+1,lo-1,lo+1);
    }
  }
  function blade(col,a,b,w){
    const k=xyz.length/3;
    vertex(...a,col,.71);vertex(a[0]+w,a[1],a[2],col);vertex(...b,col,1.42);
    indices.push(k,k+1,k+2);
  }
  function finish(label,castShadow){
    const g=new T.BufferGeometry();
    for(const [key,values,n] of [['position',xyz,3],['color',colors,3],['gust',wind,4]])
      g.setAttribute(key,new T.Float32BufferAttribute(values,n));
    g.setIndex(indices.slice());g.computeVertexNormals();
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    mat.onBeforeCompile=s=>{
      s.uniforms.windTime=clock;
      s.uniforms.grain={value:grain};
      s.vertexShader='attribute vec4 gust; uniform float windTime; varying vec4 weave;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float f=gust.x, t=windTime+gust.y;
        // Near a boundary, a whole sentry or banner can come between camera
        // and player. Dissolve from its root, not limb by limb.
        vec3 base=(modelViewMatrix*vec4(gust.z,1.,gust.w,1.)).xyz;
        float clearance=smoothstep(1.2,2.45,length(base));
        float towardEye=(mat3(modelViewMatrix)*vec3(gust.z,0.,gust.w)).z;
        if(length(gust.zw)>8.5)
          clearance*=smoothstep(6.65,7.8,-base.z+3.6*abs(base.x)+5.*(1.-smoothstep(0.,2.5,towardEye)));
        weave=vec4(position.x+.48*position.z,position.y+.19*position.z,max(0.,f),clearance);
        if(f>0.){
          float wave=sin(11.*f-5.1*t+position.y*.82);
          transformed.z+=f*(.32*wave+.09*cos(23.*f-7.*t+position.y));
          transformed.y+=f*(.19*sin(9.*f-4.5*t)+.07*wave+.1*sin(22.*f-6.*t));
        }else if(f<0.){
          float rise=max(0.,position.y+f+1.);
          transformed.x+=.029*sin(2.27*t)*rise;
          transformed.y+=.048*sin(3.12*t)*min(rise,1.);
          transformed.z+=.043*cos(t*1.51)*rise;
        }
      `);
      s.fragmentShader='uniform sampler2D grain; varying vec4 weave;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        if(weave.w<1. && weave.w<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
        vec4 worn=texture2D(grain,weave.xy*.63);
        diffuseColor.rgb*=.66+.29*worn.a+.22*worn.b;
      `).replace('#include <opaque_fragment>',`
        float rim=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
        outgoingLight+=vec3(.17,.098,.032)*rim;
        // Backlit silk catches a little fire even on a fold facing away.
        outgoingLight+=diffuseColor.rgb*smoothstep(0.,.012,weave.z)*.39;
        #include <opaque_fragment>
      `);
    };
    const m=new T.Mesh(g,mat);m.name=label;m.castShadow=castShadow;m.receiveShadow=true;
    root.add(m);
    xyz.length=colors.length=wind.length=indices.length=0;
  }
  function standard(x,z,h,w,rnd){
    place(x,z,0,1,rnd()*6);
    const pole=y=>[.14*y,y,0];
    pipe(oxide,pole(-.24),pole(h),.068,.044);
    pipe(brass,pole(h),pole(h+.3),.084,.006);
    for(const y of [h,h-.14,h-w*.31])pipe(0x842e23,pole(y-.09),pole(y),.086);
    // Broken pennants have three long tears with their own streamers. Keep
    // the ragged fly irregular while the hoist remains sewn to the pole.
    function strip(y,width,len,c,rows){
      const cols=distant?14:36,k=xyz.length/3;
      for(let j=0;j<=rows;j++){
        const a=j/rows,tail=rows===1?len:len*(.62+.11*sin(a*13)+rnd()*.25+.21*sin(PI*a));
        for(let i=0;i<=cols;i++){
          const t=i/cols,u=t*tail;
          const f=sin(u*9+a*5);
          const v=h-y-a*width*(1-.59*t)-.53*u+.11*f*t+.067*rnd()*t;
          const b=rows>1&&(j===0||j===rows||i===0) ? .61 : 1;
          vertex(.14*v+w*u,v,.13*sin(u*12+a*2)*t,c,b*(1+.32*f+.32*rnd()),u);
          const p=k+j*(cols+1)+i;
          if(i&&j&&(t<.48||j!==6&&j!==12&&j!==4||rows===1))quad(p-cols-2,p-cols-1,p,p-1);
        }
      }
    }
    strip(.05,.304*w,1,0x862d22,17);
    strip(-.01,.065,.58,0x67241b,1);
    strip(w*.29,.069,.81,0x8d3524,1);
  }
  function soldier(x,z,yaw,scale,phase,style,far){
    place(x,z,yaw,scale,phase);
    origin.y-=far ? .15 : .035;
    motion=-1-origin.y;
    const coat=style===1?0x544039:0x41414a;
    const metal=0x5d5b59;
    const ring=(color,y,r,end,h,z0=0,depth=.82,n=8)=>
      pipe(color,[0,y,z0],[0,y+h,z0+.16*h],r,end,n,depth);
    // Weight forward, one knee flexed under the skirt.
    for(const s of [-1,1]){
      const foot=[s*.36,.052,s*.379];
      const knee=[s*.271,.464,s*.25+.26];
      pipe(ink,foot,knee,.076,.106,5);
      pipe(coat,knee,[s*.15,.84,0],.145,.133,5);
      if(!far){
        pipe(ink,[foot[0],.054,foot[2]-.068],[foot[0]+s*.046,.052,foot[2]+.21],.092,.076);
        const shin=(f)=>foot.map((v,i)=>v+(knee[i]-v)*f);
        for(const f of [.24,.42,.68])pipe(0x896343,shin(f),shin(f+.043),.089+.023*f,.089+.023*f);
        pipe(oxide,shin(.91),shin(1.12),.139,.15);
      }
    }
    ring(coat,.59,.34,.21,.385,-.04);
    ring(ink,.93,.219,.32,.505,.018);
    ring(far?0x7d5335:0xb68055,1.45,.105,.131,.275,.237,1,12);
    ring(metal,1.667,.187,.096,.136,.22);
    ring(brass,1.8,.048,.016,.066,.244);
    const shield=style===1;
    const grip=style===0?[.33,1.2,.51]:[.403,1,.46];
    const elbow=style===0?[-.415,1.34,.05]:[-.42,1.25,.008];
    for(const s of [-1,1]){
      const hand=s<0?[-.48,1.09,.258]:grip;
      const arm=s<0?elbow:[.398,1.197,.202];
      pipe(coat,arm,[.25*s,1.40,.117],.14,.137);
      pipe(coat,arm,hand,.125,.078);
      if(!far){
        const wrist=arm.map((x,i)=>x*.23+hand[i]*.77);
        pipe(brass,wrist,hand,.112,.091);
        pipe(0xaa6c42,[hand[0],hand[1]-.052,hand[2]],[hand[0],hand[1]+.064,hand[2]],.074,.076,9);
      }
    }
    if(far){
      ring(ink,1.615,.193,.205,.036,.22);
      ring(oxide,.928,.235,.236,.066,.019);
      ring(ink,1.442,.067,.11,.071,.284);
    }else{
      ring(oxide,.615,.34,.338,.046,-.047);
      for(let k=0;k<3;k++)ring(k===2?oxide:metal,.584+.089*k,.392-.047*k,.364-.05*k,.079,-.06+.022*k,.86,12);
      ring(0x8b3227,.935,.23,.238,.096,.005);
      ring(brass,.985,.245,.245,.025,.014);
      for(let j=0;j<5;j++)ring(metal,1.053+.076*j,.256+j*.021,.248+j*.021,.068,.038+j*.018,.8,13);
      for(const j of [-1,1])pipe(0x543e2f,[j*.161,1.024,.171],[j*-.195,1.399,.332],.031,.039);
      for(const s of [-1,1]){
        for(let j=0;j<3;j++){
          const a=[s*(.386-.052*j),1.253+j*.068,.082+j*.013];
          pipe(metal,a,[a[0]-.029*s,a[1]+.067,a[2]],.162,.154,9);
        }
        pipe(ink,[s*.136,1.425,.213],[s*.132,1.658,.233],.067,.07);
        pipe(ink,[s*.018,1.58,.395],[s*.096,1.599,.352],.011,.019);
        pipe(ink,[s*.051,1.558,.38],[s*.071,1.559,.37],.009);
        pipe(ink,[s*.002,1.514,.365],[s*.072,1.482,.34],.012,.018);
        pipe(0x75573e,[s*.149,1.456,.288],[s*.163,1.633,.274],.039,.024);
      }
      ring(0xd09669,1.513,.02,.014,.068,.384);
      ring(ink,1.413,.014,.092,.075,.296);
      ring(0x6e2b24,1.832,.045,.051,.05,.245);
      pipe(0x922e21,[0,1.88,.245],[.102,1.927,.085],.05,.025);
      pipe(0x802718,[.102,1.927,.085],[.187,1.835,-.012],.025,.003);
      ring(ink,1.641,.203,.208,.027,.224,1,14);
      ring(brass,1.659,.198,.196,.025,.224,1,12);
      ring(metal,1.682,.178,.142,.078,.23,1,14);
      ring(metal,1.755,.142,.065,.064,.243,1,14);
      pipe(brass,[0,1.685,.412],[0,1.8,.336],.014,.012);
    }
    if(shield){
      const disk=(col,r,z0,d)=>pipe(col,[-.48,1.15,z0],[-.48,1.15,z0+d],r,r*.97,12);
      disk(oxide,.436,.272,.075);disk(brass,.432,.348,.022);disk(metal,.39,.368,.028);
      disk(ink,.147,.396,.073);disk(brass,.103,.47,.03);
      pipe(brass,[.315,1,.44],[.47,1,.474],.039);
      pipe(linen,[.411,1.074,.463],[.651,1.76,.78],.075,.012,4,.42);
    }else{
      const tilt=.24+.19*sin(phase);
      const point=t=>style===0?[grip[0]+t*.89,grip[1]+t*.12,grip[2]+t*.278]:
        [grip[0]+t*tilt,grip[1]+t,grip[2]+.12*t];
      const reach=style===0?1.22:1.81+.43*cos(phase);
      pipe(oxide,point(-1.15),point(reach),.025,.021,5);
      pipe(0xa33f27,point(reach-.12),point(reach+.03),.071,.029,5);
      pipe(linen,point(reach),point(reach+.32),.068,.001,4);
    }
    motion=0;
  }
  return {place,pipe,blade,finish,standard,soldier,beginRanks(){distant=true}};
}

// Dust is thickest at the foot of the ranks. Use crossed world projections so
// it cannot develop a vertical seam as the camera turns past the valley.
function squall(root,grain,clock,rnd){
  for(const [radius,depth,strength] of [[29,8.3,1],[18,4.9,.86],[13,2.95,.91],[8.7,1.02,.54]]){
    const mat=new T.ShaderMaterial({
      uniforms:{grain:{value:grain},wind:{value:clock},height:{value:depth},strength:{value:strength}},
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      vertexShader:`
        varying vec3 p;
        varying float distanceToEye;
        void main(){
          p=position;
          vec4 eye=modelViewMatrix*vec4(p,1.);
          distanceToEye=length(eye.xyz);
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`
        varying vec3 p;
        varying float distanceToEye;
        uniform sampler2D grain;
        uniform float wind,height,strength;
        void main(){
          vec2 flow=vec2(p.x-wind*2.,p.z+wind*.54);
          vec2 uv=vec2(flow.x+.62*flow.y,p.y-.17*flow.x)*vec2(.042,.103);
          vec2 side=vec2(flow.y-.32*flow.x,p.y-.29*flow.x)*vec2(.072,.24);
          vec4 sweep=texture2D(grain,uv);
          vec4 eddy=texture2D(grain,side+sweep.rg*.021+wind*.02);
          float fleck=texture2D(grain,uv*7.7-.04*wind).a;
          float density=.61*sweep.a+.29*eddy.a+.10*fleck;
          float edge=p.y/height+.88*(.5-density);
          float alpha=(1.-smoothstep(.14,1.,edge))*(.51+.61*density);
          alpha*=smoothstep(2.6,6.4,distanceToEye)*strength;
          vec3 dust=mix(vec3(.121,.062,.037),vec3(.99,.565,.25),
              clamp(1.23*density-.26+.21*(sweep.g-.6)+.18*edge,0.,1.));
          gl_FragColor=vec4(dust,alpha);
          #include <colorspace_fragment>
        }`
    });
    const g=new T.CylinderGeometry(radius,radius,depth+2,76,1,true).translate(0,depth/2-1,0);
    const bank=new T.Mesh(g,mat);bank.renderOrder=31-radius;root.add(bank);
  }
  const grit=[];
  for(let i=0;i<840;i++)grit.push(38*rnd()-19,rnd()**2*4.7+.18,34*rnd()-17);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(grit,3));
  const motes=new T.Points(g,new T.ShaderMaterial({
    uniforms:{wind:clock},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float wind;
      varying float glow;
      void main(){
        vec3 p=position;
        p.x=mod(p.x+19.+wind*(3.3+.75*cos(position.z)),38.)-19.;
        p.y+=.14*sin(wind*3.5+p.x*.6+position.z);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        float a=sin(position.x*21.+wind*2.);
        gl_PointSize=clamp((13.+7.*a)/max(.01,-eye.z),1.,3.);
        glow=(.42+.29*a)*smoothstep(.5,4.,-eye.z);
      }`,
    fragmentShader:`
      varying float glow;
      void main(){
        gl_FragColor=vec4(.99,.69,.34,glow*(1.-smoothstep(.12,.5,distance(gl_PointCoord,vec2(.5)))));
        #include <colorspace_fragment>
      }`
  }));
  motes.renderOrder=24;root.add(motes);
}

export function makeBattlefield(scene){
  const root=new T.Group(),clock={value:0};
  root.name='醉境 · 边疆战场';
  root.position.set(-22.5,9,-44);root.rotation.y=PI*.5;
  root.visible=false;scene.add(root);
  let seed=38941;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const grain=stoneRelief();
  earth(root,grain);
  const {place,pipe,blade,finish,standard,soldier,beginRanks}=shapes(root,clock,grain);
  // Clumped blade grass, tufts, broken arrow shafts and loose shale. Keep
  // the fighting area free of upright obstacles.
  for(let i=0;i<810;i++){
    const x=rnd()*34-17,z=rnd()*34-17;
    const edge=max(abs(x),abs(z))>8.43;
    place(x,z,rnd()*1.7-.85);
    const w=(edge ? .58 : .105)*rnd()**3+.028;
    pipe(rnd()<.4?0x72513c:0x986c49,[0,-w*.17,0],[w*.32,w*(.21+.38*rnd()),.05*w],w,w*.63,5,.64);
    if(!edge)continue;
    if(rnd()<.27)for(let j=0;j<22;j++){
      const u=rnd()-.5,v=rnd()-.5;
      blade(j%2?0xbb8849:0xe5b76a,[u,-.061,v],[u+.19+rnd()*.46,.12+rnd()*.39,v-.16],.022+rnd()*.038);
    }
    if(rnd()<.068){
      const y=.38+rnd()*.4;
      pipe(ink,[0,-.08,0],[.33,y,0],.012);
      for(const s of [-1,1])blade(oxide,[.252,y*.74,0],[.335+.05*s,y,0],.033*s);
    }
  }
  for(const [x,z,yaw] of [[3.42,-1.4,-.7],[-5.46,1.48,.43],[1.39,6.25,-2.1],[-2.51,-6.84,-.82]]){
    place(x,z,yaw);
    pipe(oxide,[-1,.034,0],[.76,.031,0],.036);
    pipe(0x922c1b,[.59,.033,0],[.77,.033,0],.052);
    pipe(0xbeb2a0,[.77,.033,0],[1.13,.022,0],.064,.001,4);
    blade(0x9a3226,[.61,.032,0],[.07,.022,.38],.14);
  }
  finish('战场 · 断枪枯草',false);
  for(const [x,z,yaw,style] of [[-5,-9.5,.68,0],[5.4,-9.7,-.56,1],[1.74,-12.4,-.16,2],
    [-9.35,-3,1.11,1],[10.08,-1.7,-1.16,0],[-9.91,4.63,1.92,2],[9.35,6.2,-2,1],
    [3.52,10.55,-2.92,0],[-4.7,11,2.61,1]]){
    soldier(x,z,yaw,1.09+rnd()*.13,rnd()*11,style,false);
  }
  standard(-8.4,-8.17,4.84,5.83,rnd);
  standard(10.86,-5.94,4.24,3.71,rnd);
  standard(3.1,11.5,4.66,4.85,rnd);
  finish('战场 · 前锋与残旗',true);
  beginRanks();
  for(const [r,n] of [[15.8,36],[20.7,69],[24.9,91]]){
    for(let i=0;i<n;i++){
      const a=2*PI*(i+.42*rnd())/n,dist=r+1.73*rnd(),x=dist*sin(a),z=-dist*cos(a);
      const style=i%7===0?1:2;
      soldier(x,z,-a+.52*rnd()-.33,.91+rnd()*.29,rnd()*28,style,true);
      if(i%17===5)standard(x+.96,z-.57,3.34+1.24*rnd(),2.25+rnd()*1.39,rnd);
    }
  }
  finish('战场 · 沙中军阵',false);
  squall(root,grain,clock,rnd);
  return {root,update(dt,time){clock.value=time??clock.value+dt}};
}
