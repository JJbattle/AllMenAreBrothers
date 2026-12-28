import {burstTime,burstContact} from './defense.js';
import {catchTime,release,resetTime,ramp} from './contest.js';
// Lu Zhishen. All joints and cloth are authored in metres, +Z forward.
// Each rigid part is packed into one vertex-coloured geometry at construction.
import * as THREE from 'three';

const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const {sin,cos,PI,sqrt,pow,max,min} = Math;
const tau = PI*2, mix = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const down = V(0,-1,0);
const skin=0xd39d7e, cheek=0xc88666, warm=0xe5af86, shade=0x965a46;
const beard=0x372d2a, hair=0x4d3c35, black=0x251f1e;
const gold=0xc1875b, light=0xe9b77c, dark=0x8a5234, trim=0xae6739;
const sash=0x583930, pants=0x8c867c, wrap=0xdfd4be, edge=0x786451;

// One small linear-data atlas. Pigment follows the cloth's angular/height UVs,
// even as the hem deforms. The broad marks survive mip filtering at a distance.
let wash;
function pigment(){
  if(wash || typeof document==='undefined')return wash||null;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const ctx=canvas.getContext('2d');
  let seed=231;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const brown='#36221d',pale='#ffffef',blue='#343542';
  function mark(x,y,dx,dy,w,k,ink,alpha){
    ctx.fillStyle=ink;ctx.globalAlpha=alpha;
    const length=Math.hypot(dx,dy)||1;
    const nx=-dy/length,ny=dx/length;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x+dx*.46+nx*(k+w),y+dy*.46+ny*(k+w),x+dx,y+dy);
    ctx.quadraticCurveTo(x+dx*.6+nx*(k-w),y+dy*.6+ny*(k-w),x,y);
    ctx.fill();
  }
  function pleat(x,y,dx,dy,k,w=4){
    mark(x,y,dx,dy,w*3.8,k,brown,.28);
    mark(x,y,dx,dy,w,k,brown,.67);
    mark(x+3,y+4,dx*.82,dy*.8,w*1.6,k,pale,.85);
    mark(x-2,y-1,dx*.67,dy*.64,w*.36,k,brown,.7);
  }
  function seam(y,offset=0){
    ctx.globalAlpha=.53;ctx.fillStyle=brown;ctx.fillRect(0,y-1,1024,1.9);
    ctx.globalAlpha=.72;ctx.fillStyle=pale;ctx.fillRect(0,y+1,1024,1.5);
    for(let x=0;x<1024;x+=13){
      mark(x,y+offset,8,rand()*1.8-1,1.9,-.6,pale,.96);
      mark(x,y+offset+1.7,8,0,1.5,0,brown,.78);
    }
  }
  for(let band=0;band<8;band++){
    ctx.save();ctx.translate(0,band*128);
    ctx.beginPath();ctx.rect(0,0,1024,128);ctx.clip();
    ctx.fillStyle='#c3c3c3';ctx.fillRect(0,0,1024,128);
    const flesh=band===0||band===1, vertical=band===2||band===4||band===7;
    // A very light wash, crossed by drier strokes following the warp.
    for(let i=0;i<420;i++){
      const fine=i>92,x=rand()*1110-40,y=rand()*150-8;
      const dx=vertical?rand()*30-10:rand()*99+20;
      const dy=vertical?rand()*58+13:rand()*14-4;
      mark(x,y,dx,dy,fine?1.7:19,rand()*16-8,rand()>.58?blue:pale,
          (fine?.24:.15)*(flesh?.45:1));
    }
    if(band===1){
      // Anatomical planes of the exposed shoulder, neck and scapula.
      mark(489,15,92,8,24,8,brown,.31);
      mark(510,22,2,52,7,-5,brown,.42);
      mark(515,21,4,37,8,-2,pale,.77);
      mark(521,34,87,17,16,-8,pale,.48);
      mark(524,29,82,18,8,-8,pale,.55);
      mark(530,55,88,-2,12,23,brown,.135);
      mark(531,51,65,6,2.5,15,brown,.44);
      mark(625,61,51,-15,11,-12,brown,.27);
      mark(540,30,98,10,3,-8,pale,.84);
      mark(850,59,112,12,11,15,brown,.145);
      mark(874,65,98,10,4,12,brown,.235);
      mark(880,40,95,-9,7,13,pale,.46);
    }
    if(band===2){
      // Waist gathers taper towards the weighted, twice-turned hem.
      for(let i=0;i<16;i++){
        const x=i*64+rand()*33,dx=rand()*90-56;
        pleat(x,2,dx,30+rand()*74,rand()*22-12,2.7+rand()*4);
        mark(x+12,0,dx-22,42,12,2,blue,.33);
        if(i%3)pleat(x-34,118,rand()*53-20,-30-rand()*44,-8,3);
      }
      pleat(448,118,82,-93,-10,5);
      pleat(518,116,48,-41,-11,3);
      seam(108,5);seam(122,-4);
    }
    if(band===3){
      for(let i=0;i<11;i++){
        const x=i*95+rand()*68;
        pleat(x,89+rand()*34,rand()*160-80,-78*rand()-10,32*rand()-17,3.5);
      }
      pleat(360,35,159,21,25);
      pleat(412,55,88,37,11);
      pleat(564,96,-107,-3,28);
      pleat(363,45,31,47,-6);
      seam(13,5);
    }
    if(band===4 || band===5){
      for(let i=0;i<11;i++){
        const x=i*102+rand()*53;
        pleat(x,103,rand()*178-110,-20-rand()*55,-5+rand()*22,4);
        if(i%2)pleat(x,14,70+rand()*51,35,-9,3);
      }
      if(band===4)seam(94,6);
    }
    if(band===6){
      seam(99,-5);seam(80,6);
      seam(64,6);
      for(const x of [34,470,497,531,940,982]){
        mark(x,16,7,67,8,10,brown,.7);
        mark(x+3,20,10,58,5,9,pale,.9);
      }
      for(let i=0;i<28;i++){
        const x=rand()*1024;
        mark(x,rand()*35+21,rand()*59,31,7,10,pale,.59);
      }
    }
    if(band===0){
      // Subtle planes on the forearm and deltoid, broken ink at the elbow.
      mark(482,10,97,56,38,-39,pale,.36);
      mark(485,47,159,-13,17,22,brown,.14);
      mark(523,55,95,-12,4,16,brown,.38);
      mark(633,83,143,-14,18,5,pale,.4);
      mark(654,67,96,-9,4,14,brown,.31);
      mark(660,88,73,-28,8,6,brown,.18);
      mark(722,60,49,-31,4,8,brown,.32);
      mark(231,27,85,43,18,13,brown,.17);
      mark(269,26,72,36,12,12,pale,.62);
      mark(154,93,44,-20,8,-9,brown,.2);
    }
    if(band===7){
      for(let i=0;i<120;i++)mark(i*8.6,rand()*60,rand()*18-13,47+rand()*75,rand()*6+2,7,
        i%3?pale:brown,.71);
    }
    ctx.restore();
  }
  wash=new THREE.CanvasTexture(canvas);
  wash.anisotropy=2;
  return wash;
}

