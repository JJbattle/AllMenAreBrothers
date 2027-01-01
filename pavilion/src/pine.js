import * as THREE from 'three';

const V=THREE.Vector3, tau=Math.PI*2;
function randomFor(seed) {
  let a=(seed*8191+4789)>>>0;
  return () => ((a=Math.imul(1664525,a)+1013904223>>>0)/4294967296);
}
function paint(w,h,brush) {
  const c=document.createElement('canvas'); c.width=w;c.height=h;
  brush(c.getContext('2d'));
  const t=new THREE.CanvasTexture(c);
  t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=2;
  return t;
}

// Short patches of flaking bark over longer ochre washes. Coordinates loop
// across each edge of the canvas so gaps do not appear on large boughs.
function barkMap(){
  const rand=randomFor(41), W=768,H=1024;
  const t=paint(W,H,c=>{
    c.fillStyle='#bdaea0'; c.fillRect(0,0,W,H);
    function stamp(shape,shade,opacity,x,y,width,height) {
      c.globalAlpha=opacity; c.fillStyle=shade;
      for(const u of x<width?[0,W]:x>W-width?[0,-W]:[0]){
        for(const v of y+height>H?[0,-H]:[0]){
          c.setTransform(1,0,0,1,u,v);
          c.fill(shape);
        }
      }
    }
    function wash(x,y,h,w,shade,alpha,curve,drift){
      const p=new Path2D(),right=[];
      const n=Math.min(27,4+Math.round(h/14));
      for(let i=0;i<=n;i++){
        const f=i/n,d=w*(.22+rand()*.92)*Math.sin(Math.PI*f)**.58,
          px=x+Math.sin(f*tau*.9)*curve+f*drift+(rand()-.5)*w*.39;
        p.lineTo(px-d,y+h*f);
        right.push([px+d*(.7+rand()*.51),y+h*f]);
      }
      for(const pt of right.reverse())p.lineTo(...pt);
      stamp(p,shade,alpha,x,y,w*2+Math.abs(curve)+Math.abs(drift),h);
    }
    for(const [count,h,w,colors,opacity] of [
      [275,464,68,['#54483e','#ebccaf','#aaa5a1','#927366','#877574','#f2ddbe'],.36],
      [820,180,24,['#827168','#443739','#efe2ce','#d9aa87','#f5dfc7','#685853'],.48],
      [1750,95,9,['#423739','#756055','#e9dbc7','#cba081','#ffe9c8','#767474'],.51],
    ]){
      for(let i=0;i<count;i++){
        const length=h*(.24+rand()*.76);
        wash(rand()*W,rand()*H,length,w*(.26+rand()*.72),colors[i%colors.length],
          opacity*(.48+rand()*.52),(rand()-.5)*length*.19,(rand()-.5)*length*.53);
      }
    }
    // Broken compressed shadows and their fine lifted, sunlit edges.
    for(let k=0;k<93;k++){
      const x=rand()*(W-104)+52,y=rand()*(H-168),h=40+rand()*95,w=3+rand()*9;
      const d=(rand()-.5)*h*.32,g=(rand()-.5)*h*.22;
      wash(x,y,h,w,'#413634',.77,g,d);
      wash(x+w*1.6,y+h*.1,h*.83,w*.42,'#fff0d5',.86,g,d);
      for(let j=0;j<19;j++){
        const dx=(rand()-.5)*w*5,dy=rand()*h;
        wash(x+dx+dy/h*d+Math.sin(dy/h*tau*.9)*g,y+dy,2+rand()**2*25,1+rand()*6,
          j%5===0?'#ffedc7':'#3a3030',rand()*.56+.27,1.5,rand()*7-4);
      }
    }
    // Clumps of pale lichen follow the bark fractures.
    for(let i=0;i<135;i++){
      const x=rand()*(W-72)+36,y=rand()*(H-80)+40;
      for(let j=0;j<28;j++){
        const dx=(rand()-.5)*rand()*62,dy=(rand()-.5)*70;
        c.resetTransform();c.globalAlpha=.24+rand()*.40;
        c.fillStyle=['#bbb99c','#a89c68','#ded4af','#f0e4c3','#747665'][j%5];
        c.beginPath();c.ellipse(x+dx+dy*.18,y+dy,1+rand()*4,1+rand()*4,rand()*3,0,tau);c.fill();
      }
    }
  });
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  return t;
}

