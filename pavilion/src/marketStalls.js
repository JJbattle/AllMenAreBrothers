import * as T from 'three';

// The butcher's trestle is angled into the crossroads. From the street
// its sign reads right to left. From the side the swinging cloth remains.
const {PI,sin,cos}=Math;
const oak=0x8d6044,walnut=0x603e31,dark=0x462e28,bamboo=0xbe905b,rope=0xdab581;
const linen=0xf2dcaa,rust=0xac412d,ink=0x302829,iron=0x535150;
const sides=[-1,1];

function paintedSign(cloth,rand){
  const canvas=document.createElement('canvas');
  canvas.width=cloth?256:1024;canvas.height=cloth?386:284;
  const w=canvas.width,h=canvas.height,c=canvas.getContext('2d');
  c.fillStyle=cloth?'#a03924':'#e6c894';c.fillRect(0,0,w,h);
  for(const [inset,stroke] of [[9,5],[19,2]]){
    c.strokeStyle=cloth?'#e3b570':'#8a4829';c.lineWidth=stroke;
    c.strokeRect(inset,inset,w-inset*2,h-inset*2);
  }
  c.font='bold 197px STKaiti,KaiTi,"Kaiti SC","Noto Serif CJK TC","Songti TC",serif';
  c.textAlign='center';c.textBaseline='middle';
  if(cloth){
    c.fillStyle='#f1dfb0';c.fillText('肉',w*.5,h*.48);
    c.fillRect(69,60,118,6);c.fillRect(69,314,118,6);
  }else{
    Array.from('鋪肉家鄭').forEach((ch,i)=>{
      c.save();c.translate(181+i*219,143);c.rotate(.045*sin(3*i+4));
      c.fillStyle='#faeecc';c.fillText(ch,1,4);c.fillStyle='#3f2621';c.fillText(ch,0,0);c.restore();
    });
    c.font='bold 32px serif';c.fillStyle='#b9472e';c.fillRect(38,192,43,43);
    c.fillStyle='#f7dca6';c.fillText('印',60,216);
  }
  for(let i=0;i<4300;i++){
    c.fillStyle=rand()<.53?'#57392124':'#fff1c72b';
    c.fillRect(rand()*w,rand()*h,rand()*15,rand()*1.9);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return new T.MeshBasicMaterial({map,side:T.DoubleSide});
}

// The stall timbers, customers and wickerwork share one unwrapped batch.
// Faded pigment follows the grain, with a dark, broken dry-brush at edges.
export function makeMarketStalls(root){
  let state=542631;
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  const clock={value:0},alarm={value:0};
  const vertices=[],colors=[],indices=[],motion=[];
  let cx=0,cz=0,N=0,C=1,scale=1,kind=0,phase=0;
  function frame(x,z,yaw=0,s=1){
    cx=x;cz=z;N=sin(yaw);C=cos(yaw);scale=s;
  }
  const color=new T.Color(),v=new T.Vector3(),up=new T.Vector3(0,1,0);
  const q=new T.Quaternion(),dir=new T.Vector3();
  function vertex(x,y,z,tint,value=1,weight=0){
    vertices.push(cx+(C*x+N*z)*scale,y*scale,cz+(C*z-N*x)*scale);
    color.set(tint).multiplyScalar(value*(.946+.108*rand()));
    colors.push(color.r,color.g,color.b);
    motion.push(kind,kind===1?weight:phase,N,C);
  }
  function quad(a,b,c,d){indices.push(a,b,c,a,c,d)}
  function block(t,x,y,z,w,h,d){
    const corners=[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1],
                   [-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1]];
    // Split the edges so the narrow face of a plank does not shade its top.
    for(const face of [[0,1,2,3],[5,4,7,6],[1,5,6,2],[4,0,3,7],[3,2,6,7],[4,5,1,0]]){
      const k=vertices.length/3;
      for(const index of face){
        const [a,b,c]=corners[index];
        vertex(x+a*w/2,y+b*h/2,z+c*d/2,t,b===1?1.1:.73);
      }
      quad(k,k+1,k+2,k+3);
    }
  }
  // Swept, tapered rings. The axis is the local Y direction before rotation.
  function rod(t,a,b,r,R=r,n=7,depth=1){
    const k=vertices.length/3;
    dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    q.setFromUnitVectors(up,dir.normalize());
    for(const [p,radius] of [[a,r],[b,R]]){
      for(let i=0;i<n;i++){
        const angle=i*PI*2/n;
        v.set(radius*cos(angle),0,radius*depth*sin(angle)).applyQuaternion(q);
        vertex(p[0]+v.x,p[1]+v.y,p[2]+v.z,t,.9+.15*cos(angle));
      }
    }
    for(let i=0;i<n;i++){
      const a=k+i,b=k+(i+1)%n;
      quad(a,a+n,b+n,b);
      if(i>0&&i<n-1)indices.push(k,a,b,k+n,b+n,a+n);
    }
  }
  function cyl(t,x,y,z,r,R,h,n=10,d=1){rod(t,[x,y,z],[x,y+h,z],r,R,n,d)}
  function oval(t,x,y,z,w,h,d,n=7,rows=4){
    const k=vertices.length/3;
    for(let j=0;j<=rows;j++){
      const a=PI*(j/rows-.5),f=Math.max(.02,cos(a));
      for(let i=0;i<n;i++){
        const angle=i*PI*2/n;
        vertex(x+w*f*cos(angle),y+h*sin(a),z+d*f*sin(angle),t,.87+.29*sin(a));
        if(j){
          const b=k+j*n+i,c=k+j*n+(i+1)%n;quad(b-n,b,c,c-n);
        }
      }
    }
  }
  function canopy(width,depth,h,tint){
    const w=width/2,d=depth/2;
    for(const s of sides){
      for(const j of sides){
        const x=s*(w-.17),z=j*(d-.13),top=h+(j===1?0:.49);
        cyl(oak,x,-.056,z,.06,.049,top+.14);
        cyl(dark,x,.005,z,.078,.07,.34);
        for(let i=0;i<4;i++)cyl(i%2?bamboo:rope,x,top-.17+i*.034,z,.071,.071,.03);
        rod(walnut,[x,top-.48,z],[x-s*.53,top,z],.036);
      }
      rod(oak,[-w,h+(s<0?.49:0),s*(d-.13)],[w,h+(s<0?.49:0),s*(d-.13)],.052);
      rod(oak,[s*(w-.17),h+.49,-d],[s*(w-.17),h,d],.05);
    }
    const cols=64;
    for(let i=0;i<cols;i++){
      const k=vertices.length/3;
      for(let j=0;j<14;j++){
        for(const side of [0,1]){
          const u=(i+side)/cols,f=Math.min(1,j/10),g=Math.max(0,(j-10)/3);
          const fold=sin(18.84*u+.1)*.033+.015*sin(87*u);
          const z=depth*(f-.5)+g*fold;
          const y=h+.54*(1-f)-.18*sin(PI*f)+.069+fold-g*(.24+.084*Math.abs(sin(8*PI*u)));
          const edge=j===13||j===11||i===0||i===cols-1;
          kind=1;
          vertex((u-.5)*width,y,z,edge?rope:i%8===0?linen:tint,1.08+.22*sin(52*u)-.15*g,g);
          kind=0;
        }
        if(j>0){
          const p=k+j*2;quad(p-2,p,p+1,p-1);
        }
      }
    }
  }
  function trestle(x,z,width,depth,h){
    for(const s of sides){
      for(const j of sides)block(walnut,x+s*(width/2-.13),h/2,z+j*(depth/2-.13),.09,h,.11);
      for(const y of [.22,h-.12])block(oak,x,y,z+s*(depth/2-.1),width,.102,.075);
    }
    for(let i=0;i<4;i++)block([0xbc8761,0xaa734d,0x9f6846,0xc28f6a][i],x,h-.04,z+depth*((i+.5)/4-.5),width,.08,depth/4-.006);
  }
  function basket(x,y,z,r,produce){
    const h=r*.87;
    cyl(0x987041,x,y,z,r*.69,r,h,16);
    for(let i=0;i<7;i++){
      const f=(i+.5)/7,a=r*(.725+.31*f);
      cyl(i%2?bamboo:0xb48753,x,y+f*h,z,a,a,h*.088,16);
    }
    for(let i=0;i<13;i++){
      const a=i*2*PI/13;
      rod(i%2?bamboo:0xd4a366,[x+.68*r*cos(a),y,z+.68*r*sin(a)],
        [x+r*cos(a),y+h,z+r*sin(a)],.012,.009,4);
    }
    cyl(rope,x,y+h,z,r*1.066,r*1.066,.029,16);
    cyl(0x62412a,x,y+h+.027,z,r*.938,r*.938,.005,16);
    for(let i=0;i<16;i++){
      const angle=i*2.4,a=r*Math.sqrt(i/16)*.76;
      const u=x+cos(angle)*a,v=z+sin(angle)*a,b=y+h+.06+r*.31*(1-i/16),w=r*(.165+.08*rand());
      if(produce===0){
        const t=[0x739253,0x8cac69,0xa6b870][i%3];
        oval(t,u,b,v,w,w*1.4,w,6);
        for(const s of sides)rod(i%2?0x4f7746:0x698c54,[u,b-w*.98,v],[u+s*w*1.1,b+w*1.32,v-w*.48],.008,w*.65,5);
      }else if(produce===1){
        oval(i%3?0xeb9f34:0xc44f2b,u,b,v,w,w*.96,w,7);
        cyl(0x556e32,u,b+w*.81,v,w*.34,.003,w*.21,5);
      }else{
        oval(i%3?0xd2af5d:0xa0a653,u,b,v,w,w*1.36,w,6);
        oval(i%3?0xe7be67:0xafae52,u,b+w*1.53,v,w*.73,w*.8,w*.73,6);
        cyl(0x594b2b,u,b+w*2.1,v,.009,.007,.058,5);
      }
    }
  }
  function crockery(x,z,r,h){
    const t=rand()>.54?0x697d76:0x915737;
    cyl(t,x,.012,z,r*.64,r,h*.57,13);
    cyl(t,x,h*.57,z,r,r*.46,h*.32,13);
    cyl(0x4c3e32,x,h*.88,z,r*.5,r*.56,h*.12,13);
    cyl(dark,x,h,z,r*.47,r*.47,.006);
    cyl(rope,x,h*.52,z,r*1.02,r*1.03,.025,13);
  }
  frame(-3.83,-4.23,.26);
  canopy(4.27,2.38,2.85,0x9a4940);
  trestle(0,.62,3.78,.98,.91);
  // A single slab board with burnished nail heads and a hand-lettered face.
  block(walnut,0,2.77,1.27,2.61,.74,.103);
  for(const s of sides){
    block(bamboo,0,2.77+s*.358,1.33,2.64,.038,.022);
    block(bamboo,s*1.29,2.77,1.33,.038,.7,.022);
    for(const j of sides)oval(0xd7ad6c,1.25*s,2.77+.316*j,1.347,.024,.024,.012);
  }
  const sign=new T.Mesh(new T.PlaneGeometry(2.46,.637),paintedSign(false,rand));
  sign.position.set(cx+1.333*N,2.77,cz+1.333*C);
  sign.rotation.y=.26;sign.name='鄭家肉鋪';root.add(sign);
  const poleX=1.95;
  rod(walnut,[poleX-.3,2.76,1.06],[poleX+.92,2.76,1.06],.036);
  rod(walnut,[poleX,2.35,1.06],[poleX+.63,2.76,1.06],.03);
  const cloth=new T.Mesh(new T.PlaneGeometry(.56,.96,7,14).translate(0,-.48,0),paintedSign(true,rand));
  cloth.position.set(cx+2.39*C+1.13*N,2.75,cz+1.13*C-2.39*N);cloth.rotation.y=.64;
  cloth.name='肉幌';cloth.castShadow=true;root.add(cloth);
  // Rind, meat and ivory fat give the cuts a distinct shape in the shade.
  const meat=0xb65648,fat=0xffd6b4;
  rod(walnut,[-1.99,2.32,0],[1.97,2.32,0],.054);
  for(let i=0;i<7;i++){
    const x=-1.64+i*.55,b=1.29+.17*rand();
    rod(iron,[x,2.36,0],[x,2.01,0],.012);
    rod(iron,[x,2.01,0],[x+.082,2.08,0],.012);
    if(i%3===0){
      rod(fat,[x,2.118,0],[x-.04,b+.35,0],.061,.125);
      oval(meat,x-.035,b+.23,0,.187,.276,.148,10,6);
      oval(fat,x-.098,b+.24,.047,.159,.24,.092,9);
      oval(0xc96653,x-.07,b+.229,.102,.113,.182,.066,8);
    }else{
      for(let j=0;j<5;j++){
        const f=j-2;
        rod(j%2?fat:meat,[x+f*.064,2.11,0],[x+f*.066-.05,b+.018*f,-.02],.051,.047,6);
      }
      rod(rope,[x-.166,2.05,.04],[x+.16,2.05,.04],.014);
    }
  }
  for(let j=0;j<7;j++){
    const x=-1.59+.29*j,z=.45+.33*rand();
    for(let k=0;k<3;k++)block(k===1?fat:meat,x,.943+k*.038,z,.247,.044,.32+.05*rand());
  }
  cyl(0x775035,.92,.91,.64,.398,.4,.19,17);
  cyl(0xd2a672,.92,1.10,.64,.397,.395,.017,17);
  for(let i=0;i<18;i++){
    const x=.92+rand()*.39-.25,z=.64+rand()*.38-.18;
    rod(0x9d764e,[x,1.12,z],[x+.115,1.12,z-.068],.005);
  }
  block(iron,.89,1.18,.65,.324,.15,.035);block(0xbac0bd,.89,1.119,.65,.329,.03,.04);
  rod(oak,[1,1.22,.65],[1.31,1.31,.65],.026,.037);
  cyl(0x9f693a,1.58,.91,.62,.14,.196,.095,12);
  crockery(-1.54,1.41,.28,.56);crockery(-1.06,1.51,.21,.4);
  basket(-.49,0,1.58,.294,0);
  frame(5.64,-3.13,-1.49);
  canopy(3.95,2.08,2.61,0x546d74);
  trestle(0,.55,3.54,.98,.7);
  for(let i=0;i<5;i++)basket(-1.35+i*.68,.7,.57,.296,i%3);
  for(let i=0;i<3;i++)basket(-1.24+i*.91,.002,.988,.312,(i+1)%3);
  frame(-5.72,1.33,1.52);
  canopy(3.66,2.03,2.54,0x927044);
  trestle(0,.49,3.34,1.12,.79);
  for(let i=0;i<4;i++)basket(-1.23+.81*i,.79,.62,.344,(i+2)%3);
  for(let i=0;i<4;i++)crockery(-1.37+.71*i,1.14,.23+rand()*.076,.28+rand()*.37);
  frame(5.93,4.85,-1.69);
  trestle(0,.56,2.36,.94,.65);
  for(let i=0;i<3;i++)basket(-.75+.75*i,.65,.61,.335,i);
  // All of the watchers face the action. Their upper bodies draw back
  // at slightly different times as the first blow lands.
  const cloths=[0x7e9093,0x975642,0x536a77,0x6d806d,0x7d6272,0xa37d50,0x665859];
  function citizen(x,z,yaw,i,s){
    frame(x,z,yaw,s);kind=2;phase=i*1.58;
    const t=cloths[i%cloths.length],skin=i%3?0xdb9f72:0xe9b582;
    const long=i%3===1;
    for(const k of sides){
      const u=.137*k;
      oval(ink,u,.056,.072,.083,.063,.155);
      cyl(0x514b49,u,.09,0,.071,.117,.63,7);
      cyl(0xbaab94,u,.112,0,.079,.086,.185,7);
    }
    cyl(t,0,long?.17:.47,0,long?.32:.297,.212,long?.76:.46,10,.79);
    cyl(t,0,.92,0,.19,.264,.441,10,.72);
    cyl(ink,0,.906,0,.222,.217,.079,10,.8);
    cyl(rope,0,.97,0,.216,.218,.014,10,.8);
    rod(linen,[-.132,1.405,.113],[.063,1.186,.155],.033);
    rod(linen,[.141,1.401,.103],[-.126,1.014,.16],.033);
    cyl(skin,0,1.296,0,.09,.086,.18);
    oval(skin,0,1.544,.018,.147,.182,.145,10,6);
    oval(ink,0,1.621,-.024,.162,.154,.148,11,5);
    oval(skin,0,1.512,.156,.025,.037,.025);
    rod(0x752e27,[-.03,1.46,.145],[.036,1.455,.145],.008);
    for(const k of sides){
      oval(ink,k*.057,1.556,.15,.017,.01,.009);
      rod(ink,[k*.03,1.58,.16],[k*.089,1.594,.134],.009,.006);
      oval(skin,k*.14,1.526,.018,.025,.045,.024);
      const u=k*.31,elbow=[u,1.028+.044*k+.067*sin(i+k),.071];
      const palm=i%4===0?[k*.307,.738+.125*k,.137]:
        i%4===1?[k*.090,1.041+.068*k,.26]:
        i%4===2?[k*.194,1.195+.244*k,.23]:[k*.243,.986+.247*k,.24];
      rod(t,[.18*k,1.274,0],elbow,.123,.121,8);
      rod(t,elbow,palm,.137,.103,8);
      oval(skin,...palm,.064,.068,.066);
    }
    if(long){
      oval(ink,0,1.766,-.05,.095,.107,.099);
      rod(bamboo,[-.149,1.73,-.052],[.136,1.798,-.065],.009);
      oval(rust,-.134,1.733,-.052,.045,.045,.036);
    }else if(i%3===0){
      cyl(bamboo,0,1.656,0,.342,.056,.161,14);
      cyl(0x745437,0,1.647,0,.353,.353,.024,14);
      cyl(rope,0,1.69,0,.297,.292,.024,14);
    }else{
      cyl(ink,0,1.626,0,.165,.136,.171);
      cyl(t,0,1.64,0,.173,.17,.048);
      oval(ink,0,1.45,.113,.082,.057,.046);
    }
    kind=0;
    // Faint contact at both soles also reaches the shaded shop fronts.
    for(const k of sides){
      const a=vertices.length/3;
      vertex(.137*k,.002,.067,0x6e584a);
      for(let j=0;j<8;j++){
        vertex(.137*k+.106*cos(j*PI/4),.001,.067+.182*sin(j*PI/4),0xba9780);
        indices.push(a,a+1+(j+1)%8,a+1+j);
      }
    }
  }
  [[-5.45,-6.62,.72],[-4.26,-6.96,.38],[-3,-7.45,.53],[-2.1,-8.42,.26],
    [2.62,-7.41,-.39],[3.41,-6.86,-.51],[4.52,-6.15,-.65],[4.61,-.28,-1.72],
    [5.55,-3.52,-1.16],[-5.61,1.06,1.66],[-4.6,3.83,2.29],[-4.59,4.87,2.54],
    [5.98,4.8,-2.04],[4.63,7.89,-2.8],[-4.76,8.6,2.92],
    [2.19,-13.93,-.54],[-.72,-12.1,.51],[-2.41,-11.17,.5],[.51,12.65,3]
  ].forEach(([x,z,yaw],i)=>citizen(x,z,yaw,i,.88+.16*rand()));

  const geo=new T.BufferGeometry();
  for(const [name,array,size] of [['position',vertices,3],['color',colors,3],['gesture',motion,4]])
    geo.setAttribute(name,new T.Float32BufferAttribute(array,size));
  geo.setIndex(indices);geo.computeVertexNormals();
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile=s=>{
    s.uniforms.stallTime=clock;s.uniforms.tension=alarm;
    s.vertexShader='attribute vec4 gesture;uniform float stallTime,tension;varying vec3 fibre;\n'+
      s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        fibre=position;
        float t=stallTime;
        if(gesture.x>1.5){
          float stepBack=smoothstep(.1+.12*sin(gesture.y),.92,tension);
          float lift=smoothstep(.17,1.65,position.y);
          float watch=sin(1.71*t+gesture.y);
          transformed.xz-=gesture.zw*((.027*watch+.105*stepBack)*lift+.075*stepBack);
          transformed.y+=lift*(.01*watch-.065*stepBack);
          transformed.xz+=vec2(gesture.w,-gesture.z)*.039*sin(t+gesture.y)*lift;
        }else if(gesture.x>.5){
          float breeze=sin(position.x*5.3+position.z*4.1-t*2.);
          transformed.xz+=gesture.zw*.053*gesture.y*breeze;
          transformed.y+=gesture.y*.021*breeze;
        }`);
    s.fragmentShader='varying vec3 fibre;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 coord=vec2(fibre.x+.51*fibre.z,fibre.y+.09*fibre.x);
      vec2 grain=floor(coord*vec2(37.,260.));
      float stroke=fract(52.982*fract(dot(grain,vec2(.06711,.00584))));
      diffuseColor.rgb*=.934+.12*stroke+.034*sin(dot(coord,vec2(8.,29.)));
    `);
  };
  const props=new T.Mesh(geo,material);
  props.name='菜市口 · 肉案与市人';props.castShadow=props.receiveShadow=true;
  root.add(props);
  return (time,fear=0)=>{
    clock.value=time;alarm.value=fear;
    cloth.rotation.x=.062+.074*sin(time*2.2);
    cloth.rotation.z=.064*sin(time*1.44);
  };
}