// Keep lighting continuous across the duplicate vertices of the wrap seam.
function normals(g,seams){
  g.computeVertexNormals();
  const a=g.attributes.normal.array;
  for(let j=0;j<seams.length;j+=2){
    const i=seams[j],k=seams[j+1];
    const x=a[i]+a[k],y=a[i+1]+a[k+1],z=a[i+2]+a[k+2];
    const scale=1/(Math.sqrt(x*x+y*y+z*z)||1);
    a[i]=a[k]=x*scale;a[i+1]=a[k+1]=y*scale;a[i+2]=a[k+2]=z*scale;
  }
}

class Part {
  constructor(){
    this.positions=[]; this.colors=[]; this.indices=[]; this.uvs=[]; this.seams=[];
    this.color=new THREE.Color();
  }
  // Parametric rings. U winds around the body, V goes from heel to crown.
  rings(color,n,m,point,band=0){
    const start=this.positions.length/3;
    if (typeof color !== 'function') this.color.setHex(color);
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const a=tau*(i%n)/n,t=j/m;
      const [x,y,z,value=1]=point(a,t,j);
      if (typeof color==='function') this.color.setHex(color(a,t,j));
      const c=this.color;
      this.positions.push(x,y,z);
      this.colors.push(c.r*value,c.g*value,c.b*value);
      // Sample a clean area for the shaved scalp, away from the arm creases.
      this.uvs.push(i/n,band<0?1-(8+20*(1-t))/1024:1-(band*128+6+116*(1-t))/1024);
      const k=start+(n+1)*j+i;
      if (i===0)this.seams.push(k*3,(k+n)*3);
      if (j<m && i<n){
        this.indices.push(k,k+1,k+n+1,k+n+1,k+1,k+n+2);
      }
    }
  }
  oval(color,x,y,z,rx,ry,rz,slant=0,n=12){
    this.rings(color,n,Math.max(5,n>>1),(a,t)=>{
      const h=-cos(PI*t),r=sin(PI*t),u=r*sin(a),w=r*cos(a);
      return [x+u*rx,y+h*ry+u*slant,z+w*rz,1+.13*h];
    });
  }
  // Rows [height, radius X, radius Z, forward offset, lateral offset, folds]
  loft(color,rows,n=20,band=0){
    this.rings(color,n,rows.length-1,(a,t,j)=>{
      const [y,rx,rz=rx,z=0,x=0,fold=0]=rows[j];
      const q=sin(7*a+1.9*t)+.5*sin(4*a-2*t)+.3*sin(12*a-2*t);
      const r=1+fold*q;
      return [x+rx*sin(a)*r,y+fold*.075*sin(5*a+t),z+rz*cos(a)*r,
              .90+.13*t+fold*2.1*q+.026*sin(a*3+t*4)];
    },color===gold?4:color===pants?5:color===0x62564f?6:band);
  }
  // Tapered brush marks following the surface, also used for the belt cord.
  line(color,p,r,n=6,segments=p.length*2){
    const path=new THREE.CatmullRomCurve3(p.map(v=>V(...v)));
    const f=path.computeFrenetFrames(segments,false);
    const centers=path.getPoints(segments);
    this.rings(color,n,segments,(a,t,j)=>{
      const pt=centers[j],b=f.binormals[j],normal=f.normals[j];
      const radius=typeof r==='function'?r(t):r;
      const q=radius*cos(a),s=radius*sin(a);
      return [pt.x+q*normal.x+s*b.x,pt.y+q*normal.y+s*b.y,pt.z+q*normal.z+s*b.z];
    });
  }
  mesh(parent,materials,outline=true){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uvs,2));
    g.setIndex(this.indices);normals(g,this.seams);
    const obj=new THREE.Mesh(g,materials.paint);
    obj.castShadow=obj.receiveShadow=true;
    if(outline)obj.add(new THREE.Mesh(g,materials.ink));
    parent.add(obj);
    return obj;
  }
}

function makeFace(parent,materials){
  const p=new Part();
  p.loft(skin,[
    [-.02,0],[-.015,.077,.088,.025],[.032,.119,.119,.017],
    [.078,.138,.133,.01],[.125,.135,.145,.001],[.178,.132,.139,-.003],
    [.215,.12,.128,-.006],[.244,.102,.107,-.008],[.265,.076,.083,-.009],
    [.28,.044,.044,-.009],[.285,0,0,-.008]
  ],28,-1);
  // Dark crescent of stubble behind a shaved crown.
  p.rings(hair,30,4,(a,t)=>{
    const h=pow(max(0,.38-.62*cos(a)),.63);
    const b=.107-.041*h+.077*h*t+.008*sin(a*13)*h;
    const s=h>0?1.025:.87;
    return [.136*sin(a)*s,b,.144*cos(a)*s-.002,.71+.85*t*t+.33*pow(sin(a*8),2)];
  },7);
  p.oval(beard,0,.021,.065,.127,.09,.097,0,20);
  for(let i=-5;i<=5;i++){
    const x=i*.0185;
    p.oval(i%3?beard:hair,x,-.007+.032*Math.abs(i)/5,.118-.047*pow(i/5,2),
        .025,.065+.012*cos(i*5),.041,-i*.002,8);
  }
  for(const s of [-1,1]){
    p.oval(beard,.103*s,.064,.064,.032,.069,.046,.01*s);
    p.oval(skin,.136*s,.082,.004,.028,.048,.022,.008*s);
    p.oval(cheek,.144*s,.086,.014,.015,.031,.014,.006*s);
    p.oval(warm,.14*s,.068,.021,.012,.015,.008);
    p.oval(cheek,.072*s,.09,.111,.042,.032,.017,-.007*s);
    // Outer tips of eyebrows rise, upper lids and pupils sit below them.
    p.line(black,[[.009*s,.132,.149],[.046*s,.15,.143],[.08*s,.154,.118],[.111*s,.15,.081]],
      t=>.016*pow(1-t,.52));
    p.line(0xf1d8af,[[.024*s,.111,.144],[.048*s,.114,.139],[.08*s,.122,.118]],
      t=>.007*sin(PI*t));
    p.oval(black,.045*s,.112,.144,.006,.006,.005,0,8);
    p.line(black,[[.017*s,.113,.147],[.046*s,.12,.142],[.072*s,.123,.127],[.094*s,.132,.105]],
      t=>.005*sin(PI*t));
    p.line(shade,[[.022*s,.105,.144],[.061*s,.103,.133],[.087*s,.11,.118]],t=>.0024*sin(PI*t));
    p.line(beard,[[0,.054,.158],[.04*s,.047,.164],[.078*s,.035,.146],[.097*s,.051,.131]],
      t=>.018*pow(1-t,.44));
    p.oval(cheek,.023*s,.082,.151,.015,.012,.015);
    p.oval(shade,.019*s,.077,.166,.007,.004,.004,0,8);
  }
  p.oval(skin,0,.112,.143,.019,.04,.022);
  p.oval(warm,0,.087,.163,.025,.021,.02);
  p.oval(black,0,.039,.16,.039,.01,.007);
  p.oval(cheek,0,.028,.161,.024,.005,.005);
  return p.mesh(parent,materials);
}