// Four different needle fans, painted from the centre of a tuft outwards.
// Thin brush marks also vary in opacity so the paper shows between the needles.
function fanMap(){
  const r=randomFor(660);
  return paint(1024,512,c=>{
    for(let slot=0;slot<4;slot++){
      c.save();
      c.translate((slot%2)*512,(slot>>1)*256);
      c.beginPath();c.rect(4,4,504,248);c.clip();
      const heads=[];
      for(let i=0;i<10;i++){
        const u=r()*2-1;
        const x=256+u*166,y=87+u*u*38+r()*62+u*(slot-1.5)*11;
        heads.push([x,y,25+r()*42]);
      }
      heads.sort((a,b)=>b[1]-a[1]);
      for(const [x,y,rad] of heads) {
        c.globalAlpha=.78;c.lineWidth=1+r()*1.8;c.strokeStyle='#564c42';
        c.beginPath();c.moveTo(256,229);
        c.quadraticCurveTo(x*.7+256*.3,213,x,y+16);c.stroke();
        const g=c.createRadialGradient(x,y,0,x,y,rad);
        g.addColorStop(0,'#34494aef');g.addColorStop(.42,'#4964655e');g.addColorStop(1,'#718b8e00');
        c.fillStyle=g;c.fillRect(x-rad,y-rad,rad*2,rad*2);
      }
      for(const [x,y,rad] of heads) {
        const tone=(y>142?0:y>105?1:2);
        const palette=[
          ['#4e6667','#354d4d','#445958','#617472','#687e7d'],
          ['#7b9695','#658082','#435f5e','#8c9f9e','#506d6e'],
          ['#95aeac','#78999d','#9dafac','#7d9b98','#638085']
        ][tone];
        for(let k=0;k<61;k++) {
          const ang=(r()-.5)*3.7, l=rad*(.42+r()*.96);
          const dx=Math.sin(ang)*l*1.12,dy=-Math.cos(ang)*l;
          const xx=x+(r()-.5)*15,yy=y+17+(r()-.5)*15;
          c.globalAlpha=.35+r()*.58;
          c.fillStyle=(k%21===0?'#d3bd81':palette[(r()*5)|0]);
          const w=.95+r()*2.1;
          c.beginPath();c.moveTo(xx,yy);
          c.quadraticCurveTo(xx+dx*.58-w,yy+dy*.45-3,xx+dx,yy+dy);
          c.quadraticCurveTo(xx+dx*.58+w,yy+dy*.45+w,xx,yy);c.fill();
        }
      }
      c.restore();
    }
  });
}
let shared;
function paints(){
  if(!shared){
    const wood=new THREE.MeshLambertMaterial({map:barkMap(),vertexColors:true});
    const foliage=new THREE.MeshBasicMaterial({map:fanMap(),side:THREE.DoubleSide,alphaTest:.195,vertexColors:true});
    const contour=new THREE.MeshBasicMaterial({color:0x4e443f,side:THREE.BackSide});
    shared={wood,foliage,contour};
  }
  return shared;
}

// Pines below the cliff are always distant. On the path a player can
// revisit either side of a detail boundary, so build each tree only once.
export function pine(seed=1,clinging=false,distant=false){
  return buildPine(seed,clinging,distant);
}

export function trailPine(seed){
  const branches=[];
  const near=buildPine(seed,false,false,branches);
  const bark=near.getObjectByName('Ink bark').clone();
  const reduced=new THREE.BufferGeometry();
  for(const [name,attribute] of Object.entries(bark.geometry.attributes)){
    reduced.setAttribute(name,attribute);
  }
  reduced.setIndex(branches);
  bark.geometry=reduced;
  const far=new THREE.Group();
  far.name=near.name;
  far.add(bark,near.getObjectByName('Needles').clone());
  // At the same camera position the visible detail is independent of
  // approach direction. Only the fine shoots and ink outline drop out.
  return new THREE.LOD().addLevel(near,0).addLevel(far,17);
}