function chest(parent,materials){
  const p=new Part();
  const body=[
    [.02,.23,.166,0],[.1,.27,.218,.026],[.18,.298,.255,.037],
    [.265,.304,.248,.034],[.34,.306,.226,.016],[.43,.32,.21,0],
    [.494,.326,.19,-.004],[.542,.305,.162,-.005],
    [.588,.24,.13,-.01],[.625,.164,.119,-.009],[.659,.105,.095,0],[.704,.1,.091,.01]
  ];
  // Pectoral plane with a shallow crease beneath it, continuous with chest.
  p.rings(skin,40,body.length-1,(a,t,i)=>{
    const [y,rx,rz,z]=body[i];
    const delta=pow(max(0,cos(a+.61)),10);
    const lift=[0,0,0,0,-.014,.04,.024,.004,0,0,0,0][i];
    // Pick out the two planes of the shoulder blade in the exposed back.
    const blade=pow(max(0,cos(a-3.81)),12)*sin(PI*clamp((y-.32)/.30,0,1));
    const spine=pow(max(0,-cos(a)),110);
    return [sin(a)*(rx+.017*blade),y,z+cos(a)*(rz+.024*blade-.008*spine)+delta*lift,
      .93+.14*t+delta*lift*3+.1*blade-.12*spine];
  },1);
  p.oval(shade,-.179,.407,.207,.012,.008,.004);
  p.oval(cheek,0,.162,.281,.012,.009,.007);
  // Cloth winds from above the left shoulder around the exposed right ribs.
  function robe(a,t){
    const shoulder=pow(.5+.5*sin(a),1.25);
    const top=.247+.391*shoulder-.08*cos(a);
    const h=mix(.061,top,t);
    let j=0;while(j<body.length-2 && h>body[j+1][0])j++;
    const l=body[j],r=body[j+1],u=clamp((h-l[0])/(r[0]-l[0]),0,1);
    const fold=sin(26*t-3*sin(a))+sin(14*t+2*a)*.8+sin(5*a+2*t)*.54;
    const q=.023+.009*fold+.009*pow(t,4);
    const x=mix(l[1],r[1],u),z=mix(l[2],r[2],u),offset=mix(l[3],r[3],u);
    return [(x+q)*sin(a),h,(z+q)*cos(a)+offset,.91+.133*fold];
  }
  p.rings(gold,56,27,robe,3);
  for (const [k,col,rad] of [[1,dark,.012],[.978,light,.008],[.89,trim,.005],[.48,dark,.003],[.35,trim,.004]]) {
    const path=Array.from({length:49},(_,i)=>robe(i*tau/48,k).slice(0,3));
    p.line(col,path,rad,6,72);
  }
  p.oval(gold,.24,.528,-.003,.122,.085,.137,.004,18);
  return p.mesh(parent,materials);
}

function hip(parent,materials){
  const p=new Part();
  p.oval(pants,0,-.011,0,.276,.155,.19);
  p.loft(sash,[[.044,.264,.219,.016],[.062,.301,.243,.019],[.118,.316,.26,.027],[.14,.302,.259,.027]],32);
  for (let i=0;i<3;i++){
    const path=Array.from({length:41},(_,k)=>{
      const a=k*tau/40;
      return [( .312+i*.005)*sin(a),.066+.021*i+.013*sin(2*a+i*1.7),(.253+i*.008)*cos(a)+.025];
    });
    p.line([0x70402e,0x86553a,0x4f332c][i],path,.014,6,48);
  }
  p.oval(sash,.227,.089,.215,.06,.048,.047);
  p.line(0x7d4b35,[[.226,.088,.218],[.278,.137,.221],[.321,.108,.197],[.266,.077,.228],[.23,.091,.221]],.013);
  return p.mesh(parent,materials);
}

function hem(parent,materials){
  // Animate only the skirt's vertices; its folds fall over both knees when sitting.
  const p=new Part(),n=52,m=16;
  p.rings((a,t,j)=>j===0?dark:j===1?light:j===2?trim:gold,n,m,(a,t)=>{
    const fold=.94+.125*(sin(11*a-2*t)+.72*cos(7*a+6*t)+.55*sin(5*a+3*t));
    return [0,0,0,fold];
  },2);
  const skirt=p.mesh(parent,materials);
  skirt.frustumCulled=skirt.children[0].frustumCulled=false;
  const g=skirt.geometry, pos=g.attributes.position, seams=p.seams;
  pos.setUsage(THREE.DynamicDrawUsage);
  const samples=Array.from({length:n},(_,i)=>{
    const a=i*tau/n,s=sin(a),c=cos(a),forward=max(0,c);
    const drape=.412+.044*sin(3*a+1.7)+.038*sin(5*a)-.022*c;
    const open=pow(max(0,cos(a+.4)),8);
    const rows=Array.from({length:m+1},(_,j)=>{
      const t=j/m,d=1-t;
      const f=sin(11*a-2*t)+.72*cos(7*a+6*t)+.55*sin(5*a+3*t);
      const pleat=(.009+.009*d)*f;
      return {
        x:(.294+.122*d+pleat)*s,
        y:.085-d*(drape-.112*open)+.016*f*d,
        z:(.239+.104*d+pleat)*c+.02,
        seatedY:.093+sin(d*PI)*(.121*forward+.024)-d*(.2-.214*forward)+pleat*.35,
        seatedZ:forward*d*.127,
        d
      };
    });
    return {rows,a,s,c,blend:.5+.5*clamp(s*2.08,-1,1),
      curve:1.18-.23*cos(3*a),front:pow(forward,.68),side:s*pow(Math.abs(s),1.5)};
  });
  return (time,stride,walk,sit,knees,stance)=>{
    // Blend the two knees' influence continuously across the centre seam.
    // The mesh is sewn to the pelvis. Bring both knees into that
    // rotating space before expanding the cloth around the breeches.
    const inv=parent.quaternion.clone().invert();
    const pin=leg=>leg.shin.position.clone().sub(parent.position).applyQuaternion(inv);
    const l=pin(knees[0]),r=pin(knees[1]);
    const weight=1-clamp(sit*1.65-.49,0,1);
    for(let i=0;i<n;i++){
      const {rows,a,s,c,blend,curve,front,side}=samples[i];
      const moveX=.009*sin(time*2+3*a)+walk*.014*sin(stride);
      const moveZ=walk*(.014*sin(stride*2+a)-.037*s*cos(stride));
      const drop=max(.07,-mix(l.y,r.y,blend));
      const kneeX=mix(l.x,r.x,blend);
      const kneeZ=mix(l.z,r.z,blend);
      const raised=clamp((.30-drop)/.129,0,1)*pow(front,.78)*weight;
      for(let j=0;j<=m;j++){
        const row=rows[j],d=row.d;
        let x=row.x+d*moveX,y=mix(row.y,row.seatedY,sit),z=row.z+d*moveZ+sit*row.seatedZ;
        if(weight>0 && y<.08) {
          const f=clamp(-y/drop,0,1);
          const Cx=mix(.14*s,kneeX,f),Cz=kneeZ*f;
          const w=clamp((.077-y)*8.1,0,1)*weight;
          const radius=.193+max(0,kneeZ-.18)*.34*f;
          if(c>0) z+=w*front*min(.259,max(0,Cz+radius-.251)*curve)*(1-.21*d*d);
          if(c<0) z-=w*(-c)*max(0,-Cz+radius-.215);
          x+=w*side*(max(0,Math.abs(Cx)-.144)+.016+.03*walk);
          if(stance)z+=w*front*.055*blend;
          y+=w*front*max(0,-drop-y+.102)*.61;
          // Clear the leading knee when one foot is a full stair above its mate.
          y+=raised*d*(.145+.101*sin(PI*d));
          z+=raised*d*.075;
          if(c<0){
            const opening=max(0,Math.abs(kneeX)-.12);
            const panel=w*f*pow(-c,.66);
            z-=panel*(.028+opening*.36);
            x+=panel*s*(.041+opening*.35);
          }
        }
        pos.setXYZ(j*(n+1)+i,x,y,z);
        if(i===0)pos.setXYZ(j*(n+1)+n,x,y,z);
      }
    }
    pos.needsUpdate=true;normals(g,seams);
  };
}

function limbs(root,materials,s){
  const p=new Part(),q=new Part(),r=new Part(),a=new Part(),b=new Part(),h=new Part();
  p.loft(pants,[[-.49,0],[-.45,.136,.136,.009,0,.055],[-.403,.158,.149,0,0,.072],
    [-.333,.138,.133,0,0,.073],[-.25,.131,.127,0,0,.062],[-.146,.127,.127,0,0,.042],
    [-.02,.128,.131],[.061,.124,.144],[.09,0]],26);
  q.loft(pants,[[-.15,.081],[-.132,.101,.11,0,0,.046],[-.117,.12,.123,0,0,.084],
    [-.072,.137,.128,0,0,.052],[-.02,.128,.121],[.064,.095,.099],[.096,0]],22);
  q.loft(wrap,[[-.45,.063],[-.42,.069],[-.34,.072],[-.22,.093],[-.13,.101,.099],[-.086,.082]]);
  for(let j=0;j<6;j++){
    const y=-.421+j*.05,rad=.071+.0058*j;
    q.rings((a,t,i)=>i===0?edge:wrap,16,3,(ang,t)=>{
      const w=rad+t*.005+.004*sin(PI*t);
      return [w*sin(ang),y+t*.052+s*.023*sin(ang),w*cos(ang),.68+.35*t+.11*sin(3*ang+j*.9)];
    });
  }
  r.loft(0x62564f,[[-.101,0,0,.064],[-.101,.091,.166,.068],[-.074,.093,.17,.067],
    [-.049,.089,.168,.065],[-.03,.086,.15,.053],[.001,.079,.115,.023],[.027,.074,.073,0],[.03,0]]);
  r.loft(0x937d67,[[-.099,.093,.167,.068],[-.091,.094,.17,.068],[-.082,.093,.17,.067]]);
  r.line(edge,[[-.084,-.048,.08],[0,-.013,.124],[.084,-.048,.08]],.008);
  if(s>0){
    a.loft(gold,[[-.367,.14,.142,0,0,.055],[-.352,.151,.156,0,0,.074],
      [-.329,.149,.151,0,0,.064],[-.308,.151,.153,0,0,.095],[-.292,.131,.142,0,0,.082],
      [-.28,.155,.152,0,0,.066],[-.19,.145,.144,0,0,.082],[-.101,.158,.16,0,0,.066],
      [-.019,.14,.152,0,0,.04],[.067,.103,.099],[.095,0]],24);
    a.loft(dark,[[-.369,0],[-.368,.14,.145,0,0,.055],[-.355,.153,.158,0,0,.055]],24);
    a.loft(light,[[-.364,.15,.151,0,0,.055],[-.354,.156,.162,0,0,.074]],24);
    a.line(trim,[[.11,-.35,.104],[.14,-.277,.07],[.137,-.175,.003],[.112,-.107,-.082]],
      t=>.004*sin(t*PI));
  } else {
    a.loft(skin,[[-.397,0],[-.371,.058,.068],[-.321,.082,.083],[-.258,.093,.098,.005],
      [-.212,.116,.121,.006],[-.136,.11,.11],[-.063,.132,.137],[.017,.123,.131],
      [.064,.086,.095],[.09,.046,.058],[.1,0]]);
    a.line(shade,[[-.083,-.099,.071],[-.089,-.133,.044],[-.103,-.201,-.023]],t=>.003*sin(t*PI));
  }
  b.loft(skin,[[-.327,.046,.042],[-.273,.058,.05],[-.216,.066,.059],[-.124,.082,.079,-.004],
    [-.082,.088,.088],[-.044,.083,.082],[.014,.074,.074],[.06,.05,.041],[.076,0]],16);
  if(s>0){
    for(let i=0;i<12;i++)b.oval(i%2?0x724934:0x875737,.067*sin(tau*i/12),-.243,.057*cos(tau*i/12),.018,.021,.018,0,7);
  }
  h.oval(skin,0,-.035,.008,.057,.075,.057);
  for(let i=0;i<4;i++)h.oval(i%2?skin:cheek,.008,-.079+(i===0?.01:0),-.034+.025*i,.045,.035,.019,0,8);
  h.oval(warm,-s*.036,-.038,.042,.025,.042,.027,.015*s,8);
  return {s,thigh:p.mesh(root,materials),shin:q.mesh(root,materials),shoe:r.mesh(root,materials),
    upper:a.mesh(root,materials),lower:b.mesh(root,materials),hand:h.mesh(root,materials)};
}