function buildPine(seed,clinging,distant,branches=null){
  const group=new THREE.Group();
  group.name='Old pine';
  const r=randomFor(seed),s=()=>r()*2-1;
  const {wood,foliage,contour}=paints();
  const v=[],ink=[],t=[],tint=[],idx=[];
  const leaves=[],uv=[],colors=[],ids=[];
  function limb(points,n,root=false){
    if(distant){
      // Fine twigs disappear inside the needle fans at this distance.
      if(n===4&&points[0][3]<.022)return;
      n=Math.min(n,5);
    }
    // The centreline and tapers are splined together. Use most of the
    // available rings at the main trunk, preserving angular twig tips.
    if(n>=6){
      const steps=n>=9?3:2;
      const sections=(points.length-1)*steps;
      const spline=new THREE.CatmullRomCurve3(points.map(p=>new V(...p)));
      const samples=spline.getPoints(sections);
      const original=points;
      points=samples.map((p,i)=>{
        const f=i/steps,j=Math.min(original.length-2,Math.floor(f));
        const radius=THREE.MathUtils.lerp(original[j][3],original[j+1][3],f-j);
        return [...p.toArray(),radius];
      });
    }
    const path=points.map(p=>new V(p[0],p[1],p[2]));
    let side=new V(0,0,1),length=r()*2;
    const offset=r();
    const base=v.length/3,firstIndex=idx.length;
    for(let i=0;i<path.length;i++){
      const p=path[i],radius=points[i][3];
      const dir=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(i-1,0)]).normalize();
      if(Math.abs(side.dot(dir))>.95) side.set(1,0,0);
      side.addScaledVector(dir,-dir.dot(side)).normalize();
      const ortho=dir.clone().cross(side);
      if(i>0)length+=p.distanceTo(path[i-1]);
      const trans=.09*Math.sin(i*.41),glow=.95+r()*.13;
      for(let k=0;k<=n;k++){
        const a=(k/n)*tau+trans, radial=side.clone().multiplyScalar(Math.cos(a)).addScaledVector(ortho,Math.sin(a));
        const rad=radius*(1+.083*Math.cos(5*a+i*.12)+.055*Math.sin(a*3+i*.18));
        let dark=1.00+.30*radial.y-.115*Math.sin(a*3)+s()*.045;
        // The underside of the exposed roots gets little light from the rock.
        if(clinging)dark*=.64+.36*THREE.MathUtils.smoothstep(p.y,0,1.45);
        if(root)dark*=.68+.32*THREE.MathUtils.smoothstep(p.y,-.24,.57);
        const pos=p.clone().addScaledVector(radial,rad);
        v.push(...pos.toArray());
        ink.push(...pos.addScaledVector(radial,Math.min(.006,radius*.17)).toArray());
        t.push(offset+k/n+.047*Math.sin(i*.26),length*(n===13?.4:n===7?.65:.84));
        tint.push(glow*dark,glow*dark*1.04,glow*dark*1.12);
        if(k<n&&i>0){
          const b=base+i*(n+1)+k;
          idx.push(b-n-1,b-n,b,b-n,b+1,b);
        }
      }
    }
    // Small shoots end inside the painted fan and attach inside a larger bough.
    if(n===4)return;
    for(let j=1;j<n-1;j++){
      const e=base+(n+1)*(path.length-1);
      idx.push(base,base+j+1,base+j,e,e+j,e+j+1);
    }
    if(branches)for(let i=firstIndex;i<idx.length;i++)branches.push(idx[i]);
  }

  // Fold the needle cards around each shoot, including an upward-facing
  // canopy plane so the branch holds its shape when seen from the path above.
  function spray(p,size,tilt,shade){
    const x=p[0],y=p[1],z=p[2];
    for(let j=0;j<3;j++){
      const az=tilt+j*1.12+s()*.21, rise=j===2?.28:.82+s()*.17;
      const d=Math.sqrt(1-rise*rise),w=size*(.83+.24*r()),f=(r()*4)|0;
      const right=new V(Math.cos(az),.15*s(),Math.sin(az)).normalize();
      const up=new V(-Math.sin(az)*d,rise,Math.cos(az)*d);
      const m=leaves.length/3;
      for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
        const pt=new V(x,y,z).addScaledVector(right,(a-.5)*w).addScaledVector(up,(b-.1)*w*.51);
        leaves.push(...pt.toArray());
        uv.push((.012+.976*a+(f%2))*.5,(.018+.964*b+(f>>1))*.5);
        const val=shade*(.78+b*.39);
        colors.push(val*1.02,val,val*.98);
      }
      ids.push(m,m+1,m+2,m,m+2,m+3);
    }
  }
  function crown(points,width=1){
    limb(points,points[0][3]>.1?8:6);
    const end=points.length-1;
    for(let i=end-2;i<=end;i++){
      const [x,y,z]=points[i], angle=r()*tau;
      for(let j=0;j<3;j++){
        const a=angle+j*2.07;
        const d=(.18+r()*.27)*width,dx=Math.cos(a)*d,dz=Math.sin(a)*d;
        const h=(.08+r()*.21)*width;
        const tip=[x+dx,y+h,z+dz,.005];
        limb([[x,y,z,.015*width],[x+dx*.54,y+h*.36,z+dz*.65,.01*width],tip],4);
        spray(tip,(.65+r()*.48)*width,a,.84+r()*.54);
      }
    }
  }

  // Sculpt the rhythm of the main silhouette explicitly. The large low
  // bough bends up and then descends towards the valley at screen left.
  limb([[0,-.43,0,.6],[0,.1,0,.5],[.08,.56,-.06,.38],[.02,1.12,-.15,.34],
    [-.15,1.49,-.1,.32],[-.42,1.83,.015,.34],[-.57,2.1,.09,.29],[-.72,2.49,.09,.29],
    [-1.04,2.81,0,.28],[-1.23,3.16,-.08,.26],[-1.22,3.65,.04,.25],
    [-1.13,3.94,.1,.23],[-1.22,4.32,.16,.205],[-1.56,4.76,.09,.184],
    [-1.57,5.13,0,.16],[-1.45,5.43,-.18,.124],[-1.53,5.77,-.12,.087]],13);
  for(let k=0;k<7;k++){
    const a=k*tau/7,dx=Math.cos(a),dz=Math.sin(a),q=.76+r()*.33;
    limb([[.04,.53,0,.22],[dx*.37,.09,dz*.37,.18],[dx*q*.64,-.27,dz*q*.64,.13],[dx*q,-1.24,dz*q,.032]],7);
  }
  limb([[-1.19,3.62,.04,.209],[-1.4,3.94,.21,.16],[-1.69,4.08,.19,.143],
    [-1.98,4.05,.04,.13],[-2.26,3.84,.08,.113],[-2.48,3.84,.12,.10],
    [-2.68,4.02,.21,.094],[-2.91,4.04,.22,.091],[-3.27,3.93,.21,.081],
    [-3.69,3.67,.06,.073],[-3.89,3.44,.11,.056],[-4.2,3.41,.22,.039]],9);
  crown([[-3.86,3.45,.11,.061],[-4.28,3.45,.24,.044],[-4.52,3.59,.22,.03],[-4.95,3.53,.15,.019],[-5.13,3.57,.1,.009]],.85);
  crown([[-4.15,3.41,.2,.038],[-4.38,3.22,.39,.027],[-4.65,3.26,.61,.02],[-4.85,3.12,.73,.018],[-5.01,3.18,.74,.01]],.61);
  crown([[-3.31,3.9,.22,.06],[-3.4,4.18,-.13,.05],[-3.78,4.38,-.23,.04],[-4.01,4.49,-.34,.027],[-4.38,4.56,-.37,.011]],.95);
  crown([[-2.76,4.01,.21,.065],[-2.84,4.3,.39,.047],[-3.24,4.57,.51,.03],[-3.51,4.55,.67,.02],[-3.55,4.69,.72,.01]],.87);
  crown([[-1.96,4.04,.09,.084],[-2.21,4.25,-.26,.058],[-2.19,4.55,-.6,.045],[-2.55,4.62,-.95,.029],[-2.93,4.59,-1.21,.012]],.92);
  crown([[-1.51,4.69,.11,.108],[-1.93,5.03,.38,.09],[-2.34,5.06,.47,.06],[-2.59,5.23,.45,.05],[-2.87,5.37,.35,.028],[-3.23,5.37,.32,.01]],1.08);
  crown([[-1.56,5.11,.05,.123],[-1.42,5.58,-.2,.079],[-1.58,5.84,-.07,.058],[-1.82,5.96,.08,.04],[-2.18,6.08,.18,.028],[-2.37,6.04,.12,.013]],1.12);
  crown([[-1.48,5.52,-.15,.071],[-1.36,5.68,-.18,.049],[-1.07,5.87,.04,.045],[-.79,5.88,.07,.024],[-.49,5.94,.09,.009]],1.08);
  crown([[-1.21,4.31,.12,.15],[-.94,4.79,.03,.123],[-.51,4.87,-.35,.094],[-.14,5.15,-.4,.076],[.13,5.16,-.37,.041],[.46,5.29,-.32,.021],[.71,5.3,-.29,.009]],1.10);
  crown([[-1.24,3.67,.03,.1],[-.83,3.83,-.39,.085],[-.37,3.79,-.61,.072],[-.17,3.93,-.76,.06],[.21,3.98,-.84,.038],[.53,4.26,-1.18,.028],[.91,4.31,-1.21,.008]],.96);
  crown([[-1.17,3.29,-.09,.116],[-1.53,3.48,-.37,.093],[-1.87,3.29,-.65,.07],[-2,3.4,-1.12,.062],[-2.34,3.42,-1.48,.05],[-2.47,3.25,-1.81,.036],[-2.64,3.28,-2.13,.017]],.86);
  crown([[-1.52,4.75,.09,.073],[-1.66,5.04,.62,.063],[-1.52,5.16,.98,.043],[-1.74,5.29,1.19,.028],[-1.94,5.37,1.43,.015]],1.02);
  crown([[-1.02,2.81,.0,.137],[-.77,3.03,.13,.09],[-.29,3.11,.36,.083],[.1,2.97,.67,.06],[.39,3.12,.93,.04],[.62,3.12,1.13,.025],[.98,3.23,1.14,.016]],.84);
  // A few dry broken tips remain visible below the pale needles.
  for(const b of [[-2.6,3.94,.19],[-3.81,3.55,.1],[-1.2,4.23,.16],[-1.06,2.92,0],[-1.47,4.74,.07]]){
    const [x,y,z]=b;
    const y1=y-.22+r()*.31;
    limb([[x,y,z,.04],[x-.13,y1,z+.21,.027],[x-.34,y1-.04,z+.47,.018],[x-.48,y1+.04,z+.64,.003]],5);
    limb([[x-.32,y1-.04,z+.44,.015],[x-.29,y1+.08,z+.5,.002]],4);
  }
  // Only the pine to the right of the pavilion crosses these three shelves.
  // Taper into the cracks. Append last to preserve the seeded crown above.
  if(clinging){
    limb([[-.019,.88,.029,.195],[-.271,.528,.007,.15],[-.432,.352,.005,.124],
          [-.599,.182,-.033,.094],[-.721,.077,.006,.078],[-.8,-.056,.025,.063],
          [-.861,-.162,.114,.052],[-.914,-.324,.129,.032],[-.918,-.514,.104,.018]],8,true);
    limb([[-.674,.134,-.016,.061],[-.732,.113,.114,.047],[-.799,.028,.245,.037],
          [-.843,-.07,.412,.021]],6,true);
    limb([[.049,.803,.08,.16],[-.152,.479,.25,.159],[-.351,.218,.346,.144],
          [-.488,.106,.365,.104],[-.603,.134,.481,.104],[-.698,.162,.585,.084],
          [-.867,.083,.617,.061],[-1.014,0,.776,.04],[-1.021,-.113,.88,.015]],8,true);
    limb([[.073,1.106,-.101,.185],[-.095,.627,-.319,.15],[-.126,.415,-.456,.117],
          [-.225,.246,-.636,.091],[-.251,.147,-.801,.076],[-.308,-.115,-.891,.038],
          [-.222,-.225,-.984,.02]],8,true);
  }
  function assemble(name,mat,positions,indices,uvs,colors){
    // Smooth variation with height keeps all tips attached and gives
    // the trees flanking the stone path different lines of growth.
    const bend=.22*Math.sin(seed*.344);
    for(let k=0;k<positions.length;k+=3){
      const y=positions[k+1];
      positions[k]+=bend*Math.sin(Math.min(1,Math.max(0,y/3.9))*Math.PI);
      positions[k+2]+=.11*Math.sin(seed+y)*Math.min(1,Math.max(0,y/2));
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);
    if(uvs)g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    if(colors)g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    if(mat===wood)g.computeVertexNormals();
    const m=new THREE.Mesh(g,mat);
    m.name=name;m.castShadow=mat!==contour;m.receiveShadow=mat===wood;group.add(m);
  }
  assemble('Ink bark',wood,v,idx,t,tint);
  if(!distant)assemble('Trunk contour',contour,ink,idx);
  assemble('Needles',foliage,leaves,ids,uv,colors);
  return group;
}