function wine(parent,materials){
  const p=new Part();
  p.loft(0x68442d,[[-.304,0],[-.3,.072],[-.276,.088],[-.23,.111],[-.17,.128],
    [-.113,.128],[-.087,.11],[-.063,.073],[-.059,.05],[-.021,.044],[-.014,.057],[0,.057],[.002,0]],20);
  p.loft(0x9c6543,[[-.283,.092],[-.271,.095]]);
  p.loft(0x4c342b,[[-.031,.046],[-.023,.055],[-.016,.054]]);
  p.loft(0x976039,[[-.077,.099],[-.064,.082]]);
  p.oval(0x9c6f47,.05,-.12,.105,.018,.028,.016);
  return p.mesh(parent,materials);
}

// Solve a two-bone chain in its parent coordinates, using a projected pole
// vector to keep knees pointing ahead and elbows clear of the waist.
function solve(a,b,start,end,pole,l1,l2){
  const axis=end.clone().sub(start), length=max(.001,axis.length());
  axis.multiplyScalar(1/length);
  const offset=(length*length+l1*l1-l2*l2)/(2*length);
  const height=sqrt(max(0,l1*l1-offset*offset));
  const joint=start.clone().addScaledVector(axis,offset)
    .addScaledVector(pole.addScaledVector(axis,-pole.dot(axis)).normalize(),height);
  a.position.copy(start);b.position.copy(joint);
  a.quaternion.setFromUnitVectors(down,joint.clone().sub(start).normalize());
  b.quaternion.setFromUnitVectors(down,end.clone().sub(joint).normalize());
}

// Bare-hand lead, short left hook, then a longer straight driven off the
// rear leg. The wrist goals live in the rotating chest's frame of reference.
const punches=[
  {side:-1,twist:.39,x:.346,y:.52,z:.633,lean:.126,drive:.059},
  {side: 1,twist:.55,x:.341,y:.623,z:.545,lean:.114,drive:.071},
  {side:-1,twist:.47,x:.367,y:.565,z:.63,lean:.212,drive:.114}
];
const ease=(v,a,b)=>THREE.MathUtils.smoothstep(v,a,b);
function fightingPose(fight){
  const {punch:t=0,combo=0,hurt=0,step=0,ready=false}=fight;
  if(!ready&&!t&&!hurt&&!step)return null;
  const hit=punches[combo]||punches[0];
  // The street uses measured face and wrist landmarks. Keep that path
  // independent of the combat pose, including the interrupted punch.
  const street=!!fight.aim,heavy=fight.heavy&&!street;
  const load=heavy?.255:.20,hook=combo===1;
  const wind=ease(t,0,load)*(1-ease(t,load,.42));
  const drive=ease(t,load-.07,.39)*(1-ease(t,.54,.95));
  const reach=ease(t,street?.19:heavy?.285:hook?.215:.225,.46)*
    (1-ease(t,combo===2?.63:.55,1));
  const trail=ease(t,.36,.63)*(1-ease(t,.63,1));
  const coast=street?0:sin(PI*ease(t,.46,.85))*(fight.miss?1:.38);
  const hip=street||fight.shared||fight.finish?0:
    hit.side*(.10*wind-(fight.inner?.115:.176)*drive);
  const twist=hit.side*(wind*(heavy?.37:.27)-reach*hit.twist-coast*.14);
  const dash=sin(PI*step);
  return {hit,wind,reach,twist,trail,dash,hurt,hip,drive,coast,street,heavy};
}

export function makeMonk(){
  const map=pigment();
  const materials={
    paint:new THREE.MeshLambertMaterial({vertexColors:true,map,color:new THREE.Color().setScalar(map?1.37:1)}),
    ink:new THREE.MeshBasicMaterial({color:0x563d32,side:THREE.BackSide})
  };
  materials.ink.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed = position + normal*.0038;');
  };
  const root=new THREE.Group(),pelvis=new THREE.Group(),upper=new THREE.Group();
  root.name='Lu Zhishen';
  root.add(pelvis);pelvis.add(upper);
  const head=makeFace(upper,materials);head.name='面部';
  chest(upper,materials);hip(pelvis,materials);
  const drape=hem(pelvis,materials);
  const jar=wine(upper,materials);
  const sides=[-1,1].map(s=>{
    const limb=limbs(root,materials,s);
    limb.shoe.name=s<0?'后脚':'前脚';
    limb.hand.name=s<0?'右手':'左手';
    upper.add(limb.upper,limb.lower,limb.hand);
    return limb;
  });
  const cords=new Part();
  cords.line(sash,[[0,0,0],[.032,-.07,.031],[.064,-.199,.111],[.031,-.275,.131]],t=>.021-.006*t);
  cords.line(0x74402c,[[0,0,0],[.084,-.093,-.009],[.113,-.152,-.05],[.158,-.249,-.112]],t=>.019-.008*t);
  const belt=cords.mesh(pelvis,materials);
  belt.position.set(.235,.089,.217);
  let stride=0,last=null,lastYaw=0,pivot=0,previousWalk=0;
  const previous=new THREE.Vector3();
  let forward=1,lateral=0;
  // footY(localX,localZ) optionally samples ground relative to root.position.y.
  function update(time,walk=0,sit=0,footY=null,shove=0,fight=null){
    const stance=fight&&fightingPose(fight);
    const relax=fight?.relax||0,fall=fight?.fall||0;
    const fold=sin(PI*fall);
    const v=fight?.contest||0;
    const brace=ramp(v,0,catchTime)*(1-ramp(v,release,release+.29));
    const recoil=sin(PI*ramp(v,release,resetTime));
    const block=ease(fight?.braced||0,0,.23);
    const spread=fight?.burst?burstTime-fight.burst:0;
    const push=ease(spread,.015,burstContact)*(1-ease(spread,.17,burstTime));
    const tuck=fight?.burst?1-ease(spread,0,burstContact):0;
    const side=(fight?.side||0)*(stance?.dash||0);
    if(v||fight?.step||fight?.guard||fight?.burst)walk=0;
    if(stance)walk*=1-max(stance.reach,stance.dash,stance.hurt);
    const dt=last===null?0:clamp(time-last,0,.1);
    // One half cycle per footfall. Travel, including reverse and lateral
    // movement, advances the phase only once. Teleports do not count.
    const dx=root.position.x-previous.x,dz=root.position.z-previous.z;
    const yaw=root.rotation.y,turn=Math.atan2(sin(yaw-lastYaw),cos(yaw-lastYaw));
    const travel=Math.hypot(dx,dz);
    const gait=!sit&&!fight?.feet&&!fight?.shared&&!fight?.step&&!fight?.fall;
    if(gait&&dt&&travel>.00001&&travel<.55&&walk>.01){
      const k=1-Math.exp(-dt*21);
      forward=mix(forward,(dz*cos(yaw)+dx*sin(yaw))/travel,k);
      lateral=mix(lateral,(dx*cos(yaw)-dz*sin(yaw))/travel,k);
      stride+=travel*PI/.79;
    }
    pivot=gait&&dt&&Math.abs(turn)<.95?mix(pivot,clamp(turn/dt,-6,6),1-Math.exp(-dt*16)):0;
    const adjust=(1-walk)*pivot/6;
    if(Math.abs(adjust)>.08)stride+=dt*13*Math.abs(adjust);
    last=time;lastYaw=yaw;previous.copy(root.position);
    const braking=clamp((previousWalk-walk)/max(dt,.001),-6,6);
    previousWalk=walk;
    const step=cos(stride),breath=sin(2.1*time);
    const drink=ease(.5-.5*cos(time*1.58+.7),.07,.84);
    pelvis.position.set(.027*walk*sin(stride),mix(.92-.042*walk-.038*walk*cos(2*stride),.673,sit),0);
    const gaitYaw=.099*walk*step*forward;
    pelvis.rotation.y=gaitYaw+(stance?.hip||0);
    upper.rotation.set(.025+.33*shove+.086*walk-.232*sit+.008*breath-.011*braking,
      -.114*step*walk-.075*sit-.24*shove,.026*walk*sin(stride)+.016*sit,'XYZ');
    upper.scale.y=1+.007*breath;
    head.position.set(0,.641,.015);
    head.rotation.order='YXZ';
    head.rotation.set(-.026-.30*sit-.235*drink*sit-.064*walk,-.425*sit-.081*drink*sit+.055*sin(time*.77)-.04*step*walk,.021*breath-.049*drink*sit);

    if(fight?.listen&&!stance){head.rotation.y-=1.12*fight.listen;upper.rotation.y-=.42*fight.listen}
    belt.rotation.set(-.23*walk*step-.93*sit,0,.099*sin(time*2)+.21*walk*sin(stride));
    if(stance){
      const {hit,wind,reach,twist,trail,dash,hurt}=stance;
      if(fight.stamp)pelvis.position.y-=.11*reach;
      if(fight.charge)pelvis.position.y-=.055*min(1,fight.charge*2);
      pelvis.position.y-=.085*(fight.guard?1:brace);
      pelvis.position.y-=.048+.045*wind+.038*dash+.052*hurt;
      pelvis.position.x+=.034*hit.side*(wind-reach)+.036*hurt;
      const {drive,coast,street,heavy}=stance;
      const flinch=fight.flinch||0;
      const load=heavy?.088:fight.inner?.025:.046;
      const arc=street?reach:drive*.67+reach*.33;
      pelvis.position.z=hit.drive*arc-load*wind-.042*hurt+.044*coast;
      pelvis.position.y-=heavy?.04*wind+.028*trail:0;
      upper.rotation.set(.084+hit.lean*reach+.21*dash-(flinch<0?-.17:.29)*hurt+
        (heavy?.076*reach-.09*wind:0)+.107*coast,
        -.09+twist+(.2+flinch*.29)*hurt-pelvis.rotation.y*.57,
        .043*hit.side*(reach-wind)+(.095+flinch*.16)*hurt,'YXZ');
      if(!street){
        upper.rotation.y-=.11*step*walk;
        upper.rotation.x+=.067*walk-.006*braking;
        upper.rotation.z-=.04*adjust;
      }
      // The fist stops first. Hips settle as the elbow yields and
      // the back straightens. Never drive the knuckles beyond the stop.
      if(fight.check){
        pelvis.position.y-=.029*fight.check;
        pelvis.position.z+=.018*fight.check;
        upper.rotation.x-=.074*fight.check;
        upper.rotation.y-=.045*fight.check;
      }
      // Absorb the staff with bent elbows and a loaded rear leg. The
      // outward palm sweep reaches its widest point on the burst tick.
      pelvis.position.y-=.065*block+.14*tuck+.038*push;
      pelvis.position.z-=.065*block+.033*tuck;
      pelvis.position.x+=.063*side;
      upper.rotation.x+=.12*tuck-.17*block-.096*push;
      upper.rotation.z-=.24*side;
      upper.rotation.y+=.16*side;
      if(fall){
        // Give at the knees before the back reaches the ground.
        pelvis.position.y-=.21*fold+.069*fall;
        pelvis.position.z+=.054*fold;
        upper.rotation.x=mix(upper.rotation.x,-.098,fall)+.27*fold;
        upper.rotation.y*=1-fall;upper.rotation.z*=1-fall;
      }
      if(fight.grip){
        const load=sin(PI*(fight.close||0));
        upper.rotation.y-=.34*load;
        upper.rotation.x+=.13*(1-load);
        pelvis.position.z+=.047;
      }
      if(fight.slam){
        pelvis.position.y-=.155*fight.slam;
        upper.rotation.x+=.39*fight.slam;
        upper.rotation.y=mix(upper.rotation.y,-.34,fight.slam);
      }
      if(v){
        upper.rotation.x+=brace*(.088+.032*sin(12*v))-.23*recoil;
        upper.rotation.y*=1-brace;
        pelvis.position.z+=.041*brace-.067*recoil;
        pelvis.position.y+=.046*ramp(v,1.23,release)*brace;
      }
      head.rotation.set(.016-.11*reach-.13*dash-.19*hurt,-.84*upper.rotation.y,-.05*hurt);
      // The call turns his head while the striking shoulder stays fixed.
      if(fight.listen)head.rotation.y-=.82*fight.listen;
      // Retract the halted punch without ever advancing it through .46.
      if(relax){
        pelvis.position.lerp(V(0,.92,0),relax);
        upper.rotation.x=mix(upper.rotation.x,.025+.008*breath+.10*fight.nod,relax);
        upper.rotation.y*=1-relax;upper.rotation.z*=1-relax;
        head.rotation.x=mix(head.rotation.x,-.026+.32*fight.nod,relax);
        head.rotation.y=mix(head.rotation.y,.04*sin(time*.77),relax);
        head.rotation.z=.021*breath*relax;
      }
      belt.rotation.x+=.24*reach-.41*trail-.37*dash;
      belt.rotation.z+=hit.side*(.32*trail-.18*reach);
      if(relax){belt.rotation.x*=1-relax;belt.rotation.z=mix(belt.rotation.z,.099*sin(time*2),relax)}
    }
    const mouth=V(0,.043,.167).applyQuaternion(head.quaternion).add(head.position);
    const pour=V(-.71,.042+drink*.31,.805).normalize();
    const grip=mouth.clone().addScaledVector(pour,.186).add(V(-.051,-.102,.032));
    for(const {s,shoe} of sides){
      const phase=(stride+(s===1?PI:0))%tau,lift=max(0,-sin(phase));
      const u=phase/PI,pass=u<1?.5-u:ease(u,1,2)-.5;
      const ankle=shoe.position;
      const run=pass*.79*walk;
      ankle.set(s*mix(.16+.025*(1-walk),.288,sit)+lateral*run*.68,
        .101+walk*.142*pow(lift,1.54)+Math.abs(adjust)*lift*.086,
        mix(.04*s*(1-walk)+run*forward,.448+.034*s,sit)+s*.105*adjust);
      if(stance){
        const plant=(1-walk)*(1-relax);
        ankle.x+=s*plant*(.067+.046*stance.dash);
        ankle.z+=s*plant*(.152+.095*stance.dash);
        if(!fight.feet&&fight.punch&&!fight.finish){
          const k=s>0?ease(fight.punch,.05,.43):ease(fight.punch,.48,.91);
          // A longer teaching step needs the rear heel to release before
          // the supporting knee reaches full extension.
          const travel=min(.235,fight.travel||0);
          ankle.z+=plant*((s>0?(travel+.065)*k:travel*k)-travel);
          ankle.y+=plant*(s>0?.067:.043)*sin(PI*k)*min(1,travel*7);
          if(s>0)ankle.z+=.052*stance.reach-.065*k*ease(fight.punch,.66,1);
        }
        if(fight.feet){
          // Street punches advance in two steps. Subtract root motion
          // from both ankles so the supporting foot stays planted.
          const {lead,rear,stride,travel}=fight.feet,k=s>0?lead:rear;
          ankle.z+=plant*(stride*k-travel);
          ankle.y+=plant*(s>0 ? .057 : .042)*sin(PI*k);
        }
        ankle.y+=.104*stance.dash*(s>0?.65:1);
        ankle.x+=s*(.052*block+.065*(push+tuck))+.05*side;
        ankle.z+=s*.058*block;
        ankle.y+=.056*max(0,s*side);
      }
      if(v){
        ankle.x+=s*.057*brace;
        ankle.z+=s*.062*brace;
        ankle.y+=.119*sin(PI*ramp(v,release+(s>0?.29:0),release+(s>0?.68:.32)));
      }
      if(fight?.bench&&s>0){
        ankle.y+=.515*fight.bench;
        ankle.z+=.095*fight.bench;
      }
      if(fight?.stamp&&s>0){
        ankle.y+=.32*sin(PI*clamp(fight.stamp/.46,0,1));
        ankle.z+=.16*stance.reach;
      }
      if(fall){
        ankle.z=mix(ankle.z,-.215+.018*s,fall)+.06*fold;
        ankle.y+=.085*fold;
        ankle.x+=.065*s*fall;
      }
      if(fight?.pivot){
        const k=s<0?ramp(fight.pivot,0,.6):ramp(fight.pivot,.44,1);
        ankle.y+=.077*sin(PI*k);
      }
      if(footY && sit<.85){
        const y=footY(ankle.x,ankle.z);
        if(Number.isFinite(y))ankle.y+=clamp(y,-.2,.2)*clamp((.85-sit)/.6,0,1);
        // Lower the hips on ascents so the downhill foot remains planted.
        const dx=ankle.x-pelvis.position.x-.14*s;
        const available=sqrt(max(0,.892**2-(ankle.z-pelvis.position.z)**2-dx**2));
        pelvis.position.y=min(pelvis.position.y,ankle.y+available);
      }
      shoe.rotation.set(-.24*walk*lift*cos(phase),s*mix(.092,.33,sit),0);
      if(stance)shoe.rotation.y+=(s<0?-.36+.245*stance.reach:.046)*(1-relax);
    }
    for(const {s,thigh,shin,shoe,upper:a,lower:b,hand} of sides){
      const phase=stride+(s===1?PI:0),ankle=shoe.position;
      const hipAt=pelvis.position.clone().add(V(.14*s,0,0).applyQuaternion(pelvis.quaternion));
      const length=max(1,hipAt.distanceTo(ankle)/.864);
      thigh.scale.y=shin.scale.y=length;
      solve(thigh,shin,hipAt,ankle,V(s*(.13+.29*sit),0,1),.431*length,.433*length);
      // Fold the baggy breeches under the robe at the top of a high stride.
      const tucked=clamp((.29-(hipAt.y-shin.position.y))/.145,0,1)*(1-sit);
      thigh.scale.x=thigh.scale.z=1-.167*tucked;
      shin.scale.x=shin.scale.z=1-.064*tucked;
      const shoulder=V(s*.285,.521,-.011);
      if(stance&&!stance.street&&!fight.shared&&!fight.staff&&!fight.finish&&!fight.grip){
        const weight=s===stance.hit.side?1:-.4;
        shoulder.z+=weight*(.032*stance.drive-.037*stance.wind);
        shoulder.y-=.034*stance.wind+.019*stance.trail;
      }
      const wrist=V(s*(.456+.025*walk),-.069+.061*walk+.012*breath,
        .116-.279*walk*cos(phase));
      const pole=V((.58-.29*walk)*s,-.21,-.81);
      if(s<0){
        wrist.lerp(grip,sit);
        wrist.z+=.219*sin(PI*sit);
        wrist.x-=.118*sin(PI*sit);
        pole.lerp(V(-1,-.55,.46),sit);
        jar.visible=sit>.14;
        if(jar.visible){
          const size=clamp((sit-.14)/.21,.001,1);
          jar.scale.setScalar(size);
          const tilt=pour.clone().lerp(down,clamp((1-sit)*1.65,0,1)).normalize();
          jar.position.copy(wrist).addScaledVector(tilt,-.186*size)
            .addScaledVector(V(.051,.102,-.032),size);
          jar.quaternion.setFromUnitVectors(down,tilt);
        }
      } else {
        wrist.lerp(V(.38,.031,.369),sit);
        pole.lerp(V(1,.18,-.65),sit);
      }
      if(shove)wrist.lerp(V(.26*s,.32,.48),shove);
      if(stance){
        const rest=relax?wrist.clone():null,restPole=relax?pole.clone():null;
        const {hit,wind,reach,dash,hurt}=stance;
        const lead=s===hit.side;
        wrist.set(s*(s>0?.254:.29),.46+.071*s+.016*breath,.376+.064*s);
        if(lead){
          wrist.lerp(V(.427*s,.278,.135),wind);
          const aim=fight.aim||hit;
          wrist.lerp(V(aim.x*s,aim.y,aim.z),reach);
          if(!stance.street&&!fight.finish&&!fight.staff&&!fight.shared){
            if(s>0){
              wrist.x+=.172*sin(PI*reach)-.139*reach;
              wrist.z-=.066*sin(PI*reach);
            }
            // Resolve the target on the near side of the chest. Only
            // correct within the arm's available extension.
            const foe=fight.victim;
            if(foe&&reach>0&&!fight.stamp&&!fight.grab&&!fight.grip){
              const target=V(foe.x,root.position.y+1.32,-foe.n);
              const gap=Math.hypot(foe.x-root.position.x,foe.n+root.position.z);
              const inset=fight.big?.71:.32;
              if(gap>.65&&gap<2.65){
                target.x+=(root.position.x-target.x)*inset/gap;
                target.z+=(root.position.z-target.z)*inset/gap;
                upper.worldToLocal(target);
                const goal=target.sub(shoulder).clampLength(.42,.652).add(shoulder);
                wrist.lerp(goal,.95*reach);
              }
            }
          }
          if(fight.check){wrist.z-=.058*fight.check;wrist.y+=.024*fight.check}
        }else wrist.lerp(V(.36*s,.341,.235),reach);
        wrist.y-=.054*dash;
        wrist.lerp(V(s*.491,.207,.232),hurt);
        pole.set(.72*s,-1+((lead&&s>0)?.86*reach:0),-.44);
        if(stance.street&&fight.combo===2&&lead)
          pole.lerp(V(-.82,-.79,-.79),reach);
        if(relax){
          wrist.lerp(rest,relax);
          wrist.z-=.12*sin(PI*relax);
          pole.lerp(restPole,relax);
        }
      }
      if(s<0&&(fight?.carry||fight?.throwing)){
        const t=fight.throwing||0,wind=ease(t,.02,.21),flick=ease(t,.19,.39);
        const present=1-ease(t,.43,.83);
        wrist.lerp(V(-.395-.21*wind+.39*flick,.257-.129*wind+.51*flick,.443-.34*wind+.505*flick),present);
        pole.lerp(V(-1,-.48,-.42),present);
      }
      if(fight?.stamp)wrist.lerp(V(.37*s,.17,.18),ease(fight.stamp,0,.22)*(1-ease(fight.stamp,.57,1)));
      if(fight?.guard||tuck)wrist.lerp(V(s*(.13+.046*block),.59-.075*tuck,
        .426-.096*block-.074*tuck),fight.guard?1:tuck);
      if(push)wrist.lerp(V(.774*s,.416,.31),push);
      if(fight?.grab)wrist.lerp(V(s*.19,.39,.68),sin(PI*fight.grab));
      if(fight?.grip){
        wrist.set(.14*s,.39,.56);
        if(s<0&&fight.close){
          const load=sin(PI*fight.close);
          wrist.set(-.14-.27*load,.39-.11*load,.56-.36*load+.12*fight.close);
        }
      }
      if(fight?.slam)wrist.lerp(V(s*.21,-.12,.42),fight.slam);

      if(fall){
        wrist.lerp(V(s*.686,.165,-.14),fall);
        pole.lerp(V(s,-1,-.08),fall);
      }
      if(fight?.staff)wrist.copy(fight.staff.grip).addScaledVector(fight.staff.axis,.24*s);
      if(fight?.shared){
        const {center,axis,blend}=fight.shared;
        wrist.lerp(V(.482*s,.58,.32),recoil);
        const point=center.clone().addScaledVector(axis,(fight.inner?.186:-.392)*s);
        // Once the staff flies free the hands follow through, not the projectile.
        if(v<=release)wrist.lerp(upper.worldToLocal(point),blend);
        else wrist.lerp(V((fight.inner?.186:.392)*s,.62,.49),blend);
      }
      const end=fight?.finish;
      if(end?.wrist&&end.hold&&s===(end.kind==='hook'?1:-1)){
        wrist.lerp(upper.worldToLocal(end.wrist.clone()),end.hold);
        if(end.kind==='hook')pole.lerp(V(1,.35,-.25),end.hold);
      }
      solve(a,b,shoulder,wrist,pole,.344,.31);
      hand.position.copy(wrist);
      hand.quaternion.copy(b.quaternion).slerp(new THREE.Quaternion(),stance ? .28*relax : .28*(1-sit));
    }
    drape(time,stride,walk,sit,sides,stance);
  }
  update(0,0,0);
  return {root,upper,head,update,palm:sides.find(limb=>limb.s<0).hand};
}
